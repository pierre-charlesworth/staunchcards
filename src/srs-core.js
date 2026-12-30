/* Spaced repetition, pure functions only (no DOM, no storage), so it can be tested directly with node.
   A word's record: { b: box 1-5, due: 'YYYY-MM-DD', n: times graded, ok: times right, last, f: first graded day, d: last drop day }.
   No record means the word is New (box 0). Dates are local calendar days; a day starts at 04:00. */

export const INTERVALS = [0, 1, 3, 7, 16, 35];   // days until due, by the box a word has just entered
export const NEW_PER_DAY = 10;   // default for newQuota; the app passes the daily goal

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
    if (wasDue && e.b === 5) e.r = (e.r || 0) + 1;       // held on to since becoming Known
    if (wasDue){ e.b = Math.min(5, e.b + 1); e.due = addDays(today, INTERVALS[e.b]); }   // early review is practice only
  } else if (e.d !== today){                                                              // drops once a day
    e.b = Math.max(1, e.b - 2); e.due = addDays(today, 1); e.d = today;
    delete e.r;
  }
  e.last = today;
  e.m = !ok;                 // was the latest answer a miss?
  return e;
}

export const stageOf = e => !e || e.b === 0 ? 'new' : e.b <= 2 ? 'learning' : e.b <= 4 ? 'familiar' : 'known';

export const MASTERED_AFTER = 2;   // due reviews got right after becoming Known
/* The card's tier: the stage, plus Mastered for a Known word that has lasted. Counts and milestones still use stageOf. */
export const tierOf = e => stageOf(e) === 'known' && (e.r || 0) >= MASTERED_AFTER ? 'mastered' : stageOf(e);

/* A right answer to this card would move the word into box 3 or 5, so it has to be earned with a typed check. */
export const needsCheck = (e, today) => isDue(e, today) && (e.b === 2 || e.b === 4);
/* With mixed cards on, how a due word in the Due round is asked, harder as it gets stronger. Undefined: the plain card
   (and in box 2 the typed check). A Known word takes the three in turn. */
export function cardKind(e){
  if (!e) return undefined;
  if (e.b === 1) return 'listen';
  if (e.b === 3) return 'say';
  if (e.b === 4) return 'gap';
  if (e.b === 5) return ['listen', 'say', 'gap'][e.n % 3];
}
export const KINDS = ['listen', 'say', 'gap'];
/* A skipped check: the word stays in its box and is due tomorrow. Nothing else counts it. */
export const skipEntry = (e, today) => ({ ...e, due: addDays(today, 1) });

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

export const CAP_GOALS = 3;      // a Due session holds at most this many times the daily goal

/* The Due session, as ids: the reviews waiting longest, up to the cap, then new words in the room left, up to what is
   left of today's share. A backlog at or above the cap leaves no room. ids: the language's words, in list order. */
export function dueDeck(srs, ids, today, goal){
  const have = new Set(ids), cap = CAP_GOALS * goal;
  const due = dueIds(srs, today).filter(id => have.has(id));
  const room = Math.min(newQuota(srs, today, goal), Math.max(0, cap - due.length));
  return due.slice(0, cap).concat(ids.filter(id => !srs[id]).slice(0, room));
}

/* What the end of a round offers for another go. A Due round with more waiting (the cap, or words that have since come
   due) offers the next one; with nothing waiting, restarting it would deal an empty deck, so it offers the sets.
   Any other round can be restarted. */
export const againOffer = (set, dueLeft) => set !== '__due' ? 'restart' : dueLeft > 0 ? 'more' : 'sets';

/* The word ids on a saved Missed list, from its stored text. Older versions saved "term|english" instead of ids. */
export function oldMissedIds(raw, words){
  let keys;
  try { keys = JSON.parse(raw || '[]'); } catch(e){ return []; }
  if (!Array.isArray(keys)) return [];
  const byOld = new Map(words.map(w => [w.term + '|' + w.en, w.id])), known = new Set(words.map(w => w.id));
  return [...new Set(keys.map(k => byOld.get(k) ?? k).filter(k => known.has(k)))];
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

/* Daily goal. Days are kept as { 'YYYY-MM-DD': { g: graded, ok: right, goal: met } }, for both languages together. */
export const GOALS = [5, 10, 20];
export const DEFAULT_GOAL = 10;
export const KEEP_DAYS = 3650;     // long enough that "30 goal days in total" really is a total

/* The days object after one graded card. dueEmpty: nothing is left to review, so a light day still counts. */
export function recordDay(days, today, ok, goal, dueEmpty){
  const old = days[today] || { g: 0, ok: 0, goal: false };
  const d = { g: old.g + 1, ok: old.ok + (ok ? 1 : 0), goal: old.goal };
  if (d.g >= goal || dueEmpty) d.goal = true;
  return trimDays({ ...days, [today]: d }, today);
}
export function trimDays(days, today){
  const oldest = addDays(today, 1 - KEEP_DAYS), out = {};
  for (const k in days) if (k >= oldest) out[k] = days[k];
  return out;
}
/* How many of the last n days (today included) met the goal. Not a streak: a gap resets nothing. */
export function goalDays(days, today, n = 7){
  let c = 0;
  for (let i = 0; i < n; i++) if (days[addDays(today, -i)]?.goal) c++;
  return c;
}

/* The activity grid: one column per week, Monday first, the current week last. Days after today are marked future. */
export function heatWeeks(today, weeks = 12){
  const [y, m, d] = today.split('-').map(Number);
  const back = (new Date(y, m - 1, d).getDay() + 6) % 7;          // days since Monday
  const start = addDays(today, -back - 7 * (weeks - 1)), out = [];
  for (let i = 0; i < 7 * weeks; i++){
    const key = addDays(start, i);
    out.push({ key, future: key > today });
  }
  return out;
}
/* Shade 0-4 for a day with n graded cards. */
export const heatLevel = n => !n ? 0 : n < 5 ? 1 : n < 10 ? 2 : n < 20 ? 3 : 4;

/* Progress backup. Only the app's own keys go out, and only those come back in. */
export const BACKUP_KEY = /^vocab-((srs|missed)-v1-[a-z]{2,3}|days-v1|accepted-v1|goal-v1|shuffle-v1|dir-v1|language-v1|theme-v1|rom-v1|sound-v1|say-v1|mix-v1|awards-v1|pet-v1-[a-z]{2,3})$/;
export function makeBackup(entries, today){
  const data = {};
  for (const [k, v] of entries) if (BACKUP_KEY.test(k)) data[k] = v;
  return { app: 'staunchcards', version: 1, saved: today, data };
}
/* The data from a backup file's text, or null if it isn't one. */
export function parseBackup(text){
  const plain = v => !!v && typeof v === 'object' && !Array.isArray(v);
  try {
    const f = JSON.parse(text);
    if (!plain(f) || f.app !== 'staunchcards' || f.version !== 1 || !plain(f.data)) return null;
    const out = {};
    for (const [k, v] of Object.entries(f.data)){
      if (!BACKUP_KEY.test(k) || typeof v !== 'string') return null;
      if (k === 'vocab-language-v1'){ if (!/^[a-z]{2,3}$/.test(v)) return null; }
      else if (k === 'vocab-dir-v1'){ if (!/^(fwd|rev)$/.test(v)) return null; }
      else if (k === 'vocab-theme-v1'){ if (!/^(auto|light|dark)$/.test(v)) return null; }
      else if (k === 'vocab-awards-v1'){
        const x = JSON.parse(v);
        if (!plain(x) || !Object.values(x).every(d => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d))) return null;
      }
      else if (k === 'vocab-accepted-v1'){ if (!Array.isArray(JSON.parse(v))) return null; }
      else if (k.startsWith('vocab-pet-')){ if (!plain(JSON.parse(v))) return null; }
      else {
        const x = JSON.parse(v);
        if (k.startsWith('vocab-missed') ? !Array.isArray(x) : /^vocab-(srs|days)/.test(k) && !(plain(x) && Object.values(x).every(plain))) return null;
      }
      out[k] = v;
    }
    return Object.keys(out).length ? out : null;
  } catch(e){ return null; }
}

/* What one graded card achieved, for the end-of-round summary. from is the record before (undefined for a new word).
   Entering box 1 is not "moving up". Rescued: a word still in box 1 or 2, missed last time, got right now. */
export function cardGain(from, to, ok){
  const was = from?.b || 0;
  return {
    up: was >= 1 && to.b > was,
    known: was < 5 && to.b === 5,
    rescued: ok && !!from?.m && was >= 1 && was <= 2,
  };
}
/* The summary lines for a round, leaving out anything that is zero. */
export function gainLines(gains, goalMet){
  const n = k => gains.filter(g => g[k]).length;
  const words = (c, one) => c + ' ' + (c === 1 ? one : one + 's');
  const out = [];
  if (n('up')) out.push('↑ ' + words(n('up'), 'word') + ' moved up');
  if (n('known')) out.push('★ ' + words(n('known'), 'word') + ' now Known');
  if (n('rescued')) out.push('↺ ' + words(n('rescued'), 'missed word') + ' rescued');
  if (goalMet) out.push('Daily goal done');
  return out;
}

/* Milestones. perLang ones are earned separately in each language; the two day ones cover both together. */
export const AWARDS = [
  { id: 'familiar10', name: 'First steps', when: '10 words Familiar', perLang: true },
  { id: 'familiar50', name: 'Getting there', when: '50 words Familiar', perLang: true },
  { id: 'known25', name: 'Known 25', when: '25 words Known', perLang: true },
  { id: 'known100', name: 'Known 100', when: '100 words Known', perLang: true },
  { id: 'knownall', name: 'Known them all', when: 'every word Known', perLang: true },
  { id: 'set', name: 'Set complete', when: 'every word in one set Known', perLang: true },
  { id: 'week', name: 'A good week', when: 'goal met on 5 of 7 days' },
  { id: 'haul', name: 'Long haul', when: 'goal met on 30 days in total' },
];
export const awardKey = (a, lang) => a.perLang ? a.id + ':' + lang : a.id;
/* Which milestones the saved progress satisfies now. words is the current language's list of { id, set }. */
export function satisfied(srs, words, days, today){
  const stages = words.map(w => stageOf(srs[w.id]));
  const known = stages.filter(s => s === 'known').length, familiar = known + stages.filter(s => s === 'familiar').length;
  const sets = {};
  words.forEach((w, i) => { sets[w.set] = (sets[w.set] ?? true) && stages[i] === 'known'; });
  const met = {
    familiar10: familiar >= 10, familiar50: familiar >= 50, known25: known >= 25, known100: known >= 100,
    knownall: words.length > 0 && known === words.length, set: Object.values(sets).some(Boolean),
    week: goalDays(days, today, 7) >= 5, haul: Object.values(days).filter(d => d.goal).length >= 30,
  };
  return AWARDS.filter(a => met[a.id]);
}
