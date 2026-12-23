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
2. **Next:** meeting the daily goal fills it up. Unfed: hungry after 1 day, sad after 3, packs a bag after 7,
   runs away after 14. Meeting the goal on 2 days brings the same creature back. The egg cannot run away.
3. **Later:** evolve at 100 Familiar, then 200 Known, with the growing effects. No going back.
