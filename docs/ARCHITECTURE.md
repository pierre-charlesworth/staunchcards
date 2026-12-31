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
| `src/storage.js` | All reading and writing of `localStorage`: keeps unreadable records, reports failed writes |
| `src/state.js` | Shared state and how decks are built (a set, or Due) |
| `src/data.js` | Loads and caches word lists, switches language |
| `src/dom.js` | `$()` shorthand |
| `src/srs-core.js` | Pure rules: review boxes, daily goal, milestones, backup format |
| `src/match.js` | Pure rules for the checks: matching answers, the four choices, cutting a gap from a sentence |
| `src/srs.js` | Loads, grades and saves review records |
| `src/goal.js` | Daily goal and days practised |
| `src/awards.js` | Milestones earned |
| `src/store.js` | Shuffle and direction settings, the first-flip flag, accepted answers |
| `src/session.js` | Remembers your place for the rest of the study day, and the last set used |
| `src/prefs.js` | Theme and romanisation settings |
| `src/audio.js` | Plays MP3s, falls back to the browser voice |
| `src/input.js` | Grab, swipe and keyboard shortcuts |
| `src/motion.js` | Timings and easing (for the CSS too), the 30-a-second ticker, reduced-motion check |
| `src/genes.js` | Pure rules: the genes a creature carries, kept for breeding |
| `src/pet-core.js` | Pure rules: hatching, feeding, moods, evolution, items, speech |
| `src/floor-core.js` | Pure rules: the creature's caption, its clip, items in play |
| `src/pet-life.js` | Pure rules: time of day, temperament, touch, study reactions, coming back, chirp notes |
| `src/chirp.js` | Plays the creature's chirps with WebAudio |
| `src/pet.js` | Loads and saves the creature |
| `src/pet-sheets.js` | Pure: the sprite sheets' clips, and which frame to show |
| `src/ui/render.js` | Redraws the card, progress and menu |
| `src/ui/card.js` | Example sentences, and fitting text to the fixed card |
| `src/ui/set-icons.js` | The pixel icon for each word set |
| `src/ui/check.js` | The checks on the card: typed, pick from four, fill the gap |
| `src/ui/strip.js` | Neighbouring words above the card |
| `src/ui/menu.js` | Slide-out menu |
| `src/ui/award-toast.js` | Announces newly earned milestones |
| `src/ui/progress-view.js` | Progress section, export and import |
| `src/ui/anim.js` | Card flip and fly-off, strip and end-of-round animations |
| `src/ui/pet-draw.js` | Loads the sheets, and draws an egg or a creature |
| `src/ui/rename.js` | Renaming the floor's creature from the menu |
| `src/ui/sanctuary.js` | The sanctuary section of the menu, and retiring |
| `src/ui/book.js` | The collection book inside the sanctuary section |
| `src/ui/floor-icons.js` | The small pixel pictures on the floor |
| `src/ui/el.js` | Small helpers for building the menu sections |
| `src/ui/floor.js` | Draws the floor, creature, food, items and speech bubble |
| `src/styles/` | CSS, one file per area; colours are in `tokens.css` |
| `tools/validate.py` | Checks the word lists |
| `tools/make_audio.py` | Makes one MP3 per word (needs internet; see README) |
| `tools/make_sprites.py` | Draws `public/pet/eggs.png` (needs Pillow) |
| `tools/creatures/README.md` | How to change and rebake the art |
| `tools/creatures/build.mjs` | `npm run creatures`: bakes `public/pet/forms/` (needs Chromium and Pillow) |
| `tools/creatures/models.js` | The 30 forms as 3D models, and how each pose moves them |
| `tools/creatures/render.js` | Draws a model as a 64px picture: flat colours, 1px outlines |
| `tools/creatures/sheet.js` | The page the build runs in the browser |
| `tools/creatures/palette.py` | Rewrites a sheet as a palette PNG, pixel for pixel |
| `tools/creatures/rare.js` | The rare colour of each line |
| `tools/make_items.py` | Draws `public/pet/items.png` and `treasures.png` (needs Pillow) |

## Words
`public/data/languages.json` lists the languages (a new one also needs egg designs, see **The pet**). Each `public/data/<id>.json` holds one word per line:
`{id, set, term, rom?, en, accept, audio, ex: [{t, rom?, en}, {t, rom?, en}]}`. Arabic is right to left and has romanisation.
Each language has 500 words in 11 sets. Line order is the order new words are introduced.
`accept` lists other right answers to the typed check, beyond the parts of `en`.

## Saved data
| `localStorage` key | Holds |
|---|---|
| `vocab-srs-v1-<lang>` | Review record per word id; `r` counts due reviews got right since Known |
| `vocab-dir-v1` | Which way round cards are asked (`fwd` or `rev`) |
| `vocab-damaged-<key>` | The first unreadable copy of a record, kept before anything writes over it |
| `vocab-pet-v1-<lang>` | Creature: species, form, birth day, its own goal days, food given today, items, nickname, last hello, today's cheered words, `rare`, `egg`, `temper`, `seen` (ms of the last visit), `find` (`{ id, on }`), `back` (day of the last welcome), `genes` (see **Genes**), `treasures` (`{ id, on }` each) and `gave` (word ids that have turned one up) |
| `vocab-days-v1`, `vocab-goal-v1` | Cards per day, chosen goal (both languages together) |
| `vocab-awards-v1` | Milestones and their dates |
| `vocab-session-v1` | Current deck and position, the study day (`day`) and last named set (`lastSet`); older records lack the last two |
| `vocab-mix-v1` | Mixed cards, on unless `false` |
| `vocab-accepted-v1` | Answers accepted by hand: `{day, lang, id, typed}`, to improve the `accept` lists |
| `vocab-tips-v1` | Set at the first card flip |
| `vocab-language-v1`, `vocab-shuffle-v1`, `vocab-theme-v1`, `vocab-rom-v1`, `vocab-sound-v1`, `vocab-say-v1` | Settings (sounds and saying the word are off unless `true`) |
| `vocab-missed-v1-<lang>`, `arabic-core-missed-v1` | The Missed list of older versions: read once to start those words in review, never written |

Export and import in the menu cover all of these except the session, the tips flag, the damaged copies and the
`arabic-core` list (`BACKUP_KEY` in `srs-core.js`).

The session record also holds `kinds` (`{ <word id>: 'listen' | 'say' | 'gap' }`, see **Mixed cards**; older records lack it, and
their round stays plain), and `rounds`: the round left in each other language, so that switching back picks it up.

**Not losing it** (`storage.js`). A record that can't be read is copied aside and said so; a write that fails is said
so. When another tab saves review records, days or the goal, this one reads them in before it writes again. The first
graded card asks the browser to keep the data (`navigator.storage.persist()`); it may refuse.

## The menu
Language, sets, the daily goal, Progress, Rename, the Sanctuary, then **Settings** (direction, shuffle, romanisation,
sounds, say word on turn, mixed cards, theme). Text sizes are in `rem`, so they follow the browser's text size.

## Review rules
- A day starts at 04:00 local time.
- A word is New, then in box 1 to 5, due 1, 3, 7, 16 or 35 days after entering the box. Boxes 1 and 2 are Learning, 3 and 4 Familiar, 5 Known.
- A first grade enters box 1. Got it when due moves up one. Early review is practice. A miss drops two boxes, once a day.
- A Due session holds at most 3 times the daily goal (5, 10 or 20): the reviews waiting longest, then new words in the
  room left, up to the daily goal a day. A backlog at or above the cap brings no new words (`dueDeck`). With Shuffle on,
  the chosen cards are shuffled. A finished Due round with more waiting offers **Keep going**.
- A Known word got right on 2 more due reviews is Mastered (`tierOf`); a miss clears that. Counts and milestones treat it as Known.
- Re-marking a card replaces its grade, unless the page was reloaded in between.

## Mixed cards
On by default. In the **Due** round only, with the direction foreign to English, how a due word is asked goes by its box
(`cardKind`). The kind is fixed when the round is built (`newDeck`), so going back or reloading doesn't change it.

| Box | Asked as |
|---|---|
| New, 2 | Unchanged (box 2 is the typed check) |
| 1 | **listen**: a speaker instead of the word; turn and mark as usual. **Show the word** makes it a plain card |
| 3 | **say**: English on the front; turn and mark as usual |
| 4 | **gap**: an example sentence with the word left out and its English; pick from four. Replaces the typed check |
| 5 (Known, Mastered) | the three in turn, by times graded |

A gap is cut only where a sentence holds the word whole, ignoring Arabic vowel marks and capitals; an Italian noun also
matches without its article (`gap` in `match.js`). Otherwise the card asks for the word from four by its English. A gap
card never announces or shows the word before it is answered, and hides the sentence's romanisation until then.

A listening card plays itself as it arrives. If the browser wants a tap first (usually the first card of a visit) it
stays quiet and the speaker does it. In the strip, an unanswered listen or gap card shows `?` and a say card its English.
Browsing a set, early practice and **Review missed** are plain. Switching **Mixed cards** off, or asking English first, puts
every unanswered card back to plain.

## Typed check
With mixed cards on, box 4 in the Due round is a gap card instead (above).

A card whose right answer would move the word into box 3 or 5 (`needsCheck`: due, in box 2 or 4) can't be turned over or
marked. Foreign to English asks for the meaning to be typed; English to foreign offers four words, from the same set
where it can and never sharing a meaning (`choices`). Right moves it up, wrong is a miss and shows the answer. **Skip**
keeps the box, makes it due tomorrow and counts towards nothing. The panel says why it is asking and what Skip does.

With **Say word on turn** on, the foreign word plays as a card is turned or a check is answered, not on going back.

Matching (`match.js`) ignores capitals, punctuation, brackets and a leading to/a/an/the. A right answer is any part of
`en` or anything in `accept`. Answers of 5 or more letters allow one typo (swapped neighbours count as one), unless what
was typed is an answer to another word. **Accept my answer** turns a typed miss into a right answer, once a day over
both languages, and only until the page is reloaded. A checked card can't be marked again. The saved session keeps
`checks` and a `skip` result; older sessions lack both.

## What opens
A new user, and the first visit of each study day, start on Due; with nothing due, on the last named set used (else the
first). Later visits that day pick up the deck where it was. An app left open switches when it comes back into view on a
new day, without reloading.

## The card
The front shows the word alone; a tap, a swipe or Show answer turns it over. Until the first flip ever it also says
"Tap to show the answer"; that flip shows a one-time tip (swipe right for got it, left for missed), which goes when
closed or when a card is marked. The frame (`.frame` in `index.html`,
styled in `card.css`) shows the tier: bronze New, silver Learning, gold Familiar, purple Known, holographic Mastered.
A press lifts the card (a longer shadow; it doesn't grow), which follows the finger; a sideways swipe on the back marks it, right for got it. A hold
over 0.3 s is not a tap. The card drifts while idle, less on the back; with reduced motion nothing floats, tilts or flips.

The turn is squashed as it goes, so the near edge never stands taller than the card (`playFlip()`).

A marked card flies off past the edge of the screen. `body` clips it (`motion.css`), or a phone browser would widen the
page and zoom out to fit it, which looks like the card growing.

Every change to the card starts from where the card is just then (let go mid-swipe, tilted by a press, part way through
its float) and ends where the float begins, so nothing jumps (`beforeUpdate()` in `anim.js`). Timings: `fast` 140 ms for a
press, a hold or something leaving, `base` 220 for something moving or arriving, `slow` 320 for the card turning, flying
off or springing back. They live in `motion.js`, which hands them to the CSS as `--fast`, `--base`, `--slow`, `--enter`,
`--exit` and `--spring`. Only the slow light and float of the card keep times of their own, in `card.css`.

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

The summary also says what is left to the next things (`nextGoals()`): hatching, growth (or waking, or retiring) and the
nearest floor item. The next form and the item are not named.

## The pet
One per language, on the floor at the bottom. A creature never turns back into an egg or an earlier form.
The pet needs no chores, shop or currency.

| Part | Rule |
|---|---|
| Hatching | Once 10 words have been answered, right or wrong (5 at a daily goal of 5), into one of 5 lines (names in `LINES`) |
| Food | A word moving up a box drops one piece, once per word per day. None for an egg |
| Fed | That language's cards alone meet the daily goal, or nothing is left due |
| Neglect | Hungry after 2 days unfed, sad after 3, bag after 7, asleep after 14: it lies still with small z's, says nothing and doesn't evolve. Two goal days wake it. Its items stay |
| Lazy day | 2 cards or more in the language, short of the goal: that day isn't counted as unfed, so it gets no hungrier |
| Evolving | Middle at 100 Familiar, final at 200 Known. Not while asleep |
| Items | 15 Familiar words in a set earns its item for good. The creature visits and plays with it |
| Speech | Words already met, mostly shaky ones, never one the round still has to ask. Meaning shows only while shaky |

Eggs: each language has two designs (`EGGS`; Arabic tilework or a night sky, Italian majolica or terrazzo), each with
three crack stages. A new egg gets one of the two at random and saves it (`egg`), so a reload never changes it; an egg
from before the designs gets one once. The design has nothing to do with the creature or its colour. **Every new
language needs its own two egg designs**, in `EGGS` and in `tools/make_sprites.py`.

Rare colour: each hatch has a 1 in 20 chance (`RARE_CHANCE`). It is saved with the creature (`rare`), lasts through every
form and into the sanctuary, and has one alternate palette per line, same shapes (`tools/creatures/rare.js`, baked into the `-rare.png` sheets). A rare hatch gets
a ring of sparks; with reduced motion the sparks hold still for a moment. Creatures hatched before this stay normal.

Nickname: after the hatch animation the floor asks for one, with Save and Skip, where its caption sits; study carries on
around it, and it is still asked after a reload until answered (`naming`). Up to 12 characters, trimmed, plain text.
Once the prompt is answered, the caption says for 8 seconds what the creature is for. **Rename** in the menu changes it (empty removes it). It shows as "Nickname · Species", stays with that creature through
its forms and into the sanctuary (`nick`), and a tap still explains the species' name. Creatures hatched before
nicknames are not asked.

Speech: it never gives away the card on screen or one still unanswered in the round, not in a bubble, a sentence, the hello
or the leech bug. In a new learner's first round that can leave it silent. The baby says a word, the middle form adds "!" or "?", the final form says an example of 30 characters or fewer.
The first bubble comes after 8 to 14 seconds, then every 30 to 60, each for 5. Bubbles take no taps and change nothing.

Hello and cheer: on the first visit of a study day in each language the creature hops and says hello (`GREETINGS`: مرحبًا,
Ciao!, both words from the lists, so it waits if that word is the card showing). It does a short jump when a word with
any earlier miss (`n > ok`) is got right, once per word a day. Neither happens while asleep or curled up. With reduced
motion there is no hop, and the jump is a still spark for a moment.

### Liveliness
The rules are in `pet-life.js`, the drawing in `ui/floor.js`. None of it applies to an egg or (except the welcome) to a
creature in its 14-day sleep.

**Time of day and temperament.** Each creature has one of four temperaments, given at hatching (an older one gets one the
next time it is seen) and named when the creature is tapped. A new egg starts without one.

| Temperament | Groggy | Curled up | Otherwise |
|---|---|---|---|
| busybody | 05:00-10:00 | 22:00-05:00 | idle moves come twice as often |
| early bird | 05:00-07:00 | 22:00-05:00 | |
| night owl | 05:00-10:00 | 00:00-05:00 | |
| sleepyhead | 05:00-11:00 | 22:00-05:00 | idle moves come less often |

Groggy: it nods, with heavy lids, walks slowly, and its idle moves are only nap, yawn and look. Curled up: it lies
tucked in and shaded, with no z's (those mean the 14-day sleep), no bubbles, moods or study reactions. A tap has it up for
6 seconds, still shaded; food has it up until eaten; a hatch or a change of form for 20 seconds.

**Touch.** A tap: a hop and happy eyes. Stroking it (a finger or held mouse moved sideways over it): hearts, at most one
every 0.7 s. Five taps less than 0.6 s apart: it turns its back for 5 seconds.

**Study reactions.** A tilted head after 15 s on one card (not counted while the menu is open or the app is hidden), a
puzzled scratch on a miss, and the cheer. At most one of the three in any 20 s. Nothing reacts to speed or queue size.

**Coming back.** `seen` is noted on every look and when the app is put away. After 6 hours or more the caption says what
it was up to (`DOINGS`) for 8 seconds, with a small prop beside it. From 30 fed days it has a 1 in 3 chance of bringing a
find (`FINDS`) then, once a day at most; the find lies on the floor until the day ends and counts for nothing. After 3 or
more days with no card and no visit it says welcome back instead, and for that study day sad and packing-a-bag show as
plain hungry.

**Sound.** **Sounds** in the menu, off by default: square-wave chirps made in code (`CHIRPS`), higher or lower
per line, for taps, strokes, reactions, a welcome and switching it on. A right answer chirps too, higher when the word moves up;
a miss makes no answer chirp, and a typed check answered while **Say the word** is on stays quiet so as not to talk over it.
Nothing vibrates for the creature.

Leech bug: a word with 4 or more misses (`n - ok`) that is still New or Learning puts one tiny bug on the creature,
however many words qualify. A tap on it shows the most missed word and its meaning (never one still to be asked). It hops
off when no word qualifies (with reduced motion it just goes). It changes nothing else and saves nothing.

A creature at home and stood still (full or only hungry, not curled up, with no food, visit or bubble) now and then does an idle move:
all of them nap, yawn and look around, and each line has one of its own, kept through its forms (`LINES[..].move`, the
choreography in `IDLES` and `idlePose()`). A tap wakes it. The moves shift and squash the sheet's frames, and use its
sleep, turn and walk clips (`frameFor()` in `pet-sheets.js`). One thing at a time: a bubble or the day's hello waits for
an idle move to end, and the creature gets where it is going, and stands still while it talks, before it sets off again.

**Moving.** The floor and the sanctuary are drawn 30 times a second (`ticker()`); the sanctuary only while it is on screen.
Walking frames go by the ground covered (`stepGait()`, `STRIDE` by form), so feet don't slide; bees and moths flap by the
clock. A creature is kept whole on the canvas: `lowest()` keeps lying-down poses and tails off the bottom edge, tall ones
hop, float and stretch less at the top, and a bag, tear or thought beside it swaps sides at the edge. It rides the
skateboard and suitcase standing on top (`RIDES`).

| Line | Move | Line | Move |
|---|---|---|---|
| Hubblet | floats a heart | Miciao | washes, then pounces |
| Jamal | chews slowly | Gufino | turns its head right round |
| Kalboo | chases its tail | Grazietta | stretches its neck up |
| Shwayama | dozes, then dashes | Amorino | hovers |
| Hilalarva | glows, 19:00 to 06:00 | Allorino | bobs its head |

**Art.** Each form has a sheet, `public/pet/forms/<lang>-<line>-<form>.png`: rows idle, walk right, walk left, sleep,
turn, groggy, curl, tilt, scratch and back, of 64px frames. `-rare.png` beside it is the same sheet in the line's rare colour. They are baked from 3D models and committed; the app has no 3D code. A sheet loads when its creature
is first drawn, and the first forms are precached for offline; the grown ones are
cached when first shown, and the next form is fetched ahead. The grown forms are tall, so they stand towards the front of the floor
and hop less. Eggs come from `eggs.png`.

With reduced motion the creature does not move or visit items: an idle move shows as one still pose for a few seconds
(`stillPose()`), and groggy, curled, tilted, scratching and turned away each hold one frame (`STILL_AT`). Hearts and the
question mark show still. Bubbles still appear.

### Treasures
Twelve small collectables, six per language (`TREASURES` in `pet-core.js`, art in `treasures.png`), looks only. A right
answer on a review at least 3 days after the word's last one can turn one up: the first in a language is certain, then
1 in 60, never one already found, and a word gives at most one. Marking a card again, or **Accept my answer**, rolls
nothing. It shows as "Found: …!" under the floor and on the round summary, and in the book, where the rest are
silhouettes marked "Not found yet". They stay through retiring, and go out with export. Old records have none.

### Round end
When a round finishes the creature jumps and gives off its line's effect (with reduced motion, a still spark). Not if it
is asleep or curled up.

### Genes
Nothing shows them yet; they are kept so that breeding can pass them on (`genes.js`). Each creature has two copies of
`colour` (`'n'` or `'r'`; rare only with two `'r'`), `move` and `temper` (in both, the first copy is the one in use). They
are given once, to match the creature as it is: a rare one gets two `'r'`, a normal one carries one `'r'` 1 time in 4.
Creatures retired before genes get them too, with a temperament picked at random, as theirs wasn't kept. An egg has none.

## The sanctuary
One section in the menu for both languages. A creature fed on 30 days (days its language's goal was met since it hatched)
can be retired there, by choice and after a confirmation. It wanders with the others, never gets hungry, and does its idle
moves; with reduced motion all stand still. A new egg takes the floor, and earned items stay.

The first egg and creature of a language go by the word totals in the table above. Later ones would hatch and grow at once
by those, so they go by their own: the egg hatches after 10 answers given since it arrived (5 at goal 5), and the creature
changes form after 100 and then 300 pieces of food dropped since it hatched.

The language's pet record (`vocab-pet-v1-<lang>`) holds it: `retired` (each `{ s, f, born, on, nick, rare, genes }`), `answers` and `ate`.
A record saved before this has none of them and reads as nobody retired. Export and import carry the record as it is.

**The book** sits at the foot of the same section: all 10 lines by 3 forms. A form met shows in colour with its name, with
its rare colour and a star if it has been had in rare; the rest are silhouettes without names. It is worked out from the
current and retired creatures (`collection()`), so earlier ones count and nothing extra is saved. A creature counts every
form up to its own as met.

## Offline and updates
`vite-plugin-pwa` precaches everything except audio and the grown creature sheets. MP3s are cached as they are played
(up to 1,200), grown sheets as they are shown.
A new version waits until the person taps **Reload**.

## Tests and deploy
The browser tests run in whatever time zone makes it early afternoon (`playwright.config.js`), as the creature goes by the hour.
- `tests/unit/`: the pure rules and the file map.
- `tests/offline.spec.js`: the app with no network, and the "new version" message.
- `tests/smoke.spec.js`: behaviour in light and dark at phone size, with screenshots compared to `tests/reference/`.
- `.github/workflows/deploy.yml`: every push runs the word checks and all tests; `main` then builds and deploys to Pages.
- `vite.config.js` sets `base: '/staunchcards/'`; change it if the repo is renamed.
