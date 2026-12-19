/* Spaced repetition, pure functions only (no DOM, no storage), so it can be tested directly with node.
   A word's record: { b: box 1-5, due: 'YYYY-MM-DD', n: times graded, ok: times right, last, f: first graded day, d: last drop day }.
   No record means the word is New (box 0). Dates are local calendar days; a day starts at 04:00. */

export const INTERVALS = [0, 1, 3, 7, 16, 35];   // days until due, by the box a word has just entered
export const NEW_PER_DAY = 10;

const pad = n => String(n).padStart(2, '0');
const fmt = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());

/* Today's key. 01:00 still counts as the day before. */
export const dayKey = (ms = Date.now()) => fmt(new Date(ms - 4 * 3600e3));

export function addDays(key, n){
  const [y, m, d] = key.split('-').map(Number);
  return fmt(new Date(y, m - 1, d + n));
}

export const isDue = (e, today) => !!e && e.b >= 1 && e.due <= today;

/* The record after one grade. ok = got it. Returns a new object; the old one is untouched. */
export function gradeEntry(old, ok, today){
  const e = old ? { ...old } : { b: 0, due: today, n: 0, ok: 0, last: null, f: today, d: null };
  const wasNew = e.b === 0, wasDue = !wasNew && e.due <= today;
  e.n += 1; if (ok) e.ok += 1;
  if (wasNew){
    e.b = 1; e.due = addDays(today, INTERVALS[1]);
    if (!ok) e.d = today;
  } else if (ok){
    if (wasDue){ e.b = Math.min(5, e.b + 1); e.due = addDays(today, INTERVALS[e.b]); }   // early review is practice only
  } else if (e.d !== today){                                                              // drops once a day
    e.b = Math.max(1, e.b - 2); e.due = addDays(today, 1); e.d = today;
  }
  e.last = today;
  return e;
}

export const stageOf = e => !e || e.b === 0 ? 'new' : e.b <= 2 ? 'learning' : e.b <= 4 ? 'familiar' : 'known';

/* Ids that are due, oldest due date first, then lower box first. */
export function dueIds(srs, today){
  return Object.keys(srs).filter(id => isDue(srs[id], today))
    .sort((a, b) => srs[a].due < srs[b].due ? -1 : srs[a].due > srs[b].due ? 1 : srs[a].b - srs[b].b);
}

/* How many brand-new words may still be introduced today. */
export function newQuota(srs, today, perDay = NEW_PER_DAY){
  let introduced = 0;
  for (const id in srs) if (srs[id].f === today) introduced++;
  return Math.max(0, perDay - introduced);
}

/* Words on the old Missed list start in box 1, due today. */
export function seedFromMissed(ids, today){
  const srs = {};
  for (const id of ids) srs[id] = { b: 1, due: today, n: 0, ok: 0, last: null, f: null, d: null };
  return srs;
}

/* Counts by stage over a list of word ids, plus how many are due. */
export function counts(srs, ids, today){
  const c = { new: 0, learning: 0, familiar: 0, known: 0, due: 0 };
  for (const id of ids){ const e = srs[id]; c[stageOf(e)]++; if (isDue(e, today)) c.due++; }
  return c;
}
