/* The current language's pet: loading, saving, feeding and hatching. The rules are in pet-core.js. */
import { L, WORDS, srs } from './state.js';
import { toRecord, feed, hatch, familiarCount, care } from './pet-core.js';
import { allDays } from './goal.js';
import { dayKey } from './srs-core.js';

export const PET_PREFIX = 'vocab-pet-v1-';

function load(){
  try { return toRecord(JSON.parse(localStorage.getItem(PET_PREFIX + L.id))); } catch(e){ return toRecord(null); }
}
const save = rec => { try { localStorage.setItem(PET_PREFIX + L.id, JSON.stringify(rec)); } catch(e){} };

/* True if this word earns a piece of food now. */
export function feedPet(id){
  const { rec, drop } = feed(load(), id, dayKey());
  if (drop) save(rec);
  return drop;
}
/* Where the pet stands. justHatched is true only on the call that hatched it. */
export function petState(){
  const old = load(), familiar = familiarCount(srs, WORDS.map(w => w.id));
  let rec = hatch(old, familiar);
  const justHatched = rec !== old;
  // a creature from before hunger existed starts counting today, so it is never gone on arrival
  if (rec.s !== null && !rec.born) rec = { ...rec, born: dayKey() };
  if (rec !== old) save(rec);
  const { mood, back } = rec.s === null ? { mood: 'full', back: 0 } : care(rec.born, allDays(), dayKey());
  return { species: rec.s, familiar, justHatched, mood, back };
}
