# Quiz 2 Reading — notes

Source scope (teacher's notice, `raw/202612/`): HMH Into Reading Module 3, Weeks 1-3. Into Reading passages: *Eruption! Volcanoes*, *Quaking Earth, Racing Waves*, *Hurricanes* (Seymour Simon). Reading skills: Author's Purpose, Text Structure, Figurative Language, Central Idea, Content-Area Words.

Runtime file: `data/exams/2026-12-quiz2/reading.json`.

As on the midterm, the reading test uses **unseen passages on related themes**, not the textbook texts. All ten passages below are original test-style practice (ids `q2_*`); no Into Reading text is reproduced. Format follows the midterm `mt_*` passages: numbered paragraphs, true/false items, multiple choice, and one cited short answer (`type: "short"` with `sampleAnswer`). No passage art yet (`image`/`imageAlt` omitted).

## Passages

| Id | Title | Genre / structure | Words | Qs |
|---|---|---|---|---|
| `q2_mountains_of_fire` | Mountains of Fire: How Volcanoes Form | Informational with headings; plates, magma to lava, Ring of Fire, hot spots | 535 | 13 |
| `q2_reading_the_shakes` | Reading the Shakes: How Seismographs Measure Earthquakes | Informational with headings; faults, seismogram, P/S waves, Richter vs moment magnitude | 500 | 13 |
| `q2_racing_the_wave` | Racing the Wave: How Tsunami Warnings Work | Informational, cause-effect and sequence; triggers, sea-floor sensors and buoys, evacuation | 517 | 13 |
| `q2_life_of_a_hurricane` | The Life of a Hurricane | Informational with headings; formation, stages, eye/eyewall, Saffir-Simpson categories | 505 | 13 |
| `q2_when_the_sea_comes_ashore` | When the Sea Comes Ashore: Storm Surge | Cause-and-effect article; causes, effects, evacuation zones, "Run from water, hide from wind" | 455 | 13 |
| `q2_buildings_that_bend` | Buildings That Bend but Don't Break | Problem-solution; foundations and piles, base isolation, bracing, Taipei 101 damper, retrofitting | 492 | 13 |
| `q2_two_spinning_storms` | Two Spinning Storms: Hurricanes and Tornadoes | Compare-contrast; formation, size, lifespan, Saffir-Simpson vs EF scale, warnings | 479 | 13 |
| `q2_krafft_volcano_chasers` | Katia and Maurice Krafft: The Volcano Chasers | Biography (chronological); Armero 1985, hazard video, Unzen 1991, Pinatubo evacuation | 512 | 13 |
| `q2_night_before_mara` | The Night Before Hurricane Mara | Realistic fiction, first person; family evacuation, rich figurative language | 480 | 13 |
| `q2_two_views_eruption` | Two Views of an Eruption: A Field Journal and a Poem | Paired texts: descriptive field journal + rhyming poem (extended giant metaphor) | 408 | 13 |

130 questions: 19 true/false, 101 multiple choice, 10 short answer.

## Skills

`skills` keys: `authors_purpose`, `text_structure`, `figurative_language`, `main_idea` (label "Central Idea"), `content_area_words` (new), `evidence`, `vocab_context`.

| Skill | Questions |
|---|---|
| Text Evidence (incl. all T/F and short answers) | 38 |
| Figurative Language | 20 |
| Text Structure | 19 |
| Content-Area Words | 19 |
| Central Idea | 14 |
| Author's Purpose | 11 |
| Vocabulary in Context | 9 |

Every informational passage (all except the story and the paired poem/journal) has at least one Content-Area Words and one Central Idea question; every passage covers at least five skills. Content-Area Words items: definition in the sentence, bold terms, headings as text features, roots (seismo-, -graph, -logy, -ologist, radi-, tectonic), and meaning-from-context of science terms. Module 3 vocabulary used in context: alarming, confer, consequence(s), evacuation/evacuate, reservoir, widespread, seismograph, destruction, literally, magnitude, maintenance, modifying, prior, radiate, thrust, trigger(ed), lateral, anchored, category, eventually, foundation, region, surge, track.

## Anchor charts

Five Quiz 2 focus charts: Author's Purpose, Text Structure, Figurative Language, and Central Idea copied from the midterm with their posters (`assets/2026-11-midterm/anchor-charts/`); the main-idea chart is renamed "Central Idea". Content-Area Words is a new chart (no poster): definition signals, renaming with *or*, text features, roots, five worked examples, quick check (tiltmeter). Text Evidence and Vocabulary in Context are copied as supporting charts.

## Fact notes

Facts are kept general and rounded; no invented precise records.

- Saffir-Simpson: Category 1 = 74-95 mph, Category 5 = 157+ mph, Category 3+ = major; the scale measures wind only. Tropical storm (named) at 39 mph, hurricane at 74 mph.
- Richter and Gutenberg's 1935 scale: each whole number = about 10 times larger shaking. Scientists now usually use moment magnitude; each whole step ≈ 32 times more energy.
- Tsunamis in deep ocean: under a meter tall, about jet-plane speed; the first wave is not always the biggest. Detection: sea-floor pressure sensor → surface buoy → satellite → warning center (e.g., Pacific Tsunami Warning Center, Hawaii). Indian Ocean warning system built after 2004.
- Tornadoes: most a few hundred meters wide or less, most last minutes; strongest winds top 200 mph; EF scale assigned from damage.
- Taipei 101 damper: steel ball of more than 600 metric tons (about 660).
- Kraffts: Katia (1942) and Maurice (1946), Alsace; met at the University of Strasbourg, married 1970; Nevado del Ruiz/Armero November 1985 (more than 20,000 deaths); killed with more than forty others by a pyroclastic flow at Mount Unzen on 3 June 1991; their hazards video was shown near Mount Pinatubo before its 15 June 1991 eruption, and evacuations saved many thousands of lives.
- Storm surge: wind is the main cause; low pressure adds a little; shallow sloping shore, high tide, and large slow storms raise it.

## Validation (2026-12-04)

JSON parses; every question `skill` and passage `skills[]` tag exists in `skills`; all MCQ answer indexes in range; no duplicate choices; every short answer has `sampleAnswer`; every quoted-sentence choice appears verbatim in its passage. Length bias: the correct choice is the strictly longest in 20 of 101 non-true/false MCQs (19.8%), 30 of 120 counting true/false (25.0%). Answer positions balanced (A 25, B 25, C 26, D 25).
