# The pet

Each language has an egg that lives on a floor at the bottom of the study screen. It hatches into a random pixel creature.
Game Boy Color style. This partly replaces the earlier idea that nothing should punish a gap in practice.

## Rules
- A word moving up a box drops one piece of food (dates for Arabic, pizza for Italian). Each word once a day.
  Early practice reviews and brand-new words move nothing, so they drop nothing.
- The egg hatches at 10 words Familiar, into one of five lines. It never turns back into an egg.
- Idle movement is the same at every stage. What grows with each evolution is the effects.

## Lines
| Language | Baby → middle → final |
|---|---|
| Arabic | Hubblet → Habibee → Queen Habeebti |
| Arabic | Jamal → Jameel → Jamalik |
| Arabic | Kalboo → Qalbi → Qalbi Kabeer |
| Arabic | Shwayama → Yallama → Khalaslama |
| Arabic | Hilalarva → Qamoth → Badr Moth |
| Italian | Miciao → Ciaow → Ciaone |
| Italian | Gufino → Buongufo → Gufissimo |
| Italian | Grazietta → Graziraffe → Milleraffe |
| Italian | Amorino → Amoray → Amorone |
| Italian | Allorino → Allorikeet → Alloro |

Sprites: `python3 tools/make_sprites.py` draws `public/pet/sprites.png`.

## Stages
1. **Done:** egg, floor, hatching, feeding, tap for the name's meaning.
2. **Done:** meeting the daily goal fills it up. Unfed: hungry after 1 day, sad after 3, packs a bag after 7,
   runs away after 14. Meeting the goal on 2 days brings the same creature back. The egg cannot run away.
   Each creature is fed only by its own language: that many cards (the daily goal number) in that language,
   or nothing left due in it. The app's goal ring still counts both. A creature hatched before this stage
   starts counting from the first visit after the update.
3. **Done:** evolve at 100 Familiar, then 200 Known, with the growing effects. No going back.
   It does not evolve while away. Tapping shows the name's meaning and how far the next form is.
4. **Done:** home items (below).

## Home items
- 15 words Familiar in a group earns that group's item for the floor. It stays, even if words slip or the pet runs away.
- Both languages have the same 11 groups, so they share one set of 11 sprites. Each floor fills on its own.
- Each item has a fixed, tiny spot along the back of the floor, clear of the food and the walking.
- Items in group order: marbles, ball, skateboard, cooking pot, suitcase, desk lamp, potted plant, globe,
  paint set, bunting, clock. Sprites: `python3 tools/make_items.py`. Tapping one names it and its group.
- A creature at home now and then walks over to an item it has earned and plays with it, and goes to a new one
  as soon as it arrives: nudges the marbles, bumps the ball, hops on the skateboard, sniffs the pot, sits on the
  suitcase, naps by the lamp, sniffs the plant, spins the globe, gets a paint splat, hops under the bunting,
  jumps when the clock rings. Not while it is away. An egg stays put.

## Speech bubbles (done)

Idle only: no taps, no questions, no audio, and nothing changes progress or feeds the creature.

- Words already met (in the review record or the Missed list), mostly ones still being learned. Never the card on screen.
- A shaky word shows its meaning underneath; a Familiar one does not.
- Baby says a word, middle adds "!" or "?", final says an example sentence of 30 characters or fewer.
- First one 8 to 14 seconds in, then every 30 to 60 seconds, each for 5 seconds. Visiting an item prompts a word from its group.
- Silent as an egg, while hatching or evolving, and while run away.
