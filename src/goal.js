/* Daily goal and days practised: loading, saving and counting. The rules are in srs-core.js. */
import { goal, setGoal, idxsFor } from './state.js';
import { GOALS, DEFAULT_GOAL, recordDay, goalDays, dayKey } from './srs-core.js';

export const GOAL_KEY = 'vocab-goal-v1';
export const DAYS_KEY = 'vocab-days-v1';
let days = {};
const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch(e){} };
function read(k){ try { return JSON.parse(localStorage.getItem(k)); } catch(e){ return null; } }

export function loadGoal(){
  const g = read(GOAL_KEY), d = read(DAYS_KEY);
  setGoal(GOALS.includes(g) ? g : DEFAULT_GOAL);
  days = d && typeof d === 'object' && !Array.isArray(d) ? d : {};
}
export function today(){
  const key = dayKey(), d = days[key] || { g: 0, ok: 0, goal: false };
  return { done: d.g, goal, met: d.goal, week: goalDays(days, key) };
}
/* The record for one day, for the activity grid. */
export const dayRecord = key => days[key];
export const allDays = () => days;
/* Count one graded card. Returns true if this card is the one that met today's goal. */
export function countCard(ok){
  const was = today().met;
  days = recordDay(days, dayKey(), ok, goal, idxsFor('__due').length === 0);
  save(DAYS_KEY, days);
  return !was && today().met;
}
/* A card counted as missed turned out right. */
export function fixCard(){
  const key = dayKey(), d = days[key];
  if (!d) return;
  days = { ...days, [key]: { ...d, ok: d.ok + 1 } };
  save(DAYS_KEY, days);
}
/* A lower goal can already be met by the cards done today. A higher one never takes a met day away. */
export function chooseGoal(n){
  if (!GOALS.includes(n)) return false;
  setGoal(n); save(GOAL_KEY, n);
  const key = dayKey(), d = days[key];
  if (!d || d.goal || d.g < n) return false;
  days = { ...days, [key]: { ...d, goal: true } };
  save(DAYS_KEY, days);
  return true;
}
