# FoxLand interactive practice — Quiz 2

This is an authored supplement. Runtime source: `data/exams/2026-12-quiz2/game.json` → `foxland`. It does not change the teacher textbook questions or the existing reading passages.

## Repair FoxBot

Each mission samples four messages with an error and two correct messages from the following bank. The student first judges the message, taps the incorrect word if needed, then selects its replacement. Correct messages require no repair. There is no auto-advance after an error.

| ID | FoxBot message | Correct message | Explanation |
| --- | --- | --- | --- |
| past-go | Yesterday, the rescue team go to the village. | Yesterday, the rescue team went to the village. | Yesterday tells us the action is in the past. The past of go is went. |
| past-carry | Last night, FoxBot carry the radio home. | Last night, FoxBot carried the radio home. | Carry changes y to i before -ed: carried. |
| past-eat | Two days ago, we eat lunch at the station. | Two days ago, we ate lunch at the station. | Eat is irregular: its past form is ate. |
| future-base | Tomorrow, the team will goes to the station. | Tomorrow, the team will go to the station. | Use the base verb after will: will go. |
| must-base | The crew must leaves before noon. | The crew must leave before noon. | Use the base verb after must: must leave. |
| could-base | FoxBot could helped the crew yesterday. | FoxBot could help the crew yesterday. | Could already expresses past ability here. Use could help. |
| did-base | Yesterday, we did not found the map. | Yesterday, we did not find the map. | Use the base verb after did not: did not find. |
| mustnt-base | Visitors mustn’t touches the equipment. | Visitors mustn’t touch the equipment. | Use mustn’t touch to say that touching is not allowed. |
| correct-helped | Yesterday, the crew helped FoxBot. | Yesterday, the crew helped FoxBot. | Helped is the regular past form, so this sentence is already correct. |
| correct-found | Last night, we found the map. | Last night, we found the map. | Found is the past of find. The sentence is correct. |
| correct-will | Tomorrow, FoxBot will carry the radio. | Tomorrow, FoxBot will carry the radio. | Will is followed by the base form carry. No repair is needed. |
| correct-should | The crew should check the map. | The crew should check the map. | Should is followed by the base form check. No repair is needed. |

## Evidence Detective

One mission presents the full original article and one existing question. Only after the answer is correct does the student select a sentence directly in the article. A hint names the evidence paragraph. Incorrect choices wait for a manual retry; the correct evidence remains a separate step.

### Mountains of Fire: How Volcanoes Form

- Original passage ID: `q2_mountains_of_fire`
- Original question: True or False: Tectonic plates stay in one place once they have formed.
- Answer: False
- Evidence (paragraph 2): The plates fit together like the pieces of a puzzle, but unlike puzzle pieces, they never stop moving.
- Also accepted (each shows the plates moving): "They creep only a few centimeters a year, about as fast as your fingernails grow." (2); "In some places, two plates pull apart, and melted rock rises to fill the gap." (3); "In other places, one plate is thrust beneath another and sinks into the hot mantle." (3); "Along the ring, plates crash, scrape, and sink beneath one another, ..." (6). Runtime field: `alsoAccept`.
- Why it supports the answer: The article shows the plates moving, which contradicts stay in one place.

### Reading the Shakes: How Seismographs Measure Earthquakes

- Original passage ID: `q2_reading_the_shakes`
- Original question: True or False: Seismographs can tell scientists exactly when the next earthquake will strike.
- Answer: False
- Evidence (paragraph 7): Seismographs cannot stop an earthquake, and they cannot yet tell us exactly when the next one will strike.
- Why it supports the answer: The author directly says the instruments cannot tell exactly when the next earthquake will strike.

### Racing the Wave: How Tsunami Warnings Work

- Original passage ID: `q2_racing_the_wave`
- Original question: True or False: The first wave of a tsunami is not always the biggest one.
- Answer: True
- Evidence (paragraph 3): Several waves can arrive over hours, and the first one is not always the biggest.
- Why it supports the answer: This sentence directly supports the statement about the first wave.

## Records and rewards

Each interactive session is saved in the current exam’s game state under `foxland.interactive`. The first choice for each stage stores the choice, correctness, and whether a hint had already been used. Later retries never overwrite it. Hint stages, retry counts, and successful corrections are separate. The result and home mission notebook show independent first choices, hints, and corrections. Incomplete sessions grant no stars or comic panels. Complete missions earn 5–10 stars from independent first choices and append one FoxLand completion; repeated clicks cannot award twice.

These guided activities do not write full-set scores, daily missions, score badges, or first-try reading log entries. Opening a detective case marks that passage in `foxland.seenPassages`. A later full reading attempt on that passage remains valid practice but is no longer classified as unseen first-try reading. Other passages and exams are unaffected.

## Three-panel comic

The Case of the Soggy Map unlocks one panel after each completed FoxLand mission, up to three. Existing completed missions count. Locked panels show neither their story text nor their art. After panel two unlocks, choosing the radio or rope changes the final line. Choices are reversible and saved as `foxland.comicRoute`. There is no wrong ending.

- **A very soggy clue**: FoxBot finds a wet map. “A mystery! Or a very confusing lunch menu.”
- **President, pick the gear!**: Two paths lead to the hilltop café. Which tool should the crew take?
- **The sweetest rescue**: The café is safe. The real emergency? Three cupcakes need a taste test!
- **📻 Take the radio ending**: FoxBot radios ahead: “Three brave taste testers are on the way!”
- **🪢 Take the rope ending**: FoxBot ties the picnic basket shut: “No cupcake left behind!”

Art: `assets/2026-12-quiz2/foxland/rescue-comic.webp` (1280×720, quality 86). The three equal art panels are clipped using CSS; captions and choices are HTML text. Prompt: `image-art/foxland-comic-prompt.json`. No external service is called during play.
