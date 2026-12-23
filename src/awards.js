/* Milestones earned: loading, saving and checking. The rules are in srs-core.js. */
import { L, WORDS, srs } from './state.js';
import { satisfied, awardKey, dayKey } from './srs-core.js';
import { allDays } from './goal.js';

export const AWARDS_KEY = 'vocab-awards-v1';
export function loadAwards(){
  try {
    const x = JSON.parse(localStorage.getItem(AWARDS_KEY));
    return x && typeof x === 'object' && !Array.isArray(x) ? x : {};
  } catch(e){ return {}; }
}
/* Record anything newly earned and return it, so each one is announced only once. */
export function claimAwards(){
  const have = loadAwards(), today = dayKey();
  const fresh = satisfied(srs, WORDS, allDays(), today).filter(a => !have[awardKey(a, L.id)]);
  if (!fresh.length) return [];
  for (const a of fresh) have[awardKey(a, L.id)] = today;
  try { localStorage.setItem(AWARDS_KEY, JSON.stringify(have)); } catch(e){}
  return fresh;
}
