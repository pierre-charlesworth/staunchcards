# Staunchcards: gamification plan

A plan for adding progress and motivation features. Phases G1 to G5 run in order, and each one ends with its checks passing and a push. The rules in `docs/PLAN.md` section 4 still apply. There is no backend, no account and no data leaves the phone.

## 1. Principles

1. **Reward knowing words, not volume.** Every number on screen comes from what was remembered after a gap. Nothing counts taps, cards flipped or time spent.
2. **No grinding.** A word only moves up when it is due. Reviewing it again early is allowed and counts as practice, but it doesn't promote the word. This stops the "100% mastered but I don't know it" problem that Clozemaster users report, where four correct answers mark a sentence as mastered.
3. **Missing a day doesn't wipe anything.** Lally et al. 2010 (Eur J Soc Psychol 40:998, doi:10.1002/ejsp.674) found that missing one opportunity did not materially affect habit formation. So there is no streak reset to zero, no streak freeze to buy, and nothing that punishes a gap.
4. **Keep it quiet.** No push notifications, no sounds, no pop-ups during a card. Celebrations happen at the end of a round or in the menu. All motion goes through `src/motion.js` and respects reduced motion.
5. **Keep it small.** Each feature has to fit a 390 px phone screen and work offline.

Not doing: XP, coins, hearts, lives, leaderboards, social features, timed modes, and any reminder pings.

## 2. Data model

Kept separately for each language, next to the existing keys.

```
vocab-srs-v1-<lang>   { "<wordId>": { "b": 0-5, "due": "YYYY-MM-DD", "n": seen, "ok": correct, "last": "YYYY-MM-DD" } }
vocab-days-v1         { "YYYY-MM-DD": { "g": graded, "ok": correct, "goal": true|false } }   // both languages together
vocab-goal-v1         5 | 10 | 20
vocab-awards-v1       { "<awardId>": "YYYY-MM-DD" }
```

- **Day boundary:** the device's local date, with days starting at 04:00. A session at 01:00 counts towards the day before, as in Anki.
- **Boxes and intervals:**

| Box | Stage shown | Next due after ✓ |
|---|---|---|
| 0 | New | (never seen) |
| 1 | Learning | 1 day |
| 2 | Learning | 3 days |
| 3 | Familiar | 7 days |
| 4 | Familiar | 16 days |
| 5 | Known | 35 days, and it stays in box 5 |

- **✓ on a word that is due:** it moves up one box and its due date is set from the table.
- **✓ on a word that isn't due:** `n` and `ok` go up, nothing else changes.
- **✕:** the word drops two boxes, but never below box 1, and is due tomorrow. A Known word falls to Familiar instead of all the way to the start. WaniKani users call a drop straight back to the bottom "cruel", and Clozemaster's full reset gets the same complaint.
- **New words:** a new word goes from box 0 to box 1 the first time it is graded, whichever answer it gets.
- **Migration:** every word on the current missed list starts in box 1, due today. The missed key keeps being read and written for one release, so a rollback loses nothing.
- **Missed chip:** it stays, defined as words in box 1 or 2 that were missed last time.

A new module `src/srs.js` holds this and is the only code that writes these keys. The UI reads from it through `dispatch` results, like the other state.

## 3. Phases

### G1. Spaced repetition engine and the Due chip (~50 min)

1. Add `src/srs.js` with `grade(id, ok, today)`, `dueIds(today)`, `stage(id)` and `counts()`. These are pure functions over a plain object, plus `load` and `save`.
2. Have `mark()` in `actions.js` call `grade()`, and leave the existing session and results unchanged.
3. Add a first chip in the menu, **Due · N**. It holds due words in boxes 1 to 5, oldest due date first, followed by up to the daily-goal number of new words in set order. If nothing is due it reads "Nothing due · learn new". The existing set chips stay as they are.
4. Migrate the missed list as described in section 2.
5. **Checks:** unit tests in a Playwright spec using `page.evaluate` on `srs.js`, covering promotion, early review, the two-box drop, the 04:00 boundary and migration. Seed a localStorage state and confirm the Due count. All existing tests still pass.

### G2. Daily goal and days practised (~35 min)

1. **Goal setting:** a single row in the menu for 5, 10 or 20 cards, stored in `vocab-goal-v1`. The default is 10.
2. **What counts:** only cards graded after their answer was revealed. Navigating back and forward doesn't count.
3. **Progress ring:** a thin ring around the existing counter dot (the orange dot by the score) fills as the day's goal is reached. When it completes, it pulses once and the dot turns solid. The ring uses existing tokens and no new colours.
4. **Goal met:** the day is marked `goal:true` when the goal is reached or when the Due list is empty after at least one graded card. The second rule means a light day with only 3 due words still counts. This follows an Anki forum request that a day should count only once the review goal is hit, not after a single card.
5. **Days practised in the menu:** shown as **"5 of the last 7 days"**, and never as a consecutive streak.
6. **Checks:** a test with a fake clock (`page.clock`) covering the goal ring, the 04:00 rollover and the "Due list empty" rule.

### G3. Progress views in the menu (~40 min)

1. **Mastery bar per set chip.** Each chip gets a 3 px stacked bar underneath with four segments for New, Learning, Familiar and Known, in muted tints of the existing accent. This shows at a glance which sets are done.
2. **Word map.** A **Progress** section shows one dot per word in the current language (206 or 221 dots), in a grid of 18 columns of 12 px with set gaps, coloured by stage. Tapping a dot shows the word and its next due date. This is the main "watch it grow" view, and it can't be grown by spamming cards.
3. **Activity heatmap.** It covers the last 12 weeks in a grid of 12 columns by 7 rows, in the same style as GitHub's contribution calendar and Anki's Review Heatmap add-on. A cell's shade shows cards graded that day, and a goal-met day gets a dot. The Review Heatmap author sums up the aim as distilling the stats to a few key metrics that motivate, so there are no further charts.
4. **Headline numbers** above the map: **Known N**, **Familiar N**, **Due today N**.
5. **Checks:** screenshot references for the menu with seeded progress in light and dark. A test asserting the dot count matches the word count and that tapping a dot shows the right word.

### G4. Round summary that reports learning (~20 min)

The existing finished-round summary keeps its score and count-up, and gains up to three lines, each shown only when it isn't zero:

- "↑ 6 words moved up"
- "★ 2 words now Known"
- "↺ 3 missed words rescued" (words in box 1 or 2 that were missed last time and got ✓ this time)

The existing confetti on a perfect round stays as it is. A goal met during this round adds the line "Daily goal done". **Check:** a seeded session that produces each line.

### G5. Milestones (~25 min, optional)

Eight awards in total, each shown once as a toast at the end of a round and listed in the menu with its date:

| Award | When |
|---|---|
| First steps | 10 words Familiar |
| Getting there | 50 words Familiar |
| Known 25 / 100 / all | Words in box 5 |
| Set complete | Every word in one set is Known |
| A good week | Goal met on 5 of 7 days |
| Long haul | 30 goal-met days in total (not consecutive) |

None of them are for volume, speed or consecutive days. **Check:** seeded states unlock each award exactly once.

## 4. Order and timing

| Step | Needs | Time |
|---|---|---|
| G1 engine and Due chip | none | ~50 min |
| G2 goal and days | G1 | ~35 min |
| G3 progress views | G1 (heatmap needs G2) | ~40 min |
| G4 round summary | G1 | ~20 min |
| G5 milestones | G1 to G3 | ~25 min |

The total is about 2 hours 50 minutes. The theme and romanisation toggles from Phase 6 are independent and can go before or after.

## 5. Risks

| Risk | Guard |
|---|---|
| Storage grows over time | `vocab-days-v1` keeps 180 days and trims older entries on save. The SRS data is at most about 15 KB per language. |
| Clock changes or time-zone travel move due dates | Dates are stored as local calendar days, not timestamps. A due date in the past just means the word is due. |
| Clearing site data wipes progress | Add a small **Export / Import progress** pair to the menu in G3 (a JSON file download and upload). |
| The extra menu content slows opening it | Render the word map and heatmap only when the Progress section is opened, not on every menu open. |
