# cs-english-exam

A small, static web app to help a Grade 5 student prepare for English tests. It holds every test set so far: the spring 2026 Grade 4 midterm, May test, and final (HMH **Into Reading**, Modules 6–8), Grade 5 Fall Quiz 1, and the current **Grade 5 Fall Midterm (Module 2, Weeks 1–3, 2026-11-05)**, which opens first. The topic table below describes the current midterm; each test's own notes are in `content/<exam-id>/`. No build step, no dependencies — just open it in a browser.

## Topics

| | Topic | What it does |
|---|---|---|
| 📖 | **Vocabulary** | 26 illustrated Module 2 words in 6 modes (word→definition, definition→word, fill-in-the-blank, synonyms, antonyms, word forms), plus 4 illustrated worksheet sets from the teacher's review packet: definitions, two story clozes, and use-the-word |
| 🔤 | **Phonics & Spelling** | TTS dictation for the 3 weekly lists (/ōō/·/yōō/, /ou/·/ô/·/oi/, /ôr/·/âr/·/är/), 7 drag-to-bin sort games, and 6 multiple-choice sets, including the review packet's circle-the-spelling and choose-the-sound pages |
| ✏️ | **Grammar** | My Next Grammar Lessons 6–8 (present continuous, regular and irregular past) in 12 sets: textbook pages, homework, generated review, rewrites, and tense mix, with a quick guide |
| 📚 | **Reading** | 10 illustrated anchor charts and 20 illustrated passages on one scrollable page each (220 questions, 11 skills), including a drama, figurative-language, and main-idea notes page from the review packet |
| 👂 | **Listening** | 5 TTS-played dialogues with two voices, replay button on every question, and an MCQ quiz |

Per-topic best scores are saved in `localStorage` by test id, so practice from different tests does not overwrite itself.

## Run

```bash
python3 -m http.server
```

Then open <http://localhost:8000>. A static server is required because the app loads JSON via `fetch()`, which browsers block on `file://`.

## Voice quality (macOS)

The app uses the browser's built-in `speechSynthesis`, which uses your OS voices. macOS default voices sound robotic. To upgrade for free:

1. **System Settings → Accessibility → Spoken Content → System Voice → Manage Voices…**
2. Under **English**, download any voice marked **(Premium)** — good picks: Ava, Zoe, Evan, Tom.
3. Fully quit and reopen your browser, then reload the app.

The voice picker on the dictation and listening screens auto-ranks Premium voices first.

## Project layout

```
raw/        # original photos by source month; local only, git-ignored, not in this repo
content/    # transcriptions of raw/, study plans, retros, image prompts (per exam)
data/
  exams.json              # test picker metadata
  exams/<exam-id>/*.json  # runtime JSON consumed by the app (+ optional game.json)
assets/     # fonts, badges, and per-exam WebP art (vocabulary, passages, anchor charts, packet)
tests/      # dependency-free Node regression suite
index.html  # shell (holds APP_VERSION)
app.js      # everything (router, quiz engine, TTS layer)
styles.css
DESIGN.md   # design tokens and visual rules
STUDY_GUIDE.md
CLAUDE.md   # notes for working in this repo with Claude Code
AGENTS.md   # the same notes for Codex and other agents (keep in sync)
```

`raw/` is read-only source material that stays on the owner's computer and is never committed. `content/*.md` are human-readable transcriptions. `data/exams/<exam-id>/*.json` is the runtime source of truth — edit those to add or change practice items. See [`CLAUDE.md`](CLAUDE.md) for architecture notes.

## Adding content

- **New test**: add an entry to `data/exams.json`, then create `data/exams/<exam-id>/vocabulary.json`, `spelling.json`, `grammar.json`, `reading.json`, and `listening.json`.
- **Vocab / spelling / grammar / listening**: edit the matching file under `data/exams/<exam-id>/`. Schemas are obvious from existing entries.
- **Reading passage**: add an object to `data/exams/<exam-id>/reading.json` `passages[]`. Each question has a `skill` field that must match a key in the top-level `skills` map.
- **Phonics sort game**: add a list to `data/exams/<exam-id>/spelling.json` with `sortGame: true` and a `groups` map of `groupName → [words]`.
- **Multiple-choice spelling set**: add a list with `quiz: true`, an optional `intro`, and `items[{q, choices, answer}]`.
- **Teacher vocabulary worksheet**: add a set to `vocabulary.json` `practiceSets[]` (`id`, `title`, `description`, `items[{q, choices, answer}]`).
- **Pictures**: spelling quiz lists, vocabulary practice sets, and reading passages accept `image` + `imageAlt` (16:9 WebP).
- After any JS, CSS, or data change, bump `APP_VERSION` in `index.html`.

## Navigation and releases

Every screen shares the same top navigation: **Back** returns to its parent,
**Home** opens the current test, **Tests** changes tests, and **Progress** opens
a dashboard: activities tried, levels by topic, what to do next, recent practice,
and the current test’s reset control. Browser Back/Forward also restores
screens; returning to a practice screen starts a fresh round. Leaving a screen
cancels delayed question changes and speech.

Grade 5 Fall Quiz 1 includes illustrations for all 30 vocabulary words in both
word/definition modes and all 9 reading passages. JSON requests revalidate cached
data. GitHub Pages deployment stamps CSS, JavaScript, and JSON request versions
with the commit SHA so new releases cannot reuse an older release’s assets.

Run the dependency-free regression checks with Node.js 20 or newer:

```bash
node --test tests/navigation.test.cjs
```

GitHub Pages runs these checks before deploying. The site itself still needs only
a static server; there is no local build step.

## Cat & Fox badges

The default seven achievements share a cat-and-fox mascot duo. Home, Progress, and
completion rewards use the same illustrated badge cards. Locked cards show muted
previews and explicit requirements; earned cards show full color and an Unlocked
label. Existing badge IDs, unlock rules, and saved progress are preserved.

Web thumbnails are in `assets/badges/`; full-resolution originals are in
`assets/badges/originals/`. Built-in image generation prompts are recorded in
`content/badge_images.json`.

## Quiz 1: spelling and vocabulary recall

Grade 5 Fall Quiz 1 now has Week 1–3 filters and Learn / Practice / Mini test paths. Vocabulary adds 60 authored context questions with exact word-form answers. Spelling adds word–sentence–word audio, slower replay, letter-level feedback, hide-and-retype correction, and a delayed recheck for each missed first attempt. Mini tests show answers at the end.

First independent answers, hints, corrections, and rechecks are reported separately; hints and corrections cannot inflate scores or trigger a perfect-score badge. Existing multiple-choice practice, stored progress, and badges remain available. See [the practice supplement](content/2026-10-quiz1/recall_practice.md) for content provenance and the scoring rules.

## Grade 5 Fall Midterm

`2026-11-midterm` covers Module 2 Weeks 1–3; the topic table above lists its contents. The reading test uses unseen passages, so most of the 20 passages are original test-style practice alongside the teacher's homework passages. The teacher's homework (HW1–HW3) and the review packet photographed on 2026-11-03 are built in with the teacher's own wording. The packet's answer key and the student's errors are in [`review_packet.md`](content/2026-11-midterm/review_packet.md).

**Practice feedback (2026-11-08).** One-question-at-a-time quizzes show "Question N of M", a live right/wrong count, an **End round** button, and a full answer record with **Redo the wrong**. Only full rounds set a best score. Vocabulary and Reading read the picked answer aloud (toggle: **Read my answer**). Vocabulary also has three Module 1 review sets.

**Reading Report.** Reading → 📊 Reading Report shows first-try accuracy per reading skill (Strong / Needs practice / Focus here, judged after 8 first-try questions), a trend, recent wrong choices with a link to the skill's anchor chart, and 0–2 parent ratings for short answers. Retries are shown separately because the test uses unseen passages. Data stays in this browser's `localStorage`.

It is the first test with its own `game.json`: four daily missions (reading, dictation/phonics, Lessons 6–8 grammar at 70%+, and a bonus that alternates vocabulary and listening) and ten Module 2 cat & fox badges. Rules and art notes: [`content/2026-11-midterm/game.md`](content/2026-11-midterm/game.md). Study plan and missing materials: [`study_plan.md`](content/2026-11-midterm/study_plan.md). Build retro: [`retro.md`](content/2026-11-midterm/retro.md). Visual design tokens: [`DESIGN.md`](DESIGN.md).
