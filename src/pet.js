/* The current language's pet: loading, saving, feeding and hatching. The rules are in pet-core.js. */
import { L, WORDS, srs, goal, idxsFor } from './state.js';
import { toRecord, feed, hatch, familiarCount, answeredCount, hatchAt, care, evolve, knownCount, earnItems } from './pet-core.js';
import { dayKey, recordDay } from './srs-core.js';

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
/* Count one graded card towards this language's own goal, which is what feeds its creature. */
export function countPetCard(ok){
  const rec = load();
  save({ ...rec, days: recordDay(rec.days, dayKey(), ok, goal, idxsFor('__due').length === 0) });
}
/* Where the pet stands. justHatched is true only on the call that hatched it. */
export function petState(){
  const old = load(), ids = WORDS.map(w => w.id), familiar = familiarCount(srs, ids), known = knownCount(srs, ids);
  const answered = answeredCount(srs, ids);
  let rec = hatch(old, answered, goal);
  const justHatched = rec !== old;
  // a creature from before hunger existed starts counting today, so it is never gone on arrival
  if (rec.s !== null && !rec.born) rec = { ...rec, born: dayKey() };
  // a goal lowered to what has already been done today counts as met
  const today = dayKey(), d = rec.days[today];
  if (d && !d.goal && d.g >= goal) rec = { ...rec, days: { ...rec.days, [today]: { ...d, goal: true } } };
  const { mood, back } = rec.s === null ? { mood: 'full', back: 0 } : care(rec.born, rec.days, today);
  // grows only while at home, and not in the same breath as hatching
  const form = rec.f;
  if (!justHatched && mood !== 'gone') rec = evolve(rec, familiar, known);
  const had = rec.items;
  rec = earnItems(rec, WORDS, srs);
  if (rec !== old) save(rec);
  return { species: rec.s, answered, hatchAt: hatchAt(goal), familiar, justHatched, mood, back, form: rec.f, evolvedFrom: rec.f > form ? form : null, known,
    items: rec.items, newItems: rec.items.filter(id => !had.includes(id)), done: rec.days[today]?.g ?? 0, goal };
}
