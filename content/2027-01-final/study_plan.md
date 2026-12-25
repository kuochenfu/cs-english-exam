# Grade 5 2026 Fall Final Plan

Source photos:
- `raw/202701/Grade5_2026_FallSemester_Final.JPG` (final notice and study guide)
- `raw/202609/IMG_5996.JPG` (semester word list, second page: Weeks 12-14 = Module 3 Weeks 1-3, Weeks 16-17 = Module 4 Weeks 1-2)

App exam id: `2027-01-final`

## Exam schedule (as printed)

| Date | Test |
| --- | --- |
| 12/29 (Tue.) | Listening, Spelling, Phonics, Grammar |
| 12/31 (Thu.) | Oral test |
| 1/5 (Tue.) | Writing |
| 1/6 (Wed.) | Vocabulary, Reading |

The notice lists 12/31 above 12/29; the table is in date order.

## Scope from the notice

- Into Reading passages: Eruption! Volcanoes; Quaking Earth, Racing Waves; Hurricanes; Explore the Wild West; The Celestials' Railroad; Homesteading
- Spelling: Module 3 Weeks 1-3 and Module 4 Weeks 1-2, written from dictated sentences
- Phonics (Know-It, Show-It): pp. 49 & 52 (/ûr/, /îr/), 56 & 59 (compound words), 65 & 70 (VCCV), 72 & 75 (VCV), 79 & 82 (VCCCV)
- Vocabulary: Module 3 Weeks 1-3 and Module 4 Weeks 1-2
- Reading skills: Text Structure, Figurative Language, Literary Elements, Central Idea
- Grammar (My Next Grammar): Lesson 11 Adjectives, Lesson 12 Adverbs. Lessons 7-10 are not listed
- Listening: multiple-choice questions on a dialogue
- Oral: comprehension questions on the Module 3 and 4 stories
- Writing: an opinion essay from a prompt

## Module 4 word lists (copied from the photo)

| Week | Spelling | Vocabulary |
| --- | --- | --- |
| M4W1 (12/14-12/20) VCV | basic, cousin, credit, deserve, evil, exact, human, modern, nation, panic, prefer, select | consist (v), handy (adj), hardship (n), knowledge (n), post (n), slogan (n), typical (adj), *patriotic (adj)* |
| M4W2 (12/21-12/27) VCCCV | anchor, arctic, childhood, complex, conflict, dolphin, employ, instant, laundry, merchant, mischief, partner | complaint (n), domain (n), employ (v), primary (adj), residence (n), sacrifice (n), *celestial (adj)*, *homestead (n)* |

Shaded (bonus) words are in italics. Module 4 Week 3 is on the list (1/11-1/20) but not on the final.

## What came from where

| Topic | Kept from Quiz 2 / earlier | New |
| --- | --- | --- |
| Vocabulary | All 27 Module 3 words with pictures; Hurricane Rosa cloze; use-the-word set | 16 Module 4 words, 4 Module 4 sets, `final_mixed` |
| Spelling | 3 dictation lists, all 5 sort games, the full /ûr/ /îr/, compound-word, and VCCV quizzes (restored 2026-12-25), 14 picked items from the spelled-correctly quiz | 2 dictation lists, 2 sort games, 4 quizzes |
| Grammar | Spring Test 2 review sheets on the same topic (My Next Grammar), with neutral tags; 20 picked Lessons 7-10 items as an optional refresh | 4 textbook sets from pp. 44-51 (`mng-l11-*`, `mng-l12-*`, see `grammar.md`), `l11-adjectives`, `l12-adverbs`, `adj-adv-mix`, Chinese quick guide |
| Reading | 5 of the 10 Quiz 2 passages, without their Author's Purpose questions (not on this notice); Night Before Mara gained two Literary Elements questions | 5 `fin_*` passages on Module 4 themes, `fin_oral_practice`, `fin_opinion_essay`, Opinion Essay chart |
| Listening | 3 dialogues | 3 dialogues |
| Game | Ten Wild West badges with the fox as the hero (Codex image_gen; prompts in `badge-art/`) | `game.json` missions and badge rules |

- Oral and writing practice live in the Reading topic because it already supports typed answers with sample answers. No new topic or code was needed.
- Since 2026-12-25 the Final uses the same FoxLand home and menu order as Quiz 2, at the user's request (`foxland.md`). The weekly Module 3 vocabulary reviews, the full Module 3 spelling quizzes, and a 24-question grammar Mixed Practice were added so that no Quiz 2 menu is missing.
- Every Module 3 word lists all Module 4 words in `avoid[]`, so its reviewed Quiz 2 choices do not change.
- Module 4 definitions, sentences, and passages are self-written. The oral samples use general facts, not the textbook's text, which we do not have.

## Independent review (2026-12-24)

Two reviewers (reading/listening; vocabulary/spelling/grammar) read every new item before release. No wrong answer keys. All findings were applied:
- Giveaways: syllable quiz intros and sort-bin labels that printed answers, a passage subtitle that named its text structure, guide examples that repeated grammar questions.
- Second correct answers: Word Forms sentences that allowed singular and plural, *shine bright*, and `avoid[]` gaps for primary, slogan, celestial, trigger, and modified.
- Facts and logic: *childhood* is not a compound word; Clara's coat and milk pail in the blizzard story; the slogan contest dates; schooling for girls in the 1867 letter.

## Independent review (2026-12-25)

One reviewer compared the four textbook grammar sets, the new Lesson 11-12 items, and the guide with the photos. All 96 textbook answers were right. Fixed before release: a second correct answer (*enormous* desert), story questions that lost their context when shuffled, *lately* as a wrong choice with no sentence, and guide examples that repeated quiz items. A second reviewer then worked out all 30 answers in Review Quizzes 10-11 from the photos: no defects. One arguable wrong choice (*doesn't drive*) was replaced.

## Missing reference material

1. ~~My Next Grammar Lessons 11-12 pages~~ — received 2026-12-25 (`grammar.md`). Grammar Review Quizzes 10-11 (pp. 103-104) arrived the same day (`mng-review-quiz10`, `mng-review-quiz11`)
2. Module 4 homework folder and Notes NB pages
3. Know-It, Show-It pp. 72, 75, 79, 82 (and the Module 3 pages)
4. Into Reading texts or story summaries, for the oral test
5. Opinion essay prompt or rubric, if the teacher shared one
6. ~~Pictures for the 16 Module 4 words and the 7 new reading cards~~ — made 2026-12-25 with Codex image_gen (`assets/2027-01-final/`; prompts in `image-art/`)
7. ~~Badge art of its own~~ — made 2026-12-25 (`assets/badges/2027-01-final/`)
