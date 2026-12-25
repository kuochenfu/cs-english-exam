// English Review — quiz engine
// Run via local server: `python3 -m http.server` then open http://localhost:8000

const $ = (id) => document.getElementById(id);
const app = $("app");

const STORE_KEY = "cs-english-exam-progress";
const MISSED_KEY = "cs-english-exam-missed";
const GAME_KEY = "cs-english-exam-game";
const VOICE_KEY = "cs-english-exam-voice";
const EXAM_KEY = "cs-english-exam-current-exam";
const SEEN_KEY = "cs-english-exam-seen-exams";
const READING_LOG_KEY = "cs-english-exam-reading-log";
const DRAFT_KEY = "cs-english-exam-drafts";
const SPEAK_CHOICE_KEY = "cs-english-exam-speak-choice";
// Set in index.html; appended to every data fetch so GitHub Pages' cache never serves stale JSON.
const APP_VERSION = window.APP_VERSION || "";
const progress = JSON.parse(localStorage.getItem(STORE_KEY) || "{}");
const missed = JSON.parse(localStorage.getItem(MISSED_KEY) || "{}");
const game = JSON.parse(localStorage.getItem(GAME_KEY) || "{}");
const saveProgress = () => localStorage.setItem(STORE_KEY, JSON.stringify(progress));
const saveMissed = () => localStorage.setItem(MISSED_KEY, JSON.stringify(missed));
const saveGame = () => localStorage.setItem(GAME_KEY, JSON.stringify(game));
// Per-exam reading answer log: {attempts:[{passageId,title,at,review,first,answers[]}], ratings:{"<passageId>::<q>": 0|1|2}}
const readingLog = JSON.parse(localStorage.getItem(READING_LOG_KEY) || "{}");
const saveReadingLog = () => localStorage.setItem(READING_LOG_KEY, JSON.stringify(readingLog));
// Unfinished reading, oral and essay answers: {"<exam-id>": {"<passageId>": {"<question>": text or choice index}}}
const drafts = JSON.parse(localStorage.getItem(DRAFT_KEY) || "{}");
const saveDrafts = () => localStorage.setItem(DRAFT_KEY, JSON.stringify(drafts));
const esc = (value = "") => String(value).replace(/[&<>"']/g, ch => ({
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  "\"": "&quot;",
  "'": "&#39;"
}[ch]));

// ---------- Game layer ----------
const TOPIC_META = {
  vocab: { id: "vocab", icon: "📖", title: "Vocabulary", place: "Vocabulary Village" },
  spell: { id: "spell", icon: "🔤", title: "Phonics & Spelling", place: "Phonics Forest" },
  grammar: { id: "grammar", icon: "✏️", title: "Grammar", place: "Grammar Tower" },
  reading: { id: "reading", icon: "📚", title: "Reading", place: "Reading River" },
  listen: { id: "listen", icon: "👂", title: "Listening", place: "Listening Lab" },
};

const BADGES = [
  { id: "first_quest", image: "assets/badges/first_quest.jpg", icon: "⭐", name: "First Quest", desc: "Complete any practice round." },
  { id: "daily_hero", image: "assets/badges/daily_hero.jpg", icon: "🏁", name: "Daily Hero", desc: "Finish today's missions." },
  { id: "reading_detective", image: "assets/badges/reading_detective.jpg", icon: "🔎", name: "Reading Detective", desc: "Complete 3 different reading passages." },
  { id: "grammar_wizard", image: "assets/badges/grammar_wizard.jpg", icon: "🧙", name: "Grammar Wizard", desc: "Score 90%+ in grammar." },
  { id: "spelling_champ", image: "assets/badges/spelling_champ.jpg", icon: "🏆", name: "Spelling Champ", desc: "Get a perfect spelling or phonics score." },
  { id: "listening_star", image: "assets/badges/listening_star.jpg", icon: "🎧", name: "Listening Star", desc: "Complete 2 different listening dialogues." },
  { id: "boss_defeated", image: "assets/badges/boss_defeated.jpg", icon: "💥", name: "Boss Defeated", desc: "Answer every saved missed question correctly." },
];

function todayString() {
  const d = new Date();
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

function ensureExamGame() {
  const id = currentExam?.id || "default";
  if (!game[id]) {
    game[id] = {
      stars: 0,
      dates: {},
      totals: { vocab: 0, spell: 0, grammar: 0, reading: 0, listen: 0 },
      best: { vocab: 0, spell: 0, grammar: 0, reading: 0, listen: 0 },
      badges: {},
      hadMissed: false
    };
  }
  game[id].completedActivities ||= { reading: {}, listen: {} };
  game[id].scores ||= {};
  game[id].missionDays ||= {};
  return game[id];
}

function ensureTodayGame() {
  const examGame = ensureExamGame();
  const today = todayString();
  if (!examGame.dates[today]) {
    examGame.dates[today] = {
      topics: {},
      completions: 0,
      stars: 0
    };
  }
  examGame.dates[today].missions ||= {};
  return examGame.dates[today];
}

function topicCategory(topicId) {
  if (topicId.startsWith("vocab")) return "vocab";
  if (topicId.startsWith("spell")) return "spell";
  if (topicId.startsWith("grammar")) return "grammar";
  if (topicId.startsWith("reading")) return "reading";
  if (topicId.startsWith("listen")) return "listen";
  return "vocab";
}

function topicIsAvailable(topicId) {
  if (topicId === "vocab") return !!data.vocabulary?.words?.length;
  if (topicId === "spell") return !!data.spelling?.lists?.length;
  if (topicId === "grammar") return !!(data.grammar?.items?.length || data.grammar?.practiceSets?.length);
  if (topicId === "reading") return !!(data.reading?.passages?.length || data.reading?.anchorCharts?.length);
  if (topicId === "listen") return !!data.listening?.dialogues?.length;
  return false;
}

function topicHasPractice(topicId) {
  if (topicId === "reading") return !!data.reading?.passages?.some(p => p.questions?.length);
  if (topicId === "listen") return !!data.listening?.dialogues?.some(d => d.questions?.length);
  if (topicId === "grammar") return !!(data.grammar?.items?.length || data.grammar?.practiceSets?.some(s => s.items?.length));
  if (topicId === "spell") return !!data.spelling?.lists?.some(l => l.words?.length || l.items?.length || Object.values(l.groups || {}).some(g => g.length));
  return topicIsAvailable(topicId);
}

// A test's game.json may define its own missions and badges; other tests use the defaults.
function activeBadges() {
  return data.game?.badges?.length ? data.game.badges : BADGES;
}

// A key matches its exact topic id or that id's sub-activities; a key ending in ":" is a prefix.
function topicMatches(topicId, keys = []) {
  return keys.some(key => key.endsWith(":") ? topicId.startsWith(key) : topicId === key || topicId.startsWith(`${key}:`));
}

function dayNumber() {
  const [y, m, d] = todayString().split("-").map(Number);
  return Math.floor(Date.UTC(y, m - 1, d) / 86400000);
}

function dailyMissions() {
  if (data.game?.missions?.length) {
    return data.game.missions
      .map(m => m.rotate?.length ? m.rotate[dayNumber() % m.rotate.length] : m)
      .filter(m => topicHasPractice(m.topic));
  }
  return [
    { id: "reading", topic: "reading", text: "Complete one reading passage" },
    { id: "spell", topic: "spell", text: "Practice phonics or spelling" },
    { id: "grammar", topic: "grammar", text: "Complete one grammar round" },
    { id: "listen", topic: "listen", text: "Finish one listening dialogue" },
    { id: "vocab", topic: "vocab", text: "Practice vocabulary" },
  ].filter(m => topicHasPractice(m.topic)).slice(0, 3);
}

function missionDone(mission, today = ensureTodayGame()) {
  return data.game?.missions?.length ? !!today.missions[mission.id] : !!today.topics[mission.topic];
}

function dailyMissionCount() {
  const today = ensureTodayGame();
  const missions = dailyMissions();
  const done = missions.filter(m => missionDone(m, today)).length;
  return { done, total: missions.length };
}

function evaluateBadgeRule(rule, examGame) {
  const best = key => Object.entries(examGame.scores).filter(([id]) => topicMatches(id, [key])).map(([, pct]) => pct);
  switch (rule?.type) {
    case "rounds":
      return Object.values(examGame.totals).reduce((sum, n) => sum + n, 0) >= (rule.count || 1);
    case "todayMissions": {
      const { done, total } = dailyMissionCount();
      return total > 0 && done >= total;
    }
    case "missionDays":
      return Object.keys(examGame.missionDays).length >= (rule.count || 1);
    case "scores":
      return Object.entries(examGame.scores).filter(([id, pct]) => topicMatches(id, rule.keys) && pct >= rule.min).length >= (rule.count || 1);
    case "groups":
      return rule.groups.every(keys => keys.some(key => best(key).some(pct => pct >= rule.min)));
    case "activities": {
      const done = Object.keys(examGame.completedActivities[rule.category] || {}).length;
      const all = rule.category === "reading"
        ? (data.reading?.passages || []).filter(p => p.questions?.length).length
        : (data.listening?.dialogues || []).filter(d => d.questions?.length).length;
      const needed = rule.count === "all" ? all : rule.count;
      return needed > 0 && done >= needed;
    }
    case "bossClear":
      return examGame.hadMissed && totalMissedForCurrentExam() === 0;
    default:
      return false;
  }
}

function totalMissedForCurrentExam() {
  if (!currentExam) return 0;
  const prefix = `${currentExam.id}:`;
  return Object.entries(missed)
    .filter(([key]) => key.startsWith(prefix))
    .reduce((sum, [,items]) => sum + items.length, 0);
}

function unlockBadges(topicId, pct) {
  const examGame = ensureExamGame();
  const category = topicCategory(topicId);
  const { done, total } = dailyMissionCount();
  const earned = [];
  if (data.game?.badges?.length) {
    data.game.badges.forEach(b => {
      if (!examGame.badges[b.id] && evaluateBadgeRule(b.rule, examGame)) {
        examGame.badges[b.id] = todayString();
        earned.push(b);
      }
    });
    return earned;
  }
  const canEarn = {
    first_quest: Object.values(examGame.totals).reduce((sum, n) => sum + n, 0) >= 1,
    daily_hero: total > 0 && done >= total,
    reading_detective: Object.keys(examGame.completedActivities.reading).length >= 3,
    grammar_wizard: category === "grammar" && pct >= 90,
    spelling_champ: category === "spell" && pct === 100,
    listening_star: Object.keys(examGame.completedActivities.listen).length >= 2,
    boss_defeated: examGame.hadMissed && totalMissedForCurrentExam() === 0,
  };

  BADGES.forEach(b => {
    if (canEarn[b.id] && !examGame.badges[b.id]) {
      examGame.badges[b.id] = todayString();
      earned.push(b);
    }
  });
  return earned;
}

function recordGameCompletion(topicId, pct, correct, total, { reviewOnly = false, historyId = topicId } = {}) {
  if (!(total > 0) || !Number.isFinite(pct)) return { starsEarned: 0, badges: [], correct, total };
  const examGame = ensureExamGame();
  const today = ensureTodayGame();
  const category = topicCategory(topicId);
  const fullActivity = !reviewOnly || !["reading", "listen"].includes(category);
  const firstTopicToday = fullActivity && !today.topics[category];
  const starsEarned = Math.max(3, pct === 100 ? 10 : pct >= 80 ? 8 : pct >= 60 ? 6 : 4) + (firstTopicToday ? 2 : 0);

  if (fullActivity) today.topics[category] = true;
  if (fullActivity && ["reading", "listen"].includes(category)) examGame.completedActivities[category][topicId] = true;
  // Review-missed rounds are easier subsets, so only full rounds set scores and missions.
  if (!reviewOnly) {
    examGame.scores[topicId] = Math.max(examGame.scores[topicId] || 0, pct);
    recordRoundHistory(historyId, pct);
    dailyMissions().forEach(m => {
      if (m.match && topicMatches(topicId, m.match) && pct >= (m.minPct || 0)) today.missions[m.id] = true;
    });
  }
  const missionCount = dailyMissionCount();
  if (missionCount.total > 0 && missionCount.done >= missionCount.total) examGame.missionDays[todayString()] = true;
  today.completions++;
  today.stars += starsEarned;
  examGame.stars += starsEarned;
  examGame.totals[category] = (examGame.totals[category] || 0) + 1;
  examGame.best[category] = Math.max(examGame.best[category] || 0, pct);

  const badges = unlockBadges(topicId, pct);
  saveGame();

  return { starsEarned, badges, correct, total };
}

function gameRewardHTML(result) {
  if (!result) return "";
  return `<div class="reward-box">
    <div><b>+${result.starsEarned} stars</b> added to your quest map.</div>
    ${result.badges.length ? `<h3>🎉 New badges unlocked!</h3><div class="badge-unlocks">${result.badges.map(b => badgeHTML(b, true, true)).join("")}</div>` : ""}
  </div>`;
}

// ---------- Voice selection ----------
let voices = [];
let selectedVoice = null;

function loadVoices() {
  voices = speechSynthesis.getVoices().filter(v => v.lang.startsWith("en"));
  // Rank: prefer Premium/Enhanced/Neural, then known good US voices, then anything en-US.
  const score = (v) => {
    const n = (v.name + " " + (v.voiceURI || "")).toLowerCase();
    let s = 0;
    if (/premium/.test(n)) s += 100;
    if (/enhanced/.test(n)) s += 80;
    if (/neural|natural/.test(n)) s += 70;
    if (/(ava|zoe|allison|samantha|evan|tom|nicky|joelle|noelle|jenny|aria)/.test(n)) s += 30;
    if (v.lang === "en-US") s += 10;
    if (v.localService) s += 5;
    return s;
  };
  voices.sort((a, b) => score(b) - score(a));
  voices = voices.slice(0, 5);
  const saved = localStorage.getItem(VOICE_KEY);
  selectedVoice = voices.find(v => v.voiceURI === saved) || voices[0] || null;
}
if ("speechSynthesis" in window) {
  loadVoices();
  speechSynthesis.onvoiceschanged = loadVoices;
}

function speak(text, rate = 0.9, onEnd = null) {
  if (!("speechSynthesis" in window)) return;
  const u = new SpeechSynthesisUtterance(text);
  if (onEnd) { u.onend = onEnd; u.onerror = onEnd; }
  if (selectedVoice) u.voice = selectedVoice;
  u.rate = rate;
  u.pitch = 1.0;
  u.lang = selectedVoice?.lang || "en-US";
  speechSynthesis.cancel();
  speechSynthesis.speak(u);
}

// Read the chosen answer aloud (Vocabulary and Reading). On by default; the child can turn it off.
function speakChoicesOn() {
  try { return localStorage.getItem(SPEAK_CHOICE_KEY) !== "off"; } catch { return true; }
}
function speakChoiceToggleHTML() {
  if (!("speechSynthesis" in window)) return "";
  const on = speakChoicesOn();
  return `<button type="button" class="ghost small speak-toggle" id="speak-toggle" aria-pressed="${on}">${on ? "🔊 Read my answer: On" : "🔇 Read my answer: Off"}</button>`;
}
function bindSpeakChoiceToggle() {
  const b = $("speak-toggle");
  if (!b) return;
  b.onclick = () => {
    const on = !speakChoicesOn();
    try { localStorage.setItem(SPEAK_CHOICE_KEY, on ? "on" : "off"); } catch {}
    if (!on) speechSynthesis.cancel();
    b.setAttribute("aria-pressed", String(on));
    b.textContent = on ? "🔊 Read my answer: On" : "🔇 Read my answer: Off";
  };
}
// Speaks the choice once; returns true when speech started.
function speakChoice(html, onEnd = null) {
  const text = String(html).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
  if (!text || !speakChoicesOn() || !("speechSynthesis" in window)) return false;
  speak(text, 0.9, onEnd);
  return true;
}

function voicePicker() {
  if (!voices.length) return "";
  return `<div class="voice-picker">
    <label for="voice-select">🎙️ Voice</label>
    <select id="voice-select">
      ${voices.map(v => `<option value="${v.voiceURI}" ${v===selectedVoice?'selected':''}>${v.name} (${v.lang})</option>`).join("")}
    </select>
    <button class="ghost small" id="voice-test">Test</button>
  </div>`;
}
function bindVoicePicker() {
  const sel = $("voice-select");
  if (!sel) return;
  sel.onchange = () => {
    selectedVoice = voices.find(v => v.voiceURI === sel.value);
    localStorage.setItem(VOICE_KEY, sel.value);
  };
  $("voice-test").onclick = () => speak("Hi! Listen to this sentence and type the spelling word.");
}

const examIndex = { currentExamId: null, defaultExamId: null, exams: [] };
const data = {};
let currentExam = null;

async function fetchJSON(path) {
  const r = await fetch(`${path}?v=${encodeURIComponent(APP_VERSION)}`, { cache: "no-cache" });
  if (!r.ok) throw new Error(`${path}: HTTP ${r.status}`);
  return r.json();
}

// ---------- Screen lifecycle and navigation ----------
// Every screen declares its parent. Question changes do not create history
// entries; leaving a screen cancels its delayed work and its speech.
let currentScreen = null;
let screenEpoch = 0;
const screenTimers = new Set();
const screenHistory = new Map();
let nextScreenId = 0;
let restoringHistory = false;

const testScreen = () => ({ title: "Tests", render: renderExamPicker });
const homeTrail = () => [testScreen(), { title: "Home", render: renderHome }];
// Screens that open activities directly. Back from such an activity returns to the screen that opened it.
const HUBS = ["Home", "Progress", "Boss Review"];
const screenChain = () => [...(currentScreen?.parents || []), currentScreen].filter(Boolean);
function hubTrail() {
  const chain = screenChain();
  const index = chain.findLastIndex(screen => HUBS.includes(screen.title));
  return index >= 0 ? chain.slice(0, index + 1) : homeTrail();
}
function topicTrail(topic) {
  const labels = { vocab: "Vocabulary", spell: "Phonics & Spelling", grammar: "Grammar", reading: "Reading", listen: "Listening" };
  const chain = screenChain();
  const index = chain.findIndex(screen => screen.title === labels[topic]);
  if (index >= 0) return chain.slice(0, index + 1);
  if (chain.some(screen => HUBS.includes(screen.title))) return hubTrail();
  return [...homeTrail(), { title: labels[topic], render: routes[topic] }];
}
function topicParents(context) {
  if (context?.parents) return context.parents;
  return context?.fromBoss ? [...homeTrail(), { title: "Boss Review", render: bossReview }] : homeTrail();
}

function spellingTrail(list) {
  const trail = topicTrail("spell");
  const viaMenu = screenChain().some(screen => screen.title === list.title);
  return HUBS.includes(trail.at(-1).title) && !viaMenu ? trail : [...trail, { title: list.title, render: () => spellingListMenu(list) }];
}

function enterScreen(title, render, parents = []) {
  screenEpoch++;
  loadRequest++; // Any navigation supersedes unfinished test loading.
  screenTimers.forEach(clearTimeout);
  screenTimers.clear();
  if ("speechSynthesis" in window) speechSynthesis.cancel();
  window.scrollTo({ top: 0, behavior: "instant" });
  const previous = currentScreen;
  currentScreen = { title, render, parents, examId: currentExam?.id || null };
  const loading = title === "Loading test…";
  if (!loading) {
    const sameScreen = previous?.examId === currentScreen.examId &&
      previous?.title === title && previous?.parents.map(p => p.title).join("/") === parents.map(p => p.title).join("/");
    const id = ++nextScreenId;
    screenHistory.set(id, currentScreen);
    const method = !previous || restoringHistory || sameScreen ? "replaceState" : "pushState";
    history[method]({ reviewScreen: id }, "");
    restoringHistory = false;
  }
  const parent = parents.at(-1);
  $("back-btn").disabled = !parent;
  $("back-btn").title = parent ? `Back to ${parent.title}` : "You are at the test list";
  $("home-btn").disabled = !currentExam || title === "Home" || loading;
  $("tests-btn").disabled = title === "Tests";
  $("progress-btn").disabled = !currentExam || title === "Tests" || title === "Progress" || loading;
  $("home-btn").setAttribute("aria-current", title === "Home" ? "page" : "false");
  $("tests-btn").setAttribute("aria-current", title === "Tests" ? "page" : "false");
  $("progress-btn").setAttribute("aria-current", title === "Progress" ? "page" : "false");
  $("screen-path").textContent = [...parents.map(p => p.title), title].join(" / ");
  document.title = `${title} · English Review`;
  syncHeader();
}

function renderContent(html, resetPosition = true) {
  app.innerHTML = html;
  if (!resetPosition) return;
  window.scrollTo({ top: 0, behavior: "instant" });
  app.focus({ preventScroll: true });
}

function scheduleScreen(callback, delay) {
  const epoch = screenEpoch;
  const timer = setTimeout(() => {
    screenTimers.delete(timer);
    if (epoch === screenEpoch) callback();
  }, delay);
  screenTimers.add(timer);
  return timer;
}

function restoreScreen(event) {
  const screen = screenHistory.get(event.state?.reviewScreen);
  restoringHistory = true;
  if (!screen) return renderExamPicker();
  if (screen.title !== "Tests" && screen.examId && screen.examId !== currentExam?.id) {
    return selectExam(screen.examId, screen.render);
  }
  currentScreen = screen; // Rebuild its path from its own parents, not from the screen being left.
  screen.render();
}

// ---------- Progress dashboard ----------
// Completion = activities finished at least once. Outcome = the latest full round
// (reading: the first try when it was logged, because a retry measures memory).
// Review-missed rounds and FoxLand short missions never change either number.
const DASH_LEVELS = [
  { id: "strong", mark: "✓", label: "Strong", hint: "80% or more" },
  { id: "practice", mark: "~", label: "Almost", hint: "60–79%" },
  { id: "focus", mark: "!", label: "Focus here", hint: "under 60%" },
  { id: "done", mark: "•", label: "Done, not scored", hint: "typed answers" },
  { id: "none", mark: "○", label: "Not tried", hint: "" },
];
const DASH_MIN_SCORED = 3; // fewer multiple-choice questions than this is no evidence of a level

function dashActivities() {
  const list = [];
  // open: starts the activity. review: starts only its missed items. ids: the item ids it can save as missed.
  const add = (topic, id, title, count, open, review, ids, missId = id) => {
    if (count > 0) list.push({ topic, id, title: plainText(title), count, open, review, ids: new Set(ids.map(String)), missId });
  };
  const words = data.vocabulary?.words || [];
  const wordIds = items => items.map(w => w.word);
  if (quiz1Enabled()) {
    const spellIds = (data.spelling?.lists || []).flatMap(l => wordIds(l.words || []));
    const vocabMenu = () => vocabularyTopic({ parents: hubTrail() }), spellMenu = () => spellingTopic({ parents: hubTrail() });
    add("vocab", "vocab:q1-practice", "Words in context: practice", words.length, vocabMenu, vocabMenu, wordIds(words), "vocab:q1-context");
    add("vocab", "vocab:q1-test", "Words in context: mini test", words.length, vocabMenu, vocabMenu, wordIds(words), "vocab:q1-context");
    add("spell", "spell:q1-practice", "Spelling words: practice", words.length, spellMenu, spellMenu, spellIds, "spell:q1-recall");
    add("spell", "spell:q1-test", "Spelling words: mini test", words.length, spellMenu, spellMenu, spellIds, "spell:q1-recall");
  }
  const addVocab = (start, title, items, ids) => add("vocab", `vocab:${start}`, title, items.length,
    () => vocabularyTopic({ start, parents: hubTrail() }), () => vocabularyTopic({ start, review: true, parents: hubTrail() }), ids);
  [["definition", "Word → Definition", words], ["word", "Definition → Word", words], ["blank", "Fill in the Blank", words],
    ["synonym", "Synonyms", words.filter(w => w.synonyms?.length)], ["antonym", "Antonyms", words.filter(w => w.antonyms?.length)],
    ["form", "Word Forms", vocabFormItems(words)]].forEach(([start, title, items]) => addVocab(start, title, items, wordIds(items)));
  (data.vocabulary?.practiceSets || []).forEach(s => addVocab(`set:${s.id}`, s.title, s.items, s.items.map(it => it.q)));
  (data.spelling?.lists || []).forEach(l => {
    const id = `spell:${l.id || l.title}`;
    if (l.sortGame) {
      const sortWords = Object.values(l.groups || {}).flat();
      add("spell", id, l.title, sortWords.length, () => sortGame(l), () => sortGame(l, true), sortWords);
    } else if (l.quiz) add("spell", id, l.title, l.items?.length, () => phonicsQuiz(l), () => phonicsQuiz(l, true), (l.items || []).map(it => it.q));
    else {
      add("spell", `${id}:choose`, `${l.title}: Listen & Choose`, l.words?.length, () => spellingChoiceQuiz(l), () => spellingChoiceQuiz(l, true), wordIds(l.words || []));
      add("spell", `${id}:type`, `${l.title}: Type Spelling`, l.words?.length, () => dictation(l), () => dictation(l, true), wordIds(l.words || []));
    }
  });
  grammarSets().forEach(s => add("grammar", `grammar:${s.id}`, s.title, s.items?.length, () => startGrammarSet(s), () => reviewGrammarSet(s), (s.items || []).map(it => it.id || it.q)));
  (data.reading?.passages || []).forEach(p => {
    if (!p.questions?.length) return;
    add("reading", `reading:${p.id || p.title}`, p.title, p.questions.length, () => readPassage(p), () => readPassage(p, true), p.questions.map(q => q.q));
    list.at(-1).scored = p.questions.filter(q => q.choices).length;
  });
  (data.listening?.dialogues || []).forEach(d => add("listen", `listen:${d.id || d.title}`, d.title, d.questions?.length, () => playDialogue(d), () => playDialogue(d, true), (d.questions || []).map(q => q.q)));
  return list.map(a => ({ ...a, ...dashResult(a) }));
}

function dashResult(activity) {
  // Quiz 1 saves some activities per week or as ":independent"; the newest one counts.
  const prefix = `${progressKey(activity.id)}:`;
  const saved = Object.entries(progress)
    .filter(([key]) => key.startsWith(prefix) && !/:review$/.test(key)).map(([, p]) => p);
  const exact = readProgress(activity.id);
  if (exact) saved.push(exact);
  if (!saved.length) return { level: "none", pct: null };
  const latest = saved.reduce((a, b) => (b.lastDate || "") >= (a.lastDate || "") ? b : a);
  let pct = latest.lastScore ?? latest.best, basis = "latest";
  if (activity.topic === "reading") {
    if (activity.scored < DASH_MIN_SCORED) return { level: "done", pct: null };
    const mc = firstReadingAttempt(activity.id.slice("reading:".length))?.answers.filter(x => x.short === undefined) || [];
    if (mc.length) { pct = Math.round(mc.filter(x => x.ok).length / mc.length * 100); basis = "first try"; }
  }
  return { pct, basis, best: Math.max(...saved.map(p => p.best || 0)), level: pct >= 80 ? "strong" : pct >= 60 ? "practice" : "focus" };
}

function dashDaysUntil(date) {
  const [y, m, d] = date.split("-").map(Number);
  return Math.floor(Date.UTC(y, m - 1, d) / 86400000) - dayNumber();
}
function dashDate(date) {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" });
}
const dashWhen = days => days === 0 ? "today" : days === 1 ? "tomorrow" : `in ${days} days`;

// exams.json may give a `schedule` when topics are tested on different days.
// An entry that names one activity (reading:<id>) wins over an entry for its whole topic.
function dashSchedule() {
  return currentExam.schedule || (currentExam.date ? [{ date: currentExam.date, label: "Test day", match: Object.keys(TOPIC_META) }] : []);
}
function dashTest(activity) {
  const schedule = dashSchedule();
  return schedule.find(s => s.match.includes(activity.id)) || schedule.find(s => s.match.includes(activity.topic));
}

// One suggestion per topic and test, soonest test first: a weak round, then something new, then a nearly-there round.
function dashNextSteps(activities) {
  const groups = new Map();
  const finished = dashSchedule().every(s => dashDaysUntil(s.date) < 0);
  activities.forEach(a => {
    const test = dashTest(a);
    if (!finished && test && dashDaysUntil(test.date) < 0) return;
    const key = `${finished ? "" : test?.date || ""}|${a.topic}`;
    if (!groups.has(key)) groups.set(key, { date: finished ? "" : test?.date || "", items: [] });
    groups.get(key).items.push(a);
  });
  const rank = a => a.topic === "reading"
    ? { none: 0, focus: 1, practice: 2 }[a.level]
    : { focus: 0, none: 1, practice: 2 }[a.level];
  const strongShare = g => g.items.filter(a => a.level === "strong").length / g.items.length;
  return [...groups.values()].sort((a, b) => a.date.localeCompare(b.date) || strongShare(a) - strongShare(b))
    .map(g => {
      const pick = g.items.filter(a => rank(a) !== undefined).sort((a, b) => rank(a) - rank(b) || (a.pct ?? 0) - (b.pct ?? 0))[0];
      return pick && { ...pick, date: g.date };
    }).filter(Boolean).slice(0, 3);
}

// Dated full rounds, kept from this version on: the first score plus the ten newest per activity.
function recordRoundHistory(id, pct) {
  const history = ensureExamGame().history ||= {};
  const round = { pct, at: todayString() };
  const entry = history[id] ||= { first: round, count: 0, recent: [] };
  entry.count++;
  entry.recent.push(round);
  if (entry.recent.length > 10) entry.recent.shift();
}
function dashGrowth(activities) {
  const history = ensureExamGame().history || {};
  return activities.filter(a => a.topic !== "reading").flatMap(a => {
    // Compare like with like: each saved variant (for example one week) has its own first round.
    const entry = Object.entries(history).filter(([id, h]) => h.count > 1 && (id === a.id || id.startsWith(`${a.id}:`)))
      .map(([, h]) => h).sort((x, y) => y.recent.at(-1).at.localeCompare(x.recent.at(-1).at))[0];
    return entry ? [{ title: a.title, icon: TOPIC_META[a.topic].icon, first: entry.first.pct, last: entry.recent.at(-1).pct, count: entry.count, at: entry.recent.at(-1).at }] : [];
  }).sort((a, b) => b.at.localeCompare(a.at));
}

function dashDayRounds() {
  const examGame = ensureExamGame();
  const days = {};
  Object.entries(examGame.dates).forEach(([date, d]) => { days[date] = d.completions || 0; });
  (examGame.foxland?.rounds || []).forEach(r => { days[r.at] = (days[r.at] || 0) + 1; });
  return days;
}
function dashDaysHTML() {
  const rounds = dashDayRounds();
  const days = Array.from({ length: 14 }, (_, i) => {
    const date = new Date((dayNumber() - 13 + i) * 86400000).toISOString().slice(0, 10);
    return { date, n: rounds[date] || 0 };
  });
  const max = Math.max(...days.map(d => d.n));
  if (!max) return `<p class="hint">No rounds in the last 14 days. Finish one and it shows here.</p>`;
  const peak = days.findLastIndex(d => d.n === max);
  return `<div class="dash-days" role="list" aria-label="Rounds finished on each of the last 14 days">${days.map((d, i) => {
    const text = `${dashDate(d.date)}: ${d.n} round${d.n === 1 ? "" : "s"}`;
    return `<div class="dash-day" role="listitem" tabindex="0" aria-label="${text}" data-tip="${text}">
      <span class="dash-day-plot">${i === peak || (i === 13 && d.n) ? `<b>${d.n}</b>` : ""}<span class="dash-day-bar" style="--h:${d.n / max}"></span></span>
      <span class="dash-day-label">${i === 13 ? "Today" : i % 3 === 1 ? dashDate(d.date).replace(/^\w+, /, "") : ""}</span>
    </div>`;
  }).join("")}</div>`;
}

const dashCounts = items => Object.fromEntries(DASH_LEVELS.map(l => [l.id, items.filter(a => a.level === l.id).length]));
function dashBarHTML(items) {
  const counts = dashCounts(items);
  return `<span class="dash-bar" aria-hidden="true">${DASH_LEVELS.filter(l => counts[l.id]).map(l => `<span class="dash-${l.id}" style="flex-grow:${counts[l.id]}" title="${l.label}: ${counts[l.id]}"></span>`).join("")}</span>`;
}

function dashTopicHTML(topic, activities) {
  const items = activities.filter(a => a.topic === topic.id);
  if (!items.length) return "";
  const counts = dashCounts(items);
  const scored = items.filter(a => a.pct !== null);
  const weight = scored.reduce((sum, a) => sum + a.count, 0);
  const average = weight ? Math.round(scored.reduce((sum, a) => sum + a.pct * a.count, 0) / weight) : null;
  const test = dashSchedule().find(s => s.match.includes(topic.id));
  const days = test ? dashDaysUntil(test.date) : -1;
  const miss = missedCountForPrefix(topic.id);
  return `<details class="skill-row dash-topic">
    <summary>
      <span class="skill-name">${topic.icon} ${topic.title}</span>
      <span class="dash-average">${average === null ? "No score yet" : `<b>${average}%</b> correct`}</span>
      <span class="skill-score">${items.length - counts.none} / ${items.length} tried</span>
      ${dashBarHTML(items)}
      <span class="dash-counts">${DASH_LEVELS.filter(l => counts[l.id]).map(l => `<span>${l.mark} ${counts[l.id]} ${l.label.toLowerCase()}</span>`).join("")}${days >= 0 ? `<span>📅 ${dashDate(test.date)}</span>` : ""}</span>
    </summary>
    <div class="skill-detail">
      ${topic.id === "reading" ? `<p class="hint">Reading uses the <b>first try</b> when it was recorded.</p><button class="ghost small" id="dash-reading-report">📊 Reading Report: results by skill</button>` : ""}
      ${miss ? `<p>${miss} missed question${miss === 1 ? "" : "s"} to review.</p>` : ""}
      <ul class="dash-activities">${items.map(a => {
        const level = DASH_LEVELS.find(l => l.id === a.level);
        return `<li><button class="link" data-dash-open="${esc(a.id)}">${esc(a.title)}</button>
          <span class="dash-result"><span class="skill-level level-${{ done: "few", none: "few" }[a.level] || a.level}">${level.mark} ${level.label}</span>${a.pct === null ? "" : `<span>${a.pct}%${a.best > a.pct ? ` · best ${a.best}%` : ""}</span>`}</span></li>`;
      }).join("")}</ul>
    </div>
  </details>`;
}

function progressScreen() {
  if (!currentExam) return renderExamPicker();
  enterScreen("Progress", progressScreen, homeTrail());
  const activities = dashActivities();
  const counts = dashCounts(activities);
  const tried = activities.length - counts.none;
  const missedTotal = totalMissedForCurrentExam();
  const practiceDays = Object.values(dashDayRounds()).filter(n => n > 0).length;
  const upcoming = dashSchedule().filter(s => dashDaysUntil(s.date) >= 0).sort((a, b) => a.date.localeCompare(b.date));
  const steps = dashNextSteps(activities);
  const growth = dashGrowth(activities);
  const mean = key => Math.round(growth.reduce((sum, g) => sum + g[key], 0) / growth.length);
  const reason = a => a.level === "none" ? "Not tried yet" : a.level === "focus" ? `${a.pct}% · practice this again` : `${a.pct}% · almost strong`;
  renderContent(`<div class="panel dashboard">
    <h2>⭐ Your Progress</h2>
    <p>${esc(currentExam.title)}</p>
    ${upcoming.length ? `<p class="dash-next-test">📅 Next: <b>${dashDate(upcoming[0].date)}</b> (${dashWhen(dashDaysUntil(upcoming[0].date))}) · ${esc(upcoming[0].label)}</p>` : ""}
    <div class="report-summary">
      <div><b>${tried} / ${activities.length}</b><span>activities tried</span></div>
      <div><b>${counts.strong}</b><span>strong now (80% or more)</span></div>
      <div><b>${practiceDays}</b><span>practice day${practiceDays === 1 ? "" : "s"}</span></div>
      <div><b>${missedTotal}</b><span>missed question${missedTotal === 1 ? "" : "s"} to review</span></div>
    </div>

    ${steps.length ? `<h3>What to do next</h3>
    <div class="dash-steps">${steps.map(a => `<button class="ghost dash-step" data-dash-open="${esc(a.id)}">
      <span class="dash-step-icon" aria-hidden="true">${TOPIC_META[a.topic].icon}</span>
      <span><b>${esc(a.title)}</b><small>${reason(a)}${a.date ? ` · test ${dashDate(a.date)}` : ""}</small></span>
    </button>`).join("")}</div>` : activities.length ? `<p>🌟 Everything left to test is strong. Great work!</p>` : ""}
    ${missedTotal ? `<button class="ghost" id="dash-boss">💥 Review missed questions (${missedTotal})</button>` : ""}

    <h3>Progress by topic</h3>
    <p class="dash-legend">${DASH_LEVELS.filter(l => l.id !== "done" || counts.done).map(l => `<span><i class="dash-${l.id}" aria-hidden="true"></i>${l.mark} ${l.label}${l.hint ? ` (${l.hint})` : ""}</span>`).join("")}</p>
    <div class="skill-list">${topicCards(moduleWeeksLabel()).map(t => dashTopicHTML(t, activities)).join("")}</div>
    <p class="hint">Levels use the latest full round. Review rounds and short FoxLand missions do not change them.</p>

    <h3>Practice in the last 14 days</h3>
    <p class="hint">Rounds finished each day, including reviews${foxlandEnabled() ? " and question missions" : ""}.</p>
    ${dashDaysHTML()}

    <h3>First and latest scores</h3>
    ${growth.length ? `<p>First round <b>${mean("first")}%</b> → latest round <b>${mean("last")}%</b>, on average, across ${growth.length} repeated activit${growth.length === 1 ? "y" : "ies"}.</p>
    <div class="dash-table"><table>
      <thead><tr><th scope="col">Most recent</th><th scope="col">First</th><th scope="col">Latest</th><th scope="col">Change</th></tr></thead>
      <tbody>${growth.slice(0, 6).map(g => {
        const change = g.last - g.first;
        return `<tr><th scope="row">${g.icon} ${esc(g.title)}</th><td>${g.first}%</td><td>${g.last}%</td><td>${change > 0 ? `▲ ${change}` : change < 0 ? `▼ ${-change}` : "= 0"}</td></tr>`;
      }).join("")}</tbody></table></div>` : `<p class="hint">Finish the same activity twice to compare the first and latest scores. Dated scores are saved from December 25, 2026, so earlier rounds are not compared. Reading is left out because a second try is easier.</p>`}

    ${badgesHTML()}
    <details class="reset-section"><summary>Reset progress…</summary>
      <p>Clear scores, missed questions, stars, badges and unfinished reading answers for <b>${esc(currentExam.title)}</b> on this device.</p>
      <p>Other tests, your Reading Report answers and your voice preference will stay the same.</p>
      <button id="reset-btn" class="ghost danger">Reset this test</button>
    </details>
  </div>`);
  document.querySelectorAll("button[data-dash-open]").forEach(b => {
    b.onclick = () => activities.find(a => a.id === b.dataset.dashOpen).open();
  });
  if ($("dash-boss")) $("dash-boss").onclick = bossReview;
  if ($("dash-reading-report")) $("dash-reading-report").onclick = readingReport;
  $("reset-btn").onclick = () => {
    if (!confirm(`Reset progress for ${currentExam.title}? This cannot be undone.`)) return;
    const prefix = `${currentExam.id}:`;
    for (const collection of [progress, missed]) {
      for (const key of Object.keys(collection)) {
        if (key.startsWith(prefix) || (currentExam.id === examIndex.defaultExamId && !key.includes(":"))) delete collection[key];
      }
    }
    delete game[currentExam.id];
    delete drafts[currentExam.id];
    saveProgress(); saveMissed(); saveGame(); saveDrafts();
    progressScreen();
  };
}

function seenExamIds() {
  try { return JSON.parse(localStorage.getItem(SEEN_KEY) || "[]"); } catch { return []; }
}

function markExamsSeen(ids) {
  const seen = new Set(seenExamIds());
  ids.forEach(id => seen.add(id));
  localStorage.setItem(SEEN_KEY, JSON.stringify([...seen]));
}

// Newest test first; falls back to reverse file order when a test has no date.
function sortedExams() {
  return examIndex.exams
    .map((exam, idx) => ({ exam, idx }))
    .sort((a, b) => (b.exam.date || "").localeCompare(a.exam.date || "") || b.idx - a.idx)
    .map(x => x.exam);
}

// Keeps the header in sync with whichever screen is showing.
function syncHeader() {
  const title = $("site-title");
  const bar = $("exam-bar");
  if (!title || !bar) return;
  if (currentExam && currentScreen?.title !== "Tests") {
    title.textContent = `📚 Grade ${currentExam.grade || ""} English Review`.replace("Grade  ", "");
    bar.innerHTML = `<b>${esc(currentExam.title)}</b> · ${esc(currentExam.subtitle)}`;
  } else {
    title.textContent = "📚 English Review";
    bar.textContent = "Choose a test, then practice by topic";
  }
}

function progressKey(topicId) {
  return currentExam ? `${currentExam.id}:${topicId}` : topicId;
}

function missedKey(topicId) {
  return progressKey(topicId);
}

function readProgress(topicId) {
  const key = progressKey(topicId);
  return progress[key] || (currentExam?.id === examIndex.defaultExamId ? progress[topicId] : null);
}

function writeProgress(topicId, pct, counts = null) {
  const key = progressKey(topicId);
  const today = new Date().toISOString().slice(0,10);
  const prev = readProgress(topicId);
  progress[key] = { best: Math.max(prev?.best || 0, pct), lastDate: today, lastScore: pct };
  if (counts) Object.assign(progress[key], { lastCorrect: counts.correct, lastTotal: counts.total, rounds: (prev?.rounds || 0) + 1 });
  saveProgress();
}

function readTopicProgress(topicId) {
  const exact = readProgress(topicId);
  if (!currentExam) return null;

  const prefix = `${currentExam.id}:${topicId}:`;
  const entries = Object.entries(progress)
    .filter(([key]) => key.startsWith(prefix))
    .map(([,value]) => value);
  if (exact && !entries.length) return { text: `Best: ${exact.best}% · ${exact.lastDate}` };
  if (!entries.length) return null;

  const best = Math.max(...entries.map(p => p.best || 0));
  const latest = entries
    .map(p => p.lastDate)
    .filter(Boolean)
    .sort()
    .pop();
  return { text: `Best: ${best}% · ${entries.length} mode${entries.length === 1 ? "" : "s"}${latest ? ` · ${latest}` : ""}` };
}

function recordMissed(topicId, item) {
  const key = missedKey(topicId);
  if (!missed[key]) missed[key] = [];
  const next = { ...item, missedAt: new Date().toISOString().slice(0,10) };
  const idx = missed[key].findIndex(x => x.id === next.id);
  if (idx >= 0) missed[key][idx] = next;
  else missed[key].push(next);
  ensureExamGame().hadMissed = true;
  saveMissed();
  saveGame();
}

function clearMissed(topicId, id) {
  const key = missedKey(topicId);
  if (!missed[key]) return;
  missed[key] = missed[key].filter(x => x.id !== id);
  if (!missed[key].length) delete missed[key];
  saveMissed();
}

function missedItems(topicId) {
  return missed[missedKey(topicId)] || [];
}

function missedCount(topicId) {
  return missedItems(topicId).length;
}

function missedCountForPrefix(topicId) {
  if (!currentExam) return 0;
  const prefix = `${currentExam.id}:${topicId}`;
  return Object.entries(missed)
    .filter(([key]) => key === prefix || key.startsWith(`${prefix}:`))
    .reduce((sum, [,items]) => sum + items.length, 0);
}

const DATA_FILES = ["vocabulary", "spelling", "grammar", "reading", "listening"];
let loadRequest = 0;

async function loadExam(examId) {
  const request = ++loadRequest;
  const exam = examIndex.exams.find(e => e.id === examId && e.available);
  if (!exam) return false;
  try {
    const values = await Promise.all(DATA_FILES.map(f => fetchJSON(`data/exams/${exam.id}/${f}.json`)));
    const gameConfig = exam.game ? await fetchJSON(`data/exams/${exam.id}/game.json`) : null;
    if (request !== loadRequest) return false;
    // Commit the entire test together; never render a mixture of two tests.
    DATA_FILES.forEach((f, i) => { data[f] = values[i]; });
    data.game = gameConfig;
    currentExam = exam;
    localStorage.setItem(EXAM_KEY, exam.id);
    markExamsSeen([exam.id]);
    return true;
  } catch (error) {
    if (request === loadRequest) showLoadError(error, () => selectExam(examId));
    return false;
  }
}

function showLoadError(error, retry) {
  enterScreen("Unable to load", retry, [testScreen()]);
  renderContent(`<div class="panel"><h2>Couldn't load this test</h2>
    <p>Please check your connection and try again.</p>
    <p class="exam-label">${esc(error.message)}</p>
    <button id="retry-load">Try again</button></div>`);
  $("retry-load").onclick = retry;
}

async function loadAll() {
  try {
    const index = await fetchJSON("data/exams.json");
    Object.assign(examIndex, index);
    const saved = examIndex.exams.find(e => e.id === localStorage.getItem(EXAM_KEY) && e.available);
    const featured = examIndex.exams.find(e => e.id === examIndex.currentExamId && e.available);
    const newFeatured = featured && saved?.id !== featured.id && !seenExamIds().includes(featured.id);
    if (saved && !newFeatured) await selectExam(saved.id);
    else renderExamPicker();
  } catch (error) {
    showLoadError(error, loadAll);
  }
}

async function selectExam(examId, destination = renderHome) {
  enterScreen("Loading test…", () => selectExam(examId), [testScreen()]);
  renderContent('<div class="panel" role="status"><h2>Loading your test…</h2></div>');
  if (await loadExam(examId)) destination();
}

function renderExamPicker() {
  enterScreen("Tests", renderExamPicker);
  const seen = new Set(seenExamIds());
  // "New" is only for the featured test, and only for devices that have used the app before.
  const returningVisitor = seen.size > 0 || !!localStorage.getItem(EXAM_KEY);
  const exams = sortedExams();
  renderContent(`
    <div class="panel">
      <h2>Choose a test to practice</h2>
      <div class="cards">
        ${exams.map(exam => {
          const isLatest = exam.id === examIndex.currentExamId;
          const isNew = isLatest && returningVisitor && exam.available && !seen.has(exam.id);
          const isCurrent = exam.id === currentExam?.id;
          return `
          <button type="button" ${exam.available ? "" : "disabled"} class="card exam-card ${exam.available ? "" : "disabled"} ${isLatest ? "featured" : ""}" data-exam="${exam.id}">
            ${isNew ? `<span class="pill new">New</span>` : isLatest ? `<span class="pill latest">Latest</span>` : ""}
            <div class="icon">${exam.available ? "📘" : "🗂️"}</div>
            <h2>${esc(exam.title)}</h2>
            <div>${esc(exam.subtitle)}</div>
            ${exam.date ? `<div class="exam-date">Test date: ${esc(exam.date)}</div>` : ""}
            <div class="progress">${esc(exam.status)}${isCurrent ? " · currently selected" : ""}</div>
          </button>`;
        }).join("")}
      </div>
    </div>`);
  // Once the picker has been shown, nothing on it is "new" any more.
  markExamsSeen(exams.filter(e => e.available).map(e => e.id));
  syncHeader();
  document.querySelectorAll(".card[data-exam]").forEach(c => {
    const exam = examIndex.exams.find(e => e.id === c.dataset.exam);
    if (exam?.available) c.onclick = () => selectExam(exam.id);
  });
}

// ---------- Home ----------
function moduleWeeksLabel() {
  if (currentExam?.module && currentExam?.weeks) return `Module ${currentExam.module} W${currentExam.weeks}`;
  const match = currentExam?.subtitle.match(/Module\s+(\d+).*Weeks?\s+([0-9-]+)/i);
  return match ? `Module ${match[1]} W${match[2]}` : currentExam?.subtitle || "Current test";
}

function grammarLabel() {
  return (data.grammar?.title || "Grammar")
    .replace(/^Grammar\s*[—-]\s*/, "")
    .replace(/^(.+?)\s*\(My Next Grammar,\s*/, "$1 (")
    .replace("Lessons ", "L")
    .replace("Lesson ", "L");
}

function topicCards(moduleLabel) {
  return [
    { ...TOPIC_META.vocab, desc: `${moduleLabel} words` },
    { ...TOPIC_META.spell, desc: "Dictation + sound sorts" },
    { ...TOPIC_META.grammar, desc: grammarLabel() },
    { ...TOPIC_META.reading, desc: "Anchor charts + passages" },
    { ...TOPIC_META.listen, desc: "Dialogue + questions" },
  ];
}

function dailyMissionsHTML() {
  const today = ensureTodayGame();
  const missions = dailyMissions();
  const { done, total } = dailyMissionCount();
  if (!missions.length) return "";
  return `<div class="mission-panel">
    <div class="mission-head">
      <div>
        <h3>Today's Missions</h3>
        <p class="mission-help">${esc(data.game?.missionHelp || "Finish each round to complete a mission. Reading and listening require the full activity. Missions reset each day; earned badges stay.")}</p>
        <p>${done}/${total} complete</p>
      </div>
      <div class="mission-ring" aria-label="${done} of ${total} daily missions complete">${done}/${total}</div>
    </div>
    <div class="mission-list">
      ${missions.map(m => {
        const meta = TOPIC_META[m.topic];
        const complete = missionDone(m, today);
        return `<button class="mission ${complete ? "complete" : ""}" data-mission-topic="${meta.id}">
          <span>${complete ? "✓" : meta.icon}</span>
          <span>${m.text}</span>
        </button>`;
      }).join("")}
    </div>
  </div>`;
}

function badgeHTML(badge, earned, isNew = false) {
  return `<div class="badge ${earned ? "earned" : "locked"}${isNew ? " newly-earned" : ""}">
    <img class="badge-image" src="${esc(badge.image)}" alt="" width="112" height="112" loading="lazy" decoding="async">
    <strong class="badge-name">${esc(badge.name)}</strong>
    <span class="badge-status">${earned ? (isNew ? "★ Just unlocked!" : "✓ Unlocked") : "🔒 Locked"}</span>
    <span class="badge-description">${esc(badge.desc)}</span>
  </div>`;
}

function badgesHTML() {
  const examGame = ensureExamGame();
  // A correct final answer may be followed by navigation before the round ends.
  const recovered = unlockBadges("status", NaN);
  if (recovered.length) saveGame();
  const badges = activeBadges();
  const count = badges.filter(b => examGame.badges[b.id]).length;
  return `<div class="badges-panel">
    <h3>🐱🦊 Cat &amp; Fox Badge Collection</h3>
    <p class="badge-collection-progress">${count} / ${badges.length} unlocked · ${esc(data.game?.badgeIntro || "Complete quests with your cat and fox companions!")}</p>
    <div class="badges">
      ${badges.map(b => badgeHTML(b, !!examGame.badges[b.id], recovered.some(earned => earned.id === b.id))).join("")}
    </div>
  </div>`;
}

// FoxLand is a short-session home for tests whose game.json has a `foxland.home`
// block (Quiz 2 and the Fall Final). Its scores never replace a complete practice
// set's record; missed items keep their original topic IDs.
function foxlandEnabled() { return !!(currentExam && foxlandContent().home); }
const FOXLAND_DECOR = [
  { id: "flag", icon: "🚩", name: "FoxLand flag", stars: 0 },
  { id: "garden", icon: "🌻", name: "Sunflower garden", stars: 8 },
  { id: "treehouse", icon: "🌳", name: "Treetop hideout", stars: 20 },
  { id: "telescope", icon: "🔭", name: "Star observatory", stars: 40 },
  { id: "rocket", icon: "🚀", name: "Rescue rocket", stars: 70 }
];
function foxlandState() {
  const state = ensureExamGame();
  state.foxland ||= { rounds: [], decor: "flag" };
  return state.foxland;
}
function foxlandContent() { return data.game?.foxland || {}; }
function foxlandInteractiveStats(session) {
  const first = session.answers.flatMap(a => Object.values(a.first));
  return { total: first.length, correct: first.filter(f => f.ok && !f.hinted).length,
    hints: session.answers.reduce((n, a) => n + a.hints.length, 0),
    corrected: session.answers.reduce((n, a) => n + a.corrected.length, 0) };
}
function foxlandNotebookHTML() {
  const sessions = (foxlandState().interactive || []).filter(s => s.answers.some(a => Object.keys(a.first).length)).slice(-5).reverse();
  if (!sessions.length) return "";
  return `<details class="fox-badge-drawer"><summary>📝 My mission notebook</summary><div class="panel"><p class="hint">Your five most recent interactive missions. Hints and corrections stay separate from first choices.</p>${sessions.map(s => {
    const score = foxlandInteractiveStats(s);
    return `<article class="fox-attempt-record"><b>${s.kind === "foxbot" ? "🤖 Repair FoxBot" : "🔎 Evidence Detective"}</b><p>${esc(s.at)} · ${s.status === "complete" ? "✓ Completed" : "Not completed"}</p><p>${score.correct}/${score.total} independent first choices · ${score.hints} hints · ${score.corrected} corrections</p></article>`;
  }).join("")}</div></details>`;
}
function foxlandComicHTML() {
  const comic = foxlandContent().comic;
  if (!comic) return "";
  const state = foxlandState();
  const unlocked = Math.min(3, state.rounds.length);
  const route = comic.routes.find(r => r.id === state.comicRoute);
  return `<section class="fox-base" aria-labelledby="fox-comic-title"><span class="fox-eyebrow">YOUR NEXT CHAPTER</span><h3 id="fox-comic-title">📖 ${esc(comic.title)}</h3><p class="hint">${unlocked}/3 panels unlocked. Each completed FoxLand mission reveals one panel.</p>
    <div class="fox-comic-grid">${comic.panels.map((panel, i) => `<article class="fox-comic-panel"><h4>${i + 1}. ${i < unlocked ? esc(panel.title) : "A mystery awaits…"}</h4>${i < unlocked ? `<div class="fox-comic-frame fox-comic-frame-${i}"><img src="${esc(comic.image)}" alt="${esc(panel.alt)}" width="1280" height="720" loading="lazy"></div><p>${esc(panel.caption)}</p>${i === 2 && route ? `<p class="fox-comic-ending">${esc(route.ending)}</p>` : ""}` : `<div class="fox-comic-lock"><span aria-hidden="true">🔒</span><p>Finish ${i + 1 - unlocked} more mission${i === unlocked ? "" : "s"} to reveal this panel.</p></div>`}</article>`).join("")}</div>
    ${unlocked >= 2 ? `<fieldset class="fox-comic-routes"><legend>President, choose your crew’s gear!</legend>${comic.routes.map(r => `<button type="button" id="fox-route-${r.id}" class="ghost" data-fox-route="${r.id}" aria-pressed="${r.id === state.comicRoute}">${esc(r.label)}${r.id === state.comicRoute ? " ✓" : ""}</button>`).join("")}<p class="hint">${route ? "Your choice changes the final line. You can try the other ending too." : "Choose a tool to write your own ending."}</p></fieldset>` : ""}</section>`;
}
function foxlandDetectiveMenu() {
  if (!foxlandEnabled()) return renderHome();
  enterScreen("Evidence Detective", foxlandDetectiveMenu, homeTrail());
  const cases = foxlandContent().detective || [];
  renderContent(`<section class="panel"><span class="fox-eyebrow">READ · DECIDE · PROVE IT</span><h2>🔎 Evidence Detective</h2><p>Choose a case. Read the complete article, answer one question, then tap the sentence that proves it.</p><p class="hint">This is guided practice. Your first choices, hints, and corrections have their own record.</p><div class="practice-list">${cases.map(c => {
    const p = data.reading.passages.find(p => p.id === c.passageId);
    return `<button data-fox-case="${esc(c.id)}">${esc(p?.title || c.id)}<small class="fox-block-hint">1 article · 1 answer + 1 evidence hunt</small></button>`;
  }).join("")}</div></section>`);
  document.querySelectorAll("button[data-fox-case]").forEach(b => { b.onclick = () => foxlandInteractive("detective", b.dataset.foxCase); });
}
// Sentence choices stay inside the complete article. Headings stay as headings;
// authored evidence strings are checked against these same normalized sentences.
function foxlandEvidenceParagraphs(passage) {
  return passage.body.split(/\n+/).filter(block => block.trim()).map(block => {
    const text = plainText(block).replace(/\s+([,.;:!?])/g, "$1");
    const match = text.match(/^(\d+)\s+([\s\S]+)$/);
    return match ? { number: +match[1], sentences: match[2].split(/(?<=[.!?])\s+(?=[A-Z“"])/) } : { heading: text };
  });
}
function foxlandHasSeenPassage(id) {
  return foxlandEnabled() && !!foxlandState().seenPassages?.includes(id);
}
function foxlandInteractive(kind, caseId) {
  if (!foxlandEnabled()) return renderHome();
  const config = foxlandContent();
  const isBot = kind === "foxbot";
  const chosenCase = isBot ? null : config.detective?.find(c => c.id === caseId);
  const passage = chosenCase ? data.reading.passages.find(p => p.id === chosenCase.passageId) : null;
  const question = passage?.questions[chosenCase?.questionIndex];
  const items = isBot ? shuffle([
    ...shuffle((config.foxbot || []).filter(q => q.errorIndex !== null)).slice(0, 4),
    ...shuffle((config.foxbot || []).filter(q => q.errorIndex === null)).slice(0, 2)
  ]) : question ? [chosenCase] : [];
  if (!items.length) return renderHome();
  const title = isBot ? "Repair FoxBot" : "Evidence Detective";
  enterScreen(isBot ? title : passage.title, () => foxlandInteractive(kind, caseId), isBot ? homeTrail() : [...homeTrail(), { title, render: foxlandDetectiveMenu }]);
  const epoch = screenEpoch;
  const state = foxlandState();
  state.interactive ||= [];
  const session = { kind, at: todayString(), status: "playing", answers: items.map(q => ({ id: q.id, first: {}, hints: [], tries: {}, corrected: [] })) };
  state.interactive.push(session);
  if (state.interactive.length > 80) state.interactive.shift();
  if (passage) {
    state.seenPassages ||= [];
    if (!state.seenPassages.includes(passage.id)) state.seenPassages.push(passage.id);
  }
  saveGame();
  let index = 0, stage = isBot ? "judge" : "answer", feedback = null, finished = false;
  const labels = { judge: "Check", locate: "Find the word", repair: "Repair", answer: "Answer", evidence: "Evidence" };
  const active = () => !finished && screenEpoch === epoch;
  function finish(partial = false) {
    if (!active()) return;
    finished = true;
    session.status = partial ? "ended" : "complete";
    const score = foxlandInteractiveStats(session);
    session.score = score;
    saveGame();
    const reward = !partial && score.total ? recordFoxlandRound({ id: kind }, score.correct, score.total) : "";
    renderContent(`<section class="panel"><h2>${partial ? "⏸️ Stopped for now" : isBot ? "🤖 FoxBot is ready for action!" : "🔎 Case closed!"}</h2>${reward}<div class="fox-interactive-stats"><p><b>${score.correct}/${score.total}</b> independent first choices</p><p><b>${score.hints}</b> hints used · <b>${score.corrected}</b> corrections completed</p></div><p class="hint">A correction is a win of its own. It never replaces your first-choice record.${partial ? " Finish a whole mission on your next visit to earn stars." : ""}</p><details><summary>See my mission record</summary>${session.answers.map((a, i) => `<article class="fox-attempt-record"><b>${esc(isBot ? items[i].tokens.join(" ") : question.q)}</b><ul>${Object.entries(a.first).map(([key, f]) => `<li>${labels[key]}: ${f.ok ? "✓ correct" : "✗ to review"}${f.hinted ? " · with a hint" : " · without hints"}${a.corrected.includes(key) ? " · corrected later ✓" : ""}</li>`).join("")}</ul></article>`).join("")}</details><button id="fox-interactive-home">🏡 Back to my base</button><button class="ghost" id="fox-interactive-again">${isBot ? "Another FoxBot mission" : "Choose another case"}</button></section>`);
    $("fox-interactive-home").onclick = renderHome;
    $("fox-interactive-again").onclick = isBot ? () => foxlandInteractive("foxbot") : foxlandDetectiveMenu;
  }
  function hintText() {
    if (isBot) return stage === "locate" ? `${config.locateHint} ${items[index].hint}` : items[index].hint;
    return stage === "evidence" ? `Look in paragraph ${chosenCase.paragraph}. Find the sentence that directly supports your answer.` : "Compare every word in the statement with what the article actually says.";
  }
  function choose(value, ok) {
    if (!active() || feedback) return;
    const record = session.answers[index];
    record.tries[stage] = (record.tries[stage] || 0) + 1;
    record.first[stage] ||= { picked: value, ok, hinted: record.hints.includes(stage) };
    if (ok && !record.first[stage].ok && !record.corrected.includes(stage)) record.corrected.push(stage);
    saveGame();
    feedback = { ok, text: ok ? (isBot && (stage === "repair" || items[index].errorIndex === null) ? items[index].explanation : stage === "evidence" ? chosenCase.explanation : "✓ Good detective work. Ready for the next step?") : "That needs another look. You can use a hint, then try again." };
    render(false);
    $("fox-interactive-feedback").focus();
  }
  function advance() {
    if (!active() || !feedback?.ok) return;
    feedback = null;
    if (isBot && stage === "judge" && items[index].errorIndex !== null) stage = "locate";
    else if (isBot && stage === "locate") stage = "repair";
    else if (!isBot && stage === "answer") stage = "evidence";
    else {
      index++;
      if (index >= items.length) return finish();
      stage = isBot ? "judge" : "answer";
    }
    render();
  }
  function render(resetPosition = true) {
    const item = items[index], record = session.answers[index];
    const locked = !!feedback;
    let body = "", allSentences = [];
    if (isBot) {
      body = `<div class="foxbot-avatar" aria-hidden="true">🤖</div><p class="foxbot-speech">${stage === "locate" ? item.tokens.map((word, i) => `<button class="fox-word-token" data-fox-token="${i}" ${locked ? "disabled" : ""}>${esc(word)}</button>`).join(" ") : item.tokens.map((word, i) => i === item.errorIndex && stage === "repair" ? `<mark>${esc(word)}</mark>` : esc(word)).join(" ")}</p><h3>${stage === "judge" ? "Can FoxBot send this sentence?" : stage === "locate" ? "Tap the word that needs fixing." : "Choose the replacement word."}</h3><div class="choices">${stage === "judge" ? `<button data-fox-choice="good" ${locked ? "disabled" : ""}>✓ Looks good</button><button data-fox-choice="fix" ${locked ? "disabled" : ""}>🔧 Needs a repair</button>` : stage === "repair" ? shuffle([...item.choices.keys()]).map(i => `<button data-fox-choice="${i}" ${locked ? "disabled" : ""}>${esc(item.choices[i])}</button>`).join("") : ""}</div>`;
    } else {
      const paragraphs = foxlandEvidenceParagraphs(passage);
      body = `<h3>${esc(passage.title)}</h3><div class="fox-detective-question"><b>${esc(question.q)}</b><p>${stage === "answer" ? "Read the complete article below, then choose your answer." : `Your answer: ${esc(question.choices[question.answer])}. Now tap the sentence in the article that proves it.`}</p></div><div class="passage fox-detective-passage">${paragraphs.map(p => p.sentences ? `<p><b>${p.number}.</b> ${p.sentences.map(sentence => {
        const i = allSentences.push(sentence) - 1;
        return stage === "evidence" ? `<button class="fox-evidence-sentence" data-fox-evidence="${i}" ${locked ? "disabled" : ""}>${esc(sentence)}</button>` : esc(sentence);
      }).join(" ")}</p>` : `<p class="fox-article-heading">${esc(p.heading)}</p>`).join("")}</div>${stage === "answer" ? `<div class="choices">${shuffle([...question.choices.keys()]).map(i => `<button data-fox-choice="${i}" ${locked ? "disabled" : ""}>${esc(question.choices[i])}</button>`).join("")}</div>` : ""}`;
    }
    renderContent(`<section class="panel"><div class="fox-section-head"><span class="fox-eyebrow">${isBot ? `MESSAGE ${index + 1} OF ${items.length}` : "ONE ARTICLE · TWO STEPS"}</span><span class="tag">${labels[stage]}</span></div><h2>${isBot ? "🔧 Repair FoxBot" : "🔎 Evidence Detective"}</h2>${isBot ? `<p class="hint">Some messages are already correct. Check before you repair!</p>` : ""}${body}<div class="fox-interactive-feedback ${feedback ? feedback.ok ? "feedback good" : "feedback bad" : ""}" id="fox-interactive-feedback" tabindex="-1" role="status">${feedback ? `<p>${esc(feedback.text)}</p>${feedback.ok ? `<button id="fox-interactive-next">Next →</button>` : `<button id="fox-interactive-retry">Try again</button>`}` : ""}</div>${record.hints.includes(stage) ? `<p class="fox-stage-hint">💡 ${esc(hintText())}</p>` : !feedback?.ok ? `<button class="ghost small" id="fox-interactive-hint">💡 Give me a hint</button>` : ""}<div><button class="ghost small" id="fox-interactive-end">Stop here · see my record</button></div></section>`, resetPosition);
    document.querySelectorAll("button[data-fox-choice]").forEach(b => { b.onclick = () => {
      const value = b.dataset.foxChoice;
      choose(value, isBot ? stage === "judge" ? value === (item.errorIndex === null ? "good" : "fix") : +value === item.answer : +value === question.answer);
    }; });
    document.querySelectorAll("button[data-fox-token]").forEach(b => { b.onclick = () => choose(+b.dataset.foxToken, +b.dataset.foxToken === item.errorIndex); });
    document.querySelectorAll("button[data-fox-evidence]").forEach(b => { b.onclick = () => choose(+b.dataset.foxEvidence, [chosenCase.evidence, ...(chosenCase.alsoAccept || [])].includes(allSentences[+b.dataset.foxEvidence])); });
    if (feedback?.ok) $("fox-interactive-next").onclick = advance;
    else if (feedback) $("fox-interactive-retry").onclick = () => { if (!active() || feedback?.ok) return; feedback = null; render(false); };
    if (!record.hints.includes(stage) && !feedback?.ok) $("fox-interactive-hint").onclick = () => {
      if (!active() || feedback?.ok || record.hints.includes(stage)) return;
      record.hints.push(stage); saveGame(); render(false);
    };
    $("fox-interactive-end").onclick = () => finish(true);
  }
  render();
}
function foxlandQuests() {
  const rounds = foxlandState().rounds;
  const vocabCount = rounds.filter(r => r.id === "signals").length;
  const grammarCount = rounds.filter(r => r.id === "rescue").length;
  const sets = (data.grammar.practiceSets || []).filter(s => s.items?.length);
  const { quests, grammarSets = [] } = foxlandContent().home;
  const preferred = grammarSets
    .map(id => sets.find(s => s.id === id)).filter(Boolean);
  const pool = preferred.length ? preferred : sets;
  return [
    { id: "signals", topic: "vocab", ...quests.vocab, mode: ["word", "blank", "definition"][vocabCount % 3], count: Math.min(6, data.vocabulary.words.length) },
    { id: "rescue", topic: "grammar", ...quests.grammar, setId: pool[grammarCount % pool.length]?.id, count: Math.min(6, pool[grammarCount % pool.length]?.items.length || 0) }
  ].filter(q => q.count > 0);
}
function startFoxlandQuest(id) {
  const quest = foxlandQuests().find(q => q.id === id);
  if (!quest) return;
  if (quest.topic === "vocab") vocabularyTopic({ foxland: quest });
  else grammarTopic({ foxland: quest });
}
function recordFoxlandRound(quest, correct, total) {
  const state = foxlandState();
  const examGame = ensureExamGame();
  const starsEarned = 5 + Math.round(5 * correct / total);
  const before = examGame.stars;
  state.rounds.push({ id: quest.id, at: todayString(), correct, total });
  if (state.rounds.length > 200) state.rounds.splice(0, state.rounds.length - 200);
  examGame.stars += starsEarned;
  ensureTodayGame().stars += starsEarned;
  const unlocked = FOXLAND_DECOR.filter(d => d.stars > before && d.stars <= examGame.stars);
  saveGame();
  return `<div class="fox-reward" role="status"><span class="fox-reward-icon" aria-hidden="true">🦊</span><h3>Mission complete, President Fox Lover!</h3><p>Your crew is back at base. <b>+${starsEarned} stars</b></p>${unlocked.map(d => `<p>${d.icon} New base decoration: <b>${d.name}</b>!</p>`).join("")}${state.rounds.length <= 3 && foxlandContent().comic ? `<p>📖 A new comic panel is waiting at your base!</p>` : ""}<p class="hint">${correct === total ? "Every signal is clear!" : "You can revisit your choices in the mission record."} One mission is a good place to stop.</p></div>`;
}
function foxlandBaseHTML() {
  const state = foxlandState();
  const stars = ensureExamGame().stars;
  const chosen = FOXLAND_DECOR.find(d => d.id === state.decor && d.stars <= stars) || FOXLAND_DECOR[0];
  const next = FOXLAND_DECOR.find(d => d.stars > stars);
  return `<section class="fox-base" aria-labelledby="fox-base-title">
    <div class="fox-section-head"><div><span class="fox-eyebrow">MAKE IT YOURS</span><h3 id="fox-base-title">Your rescue base</h3></div><span class="fox-star-count">⭐ ${stars}</span></div>
    <div class="fox-base-scene"><span class="fox-base-companion" aria-hidden="true">🦊</span><span class="fox-base-house" aria-hidden="true">🏡</span><span class="fox-base-decoration" aria-hidden="true">${chosen.icon}</span><span class="fox-base-caption">${chosen.name}</span></div>
    <p class="fox-base-help">${next ? `${next.stars - stars} more stars to unlock ${next.icon} ${next.name.toLowerCase()}.` : "Your whole collection is unlocked. Pick your favorite!"} Unlocks use your total stars; choosing costs nothing.</p>
    <div class="fox-decor-grid">${FOXLAND_DECOR.map(d => `<button type="button" id="fox-decor-${d.id}" class="fox-decor ${d.id === chosen.id ? "selected" : ""}" data-fox-decor="${d.id}" aria-pressed="${d.id === chosen.id}" ${d.stars > stars ? "disabled" : ""}><span aria-hidden="true">${d.icon}</span><b>${d.name}</b><small>${d.stars > stars ? `🔒 ${d.stars} stars` : d.id === chosen.id ? "✓ On display" : "Display"}</small></button>`).join("")}</div>
  </section>`;
}
// The next test and one suggested activity, so the first button on Home is the most useful one.
function nextTestHTML(step) {
  const next = dashSchedule().filter(s => dashDaysUntil(s.date) >= 0).sort((a, b) => a.date.localeCompare(b.date))[0];
  if (!next) return "";
  return `<section class="next-test" aria-labelledby="next-test-title">
    <div>
      <h2 id="next-test-title">📅 Next test: ${dashDate(next.date)} <span>(${dashWhen(dashDaysUntil(next.date))})</span></h2>
      <p>${esc(next.label)}</p>
      ${step ? `<p class="next-test-step">Try this now: ${TOPIC_META[step.topic].icon} ${TOPIC_META[step.topic].title}, <b>${esc(step.title)}</b></p>` : `<p class="next-test-step">🌟 Everything left to test is strong.</p>`}
    </div>
    <div class="next-test-actions">${step ? `<button id="next-test-start">Practice now →</button>` : ""}<button id="next-test-more" class="ghost">See my progress</button></div>
  </section>`;
}

function renderFoxlandHome(resetPosition = true) {
  const state = foxlandState();
  const today = state.rounds.filter(r => r.at === todayString());
  const quests = foxlandQuests();
  const missed = totalMissedForCurrentExam();
  const home = foxlandContent().home;
  const step = dashNextSteps(dashActivities())[0];
  const testDay = topicId => {
    const test = dashSchedule().find(s => s.match.includes(topicId));
    return test && dashDaysUntil(test.date) >= 0 ? `Test ${dashDate(test.date)}` : "";
  };
  renderContent(`<div class="fox-home">
    ${nextTestHTML(step)}
    <section class="fox-hero" aria-labelledby="fox-title">
      <img class="fox-hero-art" src="${esc(home.image)}" alt="${esc(home.imageAlt)}" width="1280" height="720">
      <div class="fox-hero-copy"><span class="fox-eyebrow">${esc(home.eyebrow)}</span><h2 id="fox-title">Small missions. Big fox energy.</h2><p>Welcome back, President Fox Lover. Your crew is ready.</p><div class="fox-hero-pills"><span>🦊 You’re in command</span><span>⭐ ${ensureExamGame().stars} stars</span></div></div>
    </section>
    <section class="fox-missions" aria-labelledby="fox-missions-title"><div class="fox-section-head"><div><span class="fox-eyebrow">PICK YOUR ADVENTURE</span><h3 id="fox-missions-title">One little mission. Then you decide.</h3></div>${today.length ? `<span class="fox-today">✓ ${today.length} completed today</span>` : ""}</div><p class="fox-section-intro">Six questions, no countdown. Finish one to bring your crew home.</p>
      <div class="fox-mission-grid">${quests.map(q => `<button class="fox-mission-card" data-fox-quest="${q.id}"><span class="fox-mission-icon" aria-hidden="true">${esc(q.icon)}</span><span class="fox-eyebrow">${esc(q.place)}</span><strong>${esc(q.title)}</strong><span>${esc(q.story)}</span><span class="fox-mission-meta">${q.count} questions · ${q.topic === "vocab" ? "Vocabulary" : "Grammar"} · +5–10 ⭐</span><span class="fox-mission-go">Let’s go →</span></button>`).join("")}</div>
    </section>
    <section class="fox-hands-on"><span class="fox-eyebrow">TRY SOMETHING HANDS-ON</span><h3>You’re the expert.</h3><div class="fox-mission-grid"><button class="fox-mission-card" id="foxbot-start"><span class="fox-mission-icon" aria-hidden="true">🤖</span><strong>Repair FoxBot</strong><span>Check the message. Tap the mistake. Make the repair.</span><span class="fox-mission-meta">6 messages · some are already correct</span><span class="fox-mission-go">Check FoxBot →</span></button><button class="fox-mission-card" id="fox-detective-start"><span class="fox-mission-icon" aria-hidden="true">🔎</span><strong>Evidence Detective</strong><span>Read the article, then find the sentence that proves your answer.</span><span class="fox-mission-meta">1 article · answer + evidence</span><span class="fox-mission-go">Choose a case →</span></button></div></section>
    ${foxlandBaseHTML()}
    ${foxlandComicHTML()}
    ${foxlandNotebookHTML()}
    <section class="panel fox-practice"><h3>Keep exploring</h3><p>${esc(home.explore)}</p><div class="fox-explore-grid">${topicCards(moduleWeeksLabel()).filter(t => topicIsAvailable(t.id)).map(t => `<button class="ghost" data-fox-topic="${t.id}">${t.icon} ${t.title}${testDay(t.id) ? `<small>${testDay(t.id)}</small>` : ""}</button>`).join("")}</div>${missed ? `<button class="boss-button" id="boss-review">💥 Boss Review · ${missed} to revisit</button>` : `<p class="hint">✨ Your review queue is clear.</p>`}</section>
    <details class="fox-full-practice"><summary>📋 Full practice & daily missions</summary><div class="panel"><p>Short missions have their own records. Complete a full set here for test scores, daily missions, and badges.</p>${dailyMissionsHTML()}<div class="cards quest-map">${topicCards(moduleWeeksLabel()).filter(t => topicIsAvailable(t.id)).map(t => `<button class="card quest-card" data-topic="${t.id}"><span class="icon">${t.icon}</span><h3>${t.title}</h3><span>${esc(readTopicProgress(t.id)?.text || "Not tried yet")}</span></button>`).join("")}</div></div></details>
    <details class="fox-badge-drawer"><summary>🏅 Your badge collection</summary>${badgesHTML()}</details>
  </div>`, resetPosition);
  document.querySelectorAll("button[data-fox-quest]").forEach(b => { b.onclick = () => startFoxlandQuest(b.dataset.foxQuest); });
  if ($("next-test-start") && step) $("next-test-start").onclick = step.open;
  if ($("next-test-more")) $("next-test-more").onclick = progressScreen;
  $("foxbot-start").onclick = () => foxlandInteractive("foxbot");
  $("fox-detective-start").onclick = foxlandDetectiveMenu;
  document.querySelectorAll("button[data-fox-route]").forEach(b => { b.onclick = () => {
    if (state.rounds.length < 2 || !foxlandContent().comic.routes.some(r => r.id === b.dataset.foxRoute)) return;
    state.comicRoute = b.dataset.foxRoute; saveGame(); renderFoxlandHome(false);
    $(`fox-route-${state.comicRoute}`).focus();
  }; });
  document.querySelectorAll("button[data-fox-decor]").forEach(b => { b.onclick = () => {
    const decor = FOXLAND_DECOR.find(d => d.id === b.dataset.foxDecor);
    if (!decor || decor.stars > ensureExamGame().stars) return;
    state.decor = decor.id; saveGame(); renderFoxlandHome(false);
    $(`fox-decor-${decor.id}`).focus();
  }; });
  document.querySelectorAll("button[data-fox-topic]").forEach(b => { b.onclick = () => routes[b.dataset.foxTopic](); });
  document.querySelectorAll("button[data-topic]").forEach(b => { b.onclick = () => routes[b.dataset.topic](); });
  document.querySelectorAll("button[data-mission-topic]").forEach(b => { b.onclick = () => routes[b.dataset.missionTopic](); });
  if ($("boss-review")) $("boss-review").onclick = bossReview;
}

function renderHome() {
  if (!currentExam) return renderExamPicker();
  enterScreen("Home", renderHome, [testScreen()]);
  if (foxlandEnabled()) return renderFoxlandHome();
  const moduleLabel = moduleWeeksLabel();
  const topics = topicCards(moduleLabel).filter(t => topicIsAvailable(t.id));
  const examGame = ensureExamGame();
  const today = ensureTodayGame();
  const missedTotal = totalMissedForCurrentExam();
  renderContent(`
    <div class="panel">
      <div class="quest-header">
        <div>
          <h2>${esc(currentExam.title)} Quest Map</h2>
          <p class="exam-label">Choose a topic to start practicing.</p>
        </div>
        <div class="stars-box">
          <span>⭐</span>
          <b>${examGame.stars}</b>
          <small>stars</small>
        </div>
      </div>
      ${dailyMissionsHTML()}
      ${missedTotal ? `<button id="boss-review" class="boss-button">💥 Boss Review · ${missedTotal} missed</button>` : `<div class="boss-clear">${activeBadges().some(b => (b.rule?.type === "bossClear" || b.id === "boss_defeated") && examGame.badges[b.id]) ? "💥 Boss defeated: no missed questions waiting." : "No missed questions waiting. Wrong answers will appear in Boss Review."}</div>`}
      <h3>Quest Map</h3>
      <div class="cards quest-map">
        ${topics.map(t => {
          const p = readTopicProgress(t.id);
          const miss = missedCountForPrefix(t.id);
          const pStr = p ? p.text : "Not tried yet";
          const doneToday = !!today.topics[t.id];
          return `<button type="button" class="card quest-card ${doneToday ? "done-today" : ""}" data-topic="${t.id}">
            <div class="icon">${t.icon}</div>
            <div class="quest-place">${t.place}</div>
            <h2>${t.title}</h2>
            <div>${t.desc}</div>
            <div class="progress">${doneToday ? "Today complete · " : ""}${pStr}${miss ? ` · ${miss} to review` : ""}</div>
          </button>`;
        }).join("")}
      </div>
      ${badgesHTML()}
    </div>`);
  syncHeader();
  document.querySelectorAll(".card").forEach(c => {
    c.onclick = () => routes[c.dataset.topic]();
  });
  document.querySelectorAll("button[data-mission-topic]").forEach(b => {
    b.onclick = () => routes[b.dataset.missionTopic]();
  });
  if ($("boss-review")) $("boss-review").onclick = bossReview;
}

// Missed questions that can still be practiced, by topic, biggest group first.
function bossTopics() {
  const seen = new Set();
  const groups = dashActivities().filter(a => !seen.has(a.missId) && seen.add(a.missId)).map(a => {
    // A question that was removed from the practice can never be answered, so it stops waiting here.
    missedItems(a.missId).filter(m => !a.ids.has(String(m.id))).forEach(m => clearMissed(a.missId, m.id));
    return { ...a, missed: missedCount(a.missId) };
  }).filter(a => a.missed);
  return topicCards(moduleWeeksLabel()).map(t => {
    const activities = groups.filter(a => a.topic === t.id).sort((a, b) => b.missed - a.missed);
    return { ...t, activities, missed: activities.reduce((sum, a) => sum + a.missed, 0) };
  }).filter(t => t.missed);
}

function bossReview() {
  enterScreen("Boss Review", bossReview, homeTrail());
  const topics = bossTopics();

  if (!topics.length) {
    const badges = unlockBadges("reading:boss-clear", 100);
    saveGame();
    const end = roundEnd({});
    renderContent(`
      <div class="panel boss-panel">
        <h2>💥 Boss Defeated</h2>
        <p>No missed questions are waiting right now.</p>
        ${gameRewardHTML({ starsEarned: 0, badges })}
        ${end.html}
      </div>`);
    end.bind();
    return;
  }

  renderContent(`
    <div class="panel boss-panel">
      <h2>💥 Boss Review</h2>
      <p>Tap a topic to practice your missed questions. Answer them all correctly to beat the boss!</p>
      <div class="boss-list">
        ${topics.map(t => `<button data-boss-topic="${t.id}" class="boss-card">
          <span class="boss-icon">${t.icon}</span>
          <span><b>${t.title}</b> <small>${t.missed} missed question${t.missed === 1 ? "" : "s"} · ${t.activities.length > 1 ? "starts with" : "in"} ${esc(t.activities[0].title)}</small></span>
        </button>`).join("")}
      </div>
    </div>`);
  document.querySelectorAll("button[data-boss-topic]").forEach(b => {
    b.onclick = () => topics.find(t => t.id === b.dataset.bossTopic).activities[0].review();
  });
}

// One set of buttons for the end of every round. The main button is the most useful next step:
// redo what was missed, then the rest of Boss Review, then the next suggested activity.
function roundEnd({ activityId = "", missed = 0, redo, again, back = currentScreen.parents.at(-1), suggest = true }) {
  const inBoss = screenChain().some(screen => screen.title === "Boss Review") && currentScreen.title !== "Boss Review";
  let main = null;
  if (missed && redo) main = { id: "finish-missed", label: `Redo the ${missed} missed`, run: redo };
  else if (inBoss) {
    const left = bossTopics().reduce((sum, t) => sum + t.missed, 0);
    main = { id: "finish-continue", label: left ? `💥 Next missed questions (${left} left) →` : "💥 Finish Boss Review →", run: bossReview };
  } else if (suggest) {
    const step = dashNextSteps(dashActivities().filter(a => a.id !== activityId))[0];
    if (step) main = { id: "finish-continue", label: `Next: ${TOPIC_META[step.topic].icon} ${esc(step.title)} →`, run: step.open };
  }
  const buttons = [
    main,
    again && { id: "finish-next", label: "🔁 Practice again", run: again },
    back && back.title !== (inBoss && main?.run === bossReview ? "Boss Review" : "") && { id: "finish-back", label: `Back to ${esc(back.title)}`, run: back.render },
  ].filter(Boolean);
  return {
    html: `<div class="round-end">${buttons.map((b, i) => `<button id="${b.id}"${i ? ' class="ghost"' : ""}>${b.label}</button>`).join("")}</div>`,
    bind: () => buttons.forEach(b => { $(b.id).onclick = () => b.run(); }),
  };
}

// ---------- Generic Quiz Runner ----------
function runQuiz(topicId, title, items, getQ, options = {}) {
  const parents = options.parents || topicTrail(topicCategory(topicId));
  options = { ...options, parents }; // "Practice again" keeps the same way back.
  enterScreen(title, () => runQuiz(topicId, title, items, getQ, options), parents);
  // items: array; getQ(item) -> {prompt, choices, answer, extra?}
  if (!items.length) {
    renderContent(`
      <div class="panel">
        <h2>${title}</h2>
        <p>No review items are available right now.</p>
      </div>`);
    return;
  }
  let i = 0, correct = 0, finished = false;
  const missed = [];
  const log = []; // every answered question, in order: {prompt, picked, answer, ok}
  const order = shuffle([...items.keys()]);
  const itemId = options.itemId || ((item) => item.id || item.word || item.q);
  const itemLabel = options.itemLabel || ((item) => item.word || item.q || "Question");

  function step() {
    if (options.speakChoice && "speechSynthesis" in window) speechSynthesis.cancel();
    if (i >= order.length) return finish();
    const item = items[order[i]];
    const { prompt, choices, answer, extra, explanation } = getQ(item);
    const choiceOrder = shuffle([...choices.keys()]);
    renderContent(`
      <div class="panel">
        ${options.foxland ? `<div class="fox-quiz-brief"><span aria-hidden="true">${options.foxland.icon}</span><div><b>${esc(options.foxland.title)}</b><small>${esc(options.foxland.story)}</small></div></div>` : ""}
        <div class="quiz-status">
          <span class="quiz-count">Question <b>${i + 1}</b> of ${order.length}</span>
          <span class="quiz-tally"><span class="tally-good">✅ <b id="tally-good">${correct}</b></span><span class="tally-bad">❌ <b id="tally-bad">${missed.length}</b></span></span>
        </div>
        <div class="progress-bar" role="progressbar" aria-label="Progress" aria-valuemin="0" aria-valuemax="${order.length}" aria-valuenow="${i}"><div style="transform:scaleX(${i/order.length})"></div></div>
        <h2>${title}</h2>
        ${extra || ""}
        <div class="question">${prompt}</div>
        <div class="choices">
          ${choiceOrder.map(idx => `<button data-idx="${idx}">${choices[idx]}</button>`).join("")}
        </div>
        <div class="feedback" id="fb" role="status" aria-live="polite"></div>
        <div class="quiz-tools">
          ${i > 0 ? `<button type="button" class="ghost small" id="quiz-end">End round · see results</button>` : ""}
          ${options.speakChoice ? speakChoiceToggleHTML() : ""}
        </div>
      </div>`);
    if ($("quiz-end")) $("quiz-end").onclick = () => finish(true);
    if (options.speakChoice) bindSpeakChoiceToggle();
    let pickedAnswer = false;
    document.querySelectorAll(".choices button").forEach(b => {
      b.onclick = () => {
        if (pickedAnswer) return;
        pickedAnswer = true;
        const picked = +b.dataset.idx;
        const isCorrect = picked === answer;
        const epoch = screenEpoch;
        let speechDone = false, afterSpeech = null;
        const spoke = !!options.speakChoice && speakChoice(choices[picked], () => {
          speechDone = true;
          if (afterSpeech && epoch === screenEpoch) afterSpeech();
        });
        const id = String(itemId(item));
        document.querySelectorAll(".choices button").forEach(x => {
          x.disabled = true;
          if (+x.dataset.idx === answer) x.classList.add("correct");
          else if (x === b) x.classList.add("wrong");
        });
        const fb = $("fb");
        log.push({ prompt: String(prompt).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim(), picked: choices[picked], answer: choices[answer], ok: isCorrect });
        if (isCorrect) {
          correct++;
          clearMissed(topicId, id);
          fb.textContent = "✅ Correct!";
          fb.className = "feedback good";
        }
        else { missed.push({ item, picked: choices[picked], answer: choices[answer] });
               recordMissed(topicId, { id, label: itemLabel(item), title });
               fb.innerHTML = `❌ The answer is <b>${choices[answer]}</b>.`;
               fb.className = "feedback bad"; }
        // A wrong answer waits for the child to read the correct one; a right answer moves on by itself.
        if ($("tally-good")) { $("tally-good").textContent = correct; $("tally-bad").textContent = missed.length; }
        if ($("quiz-end")) $("quiz-end").disabled = true;
        if (explanation || !isCorrect) {
          fb.innerHTML += `${explanation ? `<p>${esc(explanation)}</p>` : ""}<button id="quiz-next">Next →</button>`;
          let moved=false;
          $("quiz-next").onclick=()=>{if(moved)return;moved=true;i++;step();};
          $("quiz-next").focus();
        } else if (!spoke) {
          scheduleScreen(() => { i++; step(); }, 700);
        } else {
          // Let the spoken answer finish before the next question; fall back if onend never fires.
          let moved = false;
          const go = () => { if (moved || epoch !== screenEpoch) return; moved = true; i++; step(); };
          afterSpeech = () => scheduleScreen(go, 300);
          if (speechDone) afterSpeech();
          scheduleScreen(go, 7000);
        }
      };
    });
    if (options.afterRender) options.afterRender(item);
    if (options.onStep) options.onStep(item);
  }

  function finish(early = false) {
    if (finished) return;
    const answered = log.length;
    if (early && !answered) return step();
    finished = true;
    const partial = early && answered < order.length;
    const total = partial ? answered : order.length;
    const pct = Math.round((correct/total)*100);
    // Only a full round saves a best score or earns rewards; an early stop just shows the record.
    let reward = null, foxReward = "";
    if (!partial) {
      if (options.foxland && !options.reviewOnly) foxReward = recordFoxlandRound(options.foxland, correct, total);
      else {
        if (!options.reviewOnly) writeProgress(options.progressId || topicId, pct, { correct, total });
        reward = recordGameCompletion(topicId, pct, correct, order.length, { reviewOnly: !!options.reviewOnly, historyId: options.progressId || topicId });
      }
    }
    const redo = () => runQuiz(topicId, title, missed.map(m => m.item), getQ, { ...options, foxland: undefined, reviewOnly: true });
    const again = () => runQuiz(topicId, title, items, getQ, options);
    const end = options.foxland ? null : roundEnd({ activityId: topicId, missed: missed.length, redo, again: options.reviewOnly ? null : again, back: options.endBack, suggest: !partial });
    const row = (m, n) => `<li class="${m.ok ? "ok" : "miss"}"><span class="result-mark" aria-label="${m.ok ? "correct" : "wrong"}">${m.ok ? "✅" : "❌"}</span><span><span class="result-q">${n}. ${esc(m.prompt)}</span><br>${m.ok ? `<b>${m.answer}</b>` : `Answer: <b>${m.answer}</b> · you said: <s>${m.picked}</s>`}</span></li>`;
    renderContent(`
      <div class="panel">
        <h2>${partial ? "⏸️ Round ended" : options.foxland ? "🏁 Crew safely home!" : "🎉 Done!"}</h2>
        ${foxReward}
        <div class="result-summary">
          <span class="tally-good">✅ <b>${correct}</b> right</span>
          <span class="tally-bad">❌ <b>${missed.length}</b> wrong</span>
          <span>${partial ? `${answered} of ${order.length} answered` : `${pct}%`}</span>
        </div>
        ${partial ? `<p class="exam-label">${options.foxland ? "Finish the mission to earn stars." : "Best score saves only after a full round."} Wrong answers are already saved for review.</p>` : ""}
        ${options.foxland ? `<p class="hint">Short mission record · full practice scores stay separate.</p><button id="fox-return">🏡 Back to my base</button>` : ""}
        ${!missed.length && !partial ? "<p>Perfect score! 🌟</p>" : ""}
        ${end ? end.html : ""}
        ${reward ? gameRewardHTML(reward) : ""}
        <details class="result-log" ${missed.length ? "open" : ""}><summary>Answer record (${answered})</summary>
          <ol class="result-list">${log.map((m, n) => row(m, n + 1)).join("")}</ol>
        </details>
        ${end ? "" : `<button id="finish-next" class="ghost">🔁 Practice again</button>
        ${missed.length ? `<button class="ghost" id="finish-missed">Redo the ${missed.length} missed</button>` : ""}`}
      </div>`);
    if (end) return end.bind();
    $("fox-return").onclick = renderHome;
    $("finish-next").onclick = again;
    if (missed.length) $("finish-missed").onclick = redo;
  }

  step();
}

// Optional 16:9 illustration on a practice set or list (`image`, `imageAlt`), shown above each question.
function setBanner(set) {
  return set?.image ? `<img class="set-banner" src="${esc(set.image)}" alt="${esc(set.imageAlt || "")}" width="1280" height="720" decoding="async">` : "";
}
function shuffle(a) { for (let i=a.length-1;i>0;i--) { const j=Math.floor(Math.random()*(i+1)); [a[i],a[j]]=[a[j],a[i]]; } return a; }

function emptyTopic(title) {
  renderContent(`
    <div class="panel">
      <h2>${title}</h2>
      <p>This section does not have practice items yet.</p>
    </div>`);
}

// ---------- Quiz 1: learn, recall, correct, and check ----------
// All new UI is exam-scoped. Existing progress/missed/game stores stay unchanged.
function quiz1Enabled() { return currentExam?.id === '2026-10-quiz1'; }
function quiz1WeekHTML(week = 0) {
  return `<label class="q1-week">Week <select id="q1-week">${[0,1,2,3].map(n => `<option value="${n}" ${n === week ? 'selected' : ''}>${n ? `Week ${n}` : 'All weeks'}</option>`).join('')}</select></label>`;
}
function quiz1Words(week = 0) { return data.vocabulary.words.filter(w => !week || w.week === week); }
function quiz1Lists(week = 0) {
  return data.spelling.lists.filter(l => !week || l.week === week || l.weeks?.includes(week))
    .map(l => week && l.items && l.weeks ? { ...l, practiceWeek: week, items: l.items.filter(q => q.week === week) } : l);
}
function quiz1ModeHTML(kind, week = 0) {
  const missKey = kind === 'vocab' ? 'vocab:q1-context' : 'spell:q1-recall';
  const candidates = kind === 'vocab' ? quiz1Words(week).map(w => w.word) : quiz1Lists(week).flatMap(l => (l.words || []).map(w => w.word));
  const due = missedItems(missKey).filter(m => candidates.includes(m.id)).length;
  return `<section class="q1-modes" aria-label="Learning path">
    <p>Learn the words, practise with help, then check what you remember.</p>
    <div class="q1-mode-grid"><button id="q1-learn">📚 Learn</button><button id="q1-practice">✍️ Practice</button><button id="q1-test">🎯 Mini test · up to 10 words</button></div>
    ${due ? `<button id="q1-review" class="ghost">Review missed (${due})</button>` : ''}
    <p class="q1-note">Only independent first answers count toward your score. Hints and corrections are shown separately.</p>
  </section>`;
}
function bindQuiz1Modes(kind, context = {}) {
  const week = context.week || 0;
  const parent = () => kind === 'vocab' ? vocabularyTopic(context) : spellingTopic(context);
  const parents = [...topicParents(context), {title: kind === 'vocab' ? 'Vocabulary' : 'Phonics & Spelling', render: parent}];
  $('q1-week').onchange = () => (kind === 'vocab' ? vocabularyTopic : spellingTopic)({...context, week: Number($('q1-week').value)});
  $('q1-learn').onclick = () => quiz1Learn(kind, week, parents);
  const launch = (mode, reviewOnly = false) => {
    const missKey = kind === 'vocab' ? 'vocab:q1-context' : 'spell:q1-recall';
    const ids = new Set(missedItems(missKey).map(m => m.id));
    let items = kind === 'vocab'
      ? quiz1Words(week).filter(w => w.contexts?.length).map(w => {
          const q = w.contexts[Math.floor(Math.random() * w.contexts.length)];
          return {id:w.word, answer:q.answer, prompt:q.prompt, explanation:q.explanation, hint:`${w.definition} · Starts with “${q.answer[0]}”.`, label:w.word, bank:q.choices};
        })
      : quiz1Lists(week).flatMap(l => (l.words || []).map(w => ({id:w.word, answer:w.word, sentence:w.sentence, explanation:w.pattern, hint:w.pattern, label:w.word})));
    if (reviewOnly) items = items.filter(w => ids.has(w.id));
    if (mode === 'test') items = shuffle([...items]).slice(0,10);
    quiz1Recall({items, mode, kind, missKey, title: kind === 'vocab' ? 'Vocabulary in context' : 'Spelling', topicId:`${kind}:q1-${mode}:week${week}${reviewOnly ? ':review' : ''}`, parents});
  };
  $('q1-practice').onclick = () => launch('practice');
  $('q1-test').onclick = () => launch('test');
  if ($('q1-review')) $('q1-review').onclick = () => launch('practice', true);
}
function quiz1Learn(kind, week, parents) {
  enterScreen('Learn', () => quiz1Learn(kind, week, parents), parents);
  const words = kind === 'vocab' ? quiz1Words(week) : quiz1Lists(week).flatMap(l => l.words || []);
  renderContent(`<div class="panel"><h2>📚 Learn · ${week ? `Week ${week}` : 'All weeks'}</h2><p>Look, listen, then return to Practice. Learning cards do not change scores.</p>${voicePicker()}<div class="q1-cards">${words.map((w,i) => `<article class="q1-card">${kind === 'vocab' && w.image ? `<img src="${esc(w.image)}" alt="${esc(w.imageAlt || '')}" width="120" height="120" loading="lazy">` : ''}<h3>${esc(w.word)}</h3><p>${esc(w.definition || w.pattern)}</p><p><i>${esc(w.example || w.sentence)}</i></p><button class="ghost" data-q1-audio="${i}" aria-label="Listen to ${esc(w.word)}">🔊 Listen</button></article>`).join('')}</div></div>`);
  bindVoicePicker();
  document.querySelectorAll('[data-q1-audio]').forEach(b => b.onclick = () => {
    const w=words[+b.dataset.q1Audio]; speak(`${w.word}. ${w.example || w.sentence} ${w.word}.`);
  });
}
// A small edit-distance alignment. Mark extra, missing and replaced letters explicitly,
// not by color alone; a dropped letter must not make every following letter look wrong.
function quiz1LetterFeedback(guess, answer) {
  const a=[...guess], b=[...answer];
  const d=Array.from({length:a.length+1},(_,i)=>Array.from({length:b.length+1},(_,j)=>i===0?j:j===0?i:0));
  for(let i=1;i<=a.length;i++) for(let j=1;j<=b.length;j++) d[i][j]=Math.min(d[i-1][j]+1,d[i][j-1]+1,d[i-1][j-1]+(a[i-1]===b[j-1]?0:1));
  let i=a.length,j=b.length,parts=[];
  while(i||j) {
    if(i&&j&&a[i-1]===b[j-1]) {parts.push(esc(b[j-1]));i--;j--;}
    else if(i&&j&&d[i][j]===d[i-1][j-1]+1) {parts.push(`<mark>${esc(a[i-1])} → ${esc(b[j-1])}</mark>`);i--;j--;}
    else if(j&&d[i][j]===d[i][j-1]+1) {parts.push(`<mark>+${esc(b[j-1])}</mark>`);j--;}
    else {parts.push(`<del>${esc(a[i-1])}</del>`);i--;}
  }
  return `<span class="q1-letters">${parts.reverse().join(' ')}</span><small>+ add a missing letter · → replace · crossed out = remove</small>`;
}
function quiz1Recall(config) {
  const {items, mode, kind, title, topicId, missKey, parents}=config;
  enterScreen(`${title} · ${mode === 'test' ? 'Mini test' : 'Practice'}`, () => quiz1Recall(config), parents);
  if(!items.length) {renderContent('<div class="panel"><h2>Nothing to review</h2><p>Choose another week or start a new practice.</p></div>');return;}
  const queue=shuffle([...items]).map(item=>({item,retest:false}));
  const initialTotal=items.length;
  let index=0, independent=0, hinted=0, corrected=0, retestCorrect=0, retestTotal=0, finished=false;
  const firstMisses=[];
  function finish() {
    if(finished)return; finished=true;
    const pct=Math.round(100*independent/initialTotal);
    writeProgress(topicId,pct);
    const reward=recordGameCompletion(topicId,pct,independent,initialTotal,{reviewOnly:/:review(:|$)/.test(topicId)});
    renderContent(`<div class="panel"><h2>Round complete</h2><div class="q1-results"><p><b>Independent first answers: ${independent} / ${initialTotal} (${pct}%)</b></p><p>Words with hints: ${hinted}</p><p>Corrections completed: ${corrected}</p><p>Independent rechecks: ${retestCorrect} / ${retestTotal}</p></div><p>Corrections and hints do not raise your first-answer score.</p>${gameRewardHTML(reward)}${firstMisses.length ? `<h3>Words that needed support</h3><ul>${firstMisses.map(x=>`<li><b>${esc(x.item.label)}</b>: ${esc(x.guess || '(blank)')} → ${esc(x.item.answer)}${x.hinted?' (hint used)':''}<br>${esc(x.item.explanation || '')}</li>`).join('')}</ul>`:''}<button id="q1-again">Practice again</button><button id="q1-done" class="ghost">Back to ${esc(parents.at(-1).title)}</button></div>`);
    $('q1-again').onclick=()=>quiz1Recall({...config,mode:'practice',topicId:topicId.replace(':q1-test:',':q1-practice:').replace(/(:retry)?$/,':retry')});
    $('q1-done').onclick=()=>parents[parents.length-1].render();
  }
  function step() {
    if(index>=queue.length)return finish();
    const {item,retest}=queue[index];
    let usedHint=false, submitted=false, correction=false, advanced=false;
    const firstSeen=queue.slice(0,index).filter(q=>!q.retest).length;
    renderContent(`<div class="panel q1-session"><h2>${esc(title)} · ${mode==='test'?'Mini test':'Practice'}</h2><p>${retest?'🔁 Recheck — no hint this time':`First answers: ${firstSeen} / ${initialTotal}`}</p>${kind==='spell'?`${voicePicker()}<p>Listen: word → sentence → word. Type the spelling word.</p><button id="q1-play" class="ghost">🔊 Replay</button><button id="q1-slow" class="ghost">🐢 Slower</button><p class="q1-note">Sound unavailable? Check your device volume and an English voice before answering.</p>`:`<p class="question">${esc(item.prompt)}</p>`}<form id="q1-form"><label for="q1-answer">${kind==='spell'?'Spelling word':'Use a Quiz 1 vocabulary word in the correct form'}</label><input id="q1-answer" type="text" autocomplete="off" autocorrect="off" autocapitalize="none" spellcheck="false" maxlength="64" required><button type="submit">${mode==='test'?'Save answer':'Check'}</button></form>${mode==='practice'&&!retest?'<button id="q1-hint" class="ghost">Show a hint (not an independent answer)</button>':''}<div id="q1-hint-text"></div><div id="q1-feedback" aria-live="polite"></div><div id="q1-actions"></div></div>`);
    $('q1-answer').focus();
    const play=(rate=.9)=>speak(`${item.answer}. ${item.sentence} ${item.answer}.`,rate);
    if(kind==='spell') {bindVoicePicker();$('q1-play').onclick=()=>play();$('q1-slow').onclick=()=>play(.65);play();}
    if(mode==='practice'&&!retest) $('q1-hint').onclick=()=>{if(submitted||correction)return;usedHint=true;$('q1-hint-text').innerHTML=`<p>${esc(item.hint)}</p>${item.bank ? `<div class="q1-bank" aria-label="Word bank">${shuffle([...item.bank]).map(w=>`<span>${esc(w)}</span>`).join('')}</div>` : ''}`;};
    const next=()=>{if(advanced)return;advanced=true;index++;step();};
    const nextButton=()=>{$('q1-actions').innerHTML='<button id="q1-next">Next</button>';$('q1-next').onclick=()=>{ $('q1-next').disabled=true;next(); };};
    const feedback=guess=>`<p>Your answer: <b>${esc(guess)}</b></p><p>Correct answer: <b>${esc(item.answer)}</b></p>${quiz1LetterFeedback(guess,item.answer)}<p>${esc(item.explanation || '')}</p>`;
    function hideAndRetry() {
      correction=true; submitted=false;
      $('q1-feedback').textContent='Answer hidden. Type it again from memory.';
      $('q1-hint-text').textContent=''; $('q1-actions').innerHTML='';
      $('q1-answer').value=''; $('q1-answer').disabled=false;
      $('q1-form').querySelector('button').disabled=false;
      if(mode==='practice'&&!retest) $('q1-hint').disabled=true;
      $('q1-answer').focus();
    }
    function retryButton() {
      $('q1-actions').innerHTML='<button id="q1-hide">Hide answer and try again</button>';
      $('q1-hide').onclick=hideAndRetry;
    }
    $('q1-form').onsubmit=e=>{
      e.preventDefault();if(submitted)return;
      const guess=$('q1-answer').value.trim().toLowerCase();
      if(!guess)return;
      submitted=true;$('q1-answer').disabled=true;$('q1-form').querySelector('button').disabled=true;
      if(mode==='practice'&&!retest) $('q1-hint').disabled=true;
      const correct=guess===item.answer.toLowerCase();
      if(correction) {
        if(correct){corrected++;$('q1-feedback').textContent='✓ Correction completed. Your first-answer score stays the same.';nextButton();}
        else{$('q1-feedback').innerHTML=feedback(guess);retryButton();}
        return;
      }
      if(retest) {retestTotal++;if(correct)retestCorrect++;}
      else {if(correct&&!usedHint)independent++;if(usedHint)hinted++;}
      if(correct&&!usedHint) clearMissed(missKey,item.id);
      else {
        recordMissed(missKey,{id:item.id,label:item.label,title});
        if(!retest) {
          firstMisses.push({item,guess,hinted:usedHint});
          if(mode==='practice') queue.splice(Math.min(index+4,queue.length),0,{item,retest:true});
        }
      }
      if(mode==='test') {$('q1-feedback').textContent='Answer saved. Results appear at the end.';nextButton();return;}
      if(correct) {$('q1-feedback').textContent=usedHint?'✓ Correct with a hint. We will check it again.':'✓ Correct without a hint!';nextButton();}
      else {$('q1-feedback').innerHTML=feedback(guess);retryButton();}
    };
  }
  step();
}

// ---------- Vocabulary ----------
const posKey = (w) => String(w.pos || "").split(/[\s/]+/)[0].toLowerCase();
const wordForms = (w) => {
  if (w.forms?.length) return [...new Set([w.word, ...w.forms])];
  const base = w.word.toLowerCase();
  const pos = posKey(w);
  const cvc = /[^aeiou][aeiou][^aeiouwxy]$/.test(base) && base.length <= 4;
  const sForm = /(s|sh|ch|x|o)$/.test(base) ? base + "es" : /[^aeiou]y$/.test(base) ? base.slice(0, -1) + "ies" : base + "s";
  if (pos === "v") {
    const ed = /e$/.test(base) ? base + "d" : /[^aeiou]y$/.test(base) ? base.slice(0, -1) + "ied" : cvc ? base + base.slice(-1) + "ed" : base + "ed";
    const ing = /[^e]e$/.test(base) ? base.slice(0, -1) + "ing" : cvc ? base + base.slice(-1) + "ing" : base + "ing";
    return [base, sForm, ed, ing];
  }
  if (pos === "n") return [base, sForm];
  return [base];
};
// Words that make a fair Word Forms question.
function vocabFormItems(words) {
  return words.map(w => {
    if (quiz1Enabled() && w.contexts?.length) {
      const forms = [...new Set([w.word, ...w.contexts.map(q => q.answer)])];
      return forms.length > 1 ? {...w, forms} : null;
    }
    const forms = wordForms(w);
    if (forms.length < 2) return null;
    const re = new RegExp(`\\b(${w.word}\\w*)`, "i");
    const sentences = [w.example, ...(w.examples || [])].filter(s => {
      const m = s && s.match(re);
      return m && forms.includes(m[1].toLowerCase());
    });
    // Only words that actually appear in two or more different forms make a fair question.
    const usedForms = new Set(sentences.map(s => s.match(re)[1].toLowerCase()));
    return usedForms.size >= 2 ? { ...w, forms, formSentences: sentences } : null;
  }).filter(Boolean);
}

function vocabularyTopic(context = {}) {
  // A direct start opens its round without adding a menu to the browser history.
  if (!context.start && !context.foxland) enterScreen("Vocabulary", () => vocabularyTopic(context), topicParents(context));
  const words = quiz1Enabled() ? quiz1Words(context.week || 0) : data.vocabulary.words;
  if (!words.length) return emptyTopic("Vocabulary");
  const vocabKey = name => `vocab:${name}`;
  const reviewCount = name => missedItems(vocabKey(name)).filter(m => words.some(w => w.word === m.id)).length;
  const vocabOptions = (name, reviewOnly = false) => ({reviewOnly, foxland: context.foxland, speakChoice: true, progressId: `${vocabKey(name)}${quiz1Enabled() && context.week ? ':week'+context.week : ''}`, parents: context.foxland ? homeTrail() : context.start ? topicParents(context) : [...topicParents(context), {title:'Vocabulary',render:()=>vocabularyTopic(context)}], itemId:w=>w.word, itemLabel:w=>w.word});
  const missedDef = reviewCount("definition");
  const missedWord = reviewCount("word");
  const missedBlank = reviewCount("blank");
  const missedSyn = reviewCount("synonym");
  const missedAnt = reviewCount("antonym");

  const synWords = words.filter(w => w.synonyms && w.synonyms.length);
  const antWords = words.filter(w => w.antonyms && w.antonyms.length);

  const reviewWords = (topicId) => words.filter(w => missedItems(topicId).some(m => m.id === w.word));
  // Distractors share the word's part of speech when enough exist, so the student
  // cannot eliminate choices by grammar alone (e.g. a noun blank with verb options).
  // A word's optional `avoid` list names words/phrases that also fit its questions; they are never offered as wrong choices.
  const avoidSet = (w) => new Set((w.avoid || []).map(a => a.toLowerCase()));
  const wrongsFor = (w, n = 3) => {
    const avoid = avoidSet(w);
    // extraDistractors: wrong-answer-only words for a part of speech the list has too few of (Quiz 2 adverbs).
    const others = [...words, ...(data.vocabulary.extraDistractors || [])].filter(x => x.word !== w.word && !avoid.has(x.word.toLowerCase()));
    const same = others.filter(x => posKey(x) === posKey(w));
    const pool = same.length >= n ? same : others;
    return shuffle(pool).slice(0, n);
  };
  const wordIllustration = (w) => w.image
    ? `<img class="vocab-image" src="${esc(w.image)}" alt="${esc(w.imageAlt || 'Vocabulary illustration')}" width="192" height="192" decoding="async">`
    : "";
  const startDefinition = (items = words, review = false) => runQuiz(vocabKey("definition"), "Word → Definition", items, (w) => {
    const wrongs = wrongsFor(w);
    const choices = shuffle([w, ...wrongs]).map(x => x.definition);
    return { prompt: `What does <b>${w.word}</b> (${w.pos}) mean?`, choices, answer: choices.indexOf(w.definition), extra: wordIllustration(w) };
  }, vocabOptions("definition", review));
  const startWord = (items = words, review = false) => runQuiz(vocabKey("word"), "Definition → Word", items, (w) => {
    const wrongs = wrongsFor(w);
    const choices = shuffle([w, ...wrongs]).map(x => x.word);
    return { prompt: `Which word means: <i>"${w.definition}"</i>?`, choices, answer: choices.indexOf(w.word), extra: wordIllustration(w) };
  }, vocabOptions("word", review));
  const startBlank = (items = words, review = false) => runQuiz(vocabKey("blank"), "Fill in the Blank", items, (w) => {
    if (quiz1Enabled() && w.contexts?.length) {
      const q = w.contexts[Math.floor(Math.random() * w.contexts.length)];
      return {prompt:esc(q.prompt), choices:q.choices, answer:q.choices.indexOf(q.answer), explanation:q.explanation};
    }
    const re = new RegExp(`\\b${w.word}\\w*`, "i");
    const sentences = [w.example, ...(w.examples || [])].filter(s => s && re.test(s));
    const sentence = (sentences.length ? sentences : [w.example])[Math.floor(Math.random() * (sentences.length || 1))];
    const blanked = sentence.replace(re, "____");
    const wrongs = wrongsFor(w);
    const choices = shuffle([w, ...wrongs]).map(x => x.word);
    return { prompt: blanked, choices, answer: choices.indexOf(w.word) };
  }, vocabOptions("blank", review));

  // ---- Word Forms: "Some words may need to be changed" (homework Part B skill) ----
  // Builds inflected forms for verbs and nouns; a word can override with `forms: [...]`.
  const formItems = vocabFormItems(words);
  const missedForm = reviewCount("form");
  const startForm = (items = formItems, review = false) => runQuiz(vocabKey("form"), "Word Forms (change the word)", items, (w) => {
    if (quiz1Enabled() && w.contexts?.length) {
      const q=w.contexts[Math.floor(Math.random()*w.contexts.length)];
      return {prompt:`${esc(q.prompt)}<br><small>Use the correct form of <b>${esc(w.word)}</b>.</small>`,choices:w.forms,answer:w.forms.indexOf(q.answer),explanation:q.explanation};
    }
    const re = new RegExp(`\\b(${w.word}\\w*)`, "i");
    const sentence = pick(w.formSentences);
    const used = sentence.match(re)[1].toLowerCase();
    const blanked = sentence.replace(re, "____");
    const choices = shuffle([used, ...w.forms.filter(f => f !== used)]);
    return {
      prompt: `${blanked}<br><small class="exam-label">Use the correct form of <b>${w.word}</b> (${w.pos}).</small>`,
      choices,
      answer: choices.indexOf(used)
    };
  }, vocabOptions("form", review));
  // Pick a random member of an array.
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  const startSynonym = (items = synWords, review = false) => runQuiz(vocabKey("synonym"), "Synonyms", items, (w) => {
    const answer = pick(w.synonyms);
    const avoid = new Set([w.word.toLowerCase(), ...w.synonyms.map(s => s.toLowerCase()), ...avoidSet(w)]);
    // Distractors are other words' antonyms (strong "opposite direction" traps) plus other vocab words.
    const pool = [];
    words.forEach(x => { if (x.word !== w.word) { pool.push(x.word, ...(x.antonyms || [])); } });
    const distractors = shuffle([...new Set(pool)].filter(p => !avoid.has(p.toLowerCase()))).slice(0,3);
    const choices = shuffle([answer, ...distractors]);
    return { prompt: `Which word means almost the <b>SAME</b> as <b>${w.word}</b> (${w.pos})?`, choices, answer: choices.indexOf(answer) };
  }, vocabOptions("synonym", review));
  const startAntonym = (items = antWords, review = false) => runQuiz(vocabKey("antonym"), "Antonyms (Opposites)", items, (w) => {
    const answer = pick(w.antonyms);
    const avoid = new Set([w.word.toLowerCase(), ...w.antonyms.map(s => s.toLowerCase()), ...avoidSet(w)]);
    // Include one of the word's own synonyms as a tempting "same meaning" trap when available.
    const trap = (w.synonyms || []).filter(s => !avoid.has(s.toLowerCase()));
    const pool = [];
    words.forEach(x => { if (x.word !== w.word) { pool.push(x.word, ...(x.synonyms || [])); } });
    let distractors = shuffle([...new Set([...trap, ...pool])].filter(p => !avoid.has(p.toLowerCase()))).slice(0,3);
    const choices = shuffle([answer, ...distractors]);
    return { prompt: `Which word means the <b>OPPOSITE</b> of <b>${w.word}</b> (${w.pos})?`, choices, answer: choices.indexOf(answer) };
  }, vocabOptions("antonym", review));

  // vocabulary.json `practiceSets[{id, title, description, items[{q, choices, answer}]}]`
  // mirror the teacher's worksheets (definition matching, story cloze, use-the-word).
  const packetSets = (data.vocabulary.practiceSets || []).filter(set => set.items?.length);
  const startSet = (set, items = set.items, review = false) => runQuiz(vocabKey(`set:${set.id}`), set.title, items, (it) => ({
    prompt: it.q, choices: it.choices, answer: it.answer, explanation: it.explanation, extra: setBanner(set)
  }), {reviewOnly: review, speakChoice: true, parents: vocabOptions("set").parents, itemId: it => it.q, itemLabel: it => it.q});

  // Each mode button shows its question count and the record of the last full round.
  const roundRecord = (p) => p ? `Last ${p.lastTotal ? `${p.lastCorrect}/${p.lastTotal} right` : `${p.lastScore}%`} · Best ${p.best}%` : "Not tried yet";
  const modeButton = (id, label, name, count) => `<button id="${id}" class="mode-button">
      <span class="mode-title">${label}</span>
      <span class="mode-meta">${count} questions · ${roundRecord(readProgress(vocabOptions(name).progressId))}</span>
    </button>`;
  if (context.start) {
    const review = !!context.review;
    if (context.start.startsWith("set:")) {
      const set = data.vocabulary.practiceSets.find(p => `set:${p.id}` === context.start);
      const ids = new Set(missedItems(vocabKey(context.start)).map(m => m.id));
      return startSet(set, review ? set.items.filter(it => ids.has(it.q)) : set.items, review);
    }
    const [start, items] = { definition: [startDefinition, words], word: [startWord, words], blank: [startBlank, words], synonym: [startSynonym, synWords], antonym: [startAntonym, antWords], form: [startForm, formItems] }[context.start];
    const ids = new Set(missedItems(vocabKey(context.start)).map(m => m.id));
    return start(review ? items.filter(w => ids.has(w.word)) : items, review);
  }
  if (foxlandEnabled() && context.foxland) {
    const quest = context.foxland;
    const selected = shuffle([...words]).slice(0, quest.count);
    return ({ word: startWord, definition: startDefinition, blank: startBlank }[quest.mode] || startWord)(selected);
  }
  renderContent(`
    <div class="panel">
      <h2>📖 Vocabulary</h2>
      ${quiz1Enabled() ? quiz1WeekHTML(context.week || 0) + quiz1ModeHTML("vocab", context.week || 0) + "<h3>Choose an answer</h3>" : ""}
      <p>Pick a practice mode:</p>
      <div class="mode-grid">
        ${modeButton("m1", "Word → Definition", "definition", words.length)}
        ${modeButton("m2", "Definition → Word", "word", words.length)}
        ${modeButton("m3", "Fill in the Blank (in context)", "blank", words.length)}
        ${synWords.length ? modeButton("m4", "Synonyms (same meaning)", "synonym", synWords.length) : ""}
        ${antWords.length ? modeButton("m5", "Antonyms (opposites)", "antonym", antWords.length) : ""}
        ${formItems.length ? modeButton("m6", "Word Forms (change the word)", "form", formItems.length) : ""}
      </div>
      ${missedDef ? `<button class="ghost" id="r1">Review Word → Definition (${missedDef})</button>` : ""}
      ${missedWord ? `<button class="ghost" id="r2">Review Definition → Word (${missedWord})</button>` : ""}
      ${missedBlank ? `<button class="ghost" id="r3">Review Fill in the Blank (${missedBlank})</button>` : ""}
      ${missedSyn ? `<button class="ghost" id="r4">Review Synonyms (${missedSyn})</button>` : ""}
      ${missedAnt ? `<button class="ghost" id="r5">Review Antonyms (${missedAnt})</button>` : ""}
      ${missedForm ? `<button class="ghost" id="r6">Review Word Forms (${missedForm})</button>` : ""}
      ${packetSets.length ? `<h3 class="section-label">Worksheet practice</h3>
      <div class="passage-card-grid">
        ${packetSets.map((set, idx) => {
          const p = readProgress(vocabKey(`set:${set.id}`));
          const miss = missedCount(vocabKey(`set:${set.id}`));
          return `<div class="passage-choice">
            <button class="passage-card-button" data-vocab-set="${idx}">
              ${set.image ? `<img src="${esc(set.image)}" alt="${esc(set.imageAlt || set.title)}" loading="lazy" decoding="async" width="640" height="360">` : `<span class="passage-card-fallback">📝</span>`}
              <span class="passage-card-copy">
                <span class="passage-card-title">${esc(set.title)}</span>
                ${set.description ? `<span class="passage-card-meta">${esc(set.description)}</span>` : ""}
                <span class="passage-card-meta">${set.items.length} questions · ${roundRecord(p)}</span>
              </span>
            </button>
            ${miss ? `<button class="ghost passage-review-button" data-vocab-set-review="${idx}">Review missed (${miss})</button>` : ""}
          </div>`;
        }).join("")}
      </div>` : ""}
    </div>`);
  document.querySelectorAll("button[data-vocab-set]").forEach(b => {
    b.onclick = () => startSet(packetSets[+b.dataset.vocabSet]);
  });
  document.querySelectorAll("button[data-vocab-set-review]").forEach(b => {
    b.onclick = () => {
      const set = packetSets[+b.dataset.vocabSetReview];
      const ids = new Set(missedItems(vocabKey(`set:${set.id}`)).map(m => m.id));
      startSet(set, set.items.filter(it => ids.has(it.q)), true);
    };
  });
  if (quiz1Enabled()) bindQuiz1Modes("vocab", context);
  $("m1").onclick = () => startDefinition();
  $("m2").onclick = () => startWord();
  $("m3").onclick = () => startBlank();
  if ($("m4")) $("m4").onclick = () => startSynonym();
  if ($("m5")) $("m5").onclick = () => startAntonym();
  if ($("r1")) $("r1").onclick = () => startDefinition(reviewWords(vocabKey("definition")), true);
  if ($("r2")) $("r2").onclick = () => startWord(reviewWords(vocabKey("word")), true);
  if ($("r3")) $("r3").onclick = () => startBlank(reviewWords(vocabKey("blank")), true);
  if ($("r4")) $("r4").onclick = () => startSynonym(reviewWords(vocabKey("synonym")), true);
  if ($("r5")) $("r5").onclick = () => startAntonym(reviewWords(vocabKey("antonym")), true);
  if ($("m6")) $("m6").onclick = () => startForm();
  if ($("r6")) $("r6").onclick = () => startForm(formItems.filter(w => missedItems(vocabKey("form")).some(m => m.id === w.word)), true);
}

// ---------- Spelling / Phonics ----------
// Groups lists by the module and week named in their titles; the rest go to "Mixed review".
function spellingGroups(lists) {
  const weekOf = l => l.title.match(/Module (\d+) Week (\d+)/);
  const modules = new Set(lists.map(weekOf).filter(Boolean).map(m => m[1]));
  const onlyModule = modules.size === 1 ? [...modules][0] : null;
  const groups = new Map();
  lists.forEach((list, idx) => {
    const full = weekOf(list);
    const week = full?.[2] || list.title.match(/\(Week (\d+)\)/)?.[1] || list.week;
    const module = full?.[1] || onlyModule;
    const title = week ? `${module ? `Module ${module} ` : ""}Week ${week}` : "Mixed review";
    const label = list.title.replace(/^Module \d+ Week \d+ — /, "").replace(/ \((Module \d+ )?Week \d+\)$/, "").replace(/ \(Dictation\)$/, "");
    if (!groups.has(title)) groups.set(title, { title, items: [] });
    groups.get(title).items.push({ list, idx, label });
  });
  return [...groups.values()].sort((a, b) => (a.title === "Mixed review") - (b.title === "Mixed review"));
}
function spellingListMeta(l) {
  if (l.sortGame) return `🧺 Sort · ${Object.values(l.groups).flat().length} words`;
  if (l.quiz) return `❓ Choose the answer · ${l.items.length} questions`;
  return `🔊 Listen and spell · ${l.words.length} words`;
}
function spellingListRecord(base, activities) {
  const parts = activities.filter(a => a.id === base || a.id.startsWith(`${base}:`));
  const done = a => a.pct === null ? "not tried" : `${a.pct}%${a.level === "strong" ? " ✓" : ""}`;
  if (parts.length === 1) return parts[0].pct === null ? "Not tried yet" : `Last ${done(parts[0])}${parts[0].best > parts[0].pct ? ` · Best ${parts[0].best}%` : ""}`;
  return parts.every(a => a.pct === null) ? "Not tried yet" : parts.map(a => `${a.id.endsWith(":choose") ? "Choose" : "Type"}: ${done(a)}`).join(" · ");
}

function spellingTopic(context = {}) {
  enterScreen("Phonics & Spelling", () => spellingTopic(context), topicParents(context));
  const lists = quiz1Enabled() ? quiz1Lists(context.week || 0) : data.spelling.lists;
  if (!lists.length) return emptyTopic("Phonics & Spelling");
  const activities = dashActivities();
  renderContent(`
    <div class="panel">
      <h2>🔤 Phonics & Spelling</h2>
      ${quiz1Enabled() ? quiz1WeekHTML(context.week || 0) + quiz1ModeHTML("spell", context.week || 0) + "<h3>Lists & sound patterns</h3>" : ""}
      ${spellingGroups(lists).map(group => `
        <h3>${esc(group.title)}</h3>
        <div class="mode-grid">${group.items.map(({ list: l, idx, label }) => {
          const base = `spell:${l.id || l.title}`;
          const miss = missedCountForPrefix(base);
          return `<div class="list-choice">
            <button class="list-button" data-i="${idx}">
              <span class="mode-title">${esc(label)}</span>
              <span class="list-meta">${spellingListMeta(l)}</span>
              <span class="list-meta">${spellingListRecord(base, activities)}</span>
            </button>
            ${miss ? `<button class="ghost small" data-review-i="${idx}">Review missed (${miss})</button>` : ""}
          </div>`;
        }).join("")}</div>`).join("")}
    </div>`);
  if (quiz1Enabled()) bindQuiz1Modes("spell", context);
  document.querySelectorAll(".panel button[data-i]").forEach(b => {
    b.onclick = () => {
      const list = lists[+b.dataset.i];
      if (list.sortGame) sortGame(list);
      else if (list.quiz) phonicsQuiz(list);
      else spellingListMenu(list);
    };
  });
  document.querySelectorAll(".panel button[data-review-i]").forEach(b => {
    b.onclick = () => {
      const list = lists[+b.dataset.reviewI];
      if (list.sortGame) sortGame(list, true);
      else if (list.quiz) phonicsQuiz(list, true);
      else spellingListMenu(list);
    };
  });
}

// A spelling.json list with `quiz: true` is a plain MCQ set (e.g. "which word has the
// short e sound?"). Items are {q, choices, answer}; q may contain simple HTML.
function phonicsQuiz(list, reviewOnly = false) {
  const topicId = `spell:${list.id || list.title}`;
  const reviewIds = new Set(missedItems(topicId).map(m => m.id));
  const items = reviewOnly ? list.items.filter(it => reviewIds.has(it.q)) : list.items;
  runQuiz(topicId, list.title, items, (it) => ({
    prompt: it.q,
    choices: it.choices,
    answer: it.answer,
    extra: setBanner(list) + (list.intro ? `<p class="exam-label">${esc(list.intro)}</p>` : "")
  }), {
    reviewOnly,
    progressId: list.practiceWeek ? `${topicId}:week${list.practiceWeek}` : topicId,
    itemId: it => it.q,
    itemLabel: it => it.q.replace(/<[^>]+>/g, ""),
  });
}

function spellingListMenu(list) {
  enterScreen(list.title, () => spellingListMenu(list), topicTrail("spell"));
  window.__currentSpellingList = list;
  const baseId = `spell:${list.id || list.title}`;
  const chooseId = `${baseId}:choose`;
  const typeId = `${baseId}:type`;
  const chooseProgress = readProgress(chooseId);
  const typeProgress = readProgress(typeId);
  const independentProgress = quiz1Enabled() ? readProgress(`${typeId}:independent`) : null;
  const chooseMissed = missedCount(chooseId);
  const typeMissed = missedCount(typeId);

  renderContent(`
    <div class="panel">
      <h2>${list.title}</h2>
      <p>Start with listening practice, then try the full spelling test.</p>
      <button id="spell-choose">Listen & Choose${chooseProgress ? ` · Best ${chooseProgress.best}%` : ""}</button>
      ${chooseMissed ? `<button class="ghost" id="spell-choose-review">Review Listen & Choose (${chooseMissed})</button>` : ""}
      ${independentProgress ? `<p>Independent first answers · Best ${independentProgress.best}%</p>` : ""}
      <button id="spell-type">Type Spelling${typeProgress ? ` · Best ${typeProgress.best}%` : ""}</button>
      ${typeMissed ? `<button class="ghost" id="spell-type-review">Review Type Spelling (${typeMissed})</button>` : ""}
    </div>`);
  $("spell-choose").onclick = () => spellingChoiceQuiz(list);
  $("spell-type").onclick = () => dictation(list);
  if ($("spell-choose-review")) $("spell-choose-review").onclick = () => spellingChoiceQuiz(list, true);
  if ($("spell-type-review")) $("spell-type-review").onclick = () => dictation(list, true);
}

function spellingChoiceQuiz(list, reviewOnly = false) {
  const topicId = `spell:${list.id || list.title}:choose`;
  const words = reviewOnly ? list.words.filter(w => missedItems(topicId).some(m => m.id === w.word)) : list.words;
  const makeChoices = (item) => {
    const wrongs = shuffle(list.words.filter(w => w.word !== item.word)).slice(0, 3);
    return shuffle([item, ...wrongs]).map(w => w.word);
  };
  runQuiz(topicId, `${list.title} — Listen & Choose`, words, (item) => {
    const choices = makeChoices(item);
    window.__spellReplay = () => speak(item.sentence);
    return {
      prompt: "Which word completes the sentence?",
      choices,
      answer: choices.indexOf(item.word),
      extra: `${voicePicker()}<button onclick="window.__spellReplay()" class="ghost replay">🔊 Replay sentence</button>`
    };
  }, {
    reviewOnly,
    itemId: item => item.word,
    itemLabel: item => item.word,
    parents: spellingTrail(list),
    afterRender: bindVoicePicker,
    onStep: item => speak(item.sentence)
  });
}

function dictation(list, reviewOnly = false) {
  if (quiz1Enabled() && list.week && list.words?.every(w => w.pattern)) {
    const missKey=`spell:${list.id}:type`;
    const ids=new Set(missedItems(missKey).map(m=>m.id));
    const items=list.words.filter(w=>!reviewOnly||ids.has(w.word)).map(w=>({id:w.word,answer:w.word,sentence:w.sentence,explanation:w.pattern,hint:w.pattern,label:w.word}));
    return quiz1Recall({items,kind:'spell',mode:'practice',missKey,topicId:`${missKey}:independent${reviewOnly?':review':''}`,title:list.title,parents:spellingTrail(list)});
  }
  enterScreen("Type Spelling", () => dictation(list, reviewOnly), spellingTrail(list));
  window.__currentSpellingList = list;
  let i = 0, correct = 0;
  const topicId = `spell:${list.id || list.title}:type`;
  const words = reviewOnly ? list.words.filter(w => missedItems(topicId).some(m => m.id === w.word)) : list.words;
  if (!words.length) return spellingListMenu(list);
  const order = shuffle([...words.keys()]);
  const missed = [];

  function step() {
    if (i >= order.length) return finish();
    const item = words[order[i]];
    renderContent(`
      <div class="panel">
        <div class="progress-bar" role="progressbar" aria-label="Progress" aria-valuemin="0" aria-valuemax="${order.length}" aria-valuenow="${i}"><div style="transform:scaleX(${i/order.length})"></div></div>
        <h2>${list.title}</h2>
        ${voicePicker()}
        <p>Listen to the sentence and type the missing word.</p>
        <button id="play">🔊 Play sentence</button>
        <p><i>Sentence will say the whole thing — you type the spelling word only.</i></p>
        <form id="f">
          <label class="visually-hidden" for="ans">Spelling word</label>
          <input type="text" id="ans" autocomplete="off" autocapitalize="none" spellcheck="false" autofocus placeholder="type the word…" />
          <button type="submit">Check</button>
        </form>
        <div class="feedback" id="fb" role="status" aria-live="polite"></div>
      </div>`);
    bindVoicePicker();
    $("play").onclick = () => speak(item.sentence);
    speak(item.sentence);
    $("f").onsubmit = (e) => {
      e.preventDefault();
      if ($("ans").disabled) return;
      const guess = $("ans").value.trim().toLowerCase();
      $("ans").disabled = true;
      $("f").querySelector("button").disabled = true;
      const fb = $("fb");
      if (guess === item.word.toLowerCase()) {
        correct++;
        clearMissed(topicId, item.word);
        fb.textContent = `✅ "${item.word}" — ${item.sentence}`;
        fb.className = "feedback good";
      } else {
        missed.push({ word: item.word, guess, sentence: item.sentence });
        recordMissed(topicId, { id: item.word, label: item.word, title: list.title });
        fb.innerHTML = `❌ Correct spelling: <b>${item.word}</b><br><i>${item.sentence}</i><br><button id="dict-next">Next →</button>`;
        fb.className = "feedback bad";
        let moved = false;
        $("dict-next").onclick = () => { if (moved) return; moved = true; i++; step(); };
        $("dict-next").focus();
        return;
      }
      scheduleScreen(() => { i++; step(); }, 1200);
    };
  }

  function finish() {
    const pct = Math.round((correct/order.length)*100);
    if (!reviewOnly) writeProgress(topicId, pct);
    const reward = recordGameCompletion(topicId, pct, correct, order.length, { reviewOnly });
    const end = roundEnd({ activityId: topicId, missed: missedCount(topicId), redo: () => dictation(list, true), again: () => dictation(list) });
    renderContent(`
      <div class="panel">
        <h2>🎉 Done!</h2>
        <div class="result-summary">
          <span class="tally-good">✅ <b>${correct}</b> right</span>
          <span class="tally-bad">❌ <b>${missed.length}</b> wrong</span>
          <span>${pct}%</span>
        </div>
        ${end.html}
        ${gameRewardHTML(reward)}
        ${missed.length ? `<details open><summary>Review ${missed.length} missed:</summary>
          <ul>${missed.map(m => `<li><b>${m.word}</b> — you wrote "${esc(m.guess)}"</li>`).join("")}</ul></details>` : "<p>Perfect! 🌟</p>"}
      </div>`);
    end.bind();
  }

  step();
}

function sortGame(list, reviewOnly = false) {
  enterScreen(list.title, () => sortGame(list, reviewOnly), topicTrail("spell"));
  // Build flat word→correctGroup map
  const topicId = `spell:${list.id || list.title}`;
  const reviewIds = new Set(missedItems(topicId).map(m => m.id));
  const groupNames = Object.keys(list.groups);
  const wordGroup = {};
  const allWords = [];
  groupNames.forEach(g => list.groups[g].forEach(w => {
    if (!reviewOnly || reviewIds.has(w)) {
      wordGroup[w] = g;
      allWords.push(w);
    }
  }));
  if (!allWords.length) return spellingTopic();

  const placed = {}; // word -> chosen group
  const bank = shuffle([...allWords]);
  let selected = null, checked = false;

  function render() {
    const remaining = bank.filter(w => !placed[w]);
    const word = w => `<button class="sort-word" data-w="${esc(w)}" aria-pressed="false">${esc(w)}</button>`;
    renderContent(`
      <div class="panel">
        <h2>${list.title}</h2>
        <p>Tap a word, then tap its group. You can move a word until you check your answers.</p>
        ${list.intro ? `<p>${esc(list.intro)}</p>` : ""}
        <p class="quiz-count" role="status">${remaining.length ? `<b>${remaining.length}</b> of ${allWords.length} words left` : "All words are sorted. Check your answers when you are ready."}</p>
        <div class="sort-row" id="bank">${remaining.map(word).join("")}</div>
        ${remaining.length ? "" : `<button id="sort-check">✅ Check my answers</button>`}
        ${groupNames.map((g, i) => `
          <div class="sort-bin" data-g="${i}">
            <h3><button class="sort-bin-button" data-bin="${i}">${esc(g)}</button></h3>
            <div class="sort-row">${bank.filter(w => placed[w] === g).map(word).join("")}</div>
          </div>`).join("")}
      </div>`, false);
    const words = [...document.querySelectorAll("button[data-w]")];
    const select = w => {
      selected = selected === w ? null : w;
      words.forEach(b => {
        b.classList[b.dataset.w === selected ? "add" : "remove"]("selected");
        b.setAttribute("aria-pressed", String(b.dataset.w === selected));
      });
    };
    words.forEach(b => { b.onclick = event => { event?.stopPropagation(); select(b.dataset.w); }; });
    const place = i => {
      if (!selected) return;
      placed[selected] = groupNames[i];
      selected = null;
      render();
      // Keep keyboard users in place: the next word, or the check button when none is left.
      (document.querySelector("#bank button") || $("sort-check"))?.focus({ preventScroll: true });
    };
    document.querySelectorAll("button[data-bin]").forEach(b => { b.onclick = event => { event?.stopPropagation(); place(+b.dataset.bin); }; });
    document.querySelectorAll(".sort-bin").forEach(bin => { bin.onclick = () => place(+bin.dataset.g); });
    if ($("sort-check")) $("sort-check").onclick = finish;
  }

  function finish() {
    if (checked || bank.some(w => !placed[w])) return;
    checked = true;
    const wrong = bank.filter(w => placed[w] !== wordGroup[w]);
    bank.forEach(w => {
      if (placed[w] === wordGroup[w]) clearMissed(topicId, w);
      else recordMissed(topicId, { id: w, label: w, title: list.title });
    });
    const total = bank.length, right = total - wrong.length;
    const pct = Math.round((right/total)*100);
    if (!reviewOnly) writeProgress(topicId, pct, { correct: right, total });
    const reward = recordGameCompletion(topicId, pct, right, total, { reviewOnly });
    const end = roundEnd({ activityId: topicId, missed: missedCount(topicId), redo: () => sortGame(list, true), again: () => sortGame(list) });
    renderContent(`
      <div class="panel">
        <h2>🎉 Done!</h2>
        <div class="result-summary">
          <span class="tally-good">✅ <b>${right}</b> right</span>
          <span class="tally-bad">❌ <b>${wrong.length}</b> wrong</span>
          <span>${pct}%</span>
        </div>
        ${wrong.length ? `<h3>Look at these again</h3>
        <ul class="sort-fixes">${wrong.map(w => `<li><b>${esc(w)}</b> goes in <b>${esc(wordGroup[w])}</b>. You put it in ${esc(placed[w])}.</li>`).join("")}</ul>` : "<p>Perfect score! 🌟</p>"}
        ${end.html}
        ${gameRewardHTML(reward)}
        <details><summary>See every word in its group</summary>
          ${groupNames.map(g => `<p><b>${esc(g)}:</b> ${bank.filter(w => wordGroup[w] === g).map(esc).join(", ") || "none in this round"}</p>`).join("")}
        </details>
      </div>`);
    end.bind();
  }
  render();
}

// ---------- Grammar ----------
function grammarSets() {
  const mainItems = data.grammar?.items || [];
  return [
    ...(mainItems.length ? [{
      id: "main",
      title: "Mixed Practice",
      description: data.grammar.intro || "Mixed grammar review.",
      items: mainItems
    }] : []),
    ...(data.grammar?.practiceSets || [])
  ];
}
function startGrammarSet(set, items = set.items, options = {}) {
  runQuiz(`grammar:${set.id}`, set.title, items, (it) => ({
    prompt: it.q + (it.use ? ` <span class="tag">${it.use}</span>` : ""),
    choices: it.choices,
    answer: it.answer
  }), {
    ...options,
    itemId: it => it.id || it.q,
    itemLabel: it => it.q,
  });
}

function reviewGrammarSet(set) {
  const ids = new Set(missedItems(`grammar:${set.id}`).map(m => m.id));
  startGrammarSet(set, set.items.filter(it => ids.has(String(it.id || it.q))), { reviewOnly: true });
}

function grammarTopic(context = {}) {
  if (!context.foxland) enterScreen("Grammar", () => grammarTopic(context), topicParents(context));
  const explanation = data.grammar.explanation;
  const practiceSets = grammarSets();
  if (!practiceSets.length) return emptyTopic("Grammar");

  const grammarGuide = explanation ? `
    <details class="grammar-guide">
      <summary class="grammar-guide-head">
        <span class="grammar-guide-title">📘 ${esc(explanation.title || "Quick Guide")}</span>
        <span class="grammar-guide-hint">Open the rules and examples</span>
      </summary>
      ${explanation.intro ? `<p class="grammar-guide-intro">${esc(explanation.intro)}</p>` : ""}
      ${explanation.cards?.length ? `<div class="grammar-guide-list">
        ${explanation.cards.map(card => `
          <article class="grammar-note">
            <div class="grammar-note-key">
              <div class="grammar-term">${esc(card.term)}</div>
              <div class="grammar-formula">${esc(card.formula).split(" · ").join("<br>")}</div>
              ${card.verbs?.length ? `<div class="grammar-verbs">${card.verbs.map(verb => `<span>${esc(verb)}</span>`).join("")}</div>` : ""}
            </div>
            <div class="grammar-note-body">
              ${card.meaning ? `<p>${esc(card.meaning)}</p>` : ""}
              ${card.examples?.length ? `<ul>
                ${card.examples.map(example => `<li>${esc(example)}</li>`).join("")}
              </ul>` : ""}
            </div>
          </article>
        `).join("")}
      </div>` : ""}
      ${explanation.tips?.length ? `<div class="grammar-tips">
        <strong>Test Tips</strong>
        <ul>${explanation.tips.map(tip => `<li>${esc(tip)}</li>`).join("")}</ul>
      </div>` : ""}
    </details>` : "";

  if (foxlandEnabled() && context.foxland) {
    const set = practiceSets.find(s => s.id === context.foxland.setId);
    if (set) return startGrammarSet(set, shuffle([...set.items]).slice(0, context.foxland.count), { foxland: context.foxland, parents: homeTrail() });
  }
  renderContent(`
    <div class="panel">
      <h2>✏️ Grammar</h2>
      ${grammarGuide}
      <h3 class="section-label">Choose a practice set</h3>
      <div class="practice-list">
        ${practiceSets.map((set, idx) => {
          const topicId = `grammar:${set.id}`;
          const p = readProgress(topicId);
          const miss = missedCount(topicId);
          return `<div class="practice-set">
            <button data-grammar-set="${idx}">${set.title}${p ? ` · Best ${p.best}%` : ""}</button>
            ${set.description ? `<div class="practice-desc">${set.description}</div>` : ""}
            ${miss ? `<button class="ghost review-button" data-grammar-review="${idx}">Review missed (${miss})</button>` : ""}
          </div>`;
        }).join("")}
      </div>
    </div>`);
  document.querySelectorAll("button[data-grammar-set]").forEach(b => {
    b.onclick = () => startGrammarSet(practiceSets[+b.dataset.grammarSet]);
  });
  document.querySelectorAll("button[data-grammar-review]").forEach(b => {
    b.onclick = () => reviewGrammarSet(practiceSets[+b.dataset.grammarReview]);
  });
}

// ---------- Reading ----------
function readingTopic(context = {}) {
  enterScreen("Reading", () => readingTopic(context), topicParents(context));
  const passages = data.reading.passages || [];
  const charts = data.reading.anchorCharts || [];
  if (!passages.length && !charts.length) return emptyTopic("Reading Comprehension");
  renderContent(`
    <div class="panel">
      <h2>📚 Reading Comprehension</h2>
      <p>Choose what to do:</p>
      ${charts.length ? `<button id="charts">📋 Anchor Charts (review skills)</button>` : ""}
      ${passages.length ? `<button id="reading-report" class="ghost">📊 Reading Report</button>` : ""}
      ${passages.length ? `<h3>Then practice with a passage:</h3>
      <div class="passage-card-grid">
      ${passages.map((p,i) => {
        const topicId = `reading:${p.id || p.title}`;
        const miss = missedCount(topicId);
        const prog = readProgress(topicId);
        return `<div class="passage-choice">
          <button class="passage-card-button" data-p="${i}">
            ${p.image ? `<img src="${p.image}" alt="${esc(p.imageAlt || p.title)}" loading="lazy" decoding="async" width="640" height="360">` : `<span class="passage-card-fallback">📖</span>`}
            <span class="passage-card-copy">
              <span class="passage-card-title">${esc(p.title)}</span>
              ${passageRecordHTML(p, prog)}
            </span>
          </button>
          ${miss ? `<button class="ghost passage-review-button" data-review-p="${i}">Review missed (${miss})</button>` : ""}
        </div>`;
      }).join("")}
      </div>` : ""}
    </div>`);
  if ($("charts")) $("charts").onclick = () => showAnchorCharts();
  if ($("reading-report")) $("reading-report").onclick = readingReport;
  document.querySelectorAll("button[data-p]").forEach(b => {
    b.onclick = () => readPassage(data.reading.passages[+b.dataset.p]);
  });
  document.querySelectorAll("button[data-review-p]").forEach(b => {
    b.onclick = () => readPassage(data.reading.passages[+b.dataset.reviewP], true);
  });
}

function showAnchorCharts(openSkill = "") {
  enterScreen("Anchor Charts", () => showAnchorCharts(openSkill), topicTrail("reading"));
  const defaultCharts = [
    { name: "Ideas and Support",
      body: "<b>Main idea</b> = what a paragraph is mostly about. <b>Support</b> = the details, facts, or examples that prove it.<br><br>Ask: What is this paragraph telling me? Which sentences give proof?",
      ex: [
        "<b>Idea:</b> The deep ocean remains largely unexplored. <b>Support:</b> Scientists estimate that over 80% of the ocean floor has never been mapped, and new species are discovered on nearly every deep-sea expedition.",
        "<b>Idea:</b> Ancient Rome's road system was key to its power. <b>Support:</b> The Romans built over 50,000 miles of roads, allowing armies to march quickly and merchants to trade across the empire."
      ] },
    { name: "Text Structure",
      body: "How an author organizes ideas:<ul><li><b>Description</b> — for example, such as</li><li><b>Sequence</b> — first, next, then, finally</li><li><b>Compare/Contrast</b> — like, unlike, both</li><li><b>Cause/Effect</b> — because, so, since</li><li><b>Problem/Solution</b> — problem, solved, fixed</li></ul>",
      ex: [
        "<b>Compare/Contrast:</b> Both alligators and crocodiles are large reptiles, but they differ in important ways. Unlike crocodiles, which have V-shaped snouts, alligators have wide, U-shaped ones. Crocodiles also tolerate salt water, while alligators prefer freshwater.",
        "<b>Problem/Solution:</b> By the 1960s, bald eagles were nearly extinct because the pesticide DDT was weakening their eggshells. To solve this, the government banned DDT in 1972 and launched breeding programs. As a result, the bald eagle population recovered and was removed from the endangered list in 2007."
      ] },
    { name: "Figurative Language",
      body: "<ul><li><b>Simile</b>: compares with <i>like</i>/<i>as</i> — <i>her smile was like sunshine</i></li><li><b>Metaphor</b>: says one thing IS another — <i>the classroom was a zoo</i></li><li><b>Personification</b>: gives human traits to things — <i>the wind whispered</i></li><li><b>Hyperbole</b>: huge exaggeration — <i>I've told you a million times</i></li><li><b>Idiom</b>: hidden meaning — <i>raining cats and dogs</i></li></ul>",
      ex: [
        "<b>Metaphor:</b> \"The detective's mind was a steel trap — once a clue entered, it never escaped.\" The author compares the mind to a steel trap to show how sharp and focused the detective is.",
        "<b>Personification:</b> \"The volcano slept for centuries, then awoke with a furious roar that shook the countryside.\" The volcano is given human actions — sleeping and waking — to dramatize how suddenly it erupted."
      ] },
    { name: "Central Idea",
      body: "The most important point of the <b>whole text</b>. Bigger than the topic.<br><br><b>Topic</b> = one or two words. <b>Central idea</b> = a full sentence. Look at the title, first paragraph, last paragraph, and ideas that repeat.",
      ex: [
        "<b>Topic:</b> the water cycle. <b>Central idea:</b> Earth constantly recycles its water through evaporation, condensation, and precipitation, which means the water you drink today may have once been part of a glacier thousands of years ago.",
        "<b>Topic:</b> the Great Wall of China. <b>Central idea:</b> The Great Wall was built over many centuries by multiple dynasties, not as a single project but as a series of walls meant to protect China's northern borders from invasion."
      ] },
    { name: "Text and Graphic Features",
      body: "Special parts that help readers: <b>headings, bold words, captions, maps, diagrams, charts, photos, sidebars</b>. Ask: what does this feature show me that the words alone don't?",
      ex: [
        "An article about climate change includes a <b>line graph</b> showing global temperatures rising from 1900 to today. The graph makes the trend instantly clear in a way that paragraphs of data alone cannot.",
        "A history textbook has a <b>sidebar</b> with a primary source — a letter written by a Civil War soldier. This feature lets readers hear a real person's voice from that era, adding depth beyond the main text."
      ] },
    { name: "Summary",
      body: "A short retelling in your own words. Rules:<ol><li>Short</li><li>Your own words</li><li>Most important ideas only</li><li>No opinions</li><li>In order</li></ol>For stories try: <i>Somebody / Wanted / But / So / Then</i>.",
      ex: [
        "<b>Story:</b> Somebody: a young inventor named Elara. Wanted: to win the school science fair with a solar-powered water filter. But: her prototype broke the night before. So: she stayed up redesigning it with simpler parts. Then: she didn't win first place, but a local engineer offered to help her build a full-scale version.",
        "<b>Nonfiction:</b> The International Space Station orbits Earth at about 17,500 mph and has been continuously occupied since 2000. Astronauts from many countries live aboard for months, conducting experiments in microgravity that cannot be done on Earth."
      ] },
    { name: "Theme",
      body: "The <b>lesson or message</b> of a story. Look at: what the character learns, how the character changes. A theme is a full sentence — not just \"friendship\" but <i>\"True friends help each other even when it's hard.\"</i>",
      ex: [
        "A student copies her friend's homework to save time, then both receive zeros when the teacher notices. She realizes the shortcut cost her more than the effort would have. <b>Theme:</b> Dishonesty may seem easier in the moment, but it leads to consequences that honest effort would have avoided.",
        "A boy refuses to include a new classmate in his group project. Later, when he's the new kid at a different school, no one picks him either. <b>Theme:</b> Treat others the way you would want to be treated, because you never know when you'll be in their shoes."
      ] },
  ];
  const charts = data.reading.anchorCharts || defaultCharts;
  renderContent(`
    <div class="panel">
      <h2>📋 Anchor Charts</h2>
      ${data.reading.anchorChartsIntro ? `<p>${esc(data.reading.anchorChartsIntro)}</p>` : ""}
      ${charts.map((c, i) => `<details class="anchor-chart" ${(openSkill && charts.some(x => x.skill === openSkill) ? c.skill === openSkill : i === 0) ? "open" : ""}>
        <summary>${esc(c.name)}${c.group ? `<span class="tag">${esc(c.group)}</span>` : ""}</summary>
        <div class="anchor-chart-content ${c.image ? (c.imageLayout === "poster" ? "has-poster" : "has-image") : ""}">
          ${c.image ? `<figure class="anchor-chart-figure"><a href="${esc(c.image)}" target="_blank" rel="noopener" aria-label="Open ${esc(c.name)} chart full size"><img class="anchor-chart-image" src="${esc(c.image)}" alt="${esc(c.imageAlt || c.name)}" loading="lazy" decoding="async" ${c.imageLayout === "poster" ? 'width="1024" height="1536"' : ""}></a><figcaption><a href="${esc(c.image)}" target="_blank" rel="noopener">Open chart full size ↗</a></figcaption></figure>` : ""}
          <div>
            <div class="anchor-description">${c.body}</div>
            ${c.guide ? `<dl class="anchor-guide">${c.guide.map(row => `<div><dt>${esc(row.label)}</dt><dd>${esc(row.text)}</dd></div>`).join("")}</dl>` : ""}
            ${c.steps ? `<h3>How to use it</h3><ol>${c.steps.map(step => `<li>${esc(step)}</li>`).join("")}</ol>` : ""}
            ${c.tip ? `<p class="anchor-tip"><b>Watch out:</b> ${esc(c.tip)}</p>` : ""}
            <div class="anchor-chart-examples"><h3>Worked examples</h3><ol>${(c.ex || []).map(x => `<li>${x}</li>`).join("")}</ol></div>
            ${c.check ? `<section class="anchor-check" aria-label="${esc(c.name)} quick check"><h3>Try it yourself</h3><p>${esc(c.check.question)}</p><details><summary>Show answer and explanation</summary><p>${esc(c.check.answer)}</p></details></section>` : ""}
          </div>
        </div>
      </details>`).join("")}
    </div>`);
}

function passageDraft(passageId) {
  return drafts[currentExam?.id]?.[passageId] || {};
}
function saveDraftAnswer(passageId, question, value) {
  const exam = drafts[currentExam.id] ||= {};
  const draft = exam[passageId] ||= {};
  if (value === "") delete draft[question];
  else draft[question] = value;
  if (!Object.keys(draft).length) delete exam[passageId];
  saveDrafts();
}
function clearDraft(passageId) {
  if (!drafts[currentExam?.id]?.[passageId]) return;
  delete drafts[currentExam.id][passageId];
  saveDrafts();
}

function readPassage(passage, reviewOnly = false) {
  enterScreen(passage.title, () => readPassage(passage, reviewOnly), topicTrail("reading"));
  const topicId = `reading:${passage.id || passage.title}`;
  const reviewIds = new Set(missedItems(topicId).map(m => m.id));
  const questions = reviewOnly ? passage.questions.filter(q => reviewIds.has(q.q)) : passage.questions;
  if (!questions.length) return readingTopic();
  window.__currentPassage = passage;
  window.__currentPassageReviewOnly = reviewOnly;
  // Pre-shuffle choice order per question so answer letters aren't always in the same spot.
  const qOrders = questions.map(q => q.choices ? shuffle([...q.choices.keys()]) : []);
  // Answers are kept as the child works, so leaving the page never loses an essay. Review rounds are short and start clean.
  const draftId = passage.id || passage.title;
  const draft = reviewOnly ? {} : passageDraft(draftId);
  const hasDraft = questions.some(q => draft[q.q] !== undefined);

  renderContent(`
    <div class="panel">
      <h2>${passage.title}</h2>
      <div>${passage.skills.map(s => `<span class="tag">${data.reading.skills[s] || s}</span>`).join("")}</div>
      ${passage.image ? `<img class="passage-image" src="${passage.image}" alt="${passage.imageAlt || passage.title}" decoding="async">` : ""}
      <div class="passage">${passage.body}</div>
      ${voicePicker()}
      <div class="button-row">
        <button id="play-passage">🔊 Listen to Passage</button>
        <button id="stop-passage" class="ghost">⏹ Stop</button>
      </div>
      <h3>Questions</h3>
      ${speakChoiceToggleHTML()}
      <p class="hint">Read the passage above (you can scroll back any time), pick one answer for each question, then click <b>Submit all answers</b> at the bottom.</p>
      ${reviewOnly ? "" : hasDraft
        ? `<div class="draft-note"><p>✏️ Your answers from last time are still here.</p><button id="clear-draft" class="ghost small">Clear them and start again</button></div>`
        : `<p class="hint">Your answers are saved while you work. You can leave and come back.</p>`}
      ${reviewOnly ? `<p class="review-note">Reviewing missed questions only.</p>` : ""}
      ${questions.map((q, qi) => `
        <div class="qa-block" data-qi="${qi}">
          <div class="question"><b>${qi+1}.</b> ${q.q} <span class="tag">${data.reading.skills[q.skill] || q.skill}</span></div>
          ${q.choices ? `<div class="choices">
            ${qOrders[qi].map(idx => `
              <label class="qa-choice">
                <input type="radio" name="q${qi}" value="${idx}"${draft[q.q] === idx ? " checked" : ""}> <span>${q.choices[idx]}</span>
              </label>`).join("")}
          </div>` : `<textarea class="qa-text" name="q${qi}" rows="3" aria-label="Your answer to question ${qi+1}" placeholder="Write your answer here.">${esc(typeof draft[q.q] === "string" ? draft[q.q] : "")}</textarea>
          <p class="hint small">This short answer will show a sample answer after you submit.</p>`}
          <div class="feedback" id="fb${qi}"></div>
        </div>
      `).join("")}
      <p id="reading-validation" role="alert"></p>
      <button id="submit-all">✅ Submit all answers</button>
    </div>`);

  bindVoicePicker();
  $("play-passage").onclick = () => {
    const plain = passage.body.replace(/\[.*?\]/g, "");
    speak(plain);
  };
  $("stop-passage").onclick = () => speechSynthesis.cancel();
  bindSpeakChoiceToggle();
  document.querySelectorAll(".qa-choice input").forEach(input => {
    input.onchange = () => {
      if (!input.checked) return;
      if (!reviewOnly) saveDraftAnswer(draftId, questions[+input.name.slice(1)].q, +input.value);
      speakChoice(input.closest(".qa-choice").querySelector("span").innerHTML);
    };
  });
  document.querySelectorAll("textarea.qa-text").forEach(box => {
    box.oninput = () => { if (!reviewOnly) saveDraftAnswer(draftId, questions[+box.name.slice(1)].q, box.value); };
  });
  if ($("clear-draft")) $("clear-draft").onclick = () => {
    if (!confirm("Clear your answers on this page and start again?")) return;
    clearDraft(draftId);
    readPassage(passage);
  };

  $("submit-all").onclick = () => {
    if ($("submit-all").disabled) return;
    const missing = questions.map((q, i) => {
      const answered = q.choices ? document.querySelector(`input[name="q${i}"]:checked`) : document.querySelector(`textarea[name="q${i}"]`)?.value.trim();
      return answered ? null : i + 1;
    }).filter(n => n !== null);
    if (missing.length) {
      $("reading-validation").textContent = `Please answer question(s) ${missing.join(", ")} before submitting.`;
      $("reading-validation").scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    $("reading-validation").textContent = "";
    const passageId = passage.id || passage.title;
    const log = examReadingLog();
    // First try = not a review round, and no earlier score or log entry for this passage.
    const firstTry = !reviewOnly && !readProgress(topicId) && !log.attempts.some(a => a.passageId === passageId) && !foxlandHasSeenPassage(passageId);
    const answers = [];
    let correct = 0;
    const missed = [];
    let unanswered = 0;
    let shortAnswers = 0;
    let blankShortAnswers = 0;
    questions.forEach((q, qi) => {
      const qId = q.q;
      const fb = $(`fb${qi}`);
      const block = document.querySelector(`.qa-block[data-qi="${qi}"]`);
      if (!q.choices) {
        shortAnswers++;
        const response = document.querySelector(`textarea[name="q${qi}"]`);
        if (!response.value.trim()) blankShortAnswers++;
        answers.push({ q: q.q, skill: q.skill, short: response.value.trim(), sample: q.sampleAnswer || "" });
        response.disabled = true;
        fb.innerHTML = `Sample answer: <b>${q.sampleAnswer || "Answers may vary. Use details from the passage."}</b>`;
        fb.className = "feedback good";
        return;
      }

      const picked = document.querySelector(`input[name="q${qi}"]:checked`);
      answers.push({ q: q.q, skill: q.skill, ok: !!picked && +picked.value === q.answer, picked: picked ? q.choices[+picked.value] : "", answer: q.choices[q.answer] });
      // Highlight choices
      block.querySelectorAll("label").forEach(lab => {
        const v = +lab.querySelector("input").value;
        lab.querySelector("input").disabled = true;
        if (v === q.answer) lab.style.background = "#d9f4e6", lab.style.borderColor = "var(--good)";
        if (picked && +picked.value === v && v !== q.answer) lab.style.background = "#fbdcdc", lab.style.borderColor = "var(--bad)";
      });
      if (!picked) {
        unanswered++;
        fb.innerHTML = `⚠️ No answer chosen. Correct: <b>${q.choices[q.answer]}</b>`;
        fb.className = "feedback bad";
        missed.push({ q: q.q, answer: q.choices[q.answer], picked: "(no answer)" });
      } else if (+picked.value === q.answer) {
        correct++;
        clearMissed(topicId, qId);
        fb.textContent = "✅ Correct!";
        fb.className = "feedback good";
      } else {
        fb.innerHTML = `❌ Correct: <b>${q.choices[q.answer]}</b>`;
        fb.className = "feedback bad";
        recordMissed(topicId, { id: qId, label: q.q, title: passage.title });
        missed.push({ q: q.q, answer: q.choices[q.answer], picked: q.choices[+picked.value] });
      }
      if (!picked) recordMissed(topicId, { id: qId, label: q.q, title: passage.title });
    });

    const total = questions.filter(q => q.choices).length;
    const pct = total ? Math.round((correct/total)*100) : 0;
    log.attempts.push({ passageId, title: passage.title, at: new Date().toISOString(), review: !!reviewOnly, first: firstTry, answers });
    if (log.attempts.length > 400) log.attempts.splice(0, log.attempts.length - 400);
    saveReadingLog();
    if (!reviewOnly) clearDraft(passageId);
    if (!reviewOnly) writeProgress(topicId, pct, total ? { correct, total } : null);
    const reward = recordGameCompletion(topicId, pct, correct, total || questions.length, { reviewOnly });

    // Show summary at top, scroll to it
    const end = roundEnd({ activityId: topicId, missed: missedCount(topicId), redo: () => readPassage(passage, true), again: () => readPassage(passage) });
    const summary = document.createElement("div");
    summary.className = "panel";
    summary.id = "reading-summary";
    summary.innerHTML = `
      <h2>${pct >= 80 ? "🎉 " : ""}Score: ${correct} / ${total} (${pct}%)</h2>
      ${unanswered ? `<p class="text-bad">${unanswered} question(s) left blank.</p>` : ""}
      ${shortAnswers ? `<p>${shortAnswers} short answer question(s) showed sample answers${blankShortAnswers ? `; ${blankShortAnswers} were blank` : ""}.</p>` : ""}
      ${end.html}
      <p class="hint">Scroll down to see each question with its answer.</p>
      ${gameRewardHTML(reward)}
    `;
    app.insertBefore(summary, app.firstChild);
    end.bind();
    summary.scrollIntoView({ behavior: "smooth", block: "start" });
    $("submit-all").disabled = true;
    $("submit-all").style.opacity = "0.5";
  };
}

// ---------- Reading Report (parent view) ----------
// Measures comprehension by skill from FIRST tries only: the test uses unseen passages,
// so a retry measures memory, not reading. Retries are shown separately.
const READING_MIN_JUDGE = 8;
function examReadingLog() {
  const id = currentExam?.id || "default";
  if (!readingLog[id]) readingLog[id] = { attempts: [], ratings: {} };
  readingLog[id].ratings ||= {};
  return readingLog[id];
}
function firstReadingAttempt(passageId) {
  return examReadingLog().attempts.find(a => a.passageId === passageId && a.first);
}
function passageRecordHTML(p, prog) {
  const first = firstReadingAttempt(p.id || p.title);
  const mc = first ? first.answers.filter(x => x.short === undefined) : [];
  const parts = [];
  if (first && mc.length) parts.push(`First try ${mc.filter(x => x.ok).length}/${mc.length}`);
  if (prog) parts.push(`Best ${prog.best}%`);
  return parts.length ? `<span class="passage-card-meta">${parts.join(" · ")}</span>` : "";
}
const plainText = (html = "") => String(html).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
function readingSkillLevel(n, pct) {
  if (!n) return { cls: "level-few", label: "Not tried" };
  if (n < READING_MIN_JUDGE) return { cls: "level-few", label: "Too few yet" };
  if (pct >= 80) return { cls: "level-strong", label: "Strong" };
  if (pct >= 60) return { cls: "level-practice", label: "Needs practice" };
  return { cls: "level-focus", label: "Focus here" };
}
function readingReport() {
  enterScreen("Reading Report", readingReport, topicTrail("reading"));
  const log = examReadingLog();
  const skills = data.reading.skills || {};
  const passages = data.reading.passages || [];
  const charts = data.reading.anchorCharts || [];
  const pct = (c, n) => n ? Math.round(c / n * 100) : 0;
  const withTime = a => a.answers.map(x => ({ ...x, at: a.at, title: a.title, passageId: a.passageId }));
  const firstMC = log.attempts.filter(a => a.first).flatMap(withTime).filter(x => x.short === undefined);
  const allMC = log.attempts.flatMap(withTime).filter(x => x.short === undefined);
  const bank = {};
  passages.forEach(p => p.questions.forEach(q => { if (q.choices) bank[q.skill] = (bank[q.skill] || 0) + 1; }));

  if (!log.attempts.length) {
    renderContent(`
      <div class="panel">
        <h2>📊 Reading Report</h2>
        <p>No reading answers are recorded yet. Finish a passage and the report fills in here.</p>
        <p class="hint">The report counts first tries on each passage, grouped by reading skill. Passages finished before this report existed show only their best score.</p>
      </div>`);
    return;
  }

  const rows = Object.keys({ ...bank, ...Object.fromEntries(firstMC.map(x => [x.skill, 1])) }).map(id => {
    const first = firstMC.filter(x => x.skill === id);
    const all = allMC.filter(x => x.skill === id);
    const c = first.filter(x => x.ok).length;
    const row = { id, label: skills[id] || id, n: first.length, c, pct: pct(c, first.length), allN: all.length, allPct: pct(all.filter(x => x.ok).length, all.length), bank: bank[id] || 0 };
    if (first.length >= READING_MIN_JUDGE) {
      const sorted = [...first].sort((a, b) => a.at.localeCompare(b.at));
      const half = Math.floor(sorted.length / 2);
      const early = sorted.slice(0, half), late = sorted.slice(half);
      row.trend = [pct(early.filter(x => x.ok).length, early.length), pct(late.filter(x => x.ok).length, late.length)];
    }
    row.wrong = all.filter(x => !x.ok).sort((a, b) => b.at.localeCompare(a.at)).slice(0, 5);
    row.level = readingSkillLevel(row.n, row.pct);
    return row;
  }).sort((a, b) => {
    const ja = a.n >= READING_MIN_JUDGE, jb = b.n >= READING_MIN_JUDGE;
    if (ja !== jb) return ja ? -1 : 1;
    return ja ? a.pct - b.pct : b.n - a.n;
  });

  const firstPassages = new Set(log.attempts.filter(a => a.first).map(a => a.passageId));
  const firstC = firstMC.filter(x => x.ok).length;

  // Short answers: latest response per question, rated 0-2 by a parent.
  const shortMap = new Map();
  log.attempts.forEach(a => withTime(a).filter(x => x.short !== undefined).forEach(x => shortMap.set(`${x.passageId}::${x.q}`, x)));
  const shorts = [...shortMap.entries()].map(([key, x]) => ({ key, ...x, rating: log.ratings[key] })).sort((a, b) => b.at.localeCompare(a.at));
  const rated = shorts.filter(x => x.rating !== undefined);
  const unrated = shorts.length - rated.length;
  const avg = rated.length ? (rated.reduce((s, x) => s + x.rating, 0) / rated.length).toFixed(1) : null;

  renderContent(`
    <div class="panel">
      <h2>📊 Reading Report</h2>
      <div class="report-summary">
        <div><b>${firstPassages.size} / ${passages.length}</b><span>passages tried</span></div>
        <div><b>${firstMC.length ? pct(firstC, firstMC.length) + "%" : "—"}</b><span>first-try correct (${firstC}/${firstMC.length})</span></div>
        <div><b>${avg ?? "—"}</b><span>short-answer avg (out of 2)${unrated ? ` · ${unrated} to rate` : ""}</span></div>
      </div>
      <p class="hint">Skills use <b>first tries only</b>, because the test uses passages the student has not seen. Strong = 80%+, Needs practice = 60–79%, Focus here = under 60%. A skill needs ${READING_MIN_JUDGE} first-try questions before it is judged.</p>

      <h3>By reading skill</h3>
      <div class="skill-list">
        ${rows.map(r => `<details class="skill-row">
          <summary>
            <span class="skill-name">${esc(r.label)}</span>
            <span class="skill-level ${r.level.cls}">${r.level.label}</span>
            <span class="skill-score">${r.n ? `${r.c}/${r.n} · ${r.pct}%` : "Not tried"}</span>
            <span class="skill-meter" aria-hidden="true"><span class="${r.level.cls}" style="--w:${r.n ? r.pct : 0}%"></span></span>
          </summary>
          <div class="skill-detail">
            <p>First tries: <b>${r.n}</b> of ${r.bank} questions in this test's passages${r.allN > r.n ? ` · all tries incl. retries: ${r.allPct}% (${r.allN})` : ""}.</p>
            ${r.trend ? `<p>Trend (earlier half → recent half of first tries): <b>${r.trend[0]}% → ${r.trend[1]}%</b> ${r.trend[1] > r.trend[0] ? "↗" : r.trend[1] < r.trend[0] ? "↘" : "→"}</p>` : ""}
            ${r.wrong.length ? `<p><b>Recent wrong answers</b></p><ul class="wrong-list">${r.wrong.map(w => `<li><span class="result-q">${esc(w.title)}: ${esc(plainText(w.q))}</span><br>Chose: <s>${esc(plainText(w.picked) || "(blank)")}</s> · Answer: <b>${esc(plainText(w.answer))}</b></li>`).join("")}</ul>` : r.n ? "<p>No wrong answers recorded for this skill.</p>" : ""}
            ${charts.some(c => c.skill === r.id) ? `<button class="ghost small" data-chart-skill="${esc(r.id)}">📋 Open the ${esc(r.label)} anchor chart</button>` : ""}
          </div>
        </details>`).join("")}
      </div>

      <h3>Short answers</h3>
      ${shorts.length ? `<p class="hint">Rate each answer: <b>0</b> = does not answer the question, <b>1</b> = answers it but without text evidence, <b>2</b> = answers it and uses evidence from the passage.</p>
      <ol class="short-list">${shorts.map((x, i) => `<li>
        <p class="result-q">${esc(x.title)} · ${esc(skills[x.skill] || x.skill)}</p>
        <p><b>${esc(plainText(x.q))}</b></p>
        <p class="short-response">${x.short ? esc(x.short) : "<i>(left blank)</i>"}</p>
        <p class="hint">Sample: ${esc(plainText(x.sample) || "Answers may vary.")}</p>
        <div class="rate-row" role="group" aria-label="Rate this answer">${[0, 1, 2].map(n => `<button class="rate ${x.rating === n ? "selected" : "ghost"}" data-rate="${i}" data-score="${n}" aria-pressed="${x.rating === n}">${n}</button>`).join("")}</div>
      </li>`).join("")}</ol>` : `<p class="hint">No short answers written yet.</p>`}
    </div>`);
  document.querySelectorAll("button[data-chart-skill]").forEach(b => { b.onclick = () => showAnchorCharts(b.dataset.chartSkill); });
  document.querySelectorAll("button[data-rate]").forEach(b => {
    b.onclick = () => {
      log.ratings[shorts[+b.dataset.rate].key] = +b.dataset.score;
      saveReadingLog();
      const y = window.scrollY || 0;
      readingReport();
      window.scrollTo({ top: y, behavior: "instant" });
    };
  });
}

// ---------- Listening ----------
function listeningTopic(context = {}) {
  enterScreen("Listening", () => listeningTopic(context), topicParents(context));
  if (!data.listening.dialogues.length) return emptyTopic("Listening Comprehension");
  renderContent(`
    <div class="panel">
      <h2>👂 Listening Comprehension</h2>
      <p>Pick a dialogue. You'll hear a short conversation, then answer the questions. You can replay it any time.</p>
      ${data.listening.dialogues.map((d,i) => {
        const topicId = `listen:${d.id || d.title}`;
        const miss = missedCount(topicId);
        const prog = readProgress(topicId);
        return `<button data-d="${i}">${d.title}${prog ? ` · Best ${prog.best}%` : ""}</button>${miss ? `<button class="ghost" data-review-d="${i}">Review missed (${miss})</button>` : ""}`;
      }).join("")}
    </div>`);
  document.querySelectorAll("button[data-d]").forEach(b => {
    b.onclick = () => playDialogue(data.listening.dialogues[+b.dataset.d]);
  });
  document.querySelectorAll("button[data-review-d]").forEach(b => {
    b.onclick = () => playDialogue(data.listening.dialogues[+b.dataset.reviewD], true);
  });
}

function pickTwoVoices() {
  // Try to find a female + male voice for the two speakers; fall back to selectedVoice for both.
  const female = voices.find(v => /(ava|samantha|allison|zoe|joelle|nicky|noelle|aria|jenny|female|woman)/i.test(v.name));
  const male   = voices.find(v => /(evan|tom|alex|fred|aaron|nathan|male|man)/i.test(v.name));
  return [female || selectedVoice, male || selectedVoice];
}

function playDialogue(dialogue, reviewOnly = false) {
  enterScreen(dialogue.title, () => playDialogue(dialogue, reviewOnly), topicTrail("listen"));
  const topicId = `listen:${dialogue.id || dialogue.title}`;
  const reviewIds = new Set(missedItems(topicId).map(m => m.id));
  const questions = reviewOnly ? dialogue.questions.filter(q => reviewIds.has(q.q)) : dialogue.questions;
  if (!questions.length) return listeningTopic();
  const [vA, vB] = pickTwoVoices();
  const speakers = {};
  let speakerOrder = 0;
  function voiceFor(speaker) {
    if (!(speaker in speakers)) {
      speakers[speaker] = (speakerOrder++ % 2 === 0) ? vA : vB;
    }
    return speakers[speaker];
  }

  function playAll() {
    if (!("speechSynthesis" in window)) return;
    speechSynthesis.cancel();
    dialogue.lines.forEach((line) => {
      const u = new SpeechSynthesisUtterance(`${line.speaker}: ${line.text}`);
      u.voice = voiceFor(line.speaker) || selectedVoice;
      u.rate = 0.9;
      u.lang = u.voice?.lang || "en-US";
      speechSynthesis.speak(u);
    });
  }

  renderContent(`
    <div class="panel">
      <h2>${dialogue.title}</h2>
      ${voicePicker()}
      <button id="play">▶️ Play dialogue</button>
      <button id="stop" class="ghost">⏹ Stop</button>
      <button id="show" class="ghost" aria-expanded="false" aria-controls="transcript">📜 Show transcript</button>
      <div id="transcript" class="transcript" hidden>
        ${dialogue.lines.map(l => `<p><b>${l.speaker}:</b> ${l.text}</p>`).join("")}
      </div>
      ${reviewOnly ? `<p class="review-note">Reviewing missed questions only.</p>` : ""}
      <br><button id="quiz">I'm ready — start questions →</button>
    </div>`);
  bindVoicePicker();
  $("play").onclick = playAll;
  $("stop").onclick = () => speechSynthesis.cancel();
  $("show").onclick = () => {
    const t = $("transcript");
    t.hidden = !t.hidden;
    $("show").setAttribute("aria-expanded", String(!t.hidden));
  };
  window.__replayDialogue = playAll;
  $("quiz").onclick = () => {
    runQuiz(topicId, dialogue.title, questions, (q) => ({
      prompt: q.q,
      choices: q.choices,
      answer: q.answer,
      extra: `<button onclick="window.__replayDialogue()" class="ghost replay">🔊 Replay dialogue</button>`
    }), { itemId: q => q.q, itemLabel: q => q.q, reviewOnly, endBack: topicTrail("listen").at(-1), parents: [...topicTrail("listen"), { title: dialogue.title, render: () => playDialogue(dialogue, reviewOnly) }] });
  };
  // Auto-play once on entry
  scheduleScreen(playAll, 300);
}

// ---------- Routes ----------
const routes = {
  vocab: vocabularyTopic,
  spell: spellingTopic,
  grammar: grammarTopic,
  reading: readingTopic,
  listen: listeningTopic,
};

$("home-btn").onclick = renderHome;
$("tests-btn").onclick = renderExamPicker;
$("back-btn").onclick = () => currentScreen?.parents.at(-1)?.render();
$("progress-btn").onclick = progressScreen;
window.addEventListener("popstate", restoreScreen);
loadAll();
