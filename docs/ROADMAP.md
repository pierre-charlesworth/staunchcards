# Roadmap

## Now
Breeding, in steps. Step 1 is done: creatures carry genes and keep them in the sanctuary. Agreed for the next step, not
yet asked for: a bred egg from any two retired creatures, one each time a creature retires, hatched by answers in both
parents' languages (one if they share it); the baby takes either parent's body and speaks the language of its floor; it
inherits colour, signature move and temperament. Markings (plain, freckles or a star) come after that, then new habits.

## To check
- On a real iPhone: that **Say word on turn** plays when a card is swiped over.
- The creature now stays quiet about every word the round still has to ask; see if it feels too quiet with a big backlog.
- On a real iPhone: that progress survives a week away, and how the app sounds with VoiceOver.
- On a real phone: stroking (the page must still scroll up and down from the floor), the five taps, and the chirps.
- The scratch is one added paw in the head's colour on every line; see if any line wants its own.
- Temperaments move the groggy and curled hours a little (table in ARCHITECTURE.md); confirm that is wanted.
- On a real phone: how the card lifts, tilts, flips and flies off, and picking it up again while it springs back.
- Walking now goes by the ground covered, so grown creatures take slower, longer steps; see if the pace looks right.
- The sanctuary's creatures do their idle moves without the small z's, hearts and puffs the floor shows; see if it wants them.
- A long caption (after time away, or a tap) takes a second line from the card, which jumps a little shorter and back.
- The grown forms overlap in a full sanctuary: they are wider than its 44-pixel places.
- The progress dots in the menu still use the old orange shades, not the frame metals.
- On a real phone: the idle moves, especially how readable the slow chew is at phone size.
- On a real phone: the new creature sprites walking, sleeping and evolving. The grown ones are tall and hop less.
- The owl's head turn and the other line moves are now plain squashes and turns of the new sprites; see if any want
  drawings of their own again.
- On a real phone: the creature's moods, evolution, home items and speech bubbles. So far they are checked by tests and local screenshots.
- A fluent speaker should spot-check the words, romanisation and sentences, which were machine-written for the most part.
  `npm run validate` also lists sentences that don't contain the word as written; inflected forms are expected there.

## Planned, not built
The owner has to agree each of these before it is built.

### Cosmetic drops
Rare items to collect in the book. Looks only.

**When one drops.** A right answer on a review at least 3 days after the word's last one. A word gives at most one item,
ever; until it has, each such review is another roll.

**Rate.** 1 in 60, never an item already found, only that language's six. The Due cap (3 x the daily goal) limits the
rolls: about 20 a day at a goal of 10, so about one item every 3 days and all twelve in five or six weeks of daily study
in both languages. At a goal of 5 it takes about twice as long, at 20 about half.

| Arabic | Italian |
|---|---|
| Brass coffee pot | Moka pot |
| Lantern | Carnival mask |
| Pomegranate | Lemon branch |
| Date palm | Olive jar |
| Oud | Violin |
| Astrolabe | Gondola |

**Art.** Twelve 16 x 16 icons, one frame each, added to `tools/make_items.py` as a second sheet. Silhouettes for
items not found yet are made in code.

**Saved data.** In each language's pet record: `finds` (`{ id, on }` each) and `gave` (word ids that have dropped one).
Both go out with export. Old records read as nothing found. A new find gets a short sparkle, still with reduced motion.

### A branching final form
The final form comes in two kinds, chosen once, when the creature reaches it. Accuracy never counts.

**Option A, time of day (recommended).** Cards answered from 04:00 to 15:59 are day cards, the rest night cards. More
night cards since hatching gives a moon form, otherwise the sun form, which is today's final form.
- Saved: `am` and `pm` counts on the pet record; `branch: 'moon'` once chosen, kept on its sanctuary entry.
- Existing creatures: one already in its final form keeps it. Others start counting at the update; with no counts they
  get today's form.
- Art: a new final-form model for each of the 10 lines in `tools/creatures/models.js`, baked in both colours (20 more
  sheets).

**Option B, review count.** 1,200 or more reviews between hatching and the final form (300 or more for a later
creature) gives a scholar form: today's final form with one extra thing to wear.
- Saved: a `reviews` count on the pet record; `branch: 'scholar'` once chosen, kept on its sanctuary entry.
- Existing creatures: one already in its final form keeps it. Others count from the update, so one close to growing
  gets today's form.
- Art: 10 small accessories, one per line, added to the final-form models and baked as their own sheets (20 more). Both thresholds need checking against real use.
- Catch: misses bring words back sooner, so they add reviews. This leans slightly on accuracy, the wrong way round.

## Ideas, not agreed
Ask the owner before building any of these.
- **Quirks:** a word missed 4 times gives the creature an odd mark; getting it to Known makes it a permanent trait
  that can be inherited. Would replace the leech bug.
- **Friend links:** breed with a friend's creature through a link that carries its traits, with no server.
- Speech bubbles for hunger (needs new, checked phrases).
- Audio for example sentences.
- Progress synced across devices, or quizzing between two phones. Either needs a backend and its own plan.

## Set aside
- Quizzing inside speech bubbles: bubbles are deliberately idle.

## Done
- From a game design review: the creature no longer gives away cards still to come, the typed check explains itself,
  an optional **Say word on turn**, a line on what a new creature is for, and the next goals on the round summary.
- An audit and its fixes: progress kept safe from second tabs, damaged saves and full storage; a place kept per
  language; the Missed list and Quizzer view removed; Settings in the menu; a smaller first download; darker faint text,
  browser text size and screen reader announcements; offline and update tests.
- An animation audit: shared timings, no jumps when a card is let go or a menu is stopped part way, a steady 30 frames a
  second, feet that don't slide, and creatures kept whole at the edges of the floor.
- A livelier creature: time of day, temperaments, tap and stroke, study reactions, things to say and find after time
  away, a welcome back, lazy days, hunger from 2 days and optional chirps.
- Build, modules, tests and deploy on push; self-hosted fonts; offline support and install.
- Animations, swipe, keyboard, slide-out menu, restored sessions.
- Spaced review, daily goal, progress view, export and import, milestones.
- 500 words per language with sentences and audio.
- Fixed-height card that fits any word without scrolling.
- First-time help: a tap hint on the card front and a one-time swipe tip.
- Due sessions are capped at 3 times the daily goal, with Keep going for the rest.
- Opens on Due for new users and on the first visit of each day.
- Pixel style across the app, with a trading-card layout on the back of each card.
- Collectible card frames by mastery, with a Mastered tier; the card flips, floats, can be picked up and swiped away.
- The egg hatches in the first session.
- Creature sanctuary: retire a creature after 30 fed days, one sanctuary for both languages, and a new egg.
- Idle moves: all creatures nap, yawn and look around, and each line has its own.
- A finished Due round with nothing waiting offers the sets instead of an empty restart.
- Touch targets of at least 44 px (the word map's dots excepted).
- New art for all 30 forms: 3D models baked to sprite sheets, with walking, sleeping and turning.
- Pet: hatching and feeding, hunger and sleep, evolution, home items, speech bubbles.
- A neglected creature falls asleep on the floor after 14 unfed days.
- Nicknames, asked after hatching and changeable from the menu.
- A 1 in 20 rare colour for each line.
- Two egg designs for each language.
- A hello once a day, a jump for a once-missed word, and a leech bug for words that keep being missed.
- A collection book in the sanctuary.
- A typed check before a word moves into box 3 or 5.
