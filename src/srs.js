/* Spaced repetition state for the current language: loading, saving and grading. The rules are in srs-core.js. */
import { L, WORDS, srs, setSrs } from './state.js';
import { gradeEntry, skipEntry, cardGain, seedFromMissed, oldMissedIds, dayKey } from './srs-core.js';
import * as store from './storage.js';

export const SRS_PREFIX = 'vocab-srs-v1-';

/* With no saved records yet, words on the Missed list an older version kept start in box 1.
   That list is only read: it stays where it is, and in the export. */
export function loadSrs(){
  const data = store.getJSON(SRS_PREFIX + L.id);
  if (data){
    for (const id in data) if (!store.isObject(data[id])) delete data[id];
    return setSrs(data);
  }
  if (store.get(SRS_PREFIX + L.id) !== null) return setSrs({});       // unreadable: a copy has been kept
  let raw = store.get('vocab-missed-v1-' + L.id);
  if (raw === null && L.id === 'ar') raw = store.get('arabic-core-missed-v1');    // older Arabic-only version
  const seeded = seedFromMissed(oldMissedIds(raw, WORDS), dayKey());
  setSrs(seeded);
  if (Object.keys(seeded).length) saveSrs(seeded);
}
export function saveSrs(data = srs){ store.setJSON(SRS_PREFIX + L.id, data); }

/* Before-grade copies, so marking a card again after going back replaces the first grade instead of adding a second. Lives until reload. */
const before = new Map();

export function grade(id, ok, remark){
  const today = dayKey();
  if (remark){
    if (!before.has(id)) return null;                      // no copy left (page was reloaded): leave it as graded
    const old = before.get(id);
    if (old) srs[id] = old; else delete srs[id];
  } else before.set(id, srs[id] ? { ...srs[id] } : null);
  const from = srs[id];
  srs[id] = gradeEntry(from, ok, today);
  saveSrs();
  return cardGain(from, srs[id], ok);
}
/* False once the page has been reloaded: the grade can no longer be replaced. */
export const canRegrade = id => before.has(id);
/* The before-grade copies are stale once another tab has saved. */
export const forgetGrades = () => before.clear();
export function skip(id){
  srs[id] = skipEntry(srs[id], dayKey());
  saveSrs();
}
