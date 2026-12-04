# Grade 5 Fall Quiz 2 build: retro

Build period: 2026-12-04, one day. Test date: 2026-12-11 (Module 3 Weeks 1-3: volcanoes, earthquakes and tsunamis, hurricanes).

## What shipped

| Commit | What |
| --- | --- |
| `02b10eb` | New test `2026-12-quiz2` from the notice and the semester word list: 27 words with 6 worksheet sets, 14 spelling lists, 10 unseen `q2_*` passages with a new Content-Area Words chart, 6 listening dialogues, `game.json` (4 missions, 10 badges). Built by 4 parallel subagents, then spot-checked |
| `7a09e26` | My Next Grammar Lessons 9-10 textbook sets from the photos; generated sets realigned to the book (will = be going to, no might) |
| `b66a179` | 10 painted Module 3 cat & fox badges through `codex exec` image_gen |
| `1e7064f` | Grammar Review Quizzes 6-9 (pp. 99-102) as textbook-exact sets, with the answer key and the student's "enjoied" error in `grammar.md` |
| `e2f7bec` | Illustrations for all 27 words and 10 passages |
| `98484a7` | Fixes from an independent six-reviewer question review: 161 findings, all verified and applied (log in `study_plan.md`) |
| FoxLand commit | FoxLand home for Quiz 2: two six-question rescue missions, stars, five base decorations, separate short-mission records; full practice, daily missions, and badges behind two drawers. Built by Codex; reviewed, screenshotted, and committed by Claude |

The suite reached 68 tests (6 for FoxLand), and every deploy passed them.

## What went well

- **The midterm's patterns carried over.** `game.json`, worksheet `practiceSets`, set banners, and the image recipe were all data or known commands, so a whole test, its art, and its badges shipped in one day.
- **Photos corrected the scope early.** The Lesson 9-10 pages arrived the same afternoon and showed the generated grammar had gone beyond the book. Realigning the items before the student saw them was cheap.
- **The independent review earned its cost.** Six reviewers in parallel took about four minutes. Every finding was checked against the data before it was applied, and none was rejected.
- **Tests that can fail.** The new adverb-distractor test first passed by accident (it never reached an adverb question). Running it with the fix reverted proved it vacuous; after the fix it fails without the code change and passes with it.
- **Cross-agent handoff worked.** Codex built FoxLand with its own tests and a self-contained preview script; Claude reviewed the diff, ran the suite, and took the screenshots Codex could not.

## What did not go well

- **Generated content leaked answers in ways spot checks missed.** The biggest class was grammar `use` tags (122 of them), which render before the student answers and named the answer (`go → went`, `past ability`). Others: "an ____" before vowel-initial words, story-cloze items whose sentence showed the next blank's answer, and a reading chart that quoted three test answers.
- **A display bug hid in data.** The /ûr/ /îr/ intro carried `<i>` tags, but `phonicsQuiz()` escapes intros, so the child would have seen raw markup. Only a reviewer reading `app.js` caught it.
- **Too few adverbs.** Two adverbs that avoid each other left the generator to fill wrong choices with nouns and verbs. Fixed with `extraDistractors`; a word list with fewer than four words of one part of speech needs this from the start.
- **Safety wording in a children's app.** A listening line justified staying inside during an earthquake by the school's "strong foundation", which implies running out of a weak building is fine. Disaster-themed content needs a safety pass, not just a facts pass.
- **Test harness gotcha.** `runQuiz` puts the Next button in the feedback element, not `#app`, so a test that looked for it in `#app` stopped after one question.

## Lessons

1. **Run the independent review before the first deploy,** not as a follow-up. For generated items, look for anything shown before answering (tags, intros, charts, neighbouring blanks) that names the answer.
2. **Check what the renderer escapes.** `q` fields may hold HTML; intros and some labels are escaped. Validate data against the renderer, not just the schema.
3. **Prove a new test can fail.** Revert the fix and run it once; assert a minimum count so a test that sees nothing fails.
4. **Count parts of speech** in each word list; add `extraDistractors` when any part of speech has fewer than four words.
5. **Review another agent's work like your own.** Read the whole diff, run the suite, and screenshot the screens it could not see before committing.

## Still open

- Module 3 HW folder, anchor charts, KISI pp. 49/52/56/59/65/70, and any review packet (see `study_plan.md`)
- FoxLand: "Practice again" on a finished mission replays the same six questions and earns stars again; a fully wrong mission still earns 5 stars. Both are deliberate for now: stars reward finishing, not accuracy. Revisit if stars start to be farmed.
- Where the two Pachamanca photos belong


## FoxLand interactive round (2026-12-04)

Built by Codex; reviewed, screenshotted, fixed, and committed by Claude.

### What shipped

- **Repair FoxBot:** 12 authored messages (8 with one verb error, 4 already correct), six per mission. Judge, find the word, and repair are separate steps, each with its own first choice.
- **Evidence Detective:** three cases on existing articles and questions. Answer first, then tap the proving sentence inside the full article. Opening a case marks the article as seen, so later full practice is not counted as an unseen first try in the Reading Report.
- **Three-panel comic** (*The Case of the Soggy Map*): one panel per completed FoxLand mission, with a radio or rope ending. One 1280×720 WebP, clipped per panel; captions stay HTML.
- **Mission notebook** on Home: the last five interactive missions, with first choices, hints, and corrections counted separately.

The suite reached 77 tests.

### Review fixes before the commit

- **A second correct evidence sentence.** The plates case accepted only "they never stop moving", but four other sentences in the same article also prove the plates move (creep a few centimeters a year, pull apart, one sinks beneath another, crash and scrape along the Ring of Fire). A child tapping them would have been marked wrong. Cases now take `alsoAccept[]`, and a new test taps every listed sentence for every case; it fails on the old code.
- **The breadcrumb said "Evidence Detective / Evidence Detective".** The case screen now shows the article title.
- **The feedback box had no padding,** so its focus ring hugged the text. It now matches the other feedback cards.

### Lessons

1. **"Find the evidence" needs every sentence that proves it, not one.** Read the whole article for each case, the same way MCQs are checked for a second correct answer.
2. **Another agent's report is not a screenshot.** Both rounds of FoxLand arrived with "browser verification pending"; the two visual problems above only showed up in the screenshots.

### Still open

- Stars can be re-earned by replaying the same FoxBot or detective case; the three cases are a small pool.
