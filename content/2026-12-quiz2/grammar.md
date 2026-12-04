# Quiz 2 Grammar — notes

Source scope (teacher's notice, `raw/202612/Grade5_2026_Fall_Semester_Quiz2.JPG`): My Next Grammar — Unit 7 Past Simple: Regular Verbs; Unit 8 Past Tense: Irregular Verbs; Unit 9 Future: Will / Be going to; Unit 10 Modal verbs. The midterm called Units 7-8 "Lessons 7 and 8"; same book.

Runtime file: `data/exams/2026-12-quiz2/grammar.json`.

## Sets

| Set id | Items | Source |
|---|---|---|
| (top-level `items`, Mixed Practice) | 24 | Generated, Units 7-10 |
| `mng-l7-book` | 28 | Copied verbatim from the midterm (textbook pp. 28-29) |
| `mng-l8-book` | 24 | Copied verbatim from the midterm (textbook pp. 32-33) |
| `l7-past-regular` | 28 | Copied verbatim from the midterm |
| `l8-past-irregular` | 32 | Copied verbatim from the midterm |
| `u9-future` | 30 | Generated: will vs be going to, form, negatives, questions, short answers, hidden subjects |
| `u10-modals` | 31 | Generated: can/could, may/might, must/mustn't vs don't have to, should, have to/has to |
| `future-modal-mix` | 22 | Generated: time clues across Units 7-10, error spotting, rewrites |
| `challenge-q2` | 21 | Generated: find the mistake, wh- questions about a [bracketed] part, tense change, same meaning |

The copied sets keep their ids and items (missed-item history is per exam, so ids do not clash); only the titles changed from "Lesson"/"L" to "Unit".

## Missing materials

- My Next Grammar Unit 9 and Unit 10 pages have not been photographed, so `u9-future` and `u10-modals` are generated from the standard unit content, not the textbook exercises. When the pages arrive, add `mng-u9-book` / `mng-u10-book` sets like the Unit 7-8 ones.

## Authoring rules used

- will vs be going to: semantic items only pair the two when the context is clear-cut (quick decision / offer / promise → will; plan with a stated fact such as "Dad bought the tickets" or visible evidence → going to). Where a native speaker could accept both (e.g. "Look at the clouds! It will rain"), the other form is left out of the choices and the item tests form instead.
- must vs should vs have to: must and have to never appear together as choices. Rule items name the rule ("the law", "the sign says", "school safety rule"); advice items say "only a good idea, not a rule"; "don't have to" items say why it is not needed.
- The `use` tag is shown before the student answers, so it names the skill ("evidence clue", "advice or rule?") and never the answer.
- -ed sounds use /ɪd/ in new items; the copied textbook items keep the book's /id/.
- Choice order is shuffled in the file and again at runtime. Correct answer strictly longest: 28 / 240 items (12%).
