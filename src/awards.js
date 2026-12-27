/* Milestones earned: loading, saving and checking. The rules are in srs-core.js. */
import { L, WORDS, srs } from './state.js';
import { satisfied, awardKey, dayKey } from './srs-core.js';
import { allDays } from './goal.js';
import * as store from './storage.js';

export const AWARDS_KEY = 'vocab-awards-v1';
export const loadAwards = () => store.getJSON(AWARDS_KEY) || {};
/* Record anything newly earned and return it, so each one is announced only once. */
export function claimAwards(){
  const have = loadAwards(), today = dayKey();
  const fresh = satisfied(srs, WORDS, allDays(), today).filter(a => !have[awardKey(a, L.id)]);
  if (!fresh.length) return [];
  for (const a of fresh) have[awardKey(a, L.id)] = today;
  store.setJSON(AWARDS_KEY, have);
  return fresh;
}
