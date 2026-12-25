# Grade 5 Fall Final build: retro

Build date: 2026-12-24, one session. Tests: 12/29 to 1/6 (Module 3 Weeks 1-3 and Module 4 Weeks 1-2).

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

## Still open

- Grammar Review Quizzes 10-11 (pp. 103-104). The Lesson 11-12 pages arrived on 2026-12-25 and corrected the inferred scope: the book teaches be / get + adjective, not linking verbs, and adverbs that modify adjectives and adverbs
- Module 4 homework, Know-It, Show-It pp. 72, 75, 79, 82, and the story texts for the oral test
- Badge art of its own (the 23 word and reading pictures were added on 2026-12-25)
- Module 3 words are never mixed with Module 4 words as wrong choices in their generated questions; only `final_mixed` does that
