// No dependencies or build step: node --test tests/navigation.test.cjs
// Runs the real app's event handlers with a small DOM/timer boundary.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const source = process.env.APP_SOURCE ? fs.readFileSync(process.env.APP_SOURCE, 'utf8') : fs.readFileSync('app.js', 'utf8');
const fixture = Object.fromEntries(['vocabulary', 'spelling', 'grammar', 'reading', 'listening'].map(k => [k, JSON.parse(fs.readFileSync(`data/exams/2026-10-quiz1/${k}.json`))]));

function harness(appSource = source) {
  const elements = new Map(), timers = new Map(), saved = new Map(), historyEntries = [];
  let timerId = 0, choices = [], renderedButtons = [], cancelCount = 0;
  function element(id) {
    if (elements.has(id)) return elements.get(id);
    const e = { id, dataset: {}, style: {}, disabled: false, value: '', textContent: '', classList: { add() {}, remove() {} }, setAttribute(k, v) { this[k] = v; }, focus() {}, scrollIntoView() {}, querySelector() { return element('form-submit'); } };
    let html = '';
    Object.defineProperty(e, 'innerHTML', { get: () => html, set(value) {
      html = value;
      if (id === 'app') renderedButtons = [...value.matchAll(/<button\b([^>]*)>/g)].map(m => {
        const attrs = m[1]; const dataset = {};
        for (const a of attrs.matchAll(/data-([a-z-]+)="([^"]*)"/g)) dataset[a[1].replace(/-([a-z])/g, (_,c)=>c.toUpperCase())] = a[2];
        return {dataset, disabled:false, attrs};
      });
      if (id === 'app') choices = [...value.matchAll(/<button data-idx="(\d+)"/g)].map(m => ({ dataset: { idx: m[1] }, disabled: false, classList: { add() {} } }));
    }});
    elements.set(id, e); return e;
  }
  const window = { APP_VERSION: 'test', scrollTo() {}, addEventListener() {} };
  const history = { state: null, pushState(state) { this.state = state; historyEntries.push(state); }, replaceState(state) { this.state = state; historyEntries[historyEntries.length ? historyEntries.length - 1 : 0] = state; } };
  const speechSynthesis = { cancel() { cancelCount++; }, speak() {}, getVoices() { return []; } };
  const context = vm.createContext({ window, history, speechSynthesis, SpeechSynthesisUtterance: function() {}, document: { getElementById: element, querySelectorAll: s => {
    if (s === '.choices button') return choices;
    const attr = s.match(/\[data-([a-z-]+)\]/)?.[1]?.replace(/-([a-z])/g, (_,c)=>c.toUpperCase());
    if (attr) return renderedButtons.filter(b => attr in b.dataset);
    if (s === '.card') return renderedButtons.filter(b => /class="[^"]*\bcard\b/.test(b.attrs));
    return [];
  }, title: '' }, localStorage: { getItem: k => saved.get(k) || null, setItem: (k,v) => saved.set(k,v), removeItem: k => saved.delete(k) }, setTimeout(fn) { timers.set(++timerId, fn); return timerId; }, clearTimeout: id => timers.delete(id), confirm: () => false, fetch: async () => { throw Error('Unexpected fetch'); }, console });
  // Only omit startup networking. All renderers and click handlers are unchanged.
  vm.runInContext(appSource.replace(/loadAll\(\)\.then\(renderHome\);\s*$/, '').replace(/loadAll\(\);\s*$/, ''), context);
  const run = code => vm.runInContext(code, context);
  context.fixture = fixture;
  run(`currentExam = { id: '2026-10-quiz1', title: 'Grade 5 Quiz 1', subtitle: 'Module 1', grade: 5 }; Object.assign(data, fixture); examIndex.exams = [currentExam, {id:'other', title:'Other test', subtitle:'Module 2', available:true}]; currentExam.available = true;`);
  return { run, context, element, timers, saved, historyEntries, choices: () => choices, buttons: () => renderedButtons, cancelCount: () => cancelCount, flush() { const pending = [...timers.values()]; timers.clear(); pending.forEach(fn => fn()); } };
}

test('leaving a just-answered quiz cannot render the next question over Home', () => {
  const h = harness();
  h.run(`runQuiz('vocab:word', 'Practice', [{word:'one'},{word:'two'}], w => ({prompt:w.word, choices:['yes','no'], answer:0}));`);
  h.choices().find(b => b.dataset.idx === '0').onclick();
  h.run('renderHome()');
  const home = h.element('app').innerHTML;
  h.flush();
  assert.equal(h.element('app').innerHTML, home);
});

test('leaving dictation cancels auto-advance; a repeated submit is ignored', () => {
  const h = harness();
  h.run(`dictation({id:'demo', title:'Demo', words:[{word:'cat',sentence:'A cat.'}]});`);
  h.element('ans').value = 'cat';
  h.element('f').onsubmit({ preventDefault() {} });
  h.element('f').onsubmit({ preventDefault() {} });
  assert.equal(h.timers.size, 1);
  h.run('renderExamPicker()');
  const picker = h.element('app').innerHTML;
  h.flush();
  assert.equal(h.element('app').innerHTML, picker);
});

test('a wrong dictation answer waits for Next instead of auto-advancing', () => {
  const h = harness();
  h.run(`dictation({id:'demo', title:'Demo', words:[{word:'cat',sentence:'A cat.'}]});`);
  h.element('ans').value = 'kat';
  h.element('f').onsubmit({ preventDefault() {} });
  assert.equal(h.timers.size, 0);
  assert.match(h.element('fb').innerHTML, /dict-next/);
  assert.equal(typeof h.element('dict-next').onclick, 'function');
});

test('all 30 word pictures render in both definition modes; all 9 passages have pictures', () => {
  const h = harness();
  const all = fixture.vocabulary.words;
  for (const word of all) {
    h.context.wordFixture = word;
    h.run('data.vocabulary = {words:[wordFixture]}; vocabularyTopic()');
    h.element('m1').onclick();
    assert.ok(h.element('app').innerHTML.includes(word.image), word.word + ' definition');
    h.run('vocabularyTopic()'); h.element('m2').onclick();
    assert.ok(h.element('app').innerHTML.includes(word.image), word.word + ' word');
    assert.ok(fs.existsSync(word.image));
  }
  h.run('readingTopic()');
  for (const passage of fixture.reading.passages) {
    assert.ok(h.element('app').innerHTML.includes(passage.image));
    assert.ok(fs.existsSync(passage.image));
  }
});

test('Back consistently follows the parent, and browser history replay does not push', () => {
  const h = harness();
  h.run('renderHome(); vocabularyTopic()');
  h.element('m1').onclick();
  h.element('back-btn').onclick();
  assert.match(h.element('app').innerHTML, /Pick a practice mode/);
  h.element('back-btn').onclick();
  assert.match(h.element('app').innerHTML, /Quest Map/);
  const length = h.historyEntries.length;
  h.context.prior = h.historyEntries[1];
  h.run('restoreScreen({state:prior})');
  assert.match(h.element('app').innerHTML, /Pick a practice mode/);
  assert.equal(h.historyEntries.length, length);
  h.run('spellingListMenu(fixture.spelling.lists.find(l => !l.quiz && !l.sortGame))');
  h.element('spell-type').onclick();
  h.element('back-btn').onclick();
  assert.match(h.element('app').innerHTML, /Listen &amp; Choose|Listen & Choose/);
});

test('navigation stops speech and prevents delayed dialogue autoplay', () => {
  const h = harness(); h.context.window.speechSynthesis = h.context.speechSynthesis;
  h.run('playDialogue(fixture.listening.dialogues[0])');
  const before = h.cancelCount();
  h.run('renderHome()');
  assert.equal(h.timers.size, 0);
  assert.ok(h.cancelCount() > before);
});

test('playing a dialogue queues every line without throwing', () => {
  const h = harness(); h.context.window.speechSynthesis = h.context.speechSynthesis;
  const spoken = [];
  h.context.speechSynthesis.speak = u => spoken.push(u);
  h.context.SpeechSynthesisUtterance = function(text) { this.text = text; };
  h.run('playDialogue(fixture.listening.dialogues[0])');
  h.element('play').onclick();
  const lines = h.context.fixture.listening.dialogues[0].lines;
  assert.equal(spoken.length, lines.length);
  assert.equal(spoken[0].text, `${lines[0].speaker}: ${lines[0].text}`);
  assert.ok(spoken.every(u => u.rate === 0.9));
  [...h.timers.values()].forEach(fn => fn());
  assert.equal(spoken.length, lines.length * 2);
});

test('data requests revalidate browser cache', async () => {
  const h = harness(); let options;
  h.context.fetch = async (url, opts) => { options = opts; return {ok:true, json:async () => ({})}; };
  await h.run("fetchJSON('data/exams.json')");
  assert.equal(options.cache, 'no-cache');
});

test('switching tests commits only the latest full dataset', async () => {
  const h = harness(); const pending = [];
  h.context.fetch = (url) => new Promise(resolve => pending.push({url,resolve}));
  const first = h.run("selectExam('2026-10-quiz1')");
  const second = h.run("selectExam('other')");
  pending.filter(x=>x.url.includes('/other/')).forEach(x=>x.resolve({ok:true,json:async()=>fixture[x.url.split('/').pop().split('.')[0]]}));
  await second;
  pending.filter(x=>!x.url.includes('/other/')).forEach(x=>x.resolve({ok:true,json:async()=>({stale:true})}));
  await first;
  assert.equal(h.run('currentExam.id'), 'other');
  assert.equal(h.run('data.reading.stale'), undefined);
});

test('leaving test loading does not jump back when the request finishes', async () => {
  const h = harness(), pending=[];
  h.context.fetch = url => new Promise(resolve=>pending.push({url,resolve}));
  const load = h.run("selectExam('other')");
  h.run('renderExamPicker()');
  pending.forEach(x=>x.resolve({ok:true,json:async()=>fixture[x.url.split('/').pop().split('.')[0]]}));
  await load;
  assert.match(h.element('app').innerHTML,/Choose a test/);
  assert.equal(h.run('currentExam.id'),'2026-10-quiz1');
});

test('reset is scoped to this test and cancellation changes nothing', () => {
  const h=harness();
  h.run(`progress['2026-10-quiz1:vocab:word']={best:90}; progress['other:vocab:word']={best:80}; missed['2026-10-quiz1:vocab:word']=[{id:'one'}]; game.other={stars:12}; progressScreen();`);
  h.element('reset-btn').onclick();
  assert.equal(h.run("progress['2026-10-quiz1:vocab:word'].best"),90);
  h.context.confirm=()=>true; h.element('reset-btn').onclick();
  assert.equal(h.run("progress['2026-10-quiz1:vocab:word']"),undefined);
  assert.equal(h.run("missed['2026-10-quiz1:vocab:word']"),undefined);
  assert.equal(h.run("progress['other:vocab:word'].best"),80);
  assert.equal(h.run('game.other.stars'),12);
});

test('every Grade 5 anchor chart has a local poster and full-size image link', () => {
  const h = harness();
  h.run('showAnchorCharts()');
  const html = h.element('app').innerHTML;
  const charts = fixture.reading.anchorCharts;
  assert.equal(charts.length, 11);
  for (const chart of charts) {
    assert.ok(chart.image && fs.existsSync(chart.image), chart.name);
    const head = fs.readFileSync(chart.image).subarray(0, 12).toString('latin1');
    assert.match(head, /^\x89PNG|^RIFF.{4}WEBP/s, chart.name + ' is a PNG or WebP image');
    assert.ok(html.includes(`href="${chart.image}"`), chart.name + ' full-size link');
    assert.ok(html.includes(`src="${chart.image}"`), chart.name + ' poster');
  }
});

test('cat and fox badges render saved unlocks and award each badge only once', () => {
  const h = harness();
  h.run('renderHome()');
  let html = h.element('app').innerHTML;
  assert.equal((html.match(/class="badge locked"/g) || []).length, 7);
  const badges = h.run('BADGES');
  for (const badge of badges) {
    assert.ok(fs.existsSync(badge.image), badge.name);
    assert.ok(html.includes(badge.image));
  }
  const reward = h.run("recordGameCompletion('vocab:word', 100, 1, 1)");
  assert.equal(reward.badges.length, 1);
  assert.equal(reward.badges[0].id, 'first_quest');
  h.context.rewardFixture = reward;
  assert.match(h.run('gameRewardHTML(rewardFixture)'), /first_quest.jpg/);
  assert.match(h.run('gameRewardHTML(rewardFixture)'), /Just unlocked!/);
  assert.equal(h.run("recordGameCompletion('vocab:word', 100, 1, 1).badges.length"), 0);
  const savedBefore = h.saved.get('cs-english-exam-game');
  h.run('progressScreen()');
  html = h.element('app').innerHTML;
  assert.equal((html.match(/class="badge earned"/g) || []).length, 1);
  assert.match(html, /1 \/ 7 unlocked/);
  assert.equal(h.saved.get('cs-english-exam-game'), savedBefore);
});

test('reading/listening badges require different complete activities, not replayed or review-only rounds', () => {
  const h = harness();
  for (let i = 0; i < 3; i++) h.run("recordGameCompletion('reading:one', 100, 2, 2)");
  assert.equal(h.run('!!ensureExamGame().badges.reading_detective'), false);
  h.run("recordGameCompletion('reading:two', 100, 1, 1, {reviewOnly:true})");
  assert.equal(h.run('!!ensureExamGame().badges.reading_detective'), false);
  h.run("recordGameCompletion('reading:two', 100, 2, 2); recordGameCompletion('reading:three', 100, 2, 2)");
  assert.equal(h.run('!!ensureExamGame().badges.reading_detective'), true);
  h.run("recordGameCompletion('listen:one', 100, 2, 2); recordGameCompletion('listen:one', 100, 2, 2)");
  assert.equal(h.run('!!ensureExamGame().badges.listening_star'), false);
  h.run("recordGameCompletion('listen:two', 100, 2, 2)");
  assert.equal(h.run('!!ensureExamGame().badges.listening_star'), true);
});

test('a charts-only reading topic cannot create an impossible daily passage mission', () => {
  const h = harness(); h.run('data.reading = {passages:[], anchorCharts:[{name:"Guide"}]}');
  assert.equal(h.run('dailyMissions().some(m => m.topic === "reading")'), false);
});

test('empty activity completion gives no stars, missions, or badges', () => {
  const h = harness(); h.run("recordGameCompletion('spell:empty', NaN, 0, 0)");
  assert.equal(h.run('ensureExamGame().stars'), 0);
  assert.equal(h.run('dailyMissionCount().done'), 0);
});

test('clearing the last missed item then returning Home grants Boss Defeated without another round', () => {
  const h = harness();
  h.run("recordMissed('vocab:word', {id:'one',label:'one'}); clearMissed('vocab:word','one'); renderHome()");
  assert.equal(h.run('!!ensureExamGame().badges.boss_defeated'), true);
});

test('blank reading submission stays editable and cannot complete a mission or award stars', () => {
  const h = harness();
  h.run(`readPassage({id:'demo',title:'Demo',skills:[],body:'Read this.',questions:[{q:'Which?',skill:'evidence',choices:['Yes','No'],answer:0}]})`);
  h.context.document.querySelector = selector => selector.startsWith('.qa-block') ? {querySelectorAll:()=>[]} : null;
  h.context.document.createElement = () => ({style:{}, scrollIntoView(){}});
  h.element('app').insertBefore = () => {};
  h.element('submit-all').onclick();
  assert.equal(h.run('ensureExamGame().stars'), 0);
  assert.equal(h.element('submit-all').disabled, false);
});

test('Quest Map, daily mission, and Boss topic buttons lead to their actual screens and Back returns Home', () => {
  const h = harness();
  for (const topic of ['vocab','spell','grammar','reading','listen']) {
    h.run('renderHome()');
    h.buttons().find(b => b.dataset.topic === topic).onclick();
    assert.equal(h.run('currentScreen.parents.at(-1).title'), 'Home');
    h.element('back-btn').onclick();
    assert.equal(h.run('currentScreen.title'), 'Home');
  }
  h.run('renderHome()');
  const missions = h.run('dailyMissions().map(m => m.topic)');
  for (const topic of missions) {
    h.run('renderHome()');
    h.buttons().find(b => b.dataset.missionTopic === topic).onclick();
    assert.equal(h.run('currentScreen.parents.at(-1).title'), 'Home');
  }
  h.run("recordMissed('vocab:definition',{id:fixture.vocabulary.words[0].word,label:'word'}); bossReview()");
  h.buttons().find(b => b.dataset.bossTopic === 'vocab').onclick();
  assert.equal(h.choices().length, 4, 'a Boss topic starts its missed questions directly');
  h.element('back-btn').onclick();
  assert.equal(h.run('currentScreen.title'), 'Boss Review');
});

test('daily completion survives navigation, resets on a new date, and keeps earned badges', () => {
  const h = harness();
  h.run(`todayString = () => '2026-09-20';
    recordGameCompletion('reading:one', 0, 0, 1);
    recordGameCompletion('spell:one', 50, 1, 2);
    recordGameCompletion('grammar:one', 50, 1, 2); renderHome()`);
  assert.equal(h.run('dailyMissionCount().done'), 3);
  assert.equal(h.run('!!ensureExamGame().badges.daily_hero'), true);
  h.run("todayString = () => '2026-09-21'; renderHome()");
  assert.equal(h.run('dailyMissionCount().done'), 0);
  assert.equal(h.run('!!ensureExamGame().badges.daily_hero'), true);
});

test('grammar and spelling badges respect thresholds; review-only passages do not finish daily missions', () => {
  const h = harness();
  h.run("recordGameCompletion('grammar:test',89,89,100); recordGameCompletion('spell:test',99,99,100)");
  assert.equal(h.run('!!ensureExamGame().badges.grammar_wizard'), false);
  assert.equal(h.run('!!ensureExamGame().badges.spelling_champ'), false);
  h.run("recordGameCompletion('grammar:test',90,90,100); recordGameCompletion('spell:test',100,100,100)");
  assert.equal(h.run('!!ensureExamGame().badges.grammar_wizard'), true);
  assert.equal(h.run('!!ensureExamGame().badges.spelling_champ'), true);
  h.run("recordGameCompletion('reading:one',100,1,1,{reviewOnly:true})");
  assert.equal(h.run('!!ensureTodayGame().topics.reading'), false);
});

test('Boss badge needs previous mistakes and every remaining mistake cleared; saved badges stay exam scoped', () => {
  const h = harness();
  h.run('renderHome()');
  assert.equal(h.run('!!ensureExamGame().badges.boss_defeated'), false);
  h.run("recordMissed('vocab:word',{id:'a'}); recordMissed('grammar:main',{id:'b'}); clearMissed('vocab:word','a'); progressScreen()");
  assert.equal(h.run('!!ensureExamGame().badges.boss_defeated'), false);
  h.run("clearMissed('grammar:main','b'); progressScreen()");
  assert.equal(h.run('!!ensureExamGame().badges.boss_defeated'), true);
  h.run("currentExam = examIndex.exams[1]; renderHome()");
  assert.equal(h.run('Object.keys(ensureExamGame().badges).length'), 0);
  h.run("currentExam = examIndex.exams[0]; renderHome()");
  assert.equal(h.run('!!ensureExamGame().badges.boss_defeated'), true);
});

// Quiz 1 recall regression coverage: exercise real handlers, not a copy of the engine.
function startRecall(h, options = {}) {
  h.context.recallOptions = {
    items: [{id:'thief',label:'thief',answer:'thief',sentence:'The thief ran away.',hint:'Use ie.',explanation:'Put i before e.'}],
    mode:'practice',kind:'spell',missKey:'spell:q1-recall',topicId:'spell:q1-practice:week0',title:'Spelling',...options
  };
  h.run(`quiz1Recall({...recallOptions, parents:[{title:'Spelling',render:spellingTopic}]})`);
}
function answerRecall(h, value) {
  h.element('q1-answer').value=value;
  h.element('q1-form').onsubmit({preventDefault(){}});
}

test('all Quiz 1 words have authored recall material and exact cloze answers', () => {
  assert.equal(fixture.vocabulary.words.length,30);
  for (const w of fixture.vocabulary.words) {
    assert.equal(w.contexts.length,2,w.word);
    for (const q of w.contexts) {
      assert.equal((q.prompt.match(/____/g)||[]).length,1,w.word);
      assert.equal(q.choices.filter(c=>c===q.answer).length,1,w.word);
      assert.equal(new Set(q.choices).size,4,w.word);
      assert.ok(q.explanation && q.answer);
    }
  }
  const lists=fixture.spelling.lists.filter(l=>l.words);
  assert.equal(lists.flatMap(l=>l.words).length,36);
  assert.deepEqual(lists.map(l=>l.week),[1,2,3]);
  for(const l of lists) for(const w of l.words) assert.ok(w.pattern,w.word);
});

test('cloze and word forms use the actual past-tense answer instead of a stem', () => {
  const h=harness();
  h.context.wordFixture={...fixture.vocabulary.words.find(w=>w.word==='photograph'), contexts:[{prompt:'Yesterday, she ____ the birds.',answer:'photographed',choices:['photographed','irrigated','specialized','conceived'],explanation:'Yesterday needs past tense.'}]};
  h.run('data.vocabulary={words:[wordFixture]}; vocabularyTopic()');
  h.element('m3').onclick();
  assert.match(h.element('app').innerHTML,/photographed/);
  // Index 0 is the exact curated answer regardless of randomized display order.
  h.choices().find(b=>b.dataset.idx==='0').onclick();
  assert.match(h.element('fb').innerHTML,/Yesterday needs past tense/);
  assert.equal(h.timers.size,0);
  h.run('vocabularyTopic()');h.element('m6').onclick();
  assert.match(h.element('app').innerHTML,/photographed/);
});

test('week filtering covers vocabulary, spelling lists, and mixed-week phonics questions', () => {
  const h=harness();
  for(const [week,count] of [[1,9],[2,11],[3,10]]) {
    assert.equal(h.run(`quiz1Words(${week}).length`),count);
    assert.equal(h.run(`quiz1Lists(${week}).flatMap(l=>l.words||[]).length`),12);
    assert.equal(h.run(`quiz1Lists(${week}).filter(l=>l.weeks).flatMap(l=>l.items).every(q=>q.week===${week})`),true);
  }
  h.run('vocabularyTopic()');h.element('q1-week').value='2';h.element('q1-week').onchange();
  h.element('q1-learn').onclick();
  assert.match(h.element('app').innerHTML,/auditorium/);
  assert.doesNotMatch(h.element('app').innerHTML,/>chug</);
  h.element('back-btn').onclick();
  assert.match(h.element('app').innerHTML,/value="2" selected/);
});

test('letter alignment distinguishes omitted, extra, replaced and unsafe input', () => {
  const h=harness();
  assert.match(h.run("quiz1LetterFeedback('thif','thief')"),/\+e/);
  assert.match(h.run("quiz1LetterFeedback('thieff','thief')"),/<del>f<\/del>/);
  assert.match(h.run("quiz1LetterFeedback('thxef','thief')"),/x → i/);
  assert.doesNotMatch(h.run("quiz1LetterFeedback('<img>','thief')"),/<img>/);
});

test('incorrect spelling waits for correction and a delayed recheck; first score never inflates', () => {
  const h=harness();h.run('shuffle = a => a');
  const items=['thief','brain','sign','dough'].map(w=>({id:w,label:w,answer:w,sentence:`Say ${w}.`,hint:'Hint',explanation:'Pattern'}));
  startRecall(h,{items});
  answerRecall(h,'theif');
  assert.equal(h.timers.size,0);
  assert.match(h.element('q1-feedback').innerHTML,/thief/);
  h.element('q1-hide').onclick();
  assert.doesNotMatch(h.element('q1-feedback').textContent,/thief/);
  answerRecall(h,'thief');
  assert.equal(h.run("missedCount('spell:q1-recall')"),1,'copying a correction does not clear a mistake');
  h.element('q1-next').onclick();
  for(const w of ['brain','sign','dough']) {answerRecall(h,w);h.element('q1-next').onclick();}
  assert.match(h.element('app').innerHTML,/Recheck/);
  answerRecall(h,'thief');h.element('q1-next').onclick();
  assert.match(h.element('app').innerHTML,/Independent first answers: 3 \/ 4 \(75%\)/);
  assert.match(h.element('app').innerHTML,/Corrections completed: 1/);
  assert.match(h.element('app').innerHTML,/Independent rechecks: 1 \/ 1/);
  assert.equal(h.run("readProgress('spell:q1-practice:week0').best"),75);
  assert.equal(h.run("missedCount('spell:q1-recall')"),0);
});

test('hinted correct answers and their rechecks cannot award a perfect spelling badge', () => {
  const h=harness();startRecall(h);
  h.element('q1-hint').onclick();answerRecall(h,'thief');h.element('q1-next').onclick();
  answerRecall(h,'thief');h.element('q1-next').onclick();
  assert.match(h.element('app').innerHTML,/Independent first answers: 0 \/ 1 \(0%\)/);
  assert.match(h.element('app').innerHTML,/Words with hints: 1/);
  assert.equal(h.run('!!ensureExamGame().badges.spelling_champ'),false);
});

test('mini tests have no hints, no immediate answer reveal, and show results only at the end', () => {
  const h=harness();startRecall(h,{mode:'test',topicId:'spell:q1-test:week0'});
  assert.doesNotMatch(h.element('app').innerHTML,/id="q1-hint"/);
  answerRecall(h,'wrong');
  assert.equal(h.element('q1-feedback').textContent,'Answer saved. Results appear at the end.');
  assert.doesNotMatch(h.element('q1-actions').innerHTML,/Hide answer/);
  h.element('q1-next').onclick();
  assert.match(h.element('app').innerHTML,/wrong → thief/);
  assert.equal(h.run("missedCount('spell:q1-recall')"),1);
});

test('empty and repeated submissions do not score; repeated Next cannot duplicate rewards', () => {
  const h=harness();startRecall(h,{mode:'test'});
  answerRecall(h,'   ');assert.equal(h.element('q1-answer').disabled,false);
  answerRecall(h,'thief');answerRecall(h,'thief');
  const next=h.element('q1-next').onclick;next();
  const stars=h.run('ensureExamGame().stars');next();
  assert.equal(h.run('ensureExamGame().stars'),stars);
  assert.match(h.element('app').innerHTML,/Independent first answers: 1 \/ 1/);
});

test('new practice preserves legacy scores, earned badges and another exam; review is reachable', () => {
  const h=harness();
  h.run(`progress['2026-10-quiz1:spell:m1_w1_short_vowels:type']={best:90}; progress['other:vocab:word']={best:80}; ensureExamGame().badges.first_quest='2026-09-20';`);
  startRecall(h,{mode:'test'});answerRecall(h,'wrong');h.element('q1-next').onclick();
  assert.equal(h.run("progress['2026-10-quiz1:spell:m1_w1_short_vowels:type'].best"),90);
  assert.equal(h.run("progress['other:vocab:word'].best"),80);
  assert.equal(h.run('ensureExamGame().badges.first_quest'),'2026-09-20');
  h.run('spellingTopic({week:2})');assert.match(h.element('app').innerHTML,/Review missed \(1\)/);
  h.element('q1-review').onclick();assert.match(h.element('app').innerHTML,/Spelling · Practice/);
  h.run("currentExam.id='2026-04-midterm'; vocabularyTopic()");assert.doesNotMatch(h.element('app').innerHTML,/q1-week|q1-practice/);
});

test('leaving new recall stops speech and has no timer that can reopen the question', () => {
  const h=harness();h.context.window.speechSynthesis=h.context.speechSynthesis;
  startRecall(h);answerRecall(h,'wrong');
  const before=h.cancelCount();h.run('renderHome()');const home=h.element('app').innerHTML;
  h.flush();assert.equal(h.element('app').innerHTML,home);assert.ok(h.cancelCount()>before);
});

test('week-specific MCQ scores do not overwrite all-week scores or orphan missed items', () => {
  const h=harness();
  h.run(`progress['2026-10-quiz1:vocab:blank']={best:60}; data.vocabulary={words:[fixture.vocabulary.words[0]]}; vocabularyTopic({week:1});`);
  h.element('m3').onclick();
  h.choices().find(b=>b.dataset.idx==='0').onclick();h.element('quiz-next').onclick();
  assert.equal(h.run("readProgress('vocab:blank').best"),60);
  assert.equal(h.run("readProgress('vocab:blank:week1').best"),100);
  h.run("recordMissed('vocab:blank',{id:'chug',label:'chug'}); vocabularyTopic()");
  assert.match(h.element('app').innerHTML,/Review Fill in the Blank \(1\)/);
  h.element('r3').onclick();
  assert.match(h.element('app').innerHTML,/Fill in the Blank/);
});

test('learning cards award nothing and scope reset removes recall data only for this exam', () => {
  const h=harness();h.run(`quiz1Learn('vocab',1,homeTrail())`);
  assert.equal(h.run('ensureExamGame().stars'),0);
  h.run(`progress['2026-10-quiz1:vocab:q1-practice:week1']={best:50}; missed['2026-10-quiz1:vocab:q1-context']=[{id:'chug'}]; progress['other:vocab:q1-practice:week1']={best:80}; progressScreen();`);
  h.context.confirm=()=>true;h.element('reset-btn').onclick();
  assert.equal(h.run("progress['2026-10-quiz1:vocab:q1-practice:week1']"),undefined);
  assert.equal(h.run("missed['2026-10-quiz1:vocab:q1-context']"),undefined);
  assert.equal(h.run("progress['other:vocab:q1-practice:week1'].best"),80);
});

// ---------- Grade 5 Fall Midterm: game.json missions and badges ----------
const midterm = Object.fromEntries(['vocabulary', 'spelling', 'grammar', 'reading', 'listening', 'game'].map(k => [k, JSON.parse(fs.readFileSync(`data/exams/2026-11-midterm/${k}.json`))]));

function midtermHarness(day = '2026-11-02') {
  const h = harness();
  h.context.midterm = midterm;
  h.run(`currentExam = { id: '2026-11-midterm', title: 'Grade 5 2026 Fall Midterm', subtitle: 'Module 2', grade: 5, available: true, game: true }; Object.assign(data, midterm);`);
  h.setDay = d => h.run(`todayString = () => '${d}'`);
  h.setDay(day);
  h.done = (id, pct = 100, opts = '{}') => h.run(`recordGameCompletion('${id}', ${pct}, 1, 1, ${opts})`);
  h.badge = id => h.run(`!!ensureExamGame().badges['${id}']`);
  h.mission = id => h.run(`!!ensureTodayGame().missions['${id}']`);
  return h;
}

test('midterm uses its own 4 missions and 10 badges; other tests keep the default 7', () => {
  const h = midtermHarness();
  h.run('renderHome()');
  const html = h.element('app').innerHTML;
  assert.equal((html.match(/class="badge locked"/g) || []).length, 10);
  assert.match(html, /0 \/ 10 unlocked/);
  assert.equal((html.match(/data-mission-topic=/g) || []).length, 4);
  for (const b of midterm.game.badges) {
    assert.ok(fs.existsSync(b.image), b.id + ' image');
    assert.ok(html.includes(b.image), b.id + ' rendered');
  }
  const q = harness();
  q.run('renderHome()');
  assert.equal((q.element('app').innerHTML.match(/class="badge locked"/g) || []).length, 7);
});

test('the midterm bonus mission alternates between vocabulary and listening by day', () => {
  const h = midtermHarness('2026-11-02');
  const a = h.run('dailyMissions()[3].topic');
  h.setDay('2026-11-03');
  const b = h.run('dailyMissions()[3].topic');
  assert.deepEqual([a, b].sort(), ['listen', 'vocab']);
});

test('midterm missions only count matching full rounds', () => {
  const h = midtermHarness();
  h.done('reading:storm_over_the_kestrel', 50, '{reviewOnly:true}');
  assert.equal(h.mission('read'), false, 'review-only reading');
  h.done('reading:storm_over_the_kestrel', 50);
  assert.equal(h.mission('read'), true);
  h.done('spell:m2_w1_oo_yoo:choose');
  assert.equal(h.mission('spell'), false, 'listen-and-choose is not the dictation format');
  h.done('spell:m2_w1_oo_yoo:type', 40);
  assert.equal(h.mission('spell'), true);
  h.done('grammar:l4-be-review', 100);
  assert.equal(h.mission('grammar'), false, 'Lesson 4 review is not Lessons 6-8');
  h.done('grammar:mng-l7-book', 60);
  assert.equal(h.mission('grammar'), false, 'below 70%');
  h.done('grammar:mng-l7-book', 80);
  assert.equal(h.mission('grammar'), true);
  const bonus = h.run('dailyMissions()[3]');
  assert.equal(h.badge('garden_key'), false);
  const reward = h.done(bonus.topic === 'vocab' ? 'vocab:definition' : 'listen:the_forgotten_line', 30);
  assert.equal(h.mission(bonus.id), true);
  assert.equal(h.run('JSON.stringify(dailyMissionCount())'), '{"done":4,"total":4}');
  assert.ok(reward.badges.some(b => b.id === 'garden_key'));
});

test('each midterm badge unlocks exactly at its rule and only once', () => {
  const h = midtermHarness();
  // Sky Launch: first full round of anything.
  assert.equal(h.done('vocab:definition', 50).badges.map(b => b.id).join(), 'sky_launch');
  assert.equal(h.done('vocab:definition', 50).badges.length, 0);
  // Word Collector: 3 different vocabulary modes at 90%+, review rounds excluded.
  h.done('vocab:definition', 95); h.done('vocab:word', 90); h.done('vocab:blank', 100, '{reviewOnly:true}');
  assert.equal(h.badge('word_collector'), false);
  h.done('vocab:blank', 92);
  assert.equal(h.badge('word_collector'), true);
  // Sound Sorter: 100% on a sort game or phonics quiz.
  h.done('spell:m2_w2_ou_aw_oi_sort', 90);
  assert.equal(h.badge('sound_sorter'), false);
  h.done('spell:m2_find_vowel_sound', 100);
  assert.equal(h.badge('sound_sorter'), true);
  // Dictation Ace: 100% typed dictation, not listen-and-choose.
  h.done('spell:m2_w3_r_controlled:choose', 100);
  assert.equal(h.badge('dictation_ace'), false);
  h.done('spell:m2_w3_r_controlled:type', 100);
  assert.equal(h.badge('dictation_ace'), true);
  // Time Traveler: 90%+ on a Lesson 6, 7 and 8 set.
  h.done('grammar:l6-present-continuous', 90); h.done('grammar:mng-l7-book', 95); h.done('grammar:l8-past-irregular', 85);
  assert.equal(h.badge('time_traveler'), false);
  h.done('grammar:mng-l8-book', 100);
  assert.equal(h.badge('time_traveler'), true);
  // Story Navigator: 15 passages. Watchful Listener: every dialogue.
  const passages = midterm.reading.passages.map(p => p.id);
  assert.ok(passages.length > 15);
  passages.slice(0, 14).forEach(id => h.done('reading:' + id, 60));
  h.done('reading:' + passages[14], 60, '{reviewOnly:true}');
  assert.equal(h.badge('story_navigator'), false);
  h.done('reading:' + passages[14], 60);
  assert.equal(h.badge('story_navigator'), true);
  const dialogues = midterm.listening.dialogues.map(d => d.id);
  dialogues.slice(0, -1).forEach(id => h.done('listen:' + id, 60));
  assert.equal(h.badge('watchful_listener'), false);
  h.done('listen:' + dialogues.at(-1), 60);
  assert.equal(h.badge('watchful_listener'), true);
  // Storm Tamer: had a missed question, then cleared every one.
  assert.equal(h.badge('storm_tamer'), false);
  h.run("recordMissed('grammar:tense-mix', {id:'tm-01', label:'tm-01', title:'Tense Mix'})");
  assert.equal(h.run("unlockBadges('status', NaN).length"), 0);
  h.run("clearMissed('grammar:tense-mix', 'tm-01')");
  assert.equal(h.run("unlockBadges('status', NaN).map(b => b.id).join()"), 'storm_tamer');
});

test('Spring in Bloom needs all missions finished on 3 different days', () => {
  const h = midtermHarness();
  const finishDay = () => {
    h.done('reading:three_poems', 70); h.done('spell:m2_w2_aw_pattern_sort', 70); h.done('grammar:tense-mix', 75);
    h.done(h.run('dailyMissions()[3].topic') === 'vocab' ? 'vocab:word' : 'listen:the_airship_exhibit', 70);
  };
  for (const [i, day] of ['2026-11-01', '2026-11-02', '2026-11-03'].entries()) {
    h.setDay(day);
    assert.equal(h.badge('spring_bloom'), false, 'before day ' + (i + 1));
    finishDay();
    assert.equal(h.badge('garden_key'), true);
  }
  assert.equal(h.badge('spring_bloom'), true);
  assert.equal(h.run('Object.keys(ensureExamGame().missionDays).length'), 3);
});

test('midterm vocabulary shows the review-packet worksheets and records misses per set', () => {
  const h = midtermHarness();
  h.run('vocabularyTopic()');
  const sets = midterm.vocabulary.practiceSets;
  assert.equal(h.buttons().filter(b => 'vocabSet' in b.dataset).length, sets.length);
  for (const set of sets) for (const it of set.items) {
    assert.equal(new Set(it.choices).size, it.choices.length, it.q);
    assert.ok(it.answer >= 0 && it.answer < it.choices.length, it.q);
  }
  h.buttons().find(b => b.dataset.vocabSet === '0').onclick();
  assert.equal(h.choices().length, 4);
  const answer = h.run('currentScreen.title') === sets[0].title;
  assert.ok(answer);
  const html = h.element('app').innerHTML;
  const item = sets[0].items.find(it => html.includes(it.q));
  const wrong = h.choices().find(b => html.includes(`data-idx="${b.dataset.idx}"`) && +b.dataset.idx !== item.answer);
  wrong.onclick();
  assert.equal(h.run(`missedItems('vocab:set:${sets[0].id}').length`), 1);
  h.run('vocabularyTopic()');
  assert.ok(h.buttons().some(b => b.dataset.vocabSetReview === '0'));
});

test('midterm review-packet spelling and reading sets are valid', () => {
  const lists = midterm.spelling.lists.filter(l => l.id.startsWith('m2_packet_'));
  assert.deepEqual(lists.map(l => l.items.length), [34, 35]);
  const notes = midterm.reading.passages.find(p => p.id === 'rp_drama_figurative_notes');
  for (const q of notes.questions) assert.ok(midterm.reading.skills[q.skill], q.q);
  for (const set of [...lists, ...midterm.vocabulary.practiceSets, notes]) {
    assert.ok(set.image && fs.existsSync(set.image), set.id + ' image');
    assert.ok(set.imageAlt, set.id + ' alt');
  }
  const h = midtermHarness();
  h.run(`phonicsQuiz(data.spelling.lists.find(l => l.id === 'm2_packet_circle_spelling'))`);
  assert.match(h.element('app').innerHTML, /class="set-banner" src="assets\/2026-11-midterm\/packet\/circle-spelling\.webp"/);
});

test('quiz shows question count and tally; ending early keeps the record but saves no best score', () => {
  const h = harness();
  h.run(`runQuiz('vocab:word', 'Practice', [{word:'one'},{word:'two'},{word:'three'}], w => ({prompt:'Pick for '+w.word, choices:['yes','no'], answer:0}), {progressId:'vocab:word'});`);
  assert.match(h.element('app').innerHTML, /Question <b>1<\/b> of 3/);
  assert.doesNotMatch(h.element('app').innerHTML, /quiz-end/);
  h.choices().find(b => b.dataset.idx === '1').onclick();
  assert.equal(h.element('tally-bad').textContent, 1);
  h.element('quiz-next').onclick();
  assert.match(h.element('app').innerHTML, /Question <b>2<\/b> of 3/);
  h.element('quiz-end').onclick();
  const html = h.element('app').innerHTML;
  assert.match(html, /Round ended/);
  assert.match(html, /1 of 3 answered/);
  assert.match(html, /Answer record \(1\)/);
  assert.match(html, /you said: <s>no<\/s>/);
  assert.equal(h.run(`readProgress('vocab:word')`), null);
});

test('a full round saves right/wrong counts that the vocabulary menu shows', () => {
  const h = harness();
  h.run(`runQuiz('vocab:word', 'Practice', [{word:'one'},{word:'two'}], w => ({prompt:w.word, choices:['yes','no'], answer:0}), {progressId:'vocab:word'});`);
  h.choices().find(b => b.dataset.idx === '0').onclick(); h.flush();
  h.choices().find(b => b.dataset.idx === '1').onclick(); h.element('quiz-next').onclick();
  const p = h.run(`readProgress('vocab:word')`);
  assert.equal(p.lastCorrect, 1); assert.equal(p.lastTotal, 2); assert.equal(p.best, 50);
  assert.match(h.element('app').innerHTML, /Answer record \(2\)/);
  h.element('finish-missed').onclick();
  assert.match(h.element('app').innerHTML, /Question <b>1<\/b> of 1/);
  h.choices().find(b => b.dataset.idx === '0').onclick(); h.flush();
  assert.equal(h.run(`readProgress('vocab:word')`).best, 50, 'redo-wrong round does not raise best');
  h.run(`vocabularyTopic()`);
  assert.match(h.element('app').innerHTML, /Last 1\/2 right · Best 50%/);
});

test('midterm Module 1 review sets cover all 30 Quiz 1 words, twice each', () => {
  const sets = midterm.vocabulary.practiceSets.filter(s => s.id.startsWith('m1_review_week'));
  assert.deepEqual(sets.map(s => s.items.length), [18, 22, 20]);
  const words = fixture.vocabulary.words.map(w => w.word);
  const answers = sets.flatMap(s => s.items.map(it => it.choices[it.answer]));
  for (const w of words) assert.ok(answers.filter(a => a.toLowerCase().startsWith(w.slice(0, 4))).length >= 2, w);
  for (const s of sets) for (const it of s.items) {
    assert.equal(it.choices.length, 4); assert.ok(it.answer >= 0 && it.answer < 4, it.q);
  }
  const h = midtermHarness();
  h.run(`vocabularyTopic()`);
  assert.match(h.element('app').innerHTML, /Module 1 Review — Week 2/);
});

test('reading submissions log first tries by skill; the report judges skills and saves short-answer ratings', () => {
  const h = midtermHarness();
  const passage = `{id:'demo',title:'Demo',skills:[],body:'Read.',questions:[
    {q:'Q1?',skill:'theme',choices:['A','B'],answer:0},
    {q:'Q2?',skill:'theme',choices:['A','B'],answer:0},
    {q:'Why?',skill:'evidence',type:'short',sampleAnswer:'Because of the rain.'}]}`;
  const submit = picks => {
    h.run(`readPassage(${passage})`);
    h.context.document.querySelector = sel => {
      if (sel.startsWith('.qa-block')) return { querySelectorAll: () => [] };
      const m = sel.match(/input\[name="q(\d)"\]:checked/);
      if (m) return { value: String(picks[+m[1]]) };
      if (sel.startsWith('textarea')) return { value: 'It rained <b>hard</b>.', disabled: false };
      return null;
    };
    h.context.document.createElement = () => ({ style: {}, scrollIntoView() {} });
    h.element('app').insertBefore = () => {};
    h.element('submit-all').disabled = false;
    h.element('submit-all').onclick();
  };
  submit([0, 1]);
  submit([0, 0]);
  const log = h.run('examReadingLog()');
  assert.equal(JSON.stringify(log.attempts.map(a => a.first)), '[true,false]');
  assert.equal(JSON.stringify(log.attempts[0].answers.map(a => a.ok)), '[true,false,null]');
  h.run('readingReport()');
  let html = h.element('app').innerHTML;
  assert.match(html, /first-try correct \(1\/2\)/);
  assert.match(html, /Too few yet/);
  assert.match(html, /all tries incl\. retries: 75%/);
  assert.match(html, /It rained &lt;b&gt;hard&lt;\/b&gt;\./, 'short answers are escaped');
  assert.match(html, /1 to rate/);
  h.buttons().find(b => b.dataset.rate === '0' && b.dataset.score === '2').onclick();
  assert.equal(h.run(`examReadingLog().ratings['demo::Why?']`), 2);
  html = h.element('app').innerHTML;
  assert.match(html, /<b>2\.0<\/b>/);
  h.run('readingTopic()');
  assert.doesNotMatch(h.element('app').innerHTML, /First try/, 'demo is not in the midterm bank');
});

test('reading skill levels follow the 80/60 thresholds and need 8 first tries', () => {
  const h = harness();
  assert.equal(h.run('readingSkillLevel(0, 0).label'), 'Not tried');
  assert.equal(h.run('readingSkillLevel(7, 100).label'), 'Too few yet');
  assert.equal(h.run('readingSkillLevel(8, 80).label'), 'Strong');
  assert.equal(h.run('readingSkillLevel(10, 60).label'), 'Needs practice');
  assert.equal(h.run('readingSkillLevel(10, 59).label'), 'Focus here');
});

test('midterm Main Idea has enough multiple-choice questions for the Reading Report to judge it', () => {
  const qs = midterm.reading.passages.flatMap(p => p.questions.filter(q => q.skill === 'main_idea' && q.choices).map(q => ({ p, q })));
  assert.ok(qs.length >= 16, `only ${qs.length}`);
  for (const { p, q } of qs) {
    assert.ok(p.skills.includes('main_idea'), p.id + ' tags main_idea');
    assert.equal(new Set(q.choices).size, q.choices.length, q.q);
  }
});

test('Main Idea anchor chart exists with a poster, and the report link opens that chart', () => {
  const chart = midterm.reading.anchorCharts.find(c => c.skill === 'main_idea');
  assert.ok(chart && fs.existsSync(chart.image) && chart.ex.length === 5 && chart.check);
  const h = midtermHarness();
  h.run(`showAnchorCharts('main_idea')`);
  const html = h.element('app').innerHTML;
  assert.equal((html.match(/<details class="anchor-chart" open>/g) || []).length, 1);
  assert.match(html, /<details class="anchor-chart" open>\s*<summary>Main \(Central\) Idea/);
});

function speechHarness() {
  const h = midtermHarness();
  const spoken = [];
  h.context.window.speechSynthesis = true;
  h.context.speechSynthesis = { cancel() {}, getVoices() { return []; }, speak(u) { spoken.push(u); } };
  h.context.SpeechSynthesisUtterance = function (text) { this.text = text; };
  h.spoken = spoken;
  return h;
}

test('vocabulary reads the chosen answer aloud and waits for it before the next question', () => {
  const h = speechHarness();
  h.run(`runQuiz('vocab:word', 'Practice', [{word:'one'},{word:'two'}], w => ({prompt:w.word, choices:['<b>yes</b>','no'], answer:0}), {speakChoice:true});`);
  assert.match(h.element('app').innerHTML, /Read my answer: On/);
  h.choices().find(b => b.dataset.idx === '0').onclick();
  assert.equal(h.spoken.at(-1).text, 'yes');
  assert.match(h.element('app').innerHTML, /Question <b>1<\/b>/, 'still on question 1 while speaking');
  h.spoken.at(-1).onend();
  h.flush();
  assert.match(h.element('app').innerHTML, /Question <b>2<\/b>/);
});

test('speech ending after leaving the quiz cannot change the screen; the toggle turns speech off', () => {
  const h = speechHarness();
  h.run(`runQuiz('vocab:word', 'Practice', [{word:'one'},{word:'two'}], w => ({prompt:w.word, choices:['yes','no'], answer:0}), {speakChoice:true});`);
  h.choices().find(b => b.dataset.idx === '0').onclick();
  h.run('renderHome()');
  const home = h.element('app').innerHTML;
  h.spoken.at(-1).onend();
  h.flush();
  assert.equal(h.element('app').innerHTML, home);

  h.run(`runQuiz('vocab:word', 'Practice', [{word:'one'},{word:'two'}], w => ({prompt:w.word, choices:['yes','no'], answer:0}), {speakChoice:true});`);
  h.element('speak-toggle').onclick();
  assert.equal(h.saved.get('cs-english-exam-speak-choice'), 'off');
  const count = h.spoken.length;
  h.choices().find(b => b.dataset.idx === '0').onclick();
  assert.equal(h.spoken.length, count);
  h.flush();
  assert.match(h.element('app').innerHTML, /Question <b>2<\/b>/);
});

test('vocabulary modes turn on speech; other topics do not; reading speaks a picked option', () => {
  const h = speechHarness();
  h.run('vocabularyTopic()');
  h.element('m1').onclick();
  assert.match(h.element('app').innerHTML, /speak-toggle/);
  h.run(`runQuiz('grammar', 'Grammar', [{q:'a'}], it => ({prompt:'a', choices:['x','y'], answer:0}))`);
  assert.doesNotMatch(h.element('app').innerHTML, /speak-toggle/);

  const inputs = [];
  h.context.document.querySelectorAll = sel => sel === '.qa-choice input' ? inputs : [];
  h.run(`readPassage({id:'demo',title:'Demo',skills:[],body:'Read.',questions:[{q:'Which?',skill:'evidence',choices:['The <i>first</i> one','Two'],answer:0}]})`);
  assert.match(h.element('app').innerHTML, /speak-toggle/);
  const input = { name: 'q0', value: '0', checked: true, closest: () => ({ querySelector: () => ({ innerHTML: 'The <i>first</i> one' }) }) };
  inputs.push(input);
  h.run(`readPassage({id:'demo',title:'Demo',skills:[],body:'Read.',questions:[{q:'Which?',skill:'evidence',choices:['The <i>first</i> one','Two'],answer:0}]})`);
  input.onchange();
  assert.equal(h.spoken.at(-1).text, 'The first one');
});

test('midterm vocabulary never offers a second correct answer as a distractor (avoid lists)', () => {
  const h = midtermHarness();
  const pairs = [
    [/OPPOSITE<\/b> of <b>delirious/, ['sensible', 'logical', 'reasonable', 'fair']],
    [/SAME<\/b> as <b>reasonable/, ['rational', 'lucid', 'clear-headed']],
  ];
  const blankPairs = { attempt: 'hesitate', hesitate: 'attempt', restrain: 'seize', seize: 'restrain', ditty: 'refrain', refrain: 'ditty', reasonable: 'favorable', favorable: 'reasonable' };
  const answerOf = {};
  for (const w of midterm.vocabulary.words) for (const s of [w.example, ...(w.examples || [])]) answerOf[s.replace(new RegExp(`\\b${w.word}\\w*`, 'i'), '____')] = w.word;
  for (let round = 0; round < 15; round++) {
    for (const mode of ['m3', 'm4', 'm5']) {
      h.run('vocabularyTopic()');
      h.element(mode).onclick();
      for (let q = 0; q < 30; q++) {
        const html = h.element('app').innerHTML;
        const m = html.match(/<div class="question">([\s\S]*?)<\/div>/);
        if (!m) break;
        const choices = [...html.matchAll(/<button data-idx="\d+">([^<]*)<\/button>/g)].map(x => x[1].toLowerCase());
        for (const [re, bad] of pairs) if (re.test(m[1])) for (const b of bad) assert.ok(!choices.includes(b), `${m[1]} offers ${b}`);
        const target = answerOf[m[1]];
        if (target && blankPairs[target]) assert.ok(!choices.includes(blankPairs[target]), `${m[1]} offers ${blankPairs[target]}`);
        h.choices()[0].onclick();
        if (h.element('app').innerHTML.includes('id="quiz-next"')) h.element('quiz-next').onclick(); else h.flush();
      }
    }
  }
});

test('midterm Word Forms sentences keep the time clues that make one form correct', () => {
  const all = midterm.vocabulary.words.flatMap(w => [w.example, ...(w.examples || [])]);
  for (const s of ['Every night, the lighthouse projects a bright beam across the dark sea and guides the ships home.',
                   'Yesterday, the robin\'s song awakened Mary early in the morning.',
                   'My little brother scrawls his name on every drawing he makes.',
                   'Both fastenings on my backpack broke, so my books fell out.'])
    assert.ok(all.includes(s), s);
  assert.deepEqual([...midterm.vocabulary.words.find(w => w.word === 'porthole').synonyms], ['window']);
});

test('midterm reading: the correct choice is not usually the longest (no length giveaway)', () => {
  let total = 0, longest = 0;
  for (const p of midterm.reading.passages) for (const q of p.questions) {
    if (!q.choices || q.choices.length < 3) continue;
    const L = q.choices.map(c => c.length), max = Math.max(...L);
    total++;
    if (L[q.answer] === max && L.filter(l => l === max).length === 1) longest++;
  }
  assert.ok(longest / total <= 0.35, `${longest}/${total} correct answers are the longest choice`);
});

// ---------- Grade 5 Fall Quiz 2 (Module 3) ----------
const quiz2 = Object.fromEntries(['vocabulary', 'spelling', 'grammar', 'reading', 'listening', 'game'].map(k => [k, JSON.parse(fs.readFileSync(`data/exams/2026-12-quiz2/${k}.json`))]));

test('FoxLand offers two six-question missions only on tests with a FoxLand home, plus complete practice', () => {
  const h = quiz2Harness(); h.run('renderHome()');
  assert.match(h.element('app').innerHTML, /Small missions/);
  assert.equal(h.buttons().filter(b => b.dataset.foxQuest).length, 2);
  assert.match(h.element('app').innerHTML, /Full practice & daily missions/);
  assert.match(h.element('app').innerHTML, /data-fox-topic="reading"/);
  for (const id of ['signals', 'rescue']) {
    h.run(`startFoxlandQuest('${id}')`);
    assert.match(h.element('app').innerHTML, /of 6/);
    h.element('back-btn').onclick();
    assert.match(h.element('app').innerHTML, /Small missions/);
  }
  const m = midtermHarness(); m.run('renderHome()');
  assert.doesNotMatch(m.element('app').innerHTML, /Small missions/);
  assert.match(m.element('app').innerHTML, /Quest Map/);
});

test('a finished FoxLand mission earns stars once without replacing full scores or finishing daily missions', () => {
  const h = quiz2Harness();
  h.run("shuffle = a => a; writeProgress('vocab:word', 55); startFoxlandQuest('signals')");
  for (let i = 0; i < 6; i++) {
    const choice = h.choices().find(b => b.dataset.idx === '0');
    choice.onclick(); choice.onclick(); h.flush();
  }
  assert.match(h.element('app').innerHTML, /Crew safely home/);
  assert.equal(h.run('ensureExamGame().stars'), 10);
  assert.equal(h.run('foxlandState().rounds.length'), 1);
  assert.equal(h.run("readProgress('vocab:word').best"), 55);
  assert.equal(h.run('Object.keys(ensureExamGame().scores).length'), 0);
  assert.equal(h.run('dailyMissionCount().done'), 0);
  h.flush();
  assert.equal(h.run('ensureExamGame().stars'), 10);
  h.element('fox-return').onclick();
  assert.match(h.element('app').innerHTML, /1 completed today/);
  assert.equal(h.run("foxlandQuests().find(q => q.id==='signals').mode"), 'blank');
});

test('ending a FoxLand mission early saves mistakes but gives no stars or completed mission', () => {
  const h = quiz2Harness(); h.run("shuffle = a => a; startFoxlandQuest('signals')");
  h.choices().find(b => b.dataset.idx === '1').onclick();
  h.element('quiz-next').onclick(); h.element('quiz-end').onclick();
  assert.match(h.element('app').innerHTML, /Round ended/);
  assert.equal(h.run('ensureExamGame().stars'), 0);
  assert.equal(h.run('foxlandState().rounds.length'), 0);
  assert.equal(h.run("missedItems('vocab:word').length"), 1);
  h.run('vocabularyTopic()');
  assert.match(h.element('app').innerHTML, /Review Definition → Word \(1\)/);
});

test('base decorations unlock with lifetime stars, save the selection, and cannot spend stars', () => {
  const h = quiz2Harness(); h.run('renderHome()');
  const locked = h.buttons().find(b => b.dataset.foxDecor === 'rocket');
  assert.match(locked.attrs, /disabled/);
  locked.onclick();
  assert.equal(h.run('foxlandState().decor'), 'flag');
  h.run('ensureExamGame().stars = 20; renderHome()');
  h.buttons().find(b => b.dataset.foxDecor === 'treehouse').onclick();
  assert.equal(h.run('foxlandState().decor'), 'treehouse');
  assert.equal(h.run('ensureExamGame().stars'), 20);
  const stored = JSON.parse(h.saved.get('cs-english-exam-game'));
  assert.equal(stored['2026-12-quiz2'].foxland.decor, 'treehouse');
  assert.match(h.element('app').innerHTML, /Treetop hideout/);
});

test('FoxLand grammar rotates units and keeps its scores out of full-set badges', () => {
  const h = quiz2Harness(); h.run("shuffle = a => a; startFoxlandQuest('rescue')");
  const set = quiz2.grammar.practiceSets.find(s => s.id === 'mng-l7-book');
  for (const q of set.items.slice(0, 6)) {
    h.choices().find(b => +b.dataset.idx === q.answer).onclick(); h.flush();
  }
  assert.equal(h.run('foxlandState().rounds.length'), 1);
  assert.equal(h.run('Object.keys(progress).length'), 0);
  assert.equal(h.run('Object.keys(ensureExamGame().badges).length'), 0);
  assert.equal(h.run("foxlandQuests().find(q => q.id==='rescue').setId"), 'mng-l8-book');
});

test('offline preview loads the real app, art, and exam without any server request', async () => {
  const os = require('node:os'), path = require('node:path');
  const { execFileSync } = require('node:child_process');
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'foxland-preview-'));
  try {
    const file = path.join(folder, 'preview.html');
    execFileSync(process.execPath, ['scripts/create-foxland-preview.cjs', file]);
    const html = fs.readFileSync(file, 'utf8');
    assert.doesNotMatch(html, /(?:src|href)="(?:assets\/|app\.js|styles\.css)/);
    assert.match(html, /data:image\/webp;base64,/);
    assert.match(html, /data:font\/woff2;base64,/);
    const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)];
    const h = harness(scripts.at(-1)[1]);
    await h.run('loadAll()');
    assert.equal(h.run('currentExam.id'), '2026-12-quiz2');
    assert.match(h.element('app').innerHTML, /Small missions/);
    assert.match(h.element('app').innerHTML, /data:image\/webp;base64,/);
    assert.ok(h.saved.has('cs-english-exam-preview-current-exam'));
    assert.ok(!h.saved.has('cs-english-exam-current-exam'));
    h.run("shuffle = a => a; startFoxlandQuest('signals')");
    for (let i = 0; i < 6; i++) {
      h.choices().find(b => b.dataset.idx === '0').onclick(); h.flush();
    }
    assert.match(h.element('app').innerHTML, /Crew safely home/);
    assert.equal(h.run('ensureExamGame().stars'), 10);
    h.element('fox-return').onclick();
    h.element('foxbot-start').onclick();
    finishFoxbot(h);
    h.element('fox-interactive-home').onclick();
    foxClick(h, 'foxRoute', 'radio');
    h.element('fox-detective-start').onclick();
    foxClick(h, 'foxCase', 'plates');
    foxClick(h, 'foxChoice', 1); h.element('fox-interactive-next').onclick();
    const evidenceIndex = h.run(`foxlandEvidenceParagraphs(data.reading.passages[0]).flatMap(p=>p.sentences||[]).indexOf(foxlandContent().detective[0].evidence)`);
    foxClick(h, 'foxEvidence', evidenceIndex); h.element('fox-interactive-next').onclick();
    h.element('fox-interactive-home').onclick();
    assert.match(h.element('app').innerHTML, /3\/3 panels unlocked/);
    assert.match(h.element('app').innerHTML, /Three brave taste testers/);
  } finally { fs.rmSync(folder, { recursive: true, force: true }); }
});

function quiz2Harness(day = '2026-12-07') {
  const h = harness();
  h.context.quiz2 = quiz2;
  h.run(`currentExam = { id: '2026-12-quiz2', title: 'Grade 5 2026 Fall Quiz 2', subtitle: 'Module 3', grade: 5, available: true, game: true }; Object.assign(data, quiz2); todayString = () => '${day}';`);
  return h;
}

function foxClick(h, key, value) {
  const button = h.buttons().find(b => b.dataset[key] === String(value));
  assert.ok(button, `missing ${key}=${value}`);
  button.onclick();
}

function finishFoxbot(h) {
  for (let guard = 0; guard < 20; guard++) {
    const html = h.element('app').innerHTML;
    const message = html.match(/MESSAGE (\d+) OF/);
    if (!message) return;
    const index = +message[1] - 1;
    const id = h.run(`foxlandState().interactive.at(-1).answers[${index}].id`);
    const q = quiz2.game.foxland.foxbot.find(q => q.id === id);
    if (html.includes('Can FoxBot send')) foxClick(h, 'foxChoice', q.errorIndex === null ? 'good' : 'fix');
    else if (html.includes('Tap the word')) foxClick(h, 'foxToken', q.errorIndex);
    else if (html.includes('Choose the replacement')) foxClick(h, 'foxChoice', q.answer);
    else assert.fail('Unknown FoxBot step');
    h.element('fox-interactive-next').onclick();
  }
  assert.fail('FoxBot did not finish');
}

test('FoxBot mixes correct messages with repairs and rewards one complete mission without full-set scores', () => {
  const h = quiz2Harness(); h.run('shuffle = a => a; renderHome()');
  h.element('foxbot-start').onclick();
  const ids = h.run('foxlandState().interactive.at(-1).answers.map(a=>a.id)');
  assert.equal(ids.length, 6);
  assert.equal(ids.filter(id => quiz2.game.foxland.foxbot.find(q => q.id === id).errorIndex === null).length, 2);
  finishFoxbot(h);
  assert.match(h.element('app').innerHTML, /FoxBot is ready for action/);
  assert.equal(h.run('foxlandState().interactive.at(-1).score.correct'), 14);
  assert.equal(h.run('foxlandState().interactive.at(-1).score.total'), 14);
  assert.equal(h.run('ensureExamGame().stars'), 10);
  assert.equal(h.run('foxlandState().rounds.length'), 1);
  assert.equal(h.run('Object.keys(progress).length'), 0);
  assert.equal(h.run('dailyMissionCount().done'), 0);
  assert.equal(h.run('Object.keys(ensureExamGame().scores).length'), 0);
  h.element('fox-interactive-next').onclick();
  assert.equal(h.run('ensureExamGame().stars'), 10);
  h.element('fox-interactive-home').onclick();
  assert.match(h.element('app').innerHTML, /1\/3 panels unlocked/);
});

test('FoxBot keeps wrong first checks, later corrections, and hinted repairs separate', () => {
  const h = quiz2Harness(); h.run("shuffle = a => a; foxlandInteractive('foxbot')");
  foxClick(h, 'foxChoice', 'good');
  assert.match(h.element('app').innerHTML, /That needs another look/);
  assert.equal(h.run('foxlandState().interactive.at(-1).answers[0].first.judge.ok'), false);
  assert.equal(h.timers.size, 0);
  h.element('fox-interactive-hint').onclick();
  h.element('fox-interactive-retry').onclick();
  foxClick(h, 'foxChoice', 'fix'); h.element('fox-interactive-next').onclick();
  foxClick(h, 'foxToken', 0); h.element('fox-interactive-retry').onclick();
  foxClick(h, 'foxToken', 4); h.element('fox-interactive-next').onclick();
  h.element('fox-interactive-hint').onclick(); foxClick(h, 'foxChoice', 2);
  h.element('fox-interactive-next').onclick();
  h.element('fox-interactive-end').onclick();
  const result = h.run('foxlandState().interactive.at(-1)');
  assert.equal(result.score.correct, 0);
  assert.equal(result.score.total, 3);
  assert.equal(result.score.hints, 2);
  assert.equal(result.score.corrected, 2);
  assert.equal(result.answers[0].first.judge.hinted, false, 'a later hint cannot rewrite the first choice');
  assert.equal(result.answers[0].first.repair.ok, true);
  assert.equal(result.answers[0].first.repair.hinted, true);
  assert.equal(h.run('ensureExamGame().stars'), 0);
  assert.equal(h.run('foxlandState().rounds.length'), 0);
  assert.equal(JSON.parse(h.saved.get('cs-english-exam-game'))['2026-12-quiz2'].foxland.interactive.at(-1).score.corrected, 2);
});

test('leaving an interactive mission disables stale actions and grants no rewards', () => {
  const h = quiz2Harness(); h.run("shuffle = a => a; foxlandInteractive('foxbot')");
  const stale = h.buttons().find(b => b.dataset.foxChoice === 'fix').onclick;
  h.element('home-btn').onclick(); const home = h.element('app').innerHTML;
  stale(); h.flush();
  assert.equal(h.element('app').innerHTML, home);
  assert.equal(h.run('Object.keys(foxlandState().interactive.at(-1).answers[0].first).length'), 0);
  assert.equal(h.run('ensureExamGame().stars'), 0);
});

test('Evidence Detective presents the whole article, then requires a supporting sentence before rewarding it', () => {
  const h = quiz2Harness(); h.run('shuffle = a => a; renderHome()');
  h.element('fox-detective-start').onclick();
  assert.equal(h.buttons().filter(b => 'foxCase' in b.dataset).length, 3);
  foxClick(h, 'foxCase', 'plates');
  assert.match(h.element('app').innerHTML, /richest farming soil on Earth/);
  assert.equal(h.buttons().filter(b => 'foxEvidence' in b.dataset).length, 0);
  foxClick(h, 'foxChoice', 1); h.element('fox-interactive-next').onclick();
  assert.ok(h.buttons().filter(b => 'foxEvidence' in b.dataset).length > 30);
  assert.equal(h.run('ensureExamGame().stars'), 0);
  const c = quiz2.game.foxland.detective[0];
  h.context.caseData = c;
  const sentences = h.run('foxlandEvidenceParagraphs(data.reading.passages.find(p=>p.id===caseData.passageId)).flatMap(p=>p.sentences||[])');
  foxClick(h, 'foxEvidence', sentences.indexOf(c.evidence));
  h.element('fox-interactive-next').onclick();
  assert.match(h.element('app').innerHTML, /Case closed/);
  assert.equal(h.run('foxlandState().interactive.at(-1).score.correct'), 2);
  assert.equal(h.run('ensureExamGame().stars'), 10);
  assert.equal(h.run('examReadingLog().attempts.length'), 0, 'guided work does not inflate the reading report');
  assert.equal(h.run("readProgress('reading:q2_mountains_of_fire')"), null);
});

test('wrong evidence waits for a correction and hinted evidence cannot become an independent first success', () => {
  const h = quiz2Harness(); h.run("foxlandInteractive('detective','plates')");
  foxClick(h, 'foxChoice', 1); h.element('fox-interactive-next').onclick();
  h.element('fox-interactive-hint').onclick();
  foxClick(h, 'foxEvidence', 0);
  assert.match(h.element('app').innerHTML, /That needs another look/);
  h.element('fox-interactive-retry').onclick();
  h.context.caseData = quiz2.game.foxland.detective[0];
  const correct = h.run('foxlandEvidenceParagraphs(data.reading.passages.find(p=>p.id===caseData.passageId)).flatMap(p=>p.sentences||[]).indexOf(caseData.evidence)');
  foxClick(h, 'foxEvidence', correct); h.element('fox-interactive-next').onclick();
  const result = h.run('foxlandState().interactive.at(-1)');
  assert.equal(result.score.correct, 1);
  assert.equal(result.score.total, 2);
  assert.equal(result.score.hints, 1);
  assert.equal(result.score.corrected, 1);
  assert.equal(result.answers[0].first.evidence.ok, false);
  assert.equal(result.answers[0].first.evidence.hinted, true);
});

test('a detective article is not counted as an unseen first try in later full reading practice', () => {
  const h = quiz2Harness(); h.run("foxlandInteractive('detective','plates'); readPassage(data.reading.passages[0])");
  const p = quiz2.reading.passages[0];
  h.context.document.querySelector = sel => {
    if (sel.startsWith('.qa-block')) return { querySelectorAll: () => [] };
    const m = sel.match(/input\[name="q(\d+)"\]:checked/);
    if (m) return { value: String(p.questions[+m[1]].answer) };
    if (sel.startsWith('textarea')) return { value: 'A detail from the passage.', disabled: false };
    return null;
  };
  h.context.document.createElement = () => ({ style: {}, scrollIntoView() {} });
  h.element('app').insertBefore = () => {};
  h.element('submit-all').onclick();
  assert.equal(h.run('examReadingLog().attempts.length'), 1);
  assert.equal(h.run('examReadingLog().attempts[0].first'), false);
  assert.equal(h.run("foxlandHasSeenPassage('q2_reading_the_shakes')"), false);
  h.run("currentExam.id='2026-11-midterm'");
  assert.equal(h.run("foxlandHasSeenPassage('q2_mountains_of_fire')"), false, 'exposure is exam scoped');
});

test('comic panels unlock one by one, endings respond to a saved gear choice, and previews hide locked text', () => {
  const h = quiz2Harness();
  const comic = quiz2.game.foxland.comic;
  let html = h.run('foxlandComicHTML()');
  assert.equal((html.match(/<img /g) || []).length, 0);
  assert.ok(!html.includes(comic.panels[0].caption));
  h.run("recordFoxlandRound({id:'signals'},6,6)");
  html = h.run('foxlandComicHTML()');
  assert.equal((html.match(/<img /g) || []).length, 1);
  assert.ok(!html.includes(comic.panels[1].caption));
  h.run("recordFoxlandRound({id:'rescue'},6,6); renderHome()");
  foxClick(h, 'foxRoute', 'radio');
  h.run("recordFoxlandRound({id:'foxbot'},14,14); renderHome()");
  assert.ok(h.element('app').innerHTML.includes(comic.routes[0].ending));
  foxClick(h, 'foxRoute', 'rope');
  assert.ok(h.element('app').innerHTML.includes(comic.routes[1].ending));
  assert.equal(JSON.parse(h.saved.get('cs-english-exam-game'))['2026-12-quiz2'].foxland.comicRoute, 'rope');
  assert.equal((h.run('foxlandComicHTML()').match(/<img /g) || []).length, 3);
});

test('new authored repairs, evidence, and comic art are valid and match their source text', () => {
  const h = quiz2Harness();
  const config = quiz2.game.foxland;
  assert.equal(new Set(config.foxbot.map(q => q.id)).size, 12);
  const expected = {
    'past-go': 'Yesterday, the rescue team went to the village.',
    'past-carry': 'Last night, FoxBot carried the radio home.',
    'past-eat': 'Two days ago, we ate lunch at the station.',
    'future-base': 'Tomorrow, the team will go to the station.',
    'must-base': 'The crew must leave before noon.',
    'could-base': 'FoxBot could help the crew yesterday.',
    'did-base': 'Yesterday, we did not find the map.',
    'mustnt-base': 'Visitors mustn’t touch the equipment.'
  };
  for (const q of config.foxbot) {
    if (q.errorIndex === null) { assert.equal(q.choices.length, 0); continue; }
    assert.equal(q.choices.length, 4);
    assert.equal(new Set(q.choices).size, 4);
    assert.ok(q.errorIndex >= 0 && q.errorIndex < q.tokens.length);
    const repaired = [...q.tokens]; repaired[q.errorIndex] = q.choices[q.answer];
    assert.equal(repaired.join(' '), expected[q.id]);
  }
  for (const c of config.detective) {
    const p = quiz2.reading.passages.find(p => p.id === c.passageId);
    assert.ok(p.questions[c.questionIndex]?.choices);
    assert.ok(quiz2.reading.skills[p.questions[c.questionIndex].skill]);
    h.context.testPassage = p;
    const paras = h.run('foxlandEvidenceParagraphs(testPassage)');
    assert.ok(paras.find(p => p.number === c.paragraph)?.sentences.includes(c.evidence), c.id + ' exact source evidence');
  }
  assert.equal(config.comic.panels.length, 3);
  assert.ok(fs.existsSync(config.comic.image));
  assert.equal(fs.readFileSync(config.comic.image).subarray(8,12).toString(), 'WEBP');
});

test('Quiz 2 uses its own 4 missions and 10 badges', () => {
  const index = JSON.parse(fs.readFileSync('data/exams.json'));
  assert.ok(index.exams.some(e => e.id === '2026-12-quiz2' && e.available));
  assert.equal(index.defaultExamId, '2026-04-midterm');
  const h = quiz2Harness();
  h.run('renderHome()');
  const html = h.element('app').innerHTML;
  assert.equal((html.match(/class="badge locked"/g) || []).length, 10);
  assert.equal((html.match(/data-mission-topic=/g) || []).length, 4);
  for (const b of quiz2.game.badges) assert.ok(fs.existsSync(b.image), b.id + ' image');
});

test('Quiz 2 badge and mission keys point at real activities', () => {
  const ids = new Set(quiz2.spelling.lists.flatMap(l => [l.id, `${l.id}:type`]).map(id => `spell:${id}`));
  for (const s of quiz2.grammar.practiceSets) ids.add(`grammar:${s.id}`);
  for (const b of quiz2.game.badges) for (const k of [...(b.rule.keys || []), ...(b.rule.groups || []).flat()])
    if (!k.endsWith(':') && !k.startsWith('vocab')) assert.ok(ids.has(k), `${b.id}: ${k}`);
});

test('Quiz 2 covers every Module 3 word on the teacher list', () => {
  const vocab = ['alarming','confer','consequence','evacuation','reservoir','victim','widespread','seismograph','destruction','literally','magnitude','maintenance','modified','parallel','prior','radiate','thrust','trigger','lateral','anchored','category','eventually','foundation','mobile','region','surge','track'];
  const spell = ['alert','appear','burnt','earth','further','nerve','pier','reverse','thirsty','twirl','volunteer','worship','hairstyle','headache','motorcycle','outspoken','part-time','teammate','throughout','up-to-date','uproar','warehouse','well-known','wheelchair','arrive','bargain','common','lawyer','object','pattern','perhaps','scissors','sorrow','subject','suppose','tunnel'];
  assert.deepEqual(quiz2.vocabulary.words.map(w => w.word).sort(), [...vocab].sort());
  const dictated = quiz2.spelling.lists.filter(l => !l.sortGame && !l.quiz).flatMap(l => l.words.map(w => w.word));
  assert.deepEqual(dictated.sort(), [...spell].sort());
});

test('Quiz 2 authored data is valid', () => {
  const mcq = (q, where) => {
    assert.ok(Array.isArray(q.choices) && q.choices.length >= 2, where);
    assert.ok(Number.isInteger(q.answer) && q.answer >= 0 && q.answer < q.choices.length, where);
    assert.equal(new Set(q.choices).size, q.choices.length, where + ' duplicate choice');
  };
  for (const w of quiz2.vocabulary.words) for (const s of [w.example, ...(w.examples || [])])
    assert.match(s, new RegExp(`\\b${w.word}\\w*`, 'i'), `${w.word}: ${s}`);
  for (const set of quiz2.vocabulary.practiceSets || []) {
    assert.equal(new Set(set.items.map(i => i.q)).size, set.items.length, set.id + ' unique q');
    set.items.forEach((q, i) => mcq(q, `${set.id}#${i}`));
  }
  for (const l of quiz2.spelling.lists) {
    if (l.quiz) { assert.equal(new Set(l.items.map(i => i.q)).size, l.items.length, l.id); l.items.forEach((q, i) => mcq(q, `${l.id}#${i}`)); }
    else if (!l.sortGame) for (const w of l.words) assert.ok(w.sentence.toLowerCase().includes(w.word.toLowerCase()), `${l.id}: ${w.word}`);
  }
  [...quiz2.grammar.items, ...quiz2.grammar.practiceSets.flatMap(s => s.items)].forEach(q => mcq(q, q.id || q.q));
  for (const p of quiz2.reading.passages) for (const q of p.questions) {
    assert.ok(quiz2.reading.skills[q.skill], `${p.id}: ${q.skill}`);
    if (q.type === 'short') assert.ok(q.sampleAnswer, `${p.id} short answer`);
    else if (q.choices) mcq(q, `${p.id}: ${q.q}`);
  }
  for (const d of quiz2.listening.dialogues) d.questions.forEach((q, i) => mcq(q, `${d.id || d.title}#${i}`));
});

test('Quiz 2 multiple choice has no length giveaway', () => {
  const qs = [
    ...quiz2.reading.passages.flatMap(p => p.questions),
    ...quiz2.listening.dialogues.flatMap(d => d.questions),
    ...(quiz2.vocabulary.practiceSets || []).flatMap(s => s.items),
    ...quiz2.grammar.practiceSets.flatMap(s => s.items),
  ].filter(q => q.choices && q.choices.length >= 3);
  let longest = 0;
  for (const q of qs) {
    const L = q.choices.map(c => String(c).length), max = Math.max(...L);
    if (L[q.answer] === max && L.filter(l => l === max).length === 1) longest++;
  }
  assert.ok(longest / qs.length <= 0.35, `${longest}/${qs.length} correct answers are the longest choice`);
});

test('every Quiz 2 topic menu renders', () => {
  const h = quiz2Harness();
  for (const fn of ['vocabularyTopic', 'spellingTopic', 'grammarTopic', 'readingTopic', 'listeningTopic']) {
    h.run(`${fn}()`);
    assert.ok(h.element('app').innerHTML.length > 200, fn);
  }
});

test('every Quiz 2 word and passage has an illustration that exists', () => {
  for (const w of quiz2.vocabulary.words) { assert.ok(w.image && fs.existsSync(w.image), w.word); assert.ok(w.imageAlt, w.word + ' alt'); }
  for (const p of quiz2.reading.passages) { assert.ok(p.image && fs.existsSync(p.image), p.id); assert.ok(p.imageAlt, p.id + ' alt'); }
});

test('Quiz 2 adverb questions offer only adverbs as wrong choices', () => {
  const h = quiz2Harness();
  const adverbs = new Set(['literally', 'eventually', ...quiz2.vocabulary.extraDistractors.map(x => x.word)]);
  let checked = 0;
  for (let round = 0; round < 6; round++) for (const mode of ['m2', 'm3']) {
    h.run('vocabularyTopic()');
    h.element(mode).onclick();
    for (let q = 0; q < 30; q++) {
      const html = h.element('app').innerHTML;
      const m = html.match(/<div class="question">([\s\S]*?)<\/div>/);
      if (!m) break;
      const choices = [...html.matchAll(/<button data-idx="\d+">([^<]*)<\/button>/g)].map(x => x[1]);
      if (choices.some(c => c === 'literally' || c === 'eventually')) { checked++; for (const c of choices) assert.ok(adverbs.has(c), `${m[1]} offers ${c}`); }
      h.choices()[0].onclick();
      const next = h.element('quiz-next');
      if (typeof next.onclick === 'function') { const go = next.onclick; next.onclick = null; go(); } else h.flush();
    }
  }
  assert.ok(checked >= 6, `only ${checked} adverb questions seen`);
});

test('Evidence Detective accepts every sentence that proves the answer, and each listed sentence exists', () => {
  for (const c of quiz2.game.foxland.detective) {
    const h = quiz2Harness();
    h.context.caseData = c;
    const sentences = h.run('foxlandEvidenceParagraphs(data.reading.passages.find(p=>p.id===caseData.passageId)).flatMap(p=>p.sentences||[])');
    for (const ev of [c.evidence, ...(c.alsoAccept || [])]) {
      const i = sentences.indexOf(ev);
      assert.ok(i >= 0, `${c.id}: evidence not found: ${ev}`);
      h.run(`foxlandInteractive('detective','${c.id}')`);
      const q = quiz2.reading.passages.find(p => p.id === c.passageId).questions[c.questionIndex];
      foxClick(h, 'foxChoice', q.answer); h.element('fox-interactive-next').onclick();
      foxClick(h, 'foxEvidence', i);
      assert.doesNotMatch(h.element('app').innerHTML, /That needs another look/, `${c.id}: ${ev}`);
    }
  }
});

// ---------- Fall Final (Module 3 W1-3 + Module 4 W1-2) ----------
const final = Object.fromEntries(['vocabulary', 'spelling', 'grammar', 'reading', 'listening', 'game'].map(k => [k, JSON.parse(fs.readFileSync(`data/exams/2027-01-final/${k}.json`))]));
function finalHarness(day = '2026-12-25') {
  const h = harness();
  h.context.finalData = final;
  h.context.finalEntry = JSON.parse(fs.readFileSync('data/exams.json')).exams.find(e => e.id === '2027-01-final');
  h.run(`currentExam = finalEntry; Object.assign(data, finalData); todayString = () => '${day}';`);
  return h;
}

test('the Fall Final is the current test, with its own missions and badges on the FoxLand home', () => {
  const index = JSON.parse(fs.readFileSync('data/exams.json'));
  assert.equal(index.currentExamId, '2027-01-final');
  const h = finalHarness(); h.run('renderHome()');
  const html = h.element('app').innerHTML;
  assert.match(html, /Small missions/);
  assert.match(html, /MODULES 3–4/);
  assert.equal((html.match(/class="badge locked"/g) || []).length, 10);
  assert.equal((html.match(/data-mission-topic=/g) || []).length, 4);
  const spell = new Set(final.spelling.lists.flatMap(l => [l.id, `${l.id}:type`]).map(id => `spell:${id}`));
  const grammar = new Set(final.grammar.practiceSets.map(s => `grammar:${s.id}`));
  const keys = [...final.game.badges.flatMap(b => [...(b.rule.keys || []), ...(b.rule.groups || []).flat()]), ...final.game.missions.flatMap(m => m.match || [])];
  for (const k of keys) assert.ok(k.endsWith(':') || spell.has(k) || grammar.has(k), k);
  for (const b of final.game.badges) { assert.equal(b.image, `assets/badges/2027-01-final/${b.id}.webp`); assert.ok(fs.existsSync(b.image), b.id); }
  for (const fn of ['vocabularyTopic', 'spellingTopic', 'grammarTopic', 'readingTopic', 'listeningTopic', 'showAnchorCharts']) {
    h.run(`${fn}()`); assert.ok(h.element('app').innerHTML.length > 200, fn);
  }
});

test('the Fall Final covers every Module 3 and Module 4 word on the teacher list', () => {
  const m4Vocab = ['consist','handy','hardship','knowledge','post','slogan','typical','patriotic','complaint','domain','employ','primary','residence','sacrifice','celestial','homestead'];
  const m4Spell = ['basic','cousin','credit','deserve','evil','exact','human','modern','nation','panic','prefer','select','anchor','arctic','childhood','complex','conflict','dolphin','employ','instant','laundry','merchant','mischief','partner'];
  const dictated = s => s.lists.filter(l => !l.sortGame && !l.quiz).flatMap(l => l.words.map(w => w.word));
  assert.deepEqual(final.vocabulary.words.map(w => w.word).sort(), [...quiz2.vocabulary.words.map(w => w.word), ...m4Vocab].sort());
  assert.deepEqual(dictated(final.spelling).sort(), [...dictated(quiz2.spelling), ...m4Spell].sort());
  // The final notice tests every Module 3 phonics pattern, so these Quiz 2 activities stay complete.
  for (const id of ['m3_w1_ur_ir_sort', 'm3_w1_ur_pattern_sort', 'm3_w1_ir_pattern_sort', 'm3_find_sound', 'm3_w2_compound_sort', 'm3_compound_parts', 'm3_w3_vccv_sort', 'm3_vccv_syllables']) {
    const pick = s => { const l = s.lists.find(l => l.id === id); return l.groups || l.items; };
    assert.deepEqual(pick(final.spelling), pick(quiz2.spelling), id);
  }
});

test('Fall Final authored data is valid and has no length giveaway', () => {
  const all = [];
  const mcq = (q, where) => {
    assert.ok(Number.isInteger(q.answer) && q.answer >= 0 && q.answer < q.choices.length, where);
    assert.equal(new Set(q.choices).size, q.choices.length, where + ' duplicate choice');
    all.push(q);
  };
  const unique = (ids, where) => assert.equal(new Set(ids).size, ids.length, where + ' unique ids');
  for (const w of final.vocabulary.words) {
    for (const s of [w.example, ...w.examples]) {
      assert.match(s, new RegExp(`\\b${w.word}\\w*`, 'i'), `${w.word}: ${s}`);
      if (w.module === 4) assert.equal(s.match(new RegExp(`\\b${w.word}`, 'gi')).length, 1, `${w.word} appears twice: ${s}`);
    }
    assert.ok(w.image && fs.existsSync(w.image) && w.imageAlt, w.word + ' picture');
  }
  for (const s of final.vocabulary.practiceSets) { unique(s.items.map(i => i.q), s.id); s.items.forEach(q => mcq(q, `${s.id}: ${q.q}`)); }
  for (const l of final.spelling.lists) {
    if (l.quiz) { unique(l.items.map(i => i.q), l.id); l.items.forEach(q => mcq(q, `${l.id}: ${q.q}`)); assert.doesNotMatch(l.intro, /<[a-z]/); }
    else if (l.sortGame) unique(Object.values(l.groups).flat(), l.id);
    else for (const w of l.words) assert.match(w.sentence, new RegExp(`\\b${w.word}\\b`, 'i'), w.word);
  }
  const grammarItems = [...final.grammar.items, ...final.grammar.practiceSets.flatMap(s => s.items)];
  unique(grammarItems.map(i => i.id), 'grammar');
  grammarItems.forEach(q => mcq(q, q.id));
  for (const p of final.reading.passages) {
    unique(p.questions.map(q => q.q), p.id);
    assert.ok(p.image && fs.existsSync(p.image) && p.imageAlt, p.id + ' picture');
    for (const q of p.questions) {
      assert.ok(final.reading.skills[q.skill], `${p.id}: ${q.skill}`);
      if (q.type === 'short') assert.ok(q.sampleAnswer, p.id); else mcq(q, `${p.id}: ${q.q}`);
      // Quoted evidence must be in the passage word for word.
      for (const c of q.choices || []) if (p.id.startsWith('fin_') && /^".*"$/.test(c)) for (const part of c.split('" and "'))
        assert.ok(p.body.includes(part.replace(/^"|"$/g, '')), `${p.id} quote: ${part}`);
    }
  }
  for (const d of final.listening.dialogues) { unique(d.questions.map(q => q.q), d.id); d.questions.forEach(q => mcq(q, `${d.id}: ${q.q}`)); }
  const qs = all.filter(q => q.choices.length >= 3);
  const longest = qs.filter(q => { const L = q.choices.map(c => c.length), max = Math.max(...L); return L[q.answer] === max && L.filter(l => l === max).length === 1; }).length;
  assert.ok(longest / qs.length <= 0.35, `${longest}/${qs.length}`);
});

test('the Fall Final has the same menu structure as Quiz 2', () => {
  // Same home blocks, in the same order.
  const blocks = h => { h.run('renderHome()'); return [...h.element('app').innerHTML.matchAll(/class="(fox-hero|fox-missions|fox-hands-on|fox-base|panel fox-practice|fox-full-practice|fox-badge-drawer)"/g)].map(m => m[1]); };
  assert.deepEqual(blocks(finalHarness()), blocks(quiz2Harness()));
  // Vocabulary: weekly reviews, then stories, then use-the-word, then the mix.
  assert.deepEqual(final.vocabulary.practiceSets.map(s => s.id), ['m3_week1_review', 'm3_week2_review', 'm3_week3_review', 'm4_week1_review', 'm4_week2_review', 'm3_story_cloze', 'm4_story_cloze', 'm3_use_the_word', 'm4_use_the_word', 'final_mixed']);
  // Spelling: dictation lists, then sort games, then quizzes; every Quiz 2 list is still here.
  const kinds = e => e.spelling.lists.map(l => l.quiz ? 2 : l.sortGame ? 1 : 0);
  for (const e of [quiz2, final]) assert.deepEqual(kinds(e), [...kinds(e)].sort());
  const ids = final.spelling.lists.map(l => l.id);
  for (const l of quiz2.spelling.lists) assert.ok(ids.includes(l.id), l.id);
  assert.equal(final.grammar.items.length, quiz2.grammar.items.length);
});

test('Fall Final FoxLand missions, repairs, evidence, and comic are valid', () => {
  const { foxland } = final.game;
  const h = finalHarness();
  for (const id of ['signals', 'rescue']) { h.run(`startFoxlandQuest('${id}')`); assert.match(h.element('app').innerHTML, /of 6/); }
  assert.match(h.element('app').innerHTML, /Get the train rolling/);
  for (const id of foxland.home.grammarSets) assert.ok(final.grammar.practiceSets.some(s => s.id === id), id);
  const repaired = {
    'be-adjective': 'The mountain trail is dangerous today.', 'adjective-noun': 'FoxBot found a quiet place to rest.',
    'get-adjective': 'The crew got hungry after the long ride.', 'verb-adverb': 'The crew packed the wagon carefully before sunrise.',
    'y-to-ily': 'FoxBot crossed the river easily last night.', 'good-well': 'Our cook bakes bread well every morning.',
    'same-form': 'The horses ran fast to the barn.', 'adverb-adjective': 'This lantern is really bright at night.'
  };
  assert.equal(new Set(foxland.foxbot.map(q => q.id)).size, 12);
  assert.equal(foxland.foxbot.filter(q => q.errorIndex === null).length, 4);
  for (const q of foxland.foxbot.filter(q => q.errorIndex !== null)) {
    assert.equal(new Set(q.choices).size, 4, q.id);
    assert.equal(q.tokens.map((t, i) => i === q.errorIndex ? q.choices[q.answer] : t).join(' '), repaired[q.id]);
    assert.ok(!new RegExp(`\\b${q.choices[q.answer]}\\b`, 'i').test(q.hint), q.id + ' hint names the answer');
  }
  for (const c of foxland.detective) {
    const p = final.reading.passages.find(p => p.id === c.passageId);
    h.context.testPassage = p;
    const paras = h.run('foxlandEvidenceParagraphs(testPassage)');
    const sentences = paras.flatMap(p => p.sentences || []);
    assert.ok(paras.find(p => p.number === c.paragraph)?.sentences.includes(c.evidence), c.id);
    for (const ev of [c.evidence, ...(c.alsoAccept || [])]) {
      assert.ok(sentences.includes(ev), `${c.id}: ${ev}`);
      h.run(`foxlandInteractive('detective','${c.id}')`);
      foxClick(h, 'foxChoice', p.questions[c.questionIndex].answer); h.element('fox-interactive-next').onclick();
      foxClick(h, 'foxEvidence', sentences.indexOf(ev));
      assert.doesNotMatch(h.element('app').innerHTML, /That needs another look/, `${c.id}: ${ev}`);
    }
  }
  assert.equal(foxland.comic.panels.length, 3);
  for (const f of [foxland.comic.image, foxland.home.image]) assert.equal(fs.readFileSync(f).subarray(8, 12).toString(), 'WEBP');
});

// A guide example that repeats a quiz item gives the answer away. A sentence repeats
// an item when they share 3 content words (or all of them, if the example has only 2).
const STOP = new Set('a an the and or but so to of in on at for with from by is are was were be been am i you he she it we they his her my our your their this that these those not very really too do does did has have had'.split(' '));
const contentWords = t => new Set((String(t).replace(/<[^>]+>/g, '').toLowerCase().match(/[a-z']+/g) || []).filter(w => !STOP.has(w)));
function guideOverlaps(examples, items) {
  const hits = [];
  for (const example of examples) {
    const words = [...contentWords(example)];
    if (words.length < 2) continue;
    for (const it of items) {
      const answer = String(it.choices[it.answer]);
      const parts = answer.split(' / ');
      const filled = it.q.includes('____') ? it.q.replace(/____/g, () => parts.length > 1 ? parts.shift() : parts[0]) : it.q;
      const texts = [filled, ...it.choices].map(contentWords);
      if (texts.some(t => words.filter(w => t.has(w)).length >= Math.min(3, words.length))) hits.push(`${example} <-> ${it.id}`);
    }
  }
  return hits;
}

test('Fall Final grammar guide examples do not repeat quiz items', () => {
  const items = [...final.grammar.items, ...final.grammar.practiceSets.flatMap(s => s.items)];
  // The checker must catch the real repeats found by reviewers in earlier versions.
  for (const old of ['The rain fell heavily.', 'They worked hard all day.', 'The bread smells delicious.', 'The bridge looks dangerous.', 'She looked angrily at the class.', 'two red boots'])
    assert.ok(guideOverlaps([old], items).length, 'checker misses: ' + old);
  // Example sentences and phrases inside formulas, Chinese explanations, and tips count too.
  const { cards, tips } = final.grammar.explanation;
  const inline = [...cards.flatMap(c => [...c.formula.split(' · '), c.meaning]), ...tips].flatMap(t => t.match(/[A-Za-z][A-Za-z' ]+/g) || []);
  const examples = [...cards.flatMap(c => c.examples), ...inline.filter(t => t.trim().split(' ').length >= 3 && !/^What does the adverb modify/.test(t))];
  assert.deepEqual(guideOverlaps(examples, items), []);
});

test('Fall Final spelling intros do not divide a word that the same quiz asks about', () => {
  let checked = 0;
  for (const l of final.spelling.lists.filter(l => l.quiz)) for (const m of l.intro.matchAll(/([a-z]+) \| ([a-z]+)/g)) {
    checked++;
    const word = m[1] + m[2];
    for (const it of l.items) assert.ok(!contentWords(`${it.q} ${it.choices[it.answer].replace(/ \| /g, '')}`).has(word), `${l.id}: ${word}`);
  }
  assert.ok(checked >= 4);
});

// ---------- Progress dashboard ----------
test('dashboard activity ids match the ids every full round saves, for all tests', () => {
  for (const make of [harness, midtermHarness, quiz2Harness, finalHarness]) {
    const h = make();
    const ids = h.run('JSON.stringify(dashActivities().map(a => a.id))');
    const list = JSON.parse(ids);
    assert.equal(new Set(list).size, list.length);
    h.run('progressScreen()');
    assert.match(h.element('app').innerHTML, new RegExp(`<b>0 / ${list.length}</b><span>activities tried`));
    const wrong = JSON.parse(h.run(`(() => {
      const bad = [], real = runQuiz; let last;
      runQuiz = (id, title, items, getQ, o = {}) => { last = o.progressId || id; };
      for (const a of dashActivities()) {
        if (!/^(grammar|spell):/.test(a.id) || a.id.includes('q1-') || /:(choose|type)$/.test(a.id)) continue;
        const list = data.spelling.lists.find(l => 'spell:' + l.id === a.id);
        if (list?.sortGame) continue;
        a.open(); if (last !== a.id) bad.push([a.id, last]);
      }
      runQuiz = real; return JSON.stringify(bad);
    })()`));
    assert.deepEqual(wrong, []);
  }
});

test('dashboard keeps not tried, weak and strong apart and suggests the soonest test first', () => {
  const h = finalHarness();
  h.run(`writeProgress('listen:' + data.listening.dialogues[0].id, 40, {correct:2,total:5});
    writeProgress('grammar:main', 95, {correct:19,total:20}); writeProgress('grammar:main', 70, {correct:14,total:20});
    progressScreen();`);
  const html = h.element('app').innerHTML;
  assert.match(html, /<b>2 \/ \d+<\/b><span>activities tried/);
  assert.match(html, /Next: <b>Tue, Dec 29<\/b> \(in 4 days\)/);
  assert.match(html, /70% · best 95%/);
  const steps = JSON.parse(h.run('JSON.stringify(dashNextSteps(dashActivities()))'));
  assert.deepEqual(steps.map(s => s.topic).sort(), ['grammar', 'listen', 'spell']);
  assert.ok(steps.every(s => s.date === '2026-12-29'));
  assert.equal(steps.find(s => s.topic === 'listen').level, 'focus');
  assert.equal(steps.find(s => s.topic === 'grammar').level, 'none');
  h.buttons().find(b => b.dataset.dashOpen === steps.find(s => s.topic === 'grammar').id).onclick();
  assert.match(h.element('app').innerHTML, /Question <b>1<\/b>/);
});

test('dashboard drops finished test days and dates the oral and writing practice separately', () => {
  const h = finalHarness('2027-01-02');
  const steps = JSON.parse(h.run('JSON.stringify(dashNextSteps(dashActivities()))'));
  assert.equal(steps[0].id, 'reading:fin_opinion_essay');
  assert.deepEqual(steps.slice(1).map(s => s.topic).sort(), ['reading', 'vocab']);
  assert.ok(!steps.some(s => s.id === 'reading:fin_oral_practice'));
  const after = finalHarness('2027-01-10');
  after.run('progressScreen()');
  assert.doesNotMatch(after.element('app').innerHTML, /📅 Next/);
  assert.equal(after.run('dashNextSteps(dashActivities()).length'), 3);
});

test('every test-day schedule entry points at real topics or activities', () => {
  const h = finalHarness();
  const bad = h.run(`JSON.stringify(currentExam.schedule.flatMap(s => s.match).filter(m => !TOPIC_META[m] && !dashActivities().some(a => a.id === m)))`);
  assert.equal(bad, '[]');
});

test('reading level uses the logged first try; typed-answer practice is done, not scored', () => {
  const h = finalHarness();
  h.run(`const p = data.reading.passages[0]; const pid = p.id;
    examReadingLog().attempts.push({passageId:pid,title:p.title,at:'2026-12-25T01:00:00Z',first:true,answers:[{ok:true},{ok:false},{ok:false},{short:'x'}]});
    writeProgress('reading:'+pid, 100, {correct:3,total:3}); writeProgress('reading:fin_oral_practice', 0, {correct:0,total:2});`);
  const got = JSON.parse(h.run(`JSON.stringify(dashActivities().filter(a => a.level !== 'none'))`));
  assert.equal(got.find(a => a.id !== 'reading:fin_oral_practice').pct, 33);
  assert.equal(got.find(a => a.id === 'reading:fin_oral_practice').level, 'done');
});

test('review-missed rounds never change a saved score or the round history', () => {
  const h = finalHarness();
  const answerAll = () => { for (let i = 0; i < 60 && h.choices().length; i++) {
    const right = h.choices().find(b => b.dataset.idx === String(h.run('window.__right')));
    right.onclick(); h.flush();
  } };
  h.run(`const realRun = runQuiz; runQuiz = (id, t, items, getQ, o) => realRun(id, t, items, it => { const q = getQ(it); window.__right = q.answer; return q; }, o);
    const set = grammarSets()[1]; writeProgress('grammar:'+set.id, 50, {correct:1,total:2});
    recordMissed('grammar:'+set.id, {id:String(set.items[0].id || set.items[0].q)}); grammarTopic();`);
  h.buttons().find(b => 'grammarReview' in b.dataset).onclick(); answerAll();
  assert.match(h.element('app').innerHTML, /Done!/);
  assert.equal(h.run(`readProgress('grammar:'+set.id).best`), 50);
  h.run(`const list = data.spelling.lists.find(l => l.quiz); writeProgress('spell:'+list.id, 50);
    recordMissed('spell:'+list.id, {id:list.items[0].q}); phonicsQuiz(list, true);`);
  answerAll();
  assert.equal(h.run(`readProgress('spell:'+list.id).best`), 50);
  h.run(`const words = data.spelling.lists.find(l => l.words); writeProgress('spell:'+words.id+':choose', 50);
    recordMissed('spell:'+words.id+':choose', {id:words.words[0].word}); spellingChoiceQuiz(words, true);`);
  answerAll();
  assert.equal(h.run(`readProgress('spell:'+words.id+':choose').best`), 50);
  h.run(`writeProgress('spell:'+words.id+':type', 50); recordMissed('spell:'+words.id+':type', {id:words.words[0].word}); dictation(words, true);`);
  h.element('ans').disabled = false; h.element('ans').value = h.run('words.words[0].word'); h.element('f').onsubmit({ preventDefault() {} }); h.flush();
  assert.equal(h.run(`readProgress('spell:'+words.id+':type').best`), 50);
  assert.equal(h.run('Object.keys(ensureExamGame().history || {}).length'), 0);
});

test('round history keeps the first score, caps the rest, shows growth and clears on reset', () => {
  const h = finalHarness();
  h.run(`for (const pct of [40,50,60,60,60,70,70,70,80,80,80,90]) recordGameCompletion('grammar:main', pct, pct, 100); saveGame(); progressScreen();`);
  const entry = JSON.parse(h.run(`JSON.stringify(ensureExamGame().history['grammar:main'])`));
  assert.equal(entry.first.pct, 40); assert.equal(entry.recent.length, 10); assert.equal(entry.count, 12);
  assert.match(h.element('app').innerHTML, /▲ 50/);
  assert.match(h.element('app').innerHTML, /Fri, Dec 25: 12 rounds/);
  h.context.confirm = () => true; h.element('reset-btn').onclick();
  assert.match(h.element('app').innerHTML, /Finish the same activity twice/);
});

// ---------- Critique fixes: drafts, next test on Home, sort game, spelling menu ----------
test('typed and chosen reading answers survive leaving and are cleared on submit or reset', () => {
  const h = finalHarness();
  const box = { name: 'q0' }, radio = { name: 'q1', value: '1', checked: true, closest: () => ({ querySelector: () => ({ innerHTML: 'B' }) }) };
  const real = h.context.document.querySelectorAll;
  h.context.document.querySelectorAll = s => s === 'textarea.qa-text' ? [box] : s === '.qa-choice input' ? [radio] : real(s);
  h.run(`const p = {id:'essay',title:'Essay',skills:[],body:'x',questions:[{q:'Write',skill:'oral',sampleAnswer:'s'},{q:'Pick',skill:'oral',choices:['A','B'],answer:1}]}; readPassage(p)`);
  assert.doesNotMatch(h.element('app').innerHTML, /clear-draft/);
  box.value = 'My <b> essay'; box.oninput(); radio.onchange();
  h.run('renderHome(); readPassage(p)');
  assert.match(h.element('app').innerHTML, /My &lt;b&gt; essay<\/textarea>/);
  assert.match(h.element('app').innerHTML, /value="1" checked/);
  assert.match(h.element('app').innerHTML, /clear-draft/);
  assert.match(h.saved.get('cs-english-exam-drafts'), /essay/);
  h.element('clear-draft').onclick();
  assert.match(h.element('app').innerHTML, /My &lt;b&gt; essay/, 'cancelled confirm keeps the draft');
  h.context.document.querySelector = s => s.startsWith('.qa-block') ? { querySelectorAll: () => [] } : s.startsWith('textarea') ? box : radio;
  h.context.document.createElement = () => ({ scrollIntoView() {} });
  h.element('app').insertBefore = () => {};
  h.element('submit-all').disabled = false;
  h.element('submit-all').onclick();
  assert.equal(h.run(`JSON.stringify(passageDraft('essay'))`), '{}');
  assert.equal(h.run(`examReadingLog().attempts.at(-1).answers[0].short`), 'My <b> essay');
  h.run(`saveDraftAnswer('essay','Write','again'); drafts.other = {x:{q:'keep'}}; progressScreen()`);
  h.context.confirm = () => true; h.element('reset-btn').onclick();
  assert.equal(h.run('JSON.stringify(drafts)'), '{"other":{"x":{"q":"keep"}}}');
});

test('Home leads with the next test and starts its suggested activity', () => {
  const h = finalHarness(); h.run('renderHome()');
  const html = h.element('app').innerHTML;
  assert.match(html, /Next test: Tue, Dec 29 <span>\(in 4 days\)/);
  assert.ok(html.indexOf('next-test-start') < html.indexOf('data-fox-quest'));
  for (const id of ['vocab', 'spell', 'grammar', 'reading', 'listen']) assert.match(html, new RegExp(`data-fox-topic="${id}"`));
  const title = h.run('dashNextSteps(dashActivities())[0].title');
  assert.ok(html.includes(h.run(`esc(${JSON.stringify(title)})`)));
  h.element('next-test-start').onclick();
  assert.doesNotMatch(h.element('app').innerHTML, /next-test-start/);
  const after = finalHarness('2027-01-10'); after.run('renderHome()');
  assert.doesNotMatch(after.element('app').innerHTML, /Next test:/);
});

test('sort game lets words move until checked, then shows score, corrections and a redo', () => {
  const h = finalHarness();
  h.run(`const L = data.spelling.lists.find(l => l.sortGame); const names = Object.keys(L.groups); sortGame(L)`);
  const tap = (attr, v) => h.buttons().find(b => b.dataset[attr] === String(v)).onclick();
  const groups = JSON.parse(h.run('JSON.stringify(L.groups)')), names = Object.keys(groups);
  const words = names.flatMap(n => groups[n].map(w => [w, names.indexOf(n)]));
  // The harness buttons need classList and setAttribute for the selected state.
  const real = h.context.document.querySelectorAll;
  h.context.document.querySelectorAll = s => real(s).map(b => Object.assign(b, { classList: { add() {}, remove() {} }, setAttribute() {} }));
  h.context.document.querySelector = () => null;
  h.run('sortGame(L)');
  words.forEach(([w]) => { tap('w', w); tap('bin', 0); });
  assert.match(h.element('app').innerHTML, /sort-check/);
  assert.equal(h.run(`missedCount('spell:'+L.id)`), 0, 'nothing is judged before the check');
  words.slice(1).forEach(([w, g]) => { if (g) { tap('w', w); tap('bin', g); } });
  tap('w', words[0][0]); tap('bin', 1);
  h.element('sort-check').onclick();
  const html = h.element('app').innerHTML;
  assert.match(html, new RegExp(`<b>${words.length - 1}</b> right`));
  assert.match(html, /Look at these again/); assert.match(html, /Redo the 1 missed/);
  const pct = h.run(`readProgress('spell:'+L.id).best`);
  h.element('finish-missed').onclick();
  tap('w', words[0][0]); tap('bin', 0); h.element('sort-check').onclick();
  assert.equal(h.run(`missedCount('spell:'+L.id)`), 0);
  assert.equal(h.run(`readProgress('spell:'+L.id).best`), pct);
});

test('spelling menu groups every list once, by week, for all tests', () => {
  for (const f of fs.readdirSync('data/exams').filter(d => fs.existsSync(`data/exams/${d}/spelling.json`))) {
    const h = finalHarness(); h.context.lists = JSON.parse(fs.readFileSync(`data/exams/${f}/spelling.json`)).lists;
    const groups = JSON.parse(h.run(`JSON.stringify(spellingGroups(lists))`));
    const idx = groups.flatMap(g => g.items.map(i => i.idx)).sort((a, b) => a - b);
    assert.deepEqual(idx, h.context.lists.map((_, i) => i), f);
    assert.ok(groups.every(g => g.items.length <= 6 && g.items.every(i => i.label)), f);
  }
  const h = finalHarness(); h.run('spellingTopic()');
  const html = h.element('app').innerHTML;
  assert.match(html, /Module 3 Week 1<\/h3>[\s\S]*Module 4 Week 2<\/h3>[\s\S]*Mixed review<\/h3>/);
  assert.doesNotMatch(html, /1 mode|\d{4}-\d\d-\d\d/);
});

// ---------- End-of-round buttons and ways back ----------
test('every activity opened from Home or Progress goes back there, also after practicing again', () => {
  for (const make of [midtermHarness, quiz2Harness, finalHarness]) for (const [hub, render] of [['Progress', 'progressScreen()'], ['Home', 'renderHome()']]) {
    const h = make();
    const bad = JSON.parse(h.run(`(() => { const bad = [];
      for (const a of dashActivities()) {
        ${render}; a.open();
        if (currentScreen.parents.at(-1).title !== '${hub}') bad.push([a.id, currentScreen.parents.map(p => p.title).join('/')]);
        currentScreen.render();
        if (currentScreen.parents.at(-1).title !== '${hub}') bad.push([a.id, 'again']);
      } return JSON.stringify(bad); })()`));
    assert.deepEqual(bad, [], hub);
  }
});

test('Boss Review starts only the missed items of every activity and returns to Boss Review', () => {
  const h = finalHarness();
  const bad = JSON.parse(h.run(`(() => { const bad = [], seen = []; const real = runQuiz;
    runQuiz = (id, t, items, g, o = {}) => { seen.push([id, items.length, !!o.reviewOnly]); return real(id, t, items, g, o); };
    for (const a of dashActivities()) {
      const id = [...a.ids][0]; for (const k of Object.keys(missed)) delete missed[k];
      recordMissed(a.missId, { id, label: 'x' }); bossReview();
      const topics = bossTopics(); if (topics.length !== 1 || topics[0].missed !== 1) bad.push([a.id, 'count']);
      seen.length = 0; topics[0].activities[0].review();
      if (currentScreen.parents.at(-1).title !== 'Boss Review') bad.push([a.id, 'back']);
      if (seen.length && (seen[0][0] !== a.missId || seen[0][1] !== 1 || !seen[0][2])) bad.push([a.id, seen[0]]);
      if (missedCount(a.missId) !== 1) bad.push([a.id, 'lost']);
    } runQuiz = real; return JSON.stringify(bad); })()`));
  assert.deepEqual(bad, []);
  h.run(`for (const k of Object.keys(missed)) delete missed[k]; recordMissed('grammar:main', { id: 'removed-question', label: 'x' }); bossReview()`);
  assert.match(h.element('app').innerHTML, /Boss Defeated/, 'a removed question cannot block the boss');
  assert.match(h.element('app').innerHTML, /finish-continue/);
});

test('a Boss round leads to redo, then the remaining missed questions, then the finish', () => {
  const h = finalHarness();
  h.run(`const orig = runQuiz; runQuiz = (id, t, items, g, o) => orig(id, t, items, it => { const q = g(it); window.__right = q.answer; return q; }, o);
    const G = grammarSets()[0].items, V = data.vocabulary.words;
    recordMissed('grammar:main', { id: String(G[0].id || G[0].q) }); recordMissed('vocab:word', { id: V[0].word }); bossReview()`);
  const answer = ok => h.choices().find(b => (b.dataset.idx === String(h.run('window.__right'))) === ok).onclick();
  h.buttons().find(b => b.dataset.bossTopic === 'grammar').onclick();
  answer(false); h.element('quiz-next').onclick();
  let html = h.element('app').innerHTML;
  assert.match(html, /id="finish-missed">Redo the 1 missed/); assert.match(html, /Back to Boss Review/); assert.doesNotMatch(html, /finish-next/);
  h.element('finish-missed').onclick(); answer(true); h.flush();
  assert.match(h.element('app').innerHTML, /Next missed questions \(1 left\)/);
  h.element('finish-continue').onclick();
  assert.equal(h.run('currentScreen.title'), 'Boss Review');
  h.buttons().find(b => b.dataset.bossTopic === 'vocab').onclick(); answer(true); h.flush(); h.flush();
  assert.match(h.element('app').innerHTML, /Finish Boss Review/);
  h.element('finish-continue').onclick();
  assert.match(h.element('app').innerHTML, /Boss Defeated/);
});

test('a full round ends with the next suggestion, again, and back; an early stop suggests nothing new', () => {
  const h = finalHarness();
  h.run(`const orig = runQuiz; runQuiz = (id, t, items, g, o) => orig(id, t, items, it => { const q = g(it); window.__right = q.answer; return q; }, o);
    const set = grammarSets()[1]; progressScreen(); startGrammarSet(set)`);
  const right = () => { h.choices().find(b => b.dataset.idx === String(h.run('window.__right'))).onclick(); h.flush(); };
  right(); h.element('quiz-end').onclick();
  assert.doesNotMatch(h.element('app').innerHTML, /finish-continue/);
  h.element('finish-next').onclick();
  for (let i = 0; i < 80 && /quiz-count/.test(h.element('app').innerHTML); i++) right();
  const html = h.element('app').innerHTML;
  assert.match(html, /finish-continue">Next: /); assert.match(html, /finish-next/); assert.match(html, /Back to Progress/);
  h.element('finish-back').onclick();
  assert.equal(h.run('currentScreen.title'), 'Progress');
  h.run(`const W = data.spelling.lists.find(l => l.words); spellingTopic(); spellingListMenu(W); dictation({ ...W, words: W.words.slice(0, 1) })`);
  h.element('ans').disabled = false; h.element('ans').value = 'zzz'; h.element('f').onsubmit({ preventDefault() {} }); h.element('dict-next').onclick();
  assert.match(h.element('app').innerHTML, /Redo the 1 missed[\s\S]*Practice again[\s\S]*Back to /);
});
