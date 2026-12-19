/* Shared app state. L, WORDS, SETS, LANGS and missed are live bindings: other modules read them,
   and only the setters below reassign them. */
export const MISSED_NOTE = 'Words you marked Missed. Mark one Got it here and it leaves this list.';

export let LANGS = [], L = null, WORDS = [], SETS = [], missed = new Set();
export const setLangs = v => { LANGS = v; };
export const setLang = (lang, words, sets) => { L = lang; WORDS = words; SETS = sets; };
export const setMissed = v => { missed = v; };

export const S = {lang:'', set:'', dir:'fwd', quiz:false, shuffle:false, order:[], pos:0, revealed:false, results:{}, done:false};
/* spokenKey: which card the audio belongs to. hooks.update is filled in by main.js; dispatch() calls it after each change. */
export const ui = {spokenKey: ''};
export const hooks = {update: () => {}};

/* A word's stable id (sha1 of the term, same as its audio file name). The Missed list and saved session use it. */
export const keyOf = w => w.id;

export function idxsFor(set){
  const all = WORDS.map((w,i) => i);
  return set === '__missed' ? all.filter(i => missed.has(keyOf(WORDS[i]))) : all.filter(i => WORDS[i].set === set);
}
export function shuffled(a){
  a = a.slice();
  for (let i = a.length - 1; i > 0; i--){ const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
export function newDeck(idxs){
  S.order = S.shuffle ? shuffled(idxs) : idxs;
  S.pos = 0; S.revealed = false; S.results = {}; S.done = false;
}
