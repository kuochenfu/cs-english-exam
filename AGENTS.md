<!-- Keep in sync with CLAUDE.md. -->
# AGENTS.md

This file provides guidance to Codex and other coding agents when working with code in this repository.

## What this is
A static, single-page review web app to help a Grade 5 student (Grade 4 in spring 2026) prepare for recurring English tests. No build system and no dependencies; a Node test suite runs in CI before deploy. Open in a browser via a local static server.

## Run
```
python3 -m http.server
```
Then open http://localhost:8000. A static server is required because the app loads JSON via `fetch()`, which browsers block on `file://`.

Deploy: GitHub Pages auto-builds on push to `main` (`.github/workflows/deploy.yml`); no build step. A deploy can sit in "waiting" for several minutes in the Pages queue; that is not a failure.

## Architecture

**Single-page vanilla JS app.** `index.html` is a shell; `app.js` renders everything into `#app` by replacing `innerHTML`. There is no framework, no router library, no bundler. The app first loads `data/exams.json`, lets the user pick a test, then loads the selected test's files from `data/exams/<exam-id>/`. The five top-level "topics" are functions registered in the `routes` object near the bottom of `app.js`:

- `vocabularyTopic` — 6 quiz modes built from the selected exam's `vocabulary.json`. Word entries support optional `synonyms`, `antonyms`, `examples[]` (extra example sentences), and `forms[]` (override for inflected forms). The Synonyms/Antonyms modes auto-appear only for words that have those fields; Fill-in-the-Blank rotates through `example` + `examples[]`. Word Forms ("change the word") blanks a sentence and offers inflections of the same word; `wordForms()` generates them for `pos` v/n and the mode only includes words that appear in two or more forms across their sentences, so give verbs/nouns at least one `-s`/`-ed`/plural sentence. Distractors in the definition/word/blank modes share the target's part of speech (first token of `pos`), so keep `pos` values consistent (`n`, `v`, `adj`, `adv`, or `v / n`). An optional `avoid[]` lists words or phrases that also fit a word's questions (e.g. attempt/hesitate in "Mary will ____ to open the door"); they are never offered as its wrong choices in any generated mode. An optional top-level `extraDistractors[{word, pos, definition}]` adds wrong-answer-only words for a part of speech the list has too few of (Quiz 2 has only two adverbs); they are never asked as questions. Give Word Forms sentences a time clue (yesterday, every night, a second present-tense verb) so only one inflection is correct. An optional top-level `practiceSets[{id, title, description, image?, imageAlt?, items[{q, choices, answer}]}]` renders below the modes as a **Worksheet practice** card grid (teacher worksheet formats: definition matching, story cloze, use-the-word); each set runs through `runQuiz` with progress and missed items under `vocab:set:<id>`.
- `spellingTopic` — dictation (TTS) for word lists, drag-to-bin sort game for phonics groups, and plain MCQ sets (`spelling.json`: list entries with `sortGame: true` go to `sortGame()`, `quiz: true` with `items[{q, choices, answer}]` go to `phonicsQuiz()`, others to `spellingListMenu()` / `dictation()`)
- `grammarTopic` — MCQ sets from `grammar.json`: top-level `items` become "Mixed Practice", plus `practiceSets[{id, title, description, items}]`, and an optional `explanation` quick guide (`cards[]`, `tips[]`)
- `readingTopic` — anchor-chart viewer + per-passage quizzes from `reading.json`. Reading quizzes are **special**: they render passage + all questions on one scrollable page with a single submit (`readPassage`), unlike other topics which use the one-question-at-a-time `runQuiz` engine. Every submit is appended to a per-exam reading log (`cs-english-exam-reading-log`: skill, right/wrong, choice picked, short-answer text, and whether it was the passage's first try). `readingReport()` (Reading menu → 📊 Reading Report) turns it into a parent view: first-try accuracy per `skills` key (Strong ≥80%, Needs practice 60–79%, Focus <60%, judged only after 8 first-try questions), an earlier-vs-recent trend, recent wrong choices, and 0–2 ratings for short answers.
- `listeningTopic` — TTS-played dialogues with a "Replay" button on every question (`listening.json`). Uses two different voices for the two speakers when available (`pickTwoVoices`).

**Generic quiz engine: `runQuiz(topicId, title, items, getQ)`** in `app.js`. Most topics call it. Each item is mapped to `{prompt, choices, answer, extra?}` via `getQ`. It handles shuffling, immediate feedback, missed-list, and writes a per-topic best score to `localStorage` under key `cs-english-exam-progress`, namespaced as `<exam-id>:<topic-id>`. The reading topic intentionally bypasses it.

**Set illustrations.** A spelling `quiz` list or a vocabulary practice set may carry `image` + `imageAlt` (16:9 WebP); `setBanner()` shows it above every question, capped at 440px wide. Reading passages use the same two fields for the menu card and passage page.

**TTS layer.** `loadVoices()` ranks installed `speechSynthesis` voices (Premium > Enhanced > known good US names > en-US > local) and stores the user's pick under `cs-english-exam-voice`. `speak()` is the only entry point for audio. `voicePicker()` + `bindVoicePicker()` inject a voice dropdown into any screen that needs it (currently dictation and listening). Vocabulary quizzes (`runQuiz` option `speakChoice`) and Reading radio choices read the picked answer aloud once via `speakChoice()`; a correct answer waits for that speech to end (7 s fallback) before advancing, and a **Read my answer** toggle (`cs-english-exam-speak-choice`, on by default) turns it off. Voice quality depends on what the OS has installed — see "Voice quality" below.

**Entry flow.** `loadAll()` reads `data/exams.json`, then decides between the test picker and the saved test's home: it shows the picker when nothing is saved, or when `currentExamId` points at a test this device has never seen (tracked in `localStorage` key `cs-english-exam-seen-exams`). `renderHome()` falls through to `renderExamPicker()` whenever `currentExam` is null, so callers always call `renderHome()` after `loadAll()`. The picker sorts by each test's `date` (newest first) and pins a "Latest"/"New" pill on `currentExamId`. The header exam bar and the footer "Tests" button both open the picker from any screen; `syncHeader()` keeps the header in step with the current screen.

**Missions and badges.** Defaults (`BADGES`, `dailyMissions()`) apply to every test. A test flagged `"game": true` in `data/exams.json` loads `data/exams/<id>/game.json`, which replaces them with its own `missions[]` (each with `match` keys, optional `minPct`, or a `rotate` list) and `badges[]` (each with a `rule` evaluated by `evaluateBadgeRule()`: `rounds`, `todayMissions`, `missionDays`, `scores`, `groups`, `activities`, `bossClear`). Keys match a topic id exactly, its sub-activities (`id:...`), or any id when the key ends with `:`. Only full rounds set scores; review-missed rounds never count.

**Cache busting.** GitHub Pages serves everything with a 10-minute cache. `index.html` defines `window.APP_VERSION`, and `fetchJSON()` appends it to every data request. **Bump `APP_VERSION` (and the matching `?v=` on `app.js` and `styles.css`) in `index.html` whenever you change `app.js`, `styles.css`, or any `data/**/*.json`**, or users will see stale content after deploy.

**Data files** in `data/exams/<exam-id>/*.json` are the runtime source of truth and are loaded by `loadAll()`. `data/exams.json` controls the test picker: each entry has `id`, `title`, `subtitle`, `grade`, `date` (test date, used for sort order), `module`, `weeks`, `status`, and `available`. Top-level `currentExamId` is the test to feature and open first; set it whenever you add a new test. Top-level `defaultExamId` is legacy and must stay `2026-04-midterm`: it only maps pre-namespace progress keys to that exam. The files in `content/*.md` are human-readable transcriptions of the source material in `raw/` and are **not** loaded by the app — they exist as documentation and as the canonical source the JSON was built from. Keep them in sync if you change one.

**`raw/`** holds the original photos of the printed study materials. Treat as read-only inputs. Image-to-markdown transcriptions live in `content/` and `STUDY_GUIDE.md`.

## Adding content
- New test: add an entry in `data/exams.json` (with `date`, `grade`, `module`, `weeks`), point `currentExamId` at it, create `data/exams/<exam-id>/`, and add the five topic JSON files. Topics with no items yet can ship as empty arrays; the app shows an "no practice items yet" screen and hides them from daily missions. Bump `APP_VERSION` in `index.html`.
- New vocab/spelling/grammar/listening items: edit the matching `data/exams/<exam-id>/*.json` file. The schemas are obvious from the existing entries.
- New reading passage: add an object to `data/exams/<exam-id>/reading.json` `passages[]`. Each question has a `skill` field that must match a key in the top-level `skills` map; the tag renders automatically.
- New phonics sort game: add a list to `data/exams/<exam-id>/spelling.json` with `sortGame: true` and a `groups` map of `groupName → [words]`. `sortGame()` picks it up automatically.
- New phonics MCQ set (e.g. "which word has the short e sound?"): add a list with `quiz: true`, optional `intro`, and `items[{q, choices, answer}]`; `q` may contain simple HTML. Keep `q` text unique within the list because it doubles as the missed-item id.
- Teacher vocabulary worksheet: add a set to `vocabulary.json` `practiceSets[]` with unique `q` text (it is the missed-item id). Copy the worksheet's own wording and word bank, and record any printing errors in the exam's `content/` notes.

## Voice quality
The TTS uses the browser's `speechSynthesis`, which uses OS voices. macOS default voices sound poor. To upgrade: System Settings → Accessibility → Spoken Content → System Voice → Manage Voices → English → download Premium voices (Ava, Zoe, Evan, etc.), then fully restart the browser. The voice picker auto-ranks Premium voices first.

## Conventions
- Before committing, read `git status` and the full diff: other agents (Claude Code via `CLAUDE.md`) also edit this repo, so the tree can hold changes you did not make. Validate them like your own.
- Generated art (badges, posters, vocabulary and passage pictures, set banners) is WebP, with prompts saved beside the content (`content/<exam-id>/image-art/*.json`, `badge-art/`). Keep long text in the app's guides, not on the image. Images come from Codex's built-in `image_gen` (a Claude session calls `codex exec -i <style reference> "..."`; needs the npm `@openai/codex` CLI at v0.166+). Export at 1280×720 for 16:9 art with `cwebp -q 86 -resize 1280 720`, and make one test image before a batch.
- Don't introduce a build step, framework, or package manager. The "double-click and go" simplicity is a feature.
- All UI is rendered by replacing `app.innerHTML` and re-binding handlers. Avoid sprinkling DOM mutations elsewhere.
- Inline `onclick="..."` handlers reference functions on `window` (e.g. `window.__currentPassage`, `window.__replayDialogue`) when a closure can't be captured another way. This is intentional given the no-framework constraint.
- Progress, missed items, game state, the reading answer log, the read-my-answer setting, selected test, seen tests, and voice preference are the only persisted state, all in `localStorage`.
- **Design system:** `DESIGN.md` documents the tokens. Colors, the type ramp, and radii come from `:root` in `styles.css`; add a token rather than a raw hex, and check text contrast reaches 4.5:1. The font is self-hosted Andika (`assets/fonts/`, SIL OFL). Use classes, not inline styles, in `app.js`. Ship images as WebP/JPEG (`cwebp -q 86`), not PNG. Quizzes never auto-advance after a wrong answer; they show a focused **Next** button.
- **Cloze gotcha:** Fill-in-the-Blank blanks the word with regex `\b<word>\w*`, so every `example`/`examples[]` sentence MUST contain the word as a stem prefix. `-ing` forms of silent-e verbs (thrive→thriving, erode→eroding) DON'T match and silently break the blank — use base/`-s`/`-ed` forms instead.
- A reading question's `skill` only needs to exist in the top-level `skills` map; it need not appear in the passage's own `skills[]` tag list.
- After editing data JSON, validate: JSON parses, every `skill` exists in `skills`, each MCQ `answer` index is in range, `type:"short"` questions have a `sampleAnswer`, and cloze sentences match the word regex. Run `node --check app.js` after JS edits, and bump `APP_VERSION` in `index.html` after any JS, CSS, or data change.

## Grade 5 Fall Quiz 2 (2026-12-11)

`2026-12-quiz2` is the current test (`currentExamId`): Module 3 Weeks 1-3 (volcanoes, earthquakes and tsunamis, hurricanes). Words come from the second page of the semester list (`raw/202609/IMG_5996.JPG`, Weeks 12-14); the notice is `raw/202612/Grade5_2026_Fall_Semester_Quiz2.JPG`. Everything is generated because no Module 3 homework, KISI pages, or anchor charts have arrived; reading passages are original `q2_*` texts, since the test uses unseen passages. Grammar Units 7-8 reuse the midterm's My Next Grammar sets; Units 9-10 (`u9-future`, `u10-modals`) are new. Badges are painted Module 3 art in `assets/badges/2026-12-quiz2/`. Lessons 9-10 have textbook-exact grammar sets; the book treats will and be going to as the same meaning. Plan and missing materials: `content/2026-12-quiz2/study_plan.md`.

## Grade 5 Fall Midterm (2026-11-05)

`2026-11-midterm` was the test before Quiz 2: Module 2, Weeks 1-3. It is the first test with its own `game.json` (4 daily missions, 10 badges). The reading test uses unseen passages on related themes, not the Into Reading texts, so the 20 passages are mostly original test-style practice (`mt_*`), the teacher's homework (`hw_*`), and the review-packet notes page (`rp_*`). Teacher materials stay verbatim: definitions, homework sentences, and the review packet (`raw/202611/IMG_7232-7237`) as `m2_packet_*` spelling sets, vocabulary `practiceSets`, and `rp_drama_figurative_notes`. Vocabulary `practiceSets` also hold `m1_review_week1-3`, Module 1 review built from the Quiz 1 words (items may carry an `explanation`). Plan and missing materials: `content/2026-11-midterm/study_plan.md`; packet key and the student's errors: `review_packet.md`; build history: `retro.md`.

## Quiz 1 recall extension (2026-09-28)

`quiz1Enabled()` gates the new menus to `2026-10-quiz1`. `quiz1Recall()` handles independent first attempts, hint use, manual correction, one delayed recheck, and an answer-hidden mini test. Never merge correction success into first-answer scoring. Keep all user-entered text escaped. `quiz1Learn()` awards no progress.

Vocabulary `contexts[]` entries contain `prompt` with exactly one `____`, exact `answer`, four curated `choices`, and `explanation`. These are the source of truth for Quiz 1 cloze/word-form and typed recall practice; the legacy stem-regex behavior still serves older exams. Spelling lists have `week`, or `weeks` with per-item `week` for the mixed phonics set; spelling words have `pattern`. Keep the authored supplement in `content/2026-10-quiz1/recall_practice.md` in sync.

Run `node --check app.js` and `node --test tests/navigation.test.cjs` after changes. The dependency-free test suite exercises actual event handlers, including correction queues, hint scoring, navigation, persistence, and authored-data validation.
