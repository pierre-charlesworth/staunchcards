/* Spaced repetition state for the current language: loading, saving and grading. The rules are in srs-core.js. */
import { L, srs, setSrs, missed } from './state.js';
import { gradeEntry, skipEntry, cardGain, seedFromMissed, dayKey } from './srs-core.js';

export const SRS_PREFIX = 'vocab-srs-v1-';

/* Called after the Missed list is loaded. With no saved records yet, words already on the Missed list start in box 1. */
export function loadSrs(){
  let data = null, raw = null;
  try { raw = localStorage.getItem(SRS_PREFIX + L.id); data = raw === null ? null : JSON.parse(raw); } catch(e){ data = null; }
  if (!data || typeof data !== 'object' || Array.isArray(data)){
    data = raw === null ? seedFromMissed(missed, dayKey()) : {};
    if (raw === null && missed.size) saveSrs(data);
  }
  setSrs(data);
}
export function saveSrs(data = srs){ try { localStorage.setItem(SRS_PREFIX + L.id, JSON.stringify(data)); } catch(e){} }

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
export function skip(id){
  srs[id] = skipEntry(srs[id], dayKey());
  saveSrs();
}
