# Grade 5 2026 Fall Quiz 2 Plan

Source photos:
- `raw/202612/Grade5_2026_Fall_Semester_Quiz2.JPG` (Quiz 2 notice and study guide)
- `raw/202609/IMG_5996.JPG` (Fall 2026 spelling & vocabulary list, second page; Weeks 12-14 = Module 3 Weeks 1-3). `raw/202612/Grade5_2026_Fall_Semester_Quiz2_Spelling_Vocabulary.JPG` is a new photo of the same page; all 36 spelling and 27 vocabulary words match
- `raw/202612/Grade5_2026_Fall_Semester_Quiz2_Grammar_01-07.JPG` (My Next Grammar 2: Lesson 7 pp. 28-29, Lesson 8 p. 32, Lesson 9 pp. 36-37, Lesson 10 pp. 40-41; see `grammar.md`)

App exam id: `2026-12-quiz2`

## Exam Schedule

- 12/11 (Fri.): Quiz 2 (all parts)

## Scope From Notice

- How to study: Module 3 Weeks 1-3 — Into Reading, Anchor Charts, HW folder, KISI, Worksheet, NB
- Into Reading passages: Eruption! Volcanoes, Quaking Earth Racing Waves, Hurricanes. As on the midterm, the reading practice uses new passages on the same themes, not the textbook texts
- Spelling: Module 3 Weeks 1-3 words, written from dictated sentences
- Phonics (Know-It, Show-It): pp. 49 & 52 (/ûr/ and /îr/), 56 & 59 (compound words), 65 & 70 (VCCV)
- Vocabulary: all Module 3 Weeks 1-3 words on the vocabulary list
- Reading skills: Author's Purpose, Text Structure, Figurative Language, Central Idea, Content-Area Words (review in Know-It, Show-It Module 3 Weeks 1-3)
- Grammar (My Next Grammar): Unit 7 Past Simple: Regular Verbs; Unit 8 Past Tense: Irregular Verbs; Unit 9 Future: Will / Be going to; Unit 10 Modal verbs
- Listening: multiple-choice questions on a dialogue played in class

## Word Lists (from `raw/202609/IMG_5996.JPG`)

| Week | Spelling | Vocabulary |
| --- | --- | --- |
| M3W1 (11/16-11/22) /ûr/ /îr/ | alert, appear, burnt, earth, further, nerve, pier, reverse, thirsty, twirl, volunteer, worship | alarming (adj), confer (v), consequence (n), evacuation (n), reservoir (n), victim (n), widespread (adj), seismograph (n) |
| M3W2 (11/23-11/29) compound words | hairstyle, headache, motorcycle, outspoken, part-time, teammate, throughout, up-to-date, uproar, warehouse, well-known, wheelchair | destruction (n), literally (adv), magnitude (n), maintenance (n), modified (adj), parallel (adj), prior (adj), radiate (v), thrust (v), trigger (v), lateral (adj) |
| M3W3 (11/30-12/6) VCCV | arrive, bargain, common, lawyer, object, pattern, perhaps, scissors, sorrow, subject, suppose, tunnel | anchored (adj), category (n), eventually (adv), foundation (n), mobile (adj), region (n), surge (n), track (v) |

Shaded (bonus) vocabulary words: seismograph, lateral. Week 15 (12/7-12/13) is "Review Module 3 Weeks 1-3".

## Build

All five topics were generated on 2026-12-04 from the notice, the word list, and standard rules, at the Grade 5 high standard (benchmarks in the Quiz 1 plan). No Module 3 homework, anchor charts, or KISI pages were available, so definitions, sentences, and passages are self-written.

- Grammar Units 7-8 reuse the midterm's My Next Grammar Lesson 7-8 textbook sets (same book) and generated sets. Lessons 9-10 have textbook-exact sets (`mng-l9-book`, `mng-l10-book`, added 2026-12-04 from the photos) plus generated sets that follow the book: will and be going to are taught as the same meaning, and the modals are can, could, may (permission), should, have to, must, mustn't.
- Reading anchor charts reuse the midterm posters for Author's Purpose, Text Structure, Figurative Language, and Central Idea; Content-Area Words is a new chart without a poster.
- Illustrations (2026-12-04, Codex image_gen in the midterm style): 27 vocabulary pictures (`assets/2026-12-quiz2/vocabulary/`, 512x512) and 10 passage pictures (`assets/2026-12-quiz2/passages/`, 1280x720); prompts and alt text in `image-art/prompts.json` and `image-art/reading-prompts.json`. All scenes are calm and safe: victim shows a rescued, smiling child; surge shows a family watching from a safe hilltop.
- Badges: 10 painted Module 3 cat & fox badges (`assets/badges/2026-12-quiz2/`, drawn with Codex image_gen on 2026-12-04; prompts in `badge-art/prompts.json`).

## Independent Review (2026-12-04)

Six reviewers (two for reading, one each for vocabulary, spelling, grammar, and listening) checked every item for a second correct answer, a wrong key, giveaways, factual errors, and textbook scope. All 161 findings were checked against the data before fixing.
- Grammar: 122 `use` tags named the answer or the rule that picks it (e.g. "go → went"); they now say only "past form", "irregular past", "future", "modal", and the like. Second correct answers fixed in `mng8-20` (saw), `rq8-01` (helped), `rq6-07`, `rq6-08`; the school-rule item `m10-23` now keys must, as Lesson 10 does. The textbook transcriptions matched the photos.
- Vocabulary: "an ____" gave away evacuation and alarming; magnitude and surge sentences that another word also fit; story-cloze blanks whose sentence showed the next blank's answer; avoid[] additions for synonym/antonym overlaps; three science fixes (desert floods, lateral fault, radiating waves). The two adverbs now get adverb distractors from `extraDistractors`.
- Reading: a poem T/F that the text could not settle, a Krafft sample answer and date beyond the passage, the tide/surge T/F, two skill tags, and the Content-Area Words chart quoting three test answers.
- Spelling: the /ûr/ /îr/ intro showed raw `<i>` tags; two compound-word items answerable by spotting a hyphen or space.
- Listening: the emergency-kit timeline, the drill's "strong foundation" reasoning (safety), the science-fair vent, and three answer-length giveaways.

Details per topic: `word_lists.md` (vocabulary and spelling), `grammar.md`, `reading.md`.

## FoxLand short missions (2026-12-04)

Quiz 2 opens with two optional six-question rescue missions: vocabulary rotates
through definition-to-word, cloze, and word-to-definition; grammar rotates through
the complete book's Lessons 7–10 pools. Questions are sampled from the existing
authored material, without rewriting teacher questions. Reading, spelling,
listening, full practice, daily missions, and badges remain available below.

Finishing a short mission earns 5–10 stars and a separate record in this exam's
game state. It does not update full-set scores, daily missions, or score badges.
Wrong answers retain the original activity IDs so Boss Review can find them.
Ending early keeps mistakes but awards no stars. Base decorations unlock at
0/8/20/40/70 lifetime stars, can be selected freely, and never spend stars.

The home uses the existing `racing-the-wave.webp` painting. No new art required.
For a server-free trial, run `node scripts/create-foxland-preview.cjs`; the
generated `output/foxland-preview.html` embeds this exam, images, and fonts, and
uses separate preview storage. It is an optional handoff, not a deployment build.

Interactive follow-up: **Repair FoxBot**, **Evidence Detective**, a persistent mission notebook, and a three-panel branching comic. Authored question bank, evidence key, story, and scoring: `foxland.md`.

## Missing Reference Material

1. Module 3 HW folder (teacher definitions and homework sentences would replace the self-written ones)
2. Module 3 anchor charts
3. Know-It, Show-It pp. 49, 52, 56, 59, 65, 70
4. ~~My Next Grammar Lessons 9-10 pages and Grammar Review Quizzes 6-9~~ — received 2026-12-04 (`mng-l9-book`, `mng-l10-book`, `mng-review-quiz6` … `9`)
5. Any Quiz 2 review packet
