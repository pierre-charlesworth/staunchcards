/* Shared app state. L, WORDS, SETS, LANGS and missed are live bindings: other modules read them,
   and only the setters below reassign them. */
export const DUE_NOTE = 'Words that are due for review, then a few new ones. A word comes back sooner if you miss it.';
export const MISSED_NOTE = 'Words you marked Missed. Mark one Got it here and it leaves this list.';

import { dayKey, dueDeck, needsCheck, DEFAULT_GOAL } from './srs-core.js';

export let LANGS = [], L = null, WORDS = [], SETS = [], missed = new Set(), srs = {}, goal = DEFAULT_GOAL;
export const setLangs = v => { LANGS = v; };
export const setLang = (lang, words, sets) => { L = lang; WORDS = words; SETS = sets; };
export const setMissed = v => { missed = v; };
export const setSrs = v => { srs = v; };
export const setGoal = v => { goal = v; };

export const S = {lang:'', set:'', dir:'fwd', quiz:false, shuffle:false, order:[], pos:0, revealed:false, results:{}, checks:{}, done:false, gains:{}, goalMet:false, day:'', lastSet:''};
/* S.day: the study day of this visit. S.lastSet: the last named set used (not Due or Missed). */
/* spokenKey: which card the audio belongs to. hooks.update is filled in by main.js; dispatch() calls it after each change. */
export const ui = {spokenKey: ''};
export const hooks = {update: () => {}};

/* A word's stable id (sha1 of the term, same as its audio file name). The Missed list and saved session use it. */
export const keyOf = w => w.id;

/* Typed checks. S.checks[i] is what happened to a card that had one: { r: 'ok' | 'miss' | 'skip', typed, wasMissed, accepted }.
   Quizzer view has no check, since a person is doing the testing. */
export const checkDue = i => !S.quiz && S.results[i] === undefined && needsCheck(srs[WORDS[i].id], dayKey());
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
  return set === '__missed' ? all.filter(i => missed.has(keyOf(WORDS[i]))) : all.filter(i => WORDS[i].set === set);
}
export function shuffled(a){
  a = a.slice();
  for (let i = a.length - 1; i > 0; i--){ const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
export function newDeck(idxs){
  S.order = S.shuffle ? shuffled(idxs) : idxs;
  S.pos = 0; S.revealed = false; S.results = {}; S.checks = {}; S.done = false; S.gains = {}; S.goalMet = false;
}
