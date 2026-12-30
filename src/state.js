/* Shared app state. L, WORDS, SETS and LANGS are live bindings: other modules read them,
   and only the setters below reassign them. */
export const DUE_NOTE = 'Words that are due for review, then a few new ones. A word comes back sooner if you miss it.';

import { dayKey, dueDeck, needsCheck, isDue, cardKind, DEFAULT_GOAL } from './srs-core.js';
import { mixOn } from './prefs.js';

export let LANGS = [], L = null, WORDS = [], SETS = [], srs = {}, goal = DEFAULT_GOAL;
export const setLangs = v => { LANGS = v; };
export const setLang = (lang, words, sets) => { L = lang; WORDS = words; SETS = sets; };
export const setSrs = v => { srs = v; };
export const setGoal = v => { goal = v; };

export const S = {lang:'', set:'', dir:'fwd', shuffle:false, order:[], pos:0, revealed:false, results:{}, checks:{}, kinds:{}, done:false, gains:{}, goalMet:false, day:'', lastSet:''};
/* S.day: the study day of this visit. S.lastSet: the last named set used (not Due). */
/* spokenKey: which card the audio belongs to. hooks.update is filled in by main.js; dispatch() calls it after each change. */
export const ui = {spokenKey: ''};
export const hooks = {update: () => {}};

/* A word's stable id (sha1 of the term, same as its audio file name). The saved session uses it. */
export const keyOf = w => w.id;

/* Mixed cards. S.kinds[i] is how a card of the Due round is asked ('listen' | 'say' | 'gap'), fixed when the round is
   built. The switch, and asking English first, put every card back to plain without forgetting it. */
export const kindOf = i => mixOn() && S.dir === 'fwd' ? S.kinds[i] : undefined;
/* Checks. S.checks[i] is what happened to a card that had one: { r: 'ok' | 'miss' | 'skip', typed, accepted, gap }. */
export const checkDue = i => {
  if (S.results[i] !== undefined) return false;
  const e = srs[WORDS[i].id], today = dayKey();
  return needsCheck(e, today) || (kindOf(i) === 'gap' && isDue(e, today));
};
/* This card is a check, asked or answered: it can't be turned over or marked by hand. */
export const isCheck = i => !!S.checks[i] || checkDue(i);
/* An already marked card opens showing its answer. A checked one shows its result instead. */
export const opensRevealed = i => S.results[i] !== undefined && !S.checks[i];

export function idxsFor(set){
  const all = WORDS.map((w,i) => i);
  if (set === '__due'){   // the capped Due session, see dueDeck
    const at = new Map(WORDS.map((w, i) => [w.id, i]));
    return dueDeck(srs, WORDS.map(keyOf), dayKey(), goal).map(id => at.get(id));
  }
  return all.filter(i => WORDS[i].set === set);
}
export function shuffled(a){
  a = a.slice();
  for (let i = a.length - 1; i > 0; i--){ const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
export function newDeck(idxs){
  S.order = S.shuffle ? shuffled(idxs) : idxs;
  S.kinds = {};
  if (S.set === '__due') for (const i of idxs){
    const e = srs[WORDS[i].id], kind = isDue(e, dayKey()) && cardKind(e);
    if (kind) S.kinds[i] = kind;
  }
  S.pos = 0; S.revealed = false; S.results = {}; S.checks = {}; S.done = false; S.gains = {}; S.goalMet = false;
}
