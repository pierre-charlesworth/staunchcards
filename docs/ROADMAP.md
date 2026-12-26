# Roadmap

## Now
Nothing in progress.

## To check
- On a real phone: how the card lifts, tilts, flips and flies off.
- The progress dots in the menu still use the old orange shades, not the frame metals.
- On a real phone: the idle moves, especially how readable the slow chew is at phone size.
- On a real phone: the new creature sprites walking, sleeping and evolving. The grown ones are tall and hop less.
- The owl's head turn and the other line moves are now plain squashes and turns of the new sprites; see if any want
  drawings of their own again.
- On a real phone: the creature's moods, evolution, home items and speech bubbles. So far they are checked by tests and local screenshots.
- A fluent speaker should spot-check the words, romanisation and sentences, which were machine-written for the most part.
  `npm run validate` also lists sentences that don't contain the word as written; inflected forms are expected there.

## Ideas, not agreed
Ask the owner before building any of these.
- **Asleep instead of running away.** The owner is considering it; not designed. Retiring takes no notice of running away
  for now, so settle that with it.
- **Breeding,** after the sanctuary: the new egg can be bred from two retired creatures, including an Arabic and an
  Italian one (body from one, colours from the other, a pun name).
- **Quirks:** a word missed 4 times gives the creature an odd mark; getting it to Known makes it a permanent trait
  that can be inherited. Would replace the next idea.
- **Friend links:** breed with a friend's creature through a link that carries its traits, with no server.
- A "leech bug" that sits on the creature when a word keeps being missed.
- A reaction from the creature when a card is missed.
- Speech bubbles for hunger and greetings (needs new, checked phrases).
- Audio for example sentences.
- Progress synced across devices, or quizzing between two phones. Either needs a backend and its own plan.

## Set aside
- Quizzing inside speech bubbles: bubbles are deliberately idle.

## Done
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
- Pet: hatching and feeding, hunger and running away, evolution, home items, speech bubbles.
