# Grade 5 Fall Final build: retro

Built 2026-12-24, extended 2026-12-25 (Part 2). Tests: 12/29 to 1/6 (Module 3 Weeks 1-3 and Module 4 Weeks 1-2).

# Part 1: first build (2026-12-24)

## What shipped

- New test `2027-01-final`: 43 words, 5 dictation lists, adjective and adverb grammar, 10 reading passages, oral and opinion-essay practice, 6 dialogues, and its own missions and badge rules. Sources for each part are in `study_plan.md`.
- Three new tests (word coverage, data validity, home and menus). The suite is at 80.
- No change to `app.js` or `styles.css`.

## What went well

- **The word list was already in the repo.** The September photo of the semester list has the Module 4 words, so vocabulary and spelling did not have to wait for new material.
- **Older tests were a source, not just an archive.** The spring Test 2 review sheets cover the same grammar topic and were reused with neutral tags.
- **Review came before release this time,** as the Quiz 2 retro advised. Two reviewers found no wrong keys but about 16 real defects, all fixed before anyone practiced.
- **Oral and writing practice fit the existing Reading format.** Typed answers with sample answers were enough, so no new topic was built.

## What did not go well

- **The author repeated known mistakes.** Quiz 2's retro already warned about text shown before answering, yet the syllable intros, sort-bin labels, a passage subtitle, and the grammar guide all printed answers.
- **Word Forms again allowed two answers.** Five noun and verb sentences had no number or time clue.
- **A new test failed on its first run.** It checks that quoted choices match the passage, and it caught a shortened quote in the essay questions.
- **One shell command was blocked** because it cleared a temp folder through a variable. Using a new temp folder for each run avoids deleting anything.

## Lessons

1. **Examples in intros, labels, and guides must use words that are not asked.** Check each example against the item list while writing.
2. **For Word Forms, try every inflection in the sentence.** "The king ruled every village in his ____" accepts both *domain* and *domains*.
3. **Check definitions of terms against our own material.** *Childhood* was called a compound word, while the Module 3 set defines a compound as two smaller words.
4. **When an old word list joins a new one, protect the reviewed choices.** Adding the new words to each old word's `avoid[]` kept them unchanged.

# Part 2: additions (2026-12-25)

## What shipped

| Commit | Change |
| --- | --- |
| `1f253bb` | The complete Module 3 phonics practice: /ûr/, /îr/, compound words, VCCV |
| `287239b` | 23 illustrations: 16 Module 4 words and 7 reading cards; a test now requires a picture for every word and passage |
| `7fca2f8` | Four textbook grammar sets for Lessons 11-12 (pp. 44-51, 96 questions), 12 new practice questions, and a corrected Chinese guide |
| `3d4d61f` | Grammar Review Quizzes 10 and 11 (pp. 103-104, 30 questions) |

Still no change to `app.js` or `styles.css`. The suite stays at 80 tests, all passing.

## What went well

- **The Quiz 2 patterns were reusable.** Set names, item format, and the answer-key notes were already settled, so new photos became practice quickly.
- **Checking the textbook sets against the photos paid off.** An independent reviewer found all 96 answers right, plus six kinds of smaller defect, fixed before release.
- **Correct alternatives were recorded, not offered as wrong.** For example, *won't go* is also right in Quiz 10 Q7. `grammar.md` lists these.

## What did not go well

- **"Selected content" cut too much.** The first build carried over only part of the Module 3 phonics, although the final covers all of it. The user noticed the gap.
- **The grammar scope was a guess.** It came from the spring book on the same topic. The real pages teach be / get + adjective and adverbs that modify adjectives and adverbs. They do not teach look / smell / feel + adjective, which the first build had in the main set.
- **Guide examples repeated quiz questions again.** This is the same mistake as in Part 1 and in Quiz 2.
- **Shuffling broke story questions.** "It gets really ____ during the day" made sense on the textbook page, but not alone.
- **One deploy failed** with a missing Pages artifact, although its tests passed. Rerunning the same job fixed it.

## Lessons

1. **Select extra practice, never tested scope.** When an older test's content joins a new one, compare the two list by list and write down anything left out.
2. **Label inferred scope in the app's own plan, and ask for the pages early.** When they arrive, realign the older items and the guide, not just add new sets.
3. **Read each textbook question alone.** The app shuffles, so story sentences need their context inside the question.
4. **Move the guide check into a test.** Reminders have now failed three times. A test could compare guide examples with quiz items and flag shared phrases.

# Part 3: same layout as Quiz 2 (2026-12-25)

- The user asked for the Final to match Quiz 2. It now has the FoxLand home (two missions, Repair FoxBot, Evidence Detective, base, comic) with Wild West content, and the same menu order in every topic.
- `app.js` no longer names Quiz 2 in FoxLand code. Any test whose `game.json` has a `foxland.home` block gets the FoxLand home, so the next test needs only data.
- The new spelling test found a real giveaway on its first run: the VCCV quiz intro divided *tunnel* and *subject*, which the quiz asks. Quiz 2 had the same problem, so both were fixed.
- **Lesson:** the first build kept the older standard home to save work, but the student already knew the FoxLand layout. Start a new test from the layout of the latest one.

## Still open

- Closed the same day: the guide-overlap test is written, and an independent reviewer found no defects in Review Quizzes 10-11
- Module 4 homework, Know-It, Show-It pp. 72, 75, 79, 82, and the story texts for the oral test
- Badge art of its own
- Module 3 words are never mixed with Module 4 words as wrong choices in their generated questions; only `final_mixed` does that
