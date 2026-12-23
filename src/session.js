import { S, L, WORDS, SETS } from './state.js';

/* Remembers where you were: language, set, direction, quiz and shuffle switches, the card order, position and marks.
   Words are saved by id, so the session survives word-list edits that only change order or add words. */
export const SESSION_KEY = 'vocab-session-v1';
const MAX_AGE = 7 * 24 * 3600 * 1000;
let timer = 0;

function snapshot(){
  if (!L || !S.order.length) return null;
  const results = {};
  for (const [i, r] of Object.entries(S.results)) if (WORDS[i]) results[WORDS[i].id] = r;
  const gains = {};
  for (const [i, g] of Object.entries(S.gains)) if (WORDS[i]) gains[WORDS[i].id] = g;
  return { gains, goalMet: S.goalMet, v: 1, t: Date.now(), lang: L.id, set: S.set, dir: S.dir, quiz: S.quiz, shuffle: S.shuffle,
    order: S.order.map(i => WORDS[i].id), pos: S.pos, revealed: S.revealed, results };
}
export function saveSessionNow(){
  clearTimeout(timer); timer = 0;
  try {
    const snap = snapshot();
    if (snap) localStorage.setItem(SESSION_KEY, JSON.stringify(snap));
    else localStorage.removeItem(SESSION_KEY);
  } catch(e){}
}
export function scheduleSave(){ clearTimeout(timer); timer = setTimeout(saveSessionNow, 300); }
export function flushOnLeave(){
  addEventListener('pagehide', saveSessionNow);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') saveSessionNow(); });
}

/* The saved session, if it exists, parses and is under 7 days old. The language is checked by the caller. */
export function readSession(){
  try {
    const s = JSON.parse(localStorage.getItem(SESSION_KEY) || 'null');
    if (!s || s.v !== 1 || Date.now() - s.t > MAX_AGE || !Array.isArray(s.order)) return null;
    return s;
  } catch(e){ return null; }
}

/* Turns a saved session into a state object for the loaded language, or null if it no longer fits
   (set gone, a word id missing, position out of range). */
export function toState(s){
  if (!s || s.lang !== L.id) return null;
  if (s.set !== '__missed' && s.set !== '__due' && !SETS.includes(s.set)) return null;
  const idx = new Map(WORDS.map((w, i) => [w.id, i]));
  const order = s.order.map(id => idx.get(id));
  if (!order.length || order.some(i => i === undefined)) return null;
  if (!Number.isInteger(s.pos) || s.pos < 0 || s.pos > order.length) return null;
  const results = {};
  for (const [id, r] of Object.entries(s.results || {})){
    if (idx.has(id) && (r === 'ok' || r === 'miss')) results[idx.get(id)] = r;
  }
  const gains = {};
  for (const [id, g] of Object.entries(s.gains || {})) if (idx.has(id) && g) gains[idx.get(id)] = g;
  return { gains, goalMet: !!s.goalMet, set: s.set, dir: s.dir === 'rev' ? 'rev' : 'fwd', quiz: !!s.quiz, shuffle: !!s.shuffle,
    order, pos: s.pos, results, revealed: !!s.revealed && s.pos < order.length };
}
