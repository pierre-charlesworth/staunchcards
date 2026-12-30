import { S, L, WORDS, SETS } from './state.js';
import { dayKey, KINDS } from './srs-core.js';
import * as store from './storage.js';

/* Remembers where you were: language, set, direction, shuffle switch, the card order, position and marks,
   the study day of the visit and the last named set. A deck is only picked up again on the same study day. Words are saved by id, so the session survives word-list edits that only change order or add words. */
export const SESSION_KEY = 'vocab-session-v1';
let timer = 0;
let parked = {};                                 // the rounds left in the other languages, by language

function snapshot(){
  if (!L || !S.day) return null;                 // nothing to remember until a deck has been opened
  const results = {};
  for (const [i, r] of Object.entries(S.results)) if (WORDS[i]) results[WORDS[i].id] = r;
  const gains = {};
  for (const [i, g] of Object.entries(S.gains)) if (WORDS[i]) gains[WORDS[i].id] = g;
  const checks = {};
  for (const [i, c] of Object.entries(S.checks)) if (WORDS[i]) checks[WORDS[i].id] = c;
  const kinds = {};
  for (const [i, k] of Object.entries(S.kinds)) if (WORDS[i]) kinds[WORDS[i].id] = k;
  return { kinds, checks, gains, goalMet: S.goalMet, v: 1, t: Date.now(), day: S.day, lastSet: S.lastSet, lang: L.id, set: S.set, dir: S.dir, shuffle: S.shuffle,
    order: S.order.map(i => WORDS[i].id), pos: S.pos, revealed: S.revealed, results };
}
/* Set the current language's round aside, before another language is loaded. */
export function park(){
  const snap = snapshot();
  if (snap) parked[snap.lang] = snap;
}
export const parkedRound = lang => parked[lang];
/* The rounds set aside in an earlier visit, read from the saved session. */
export function loadRounds(saved){ parked = store.isObject(saved?.rounds) ? { ...saved.rounds } : {}; }
export function saveSessionNow(){
  clearTimeout(timer); timer = 0;
  const snap = snapshot();
  if (!snap) return;
  const rounds = { ...parked };
  delete rounds[snap.lang];
  store.setJSON(SESSION_KEY, { ...snap, rounds });
}
export function scheduleSave(){ clearTimeout(timer); timer = setTimeout(saveSessionNow, 300); }
export function flushOnLeave(){
  addEventListener('pagehide', saveSessionNow);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') saveSessionNow(); });
}

/* The saved session, if it exists and parses, however old. The language is checked by the caller. */
export function readSession(){
  try {
    const s = JSON.parse(store.get(SESSION_KEY) || 'null');
    if (!s || s.v !== 1 || !Array.isArray(s.order)) return null;
    return s;
  } catch(e){ return null; }
}

/* Sessions saved before `day` and `lastSet` existed: the day comes from the save time, the last set from the deck. */
export const savedToday = s => !!s && (s.day || (s.t ? dayKey(s.t) : '')) === dayKey();
export const savedLastSet = s => s?.lastSet || s?.set || '';

/* Turns a saved session into a state object for the loaded language, or null if it no longer fits
   (set gone, a word id missing, position out of range). */
export function toState(s){
  if (!s || s.lang !== L.id) return null;
  if (s.set !== '__due' && !SETS.includes(s.set)) return null;
  const idx = new Map(WORDS.map((w, i) => [w.id, i]));
  const order = s.order.map(id => idx.get(id));
  if (!order.length || order.some(i => i === undefined)) return null;
  if (!Number.isInteger(s.pos) || s.pos < 0 || s.pos > order.length) return null;
  const results = {};
  for (const [id, r] of Object.entries(s.results || {})){
    if (idx.has(id) && (r === 'ok' || r === 'miss' || r === 'skip')) results[idx.get(id)] = r;
  }
  const gains = {};
  for (const [id, g] of Object.entries(s.gains || {})) if (idx.has(id) && g) gains[idx.get(id)] = g;
  const checks = {};
  for (const [id, c] of Object.entries(s.checks || {})) if (idx.has(id) && c) checks[idx.get(id)] = c;
  const kinds = {};
  for (const [id, k] of Object.entries(s.kinds || {})) if (idx.has(id) && KINDS.includes(k)) kinds[idx.get(id)] = k;
  return { kinds, checks, gains, goalMet: !!s.goalMet, lastSet: savedLastSet(s), set: s.set, dir: s.dir === 'rev' ? 'rev' : 'fwd', shuffle: !!s.shuffle,
    order, pos: s.pos, results, revealed: !!s.revealed && s.pos < order.length && !checks[order[s.pos]] };
}
