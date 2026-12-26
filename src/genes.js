/* A creature's genes, pure functions only (no DOM, no storage). Nothing shows them yet: they are kept so that breeding can
   pass them on. Each gene is two copies:
     colour: 'n' normal or 'r' rare. The rare colour shows only with two 'r' copies.
     move: signature moves (LINES[..].move). The first is the one it does.
     temper: temperaments (TEMPERS). The first is its own. */
import { LINES } from './pet-core.js';
import { TEMPERS } from './pet-life.js';

export const CARRIER_CHANCE = 1 / 4;    // a normal-coloured creature that wasn't bred carries one rare copy

/* Genes for a creature that wasn't bred, matching what it already is: it looks and acts as before.
   c: a pet record's creature or a sanctuary entry. A creature whose temperament was never kept is given one. */
export function founderGenes(c, lang, random = Math.random){
  const ids = Object.keys(TEMPERS);
  const temper = c.genes?.temper[0] ?? (TEMPERS[c.temper] ? c.temper : ids[Math.floor(random() * ids.length)]);
  const move = LINES[lang][c.s].move;
  const colour = c.rare ? ['r', 'r'] : ['n', random() < CARRIER_CHANCE ? 'r' : 'n'];
  return { colour, move: [move, move], temper: [temper, temper] };
}

/* Gives genes, once, to every creature in a language's record that lacks them: the one on the floor and the retired.
   Returns the same record when nothing was missing. */
export function giveGenes(rec, lang, random = Math.random){
  if (!LINES[lang]) return rec;
  const own = rec.s !== null && !rec.genes;
  if (!own && rec.retired.every(c => c.genes)) return rec;
  return { ...rec, ...(own ? { genes: founderGenes(rec, lang, random) } : {}),
    retired: rec.retired.map(c => c.genes ? c : { ...c, genes: founderGenes(c, lang, random) }) };
}
