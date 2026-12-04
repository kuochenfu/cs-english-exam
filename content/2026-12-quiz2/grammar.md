# Quiz 2 Grammar — notes

Source scope (teacher's notice, `raw/202612/Grade5_2026_Fall_Semester_Quiz2.JPG`): My Next Grammar — Unit 7 Past Simple: Regular Verbs; Unit 8 Past Tense: Irregular Verbs; Unit 9 Future: Will / Be going to; Unit 10 Modal verbs. The midterm called Units 7-8 "Lessons 7 and 8"; same book.

Runtime file: `data/exams/2026-12-quiz2/grammar.json`.

## Sets

| Set id | Items | Source |
|---|---|---|
| (top-level `items`, Mixed Practice) | 24 | Generated, Units 7-10 |
| `mng-l7-book` | 28 | Copied verbatim from the midterm (textbook pp. 28-29) |
| `mng-l8-book` | 24 | Copied verbatim from the midterm (textbook pp. 32-33) |
| `mng-l9-book` | 24 | Textbook pp. 36-37 (`raw/202612/..._Grammar_04-05.JPG`), word for word: will / be going to, won't / be not going to, yes/no questions and short answers |
| `mng-l10-book` | 19 | Textbook pp. 40-41 (`..._Grammar_06-07.JPG`), word for word: circle the modal (the book's two choices), read and match, choose and write from the word bank |
| `mng-review-quiz6` … `mng-review-quiz9` | 15 each | Grammar Review Quizzes 6-9, pp. 99-102 (`raw/202612/..._Grammar_Quiz6-9.JPG`), word for word. Circle items keep the book's three choices; write-the-verb and rewrite items get four choices; "underline and correct the mistake" items offer three fixes plus No Mistake |
| `l7-past-regular` | 28 | Copied verbatim from the midterm |
| `l8-past-irregular` | 32 | Copied verbatim from the midterm |
| `u9-future` | 30 | Generated: will and be going to forms, negatives, questions, short answers, hidden subjects |
| `u10-modals` | 31 | Generated: can/could, can/may permission, should, have to/has to/had to, must/mustn't, don't have to |
| `future-modal-mix` | 22 | Generated: time clues across Units 7-10, error spotting, rewrites |
| `challenge-q2` | 21 | Generated: find the mistake, wh- questions about a [bracketed] part, tense change, same meaning |

The copied sets keep their ids and items (missed-item history is per exam, so ids do not clash); only the titles changed from "Lesson"/"L" to "Unit".

## Textbook pages (received 2026-12-04)

`raw/202612/Grade5_2026_Fall_Semester_Quiz2_Grammar_01-07.JPG`: Lesson 7 pp. 28-29, Lesson 8 p. 32, Lesson 9 pp. 36-37, Lesson 10 pp. 40-41. Lessons 7-8 match the midterm's `mng-l7-book` / `mng-l8-book`. Lessons 9-10 became `mng-l9-book` / `mng-l10-book`.

The pages changed two authoring decisions:
- Lesson 9 says will and be going to "basically have the same meaning". The plan-vs-quick-decision items were removed: `f9-24` / `f9-25` now ask for the sentence with the same meaning, `f9-03` and `mix-08` no longer offer "am going to" as a second right answer, and the `use` tags name the form instead of the meaning.
- Lesson 10 teaches can (ability, permission), could (past ability), may (permission), should, have to / had to, must, and mustn't, but not might or may for possibility, and not could for polite requests. Those items were rewritten (`m10-04`, `m10-06`, `m10-20`, `m10-30`, `m10-31`), and might is no longer offered as a choice.

The student's own answers on p. 29 show "enjoied" for *enjoy* (vowel + y keeps the y: enjoyed). The `mng-l7-book` item already offers "enjoied" as a wrong choice.

Grammar Review Quizzes 6-9 (pp. 99-102) arrived later the same day and became `mng-review-quiz6` … `mng-review-quiz9`. They are cumulative, so they also review Lessons 1-6 (plurals, some/any, possessives, frequency adverbs, present continuous). Quiz 7 prints its second section as 1-5; the app numbers it 6-10 to match the teacher chart. Answer key (our own; the book has none): Q6 onions, any, their, Gaby's, weren't, are; Q7 feet, a lot, my, Were, aren't; Q7 mistakes: reads→read, No Mistake, is walking, are practicing, didn't; Q8 helps, came, was, is raining, studied; Q8 mistakes: a few, it, arrived, No Mistake, saw; Q9 mistakes: No Mistake, She's, Did, goes, tried.

## Authoring rules used

- will vs be going to: the textbook treats them as the same meaning, so no item asks which one fits better. An item never offers both forms correctly built.
- must vs should vs have to: must and have to never appear together as choices. Rule items name the rule ("the law", "the sign says", "school safety rule"); advice items say "only a good idea, not a rule"; "don't have to" items say why it is not needed.
- The `use` tag is shown before the student answers, so it stays neutral ("past form", "irregular past", "-ed sound", "future", "modal", "find the mistake"). The 2026-12-04 review replaced 122 tags that named the answer or the rule that picks it (e.g. "go → went", "past ability").
- -ed sounds use /ɪd/ in new items; the copied textbook items keep the book's /id/.
- Choice order is shuffled in the file and again at runtime. Correct answer strictly longest: 34 / 274 items with 3+ choices (12%), 283 items in all.
