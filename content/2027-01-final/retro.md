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

# Part 4: badges, progress dashboard, private photos (2026-12-25)

## What shipped

| Commit | Change |
| --- | --- |
| `9813631` | Ten Wild West badges with the fox as the hero |
| `a46e547` | A progress dashboard on the ⭐ Progress screen, for every test |
| `08225b5` | `raw/` is no longer tracked, and Git ignores it |

The suite grew from 84 to 91 tests, all passing.

## What went well

- **The dashboard reused what the app already saved.** Tried activities, levels, missed questions, and daily rounds work with older records. Only the first-and-latest comparison starts empty.
- **"Not tried" is separate from "weak".** Reading levels use the first try, because a second try on the same passage measures memory.
- **Asking what the numbers mean found an old bug.** Review-missed rounds in grammar, spelling, and reading were saved as full-round scores, so redoing one missed question could record 100%.

## What did not go well

- **That bug broke a rule we had already written.** `CLAUDE.md` said review rounds never count, but the tests checked only some of the paths. Scores saved before the fix cannot be corrected; a new full round replaces the latest score, but an inflated best score stays.
- **Only the best and last scores were kept.** Dated history starts on 2026-12-25, four days before the first test, so it can show little growth for this exam.
- **104 source photos were public.** The repo and the site are public, and the deploy uploads the whole repo. Nobody questioned this until the user said not to commit `raw/`. The photos are gone from the latest version and the site, but remain in the Git history.

## Lessons

1. **Test a scoring rule on every path that saves a score.** Each new activity type needs a check that its review round changes nothing.
2. **Before showing a number, trace how it is saved.** A dashboard makes a wrong score look official.
3. **Save dated results from the first day of a test.** The next exam will have full history.
4. **Ask what is public before adding source material.** School notices, textbook pages, and homework stay on the owner's computer. Stage files by name.

# Part 5: UI and user-flow review (2026-12-25)

Two independent reviews (one design, one measured) scored the app 24 out of 40. Single questions worked well; the weak parts were before and after practice. The user chose to fix the four most important problems before the tests and to keep the FoxLand missions in place.

## What shipped

| Problem | Change in `5b4b9e9` |
| --- | --- |
| Typed essay and oral answers were lost on leaving the page | Answers are saved while the child works and restored on return |
| Home did not say what is tested next | A next-test strip with one suggested activity, a smaller picture, and all five topics with their test dates |
| The sort game had no score, corrections, or next step, and could not be played by keyboard | Words can be moved until **Check my answers**; then a score, corrections, and a redo |
| The spelling menu was 22 similar buttons | Lists are grouped by week and show their type and result |

The suite grew from 91 to 95 tests, all passing.

## What went well

- **Walking whole flows found what single screens hid.** The lost essay showed up only by typing, leaving, and coming back.
- **The dashboard work paid off at once.** Home uses the same suggestions and test dates as Progress.
- **Each review caught different things.** The design review found the lost essay; the measurements gave exact text sizes, contrast, and button positions. Both found that the sort game could not be finished by keyboard.

## What did not go well

- **The most urgent topics had the plainest screens.** Effort went into the FoxLand home, while spelling and listening, tested first, stayed as plain button lists.
- **The sort game had been a dead end since the first exam.** Tests checked its data and scores, never what the child sees at the end.
- **The sort game changed four days before the test.** Results now come at the end, not after each word, so the child needs a short introduction.

## Lessons

1. **Test the end of every activity:** a score, what was wrong, and one clear next step.
2. **Never lose typed work.** Any new screen with a text box needs a saved draft.
3. **Review the whole flow when a test is first built,** not in its last week.
4. **Polish in test-date order.** The first topics tested come first.

# Part 6: end of a round and ways back (2026-12-25)

The user asked to fix the last priority problem from the review in Part 5 before the tests, not after them.

## What shipped

| Problem | Change in `b1fc07b` |
| --- | --- |
| Four different end screens; "Practice again" was the main button even with mistakes | One shared set of buttons (`roundEnd()`) under the score: redo the missed items or go to the next suggestion, practice again, go back |
| Back from a suggested activity did not return to Progress | An activity opened from Home, Progress, or Boss Review goes back to that screen |
| Boss Review needed two more menus | A topic starts its missed questions directly, then shows how many are left |

The suite grew from 95 to 99 tests, all passing.

## What went well

- **The new tests loop over every activity.** They open each one from Home, Progress, and Boss Review and check the way back, so a missed path in any topic would fail.
- **Looking at the real screen changed the design.** A new badge pushed the buttons down the page, so they moved to right under the score.
- **One list now drives the dashboard, the suggestions, and Boss Review.** `dashActivities()` holds how to start and how to review each activity.

## What did not go well

- **The end screens had grown apart.** Each new activity type wrote its own ending, so the same decision was made four times.
- **Removed questions could block Boss Review.** A missed question stayed saved after it was taken out of the practice, and nobody could answer it.
- **Three rounds of screen changes went live four days before the first test.** The tests pass, but the child has not tried the new screens on their own device yet.

## Lessons

1. **Build shared endings and ways back once,** and make new activities use them.
2. **When a rule covers every activity, test it with a loop over all of them,** not with one example.
3. **When a question is removed or renamed, think about its saved misses.**
4. **Stop changing screens before a test.** Until January 6, only fix things that are broken.

## Still open

- Closed the same day: the guide-overlap test is written, and an independent reviewer found no defects in Review Quizzes 10-11
- Module 4 homework, Know-It, Show-It pp. 72, 75, 79, 82, and the story texts for the oral test
- Module 3 words are never mixed with Module 4 words as wrong choices in their generated questions; only `final_mixed` does that
- Old commits still hold the 104 photos. Removing them means rewriting history or making the repo private; the user has not asked for either
- `raw/` has no copy on GitHub now, so new photos need a separate backup
- Closed the same day, at the user's request: shared end-of-round buttons, Back to the screen that opened an activity, and Boss Review starting missed questions directly
- Small items: 12.8px text on Home and badges, the vocabulary buttons' 4.42:1 contrast, the 29px "Open chart full size" link, hard terms such as VCCCV, "quest map" in the reward text, and UTC dates in saved scores
- Not yet checked on a real iPad
