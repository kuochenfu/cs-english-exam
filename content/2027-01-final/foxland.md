# FoxLand — Fall Final

Runtime source: `data/exams/2027-01-final/game.json` → `foxland`. The home, scoring, records, and rewards work exactly as in Quiz 2 (`content/2026-12-quiz2/foxland.md`). What matches is the framework: page design, game structure, and rules. The content is its own (Lessons 11-12 grammar, the Wild West), and stars, base, comic, and records are saved separately for each test.

## Home

- Missions: **Fix the telegraph** (vocabulary, all 43 words) and **Get the train rolling** (grammar, rotating `mng-l11-book`, `mng-l11-practice`, `mng-l12-book`, `mng-l12-practice`).
- Hero picture: `assets/2027-01-final/passages/through-the-granite.webp`.

## Repair FoxBot

Each mission samples four messages with a mistake and two correct ones.

| ID | FoxBot message | Correct message | Explanation |
| --- | --- | --- | --- |
| be-adjective | The mountain trail is dangerously today. | The mountain trail is dangerous today. | After a be verb, use an adjective to describe the subject: is dangerous. |
| adjective-noun | FoxBot found a quietly place to rest. | FoxBot found a quiet place to rest. | Place is a noun, so describe it with an adjective: a quiet place. |
| get-adjective | The crew got hungrily after the long ride. | The crew got hungry after the long ride. | Get can be followed by an adjective to show a change: got hungry. |
| verb-adverb | The crew packed the wagon careful before sunrise. | The crew packed the wagon carefully before sunrise. | How did they pack? Describe the verb packed with an adverb: carefully. |
| y-to-ily | FoxBot crossed the river easyly last night. | FoxBot crossed the river easily last night. | Easy ends in -y. Change y to i and add -ly: easily. |
| good-well | Our cook bakes bread good every morning. | Our cook bakes bread well every morning. | Bakes is a verb. The adverb form of good is well. |
| same-form | The horses ran fastly to the barn. | The horses ran fast to the barn. | Fast is both an adjective and an adverb, so we never add -ly. |
| adverb-adjective | This lantern is real bright at night. | This lantern is really bright at night. | Bright is an adjective. Use an adverb to make it stronger: really bright. |
| correct-late | The train arrived late last night. | The train arrived late last night. | Late is already an adverb here. Lately means recently, so no repair is needed. |
| correct-very-clearly | FoxBot speaks very clearly on the radio. | FoxBot speaks very clearly on the radio. | Clearly describes speaks, and very describes clearly. Both are adverbs, so the sentence is correct. |
| correct-getting | The weather is getting cold this week. | The weather is getting cold this week. | Get is followed by an adjective to show a change. Getting cold is correct. |
| correct-friendly | A friendly shopkeeper waved at the crew. | A friendly shopkeeper waved at the crew. | Friendly is an adjective that describes shopkeeper, so the sentence is correct. |

## Evidence Detective

### Through the Granite: Chinese Workers and the Railroad

- Passage: `fin_iron_road`
- Question: True or False: The strike of 1867 ended because the company agreed to raise the workers' pay.
- Answer: False
- Evidence (paragraph 5): The strike was peaceful, but the company cut off their food supplies.
- Also accepted: After about a week, the hungry men went back to work.
- Why: The company did not agree to raise their pay. It cut off their food, and the hungry workers had to go back to work.

### Free Land? The Hard Bargain of Homesteading

- Passage: `fin_free_land`
- Question: True or False: An unmarried woman could claim land under the Homestead Act.
- Answer: True
- Evidence (paragraph 1): Women who were not married could claim land, and so could people who had been freed from slavery and newcomers from other countries.
- Why: Unmarried means not married. The article directly says that these women could claim land.

### Cowboys: The Movie and the Real Thing

- Passage: `fin_movie_cowboys`
- Question: True or False: Most of the danger on a cattle drive came from outlaws.
- Answer: False
- Evidence (paragraph 2): The biggest dangers were not outlaws.
- Also accepted: They were deep rivers, lightning, and stampedes, when frightened cattle suddenly run all at once.
- Why: The article says that outlaws were not the biggest danger. It names rivers, lightning, and stampedes instead.

## Comic: The Case of the Flying Telegram

- **A message in the wind**: FoxBot catches a flying telegram. “It says: COME QUICKLY. BRING FORKS!”
- **President, pick the gear!**: Two trails cross the wide prairie. Which tool should the crew take?
- **The tastiest emergency**: The homestead is safe. The real emergency? One giant pie, and nobody to share it!
- 🧭 Take the compass ending: FoxBot checks the compass: “The second slice is this way!”
- 🏮 Take the lantern ending: FoxBot lights the table: “Now nobody can hide the last slice!”

Art: `assets/2027-01-final/foxland/telegram-comic.webp`; prompt: `image-art/foxland-comic-prompt.json`.
