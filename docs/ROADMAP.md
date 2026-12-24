# Roadmap

## Now
Nothing in progress.

## To check
- On a real phone: the creature's moods, evolution, home items and speech bubbles. So far they are checked by tests and local screenshots.
- A fluent speaker should spot-check the words, romanisation and sentences, which were machine-written for the most part.
  `npm run validate` also lists sentences that don't contain the word as written; inflected forms are expected there.

## Ideas, not agreed
Ask the owner before building any of these.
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
- Pet: hatching and feeding, hunger and running away, evolution, home items, speech bubbles.
