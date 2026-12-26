# Architecture

## Shape
A static site: `index.html` is the markup, `src/` is bundled by Vite, `public/` is copied as it is. Progress lives in the
browser's `localStorage`. There is no server and nothing syncs between devices.

```mermaid
flowchart LR
  tap[Tap, swipe or key] --> d["dispatch() in actions.js"]
  d --> s[state.js]
  d --> r["rules: srs-core.js, pet-core.js"]
  r --> ls[(localStorage)]
  d --> u["update() in ui/render.js"]
  u --> screen[Card, strip, menu, floor]
```

Every state change goes through `dispatch()`. It returns which parts changed and which animation fits; `update()`
redraws only those. Marking a card grades the word, may drop food for the creature, and counts towards the daily goal.

## File map
| File | Job |
|---|---|
| `src/main.js` | Boot: wires buttons, restores the session, registers the service worker |
| `src/actions.js` | `dispatch()` and every state change |
| `src/state.js` | Shared state and how decks are built (set, Due, Missed) |
| `src/data.js` | Loads and caches word lists, switches language |
| `src/dom.js` | `$()` shorthand |
| `src/srs-core.js` | Pure rules: review boxes, daily goal, milestones, backup format |
| `src/srs.js` | Loads, grades and saves review records |
| `src/goal.js` | Daily goal and days practised |
| `src/awards.js` | Milestones earned |
| `src/store.js` | Missed list, last language, shuffle setting |
| `src/session.js` | Remembers your place for the rest of the study day, and the last set used |
| `src/prefs.js` | Theme and romanisation settings |
| `src/audio.js` | Plays MP3s, falls back to the browser voice |
| `src/input.js` | Grab, swipe and keyboard shortcuts |
| `src/motion.js` | Timings, easing, reduced-motion check |
| `src/pet-core.js` | Pure rules: hatching, feeding, moods, evolution, items, speech |
| `src/pet.js` | Loads and saves the creature |
| `src/pet-sheets.js` | Pure: the sprite sheets' clips, and which frame to show |
| `src/ui/render.js` | Redraws the card, progress and menu |
| `src/ui/card.js` | Example sentences, and fitting text to the fixed card |
| `src/ui/set-icons.js` | The pixel icon for each word set |
| `src/ui/strip.js` | Neighbouring words above the card |
| `src/ui/menu.js` | Slide-out menu |
| `src/ui/progress-view.js` | Progress section, export and import |
| `src/ui/anim.js` | Card flip and fly-off, strip and end-of-round animations |
| `src/ui/pet-draw.js` | Loads the sheets, and draws an egg or a creature |
| `src/ui/sanctuary.js` | The sanctuary section of the menu, and retiring |
| `src/ui/floor.js` | Draws the floor, creature, food, items and speech bubble |
| `src/styles/` | CSS, one file per area; colours are in `tokens.css` |
| `tools/validate.py` | Checks the word lists |
| `tools/make_audio.py` | Makes one MP3 per word (needs internet; see README) |
| `tools/make_sprites.py` | Draws `public/pet/sprites.png`, now used for the eggs (needs Pillow) |
| `tools/creatures/README.md` | How to change and rebake the art |
| `tools/creatures/build.mjs` | `npm run creatures`: bakes `public/pet/forms/` (needs Chromium and Pillow) |
| `tools/creatures/models.js` | The 30 forms as 3D models, and how each pose moves them |
| `tools/creatures/render.js` | Draws a model as a 64px picture: flat colours, 1px outlines |
| `tools/creatures/sheet.js` | The page the build runs in the browser |
| `tools/creatures/palette.py` | Rewrites a sheet as a palette PNG, pixel for pixel |
| `tools/make_items.py` | Draws `public/pet/items.png` (needs Pillow) |

## Words
`public/data/languages.json` lists the languages. Each `public/data/<id>.json` holds one word per line:
`{id, set, term, rom?, en, audio, ex: [{t, rom?, en}, {t, rom?, en}]}`. Arabic is right to left and has romanisation.
Each language has 500 words in 11 sets. Line order is the order new words are introduced.

## Saved data
| `localStorage` key | Holds |
|---|---|
| `vocab-srs-v1-<lang>` | Review record per word id; `r` counts due reviews got right since Known |
| `vocab-missed-v1-<lang>` | Missed word ids |
| `vocab-pet-v1-<lang>` | Creature: species, form, birth day, its own goal days, food given today, items |
| `vocab-days-v1`, `vocab-goal-v1` | Cards per day, chosen goal (both languages together) |
| `vocab-awards-v1` | Milestones and their dates |
| `vocab-session-v1` | Current deck and position, the study day (`day`) and last named set (`lastSet`); older records lack the last two |
| `vocab-tips-v1` | Set at the first card flip |
| `vocab-language-v1`, `vocab-shuffle-v1`, `vocab-theme-v1`, `vocab-rom-v1` | Settings |
| `vocab-missed-legacy-<lang>`, `arabic-core-missed-v1` | Old formats, read for migration |

Export and import in the menu cover all of these except the session, the tips flag and the old formats (`BACKUP_KEY` in `srs-core.js`).

## Review rules
- A day starts at 04:00 local time.
- A word is New, then in box 1 to 5, due 1, 3, 7, 16 or 35 days after entering the box. Boxes 1 and 2 are Learning, 3 and 4 Familiar, 5 Known.
- A first grade enters box 1. Got it when due moves up one. Early review is practice. A miss drops two boxes, once a day.
- A Due session holds at most 3 times the daily goal (5, 10 or 20): the reviews waiting longest, then new words in the
  room left, up to the daily goal a day. A backlog at or above the cap brings no new words (`dueDeck`). With Shuffle on,
  the chosen cards are shuffled. A finished Due round with more waiting offers **Keep going**.
- A Known word got right on 2 more due reviews is Mastered (`tierOf`); a miss clears that. Counts and milestones treat it as Known.
- Re-marking a card replaces its grade, unless the page was reloaded in between.

## What opens
A new user, and the first visit of each study day, start on Due; with nothing due, on the last named set used (else the
first). Later visits that day pick up the deck where it was. An app left open switches when it comes back into view on a
new day, without reloading.

## The card
The front shows the word alone; a tap, a swipe or Show answer turns it over. Until the first flip ever it also says
"Tap to show the answer"; that flip shows a one-time tip (swipe right for got it, left for missed), which goes when
closed or when a card is marked. The frame (`.frame` in `index.html`,
styled in `card.css`) shows the tier: bronze New, silver Learning, gold Familiar, purple Known, holographic Mastered.
A press lifts the card, which follows the finger; a sideways swipe on the back marks it, right for got it. A hold
over 0.3 s is not a tap. The card drifts while idle, less on the back; with reduced motion nothing floats, tilts or flips.

## The look
Pixel art: square corners, hard shadows, round pixel buttons and pixel icons (`pixel.css`), with Handjet for headings
and buttons. Words and sentences keep Source Sans 3 and Noto Naskh Arabic, which read better when small.

The back of a card is laid out like a trading card: a window with the word and meaning, joined to a type line with the
set's icon, its name and the language, then the sentences. The window is a fixed share of the card, so the type line never moves from
card to card; long words shrink to fit the window (`fitCard()`). Back and forward sit outside the card, either side of
the word strip.

Every control takes taps over at least 44 x 44 px, often more than it draws (`controls.css`; `itemAt()` for the floor items).
The exception is the 500 dots of the word map, which are too close together.

A finished Due round offers **Keep going** when more is waiting and **Pick a set** when nothing is; other rounds offer
**Restart set** (`againOffer()`).

## The pet
One per language, on the floor at the bottom. A creature never turns back into an egg or an earlier form.

| Part | Rule |
|---|---|
| Hatching | Once 10 words have been answered, right or wrong (5 at a daily goal of 5), into one of 5 lines (names in `LINES`) |
| Food | A word moving up a box drops one piece, once per word per day |
| Fed | That language's cards alone meet the daily goal, or nothing is left due |
| Neglect | Hungry after 1 day unfed, sad after 3, bag after 7, gone after 14. Two goal days bring it back |
| Evolving | Middle at 100 Familiar, final at 200 Known. Not while away |
| Items | 15 Familiar words in a set earns its item for good. The creature visits and plays with it |
| Speech | Words already met, mostly shaky ones, never the card on screen. Meaning shows only while shaky |

Speech: the baby says a word, the middle form adds "!" or "?", the final form says an example of 30 characters or fewer.
The first bubble comes after 8 to 14 seconds, then every 30 to 60, each for 5. Bubbles take no taps and change nothing.

A creature at home and stood still (full or only hungry, with no food, visit or bubble) now and then does an idle move:
all of them nap, yawn and look around, and each line has one of its own, kept through its forms (`LINES[..].move`, the
choreography in `IDLES` and `idlePose()`). A tap wakes it. The moves shift and squash the sheet's frames, and use its
sleep, turn and walk clips (`frameFor()` in `pet-sheets.js`).

| Line | Move | Line | Move |
|---|---|---|---|
| Hubblet | floats a heart | Miciao | washes, then pounces |
| Jamal | chews slowly | Gufino | turns its head right round |
| Kalboo | chases its tail | Grazietta | stretches its neck up |
| Shwayama | dozes, then dashes | Amorino | hovers |
| Hilalarva | glows, 19:00 to 06:00 | Allorino | bobs its head |

**Art.** Each form has a sheet, `public/pet/forms/<lang>-<line>-<form>.png`: rows idle, walk right, walk left, sleep and
turn, of 64px frames. They are baked from 3D models and committed; the app has no 3D code. A sheet loads when its creature
is first drawn, and all are precached for offline. The grown forms are tall, so they stand towards the front of the floor
and hop less. Eggs still come from `sprites.png`.

With reduced motion the creature does not move or visit items: an idle move shows as one still pose for a few seconds
(`stillPose()`). Bubbles still appear.

## The sanctuary
One section in the menu for both languages. A creature fed on 30 days (days its language's goal was met since it hatched)
can be retired there, by choice and after a confirmation. It wanders with the others, never gets hungry, and does its idle
moves; with reduced motion all stand still. A new egg takes the floor, and earned items stay.

The first egg and creature of a language go by the word totals in the table above. Later ones would hatch and grow at once
by those, so they go by their own: the egg hatches after 10 answers given since it arrived (5 at goal 5), and the creature
changes form after 100 and then 300 pieces of food dropped since it hatched.

The language's pet record (`vocab-pet-v1-<lang>`) holds it: `retired` (each `{ s, f, born, on }`), `answers` and `ate`.
A record saved before this has none of them and reads as nobody retired. Export and import carry the record as it is.

## Offline and updates
`vite-plugin-pwa` precaches everything except audio. MP3s are cached as they are played (up to 1,200).
A new version waits until the person taps **Reload**.

## Tests and deploy
- `tests/unit/`: the pure rules and the file map.
- `tests/smoke.spec.js`: behaviour in light and dark at phone size, with screenshots compared to `tests/reference/`.
- `.github/workflows/deploy.yml`: every push runs the word checks and all tests; `main` then builds and deploys to Pages.
- `vite.config.js` sets `base: '/staunchcards/'`; change it if the repo is renamed.
