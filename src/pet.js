/* The current language's pet: loading, saving, feeding and hatching. The rules are in pet-core.js. */
import { L, WORDS, srs } from './state.js';
import { toRecord, feed, hatch, familiarCount } from './pet-core.js';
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
  const old = load(), familiar = familiarCount(srs, WORDS.map(w => w.id)), rec = hatch(old, familiar);
  if (rec !== old) save(rec);
  return { species: rec.s, familiar, justHatched: rec !== old };
}
