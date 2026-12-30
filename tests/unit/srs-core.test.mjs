import test from 'node:test';
import assert from 'node:assert/strict';
import { gradeEntry, tierOf, dayKey, addDays, dueIds, newQuota, seedFromMissed, oldMissedIds, counts, stageOf, isDue, INTERVALS, recordDay, goalDays, trimDays, heatWeeks, heatLevel, makeBackup, parseBackup, AWARDS, awardKey, satisfied, cardGain, gainLines, dueDeck, CAP_GOALS, againOffer, cardKind } from '../../src/srs-core.js';

const T = '2026-12-19';

test('a new word enters box 1 due tomorrow, right or wrong', () => {
  for (const ok of [true, false]){
    const e = gradeEntry(undefined, ok, T);
    assert.equal(e.b, 1); assert.equal(e.due, '2026-12-20'); assert.equal(e.f, T); assert.equal(e.n, 1);
  }
});

test('a due word climbs one box per correct answer, with the interval table', () => {
  let e = gradeEntry(undefined, true, T), day = T;
  const seen = [];
  for (let i = 0; i < 6; i++){ day = e.due; e = gradeEntry(e, true, day); seen.push([e.b, e.due]); }
  assert.deepEqual(seen.map(s => s[0]), [2, 3, 4, 5, 5, 5]);
  assert.equal(seen[0][1], addDays(addDays(T, 1), INTERVALS[2]));
  assert.equal(addDays(seen[3][1], 0), seen[3][1]);
});

test('early review is practice only: no promotion, no new due date', () => {
  const e1 = gradeEntry(undefined, true, T);                 // box 1, due tomorrow
  const e2 = gradeEntry(e1, true, T);                        // same day, not due
  assert.equal(e2.b, 1); assert.equal(e2.due, e1.due); assert.equal(e2.n, 2); assert.equal(e2.ok, 2);
});

test('a miss drops two boxes, never below 1, due tomorrow, and only once a day', () => {
  let e = { b: 5, due: T, n: 9, ok: 9, last: T, f: '2026-01-01', d: null };
  e = gradeEntry(e, false, T);
  assert.equal(e.b, 3); assert.equal(e.due, '2026-12-20');
  e = gradeEntry(e, false, T);
  assert.equal(e.b, 3);                                     // second miss the same day does not drop again
  const low = gradeEntry({ b: 2, due: T, n: 1, ok: 1, last: null, f: null, d: null }, false, T);
  assert.equal(low.b, 1);
});

test('grading does not mutate the old record', () => {
  const old = { b: 2, due: T, n: 1, ok: 1, last: null, f: null, d: null }, copy = { ...old };
  gradeEntry(old, true, T);
  assert.deepEqual(old, copy);
});

test('the day starts at 04:00 local time', () => {
  const at = (h, m = 0) => new Date(2026, 11, 19, h, m).getTime();
  assert.equal(dayKey(at(3, 59)), '2026-12-18');
  assert.equal(dayKey(at(4, 0)), '2026-12-19');
  assert.equal(dayKey(at(23, 59)), '2026-12-19');
});

test('addDays crosses month and year ends', () => {
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(addDays('2026-03-01', -1), '2026-02-28');
});

test('due list: oldest first, then lower box; future and new words excluded', () => {
  const srs = {
    a: { b: 3, due: '2026-12-18' }, b: { b: 1, due: '2026-12-18' }, c: { b: 2, due: '2026-12-10' },
    d: { b: 4, due: '2026-12-20' }, e: { b: 0, due: T },
  };
  assert.deepEqual(dueIds(srs, T), ['c', 'b', 'a']);
});

test('new-word quota counts words first graded today', () => {
  const srs = { a: { f: T }, b: { f: T }, c: { f: '2026-12-01' }, d: { f: null } };
  assert.equal(newQuota(srs, T, 10), 8);
  assert.equal(newQuota(srs, T, 2), 0);
});

test('an old Missed list is read as ids, from either form, without unknown or repeated words', () => {
  const words = [{ id: 'a1', term: 'من', en: 'from' }, { id: 'b2', term: 'في', en: 'in' }];
  assert.deepEqual(oldMissedIds(JSON.stringify(['من|from', 'b2', 'a1', 'gone']), words), ['a1', 'b2']);
  for (const bad of [null, '', '{oops', '{"a":1}']) assert.deepEqual(oldMissedIds(bad, words), []);
});

test('the Missed list migrates to box 1, due today, not counted as introduced today', () => {
  const srs = seedFromMissed(new Set(['x', 'y']), T);
  assert.equal(srs.x.b, 1); assert.equal(srs.x.due, T); assert.ok(isDue(srs.x, T));
  assert.equal(newQuota(srs, T, 10), 10);
});

test('stages and counts', () => {
  assert.deepEqual([undefined, { b: 1 }, { b: 2 }, { b: 3 }, { b: 4 }, { b: 5 }].map(stageOf),
    ['new', 'learning', 'learning', 'familiar', 'familiar', 'known']);
  const srs = { a: { b: 1, due: T }, b: { b: 5, due: '2027-01-01' } };
  assert.deepEqual(counts(srs, ['a', 'b', 'z'], T), { new: 1, learning: 1, familiar: 0, known: 1, due: 1 });
});

test('days: the goal is met by count, or by clearing the Due list', () => {
  let days = {};
  for (let i = 0; i < 4; i++) days = recordDay(days, '2026-03-10', true, 5, false);
  assert.equal(days['2026-03-10'].goal, false);
  days = recordDay(days, '2026-03-10', false, 5, false);
  assert.deepEqual(days['2026-03-10'], { g: 5, ok: 4, goal: true });
  assert.equal(recordDay({}, '2026-03-11', true, 10, true)['2026-03-11'].goal, true);
});

test('days: met days are counted over the last 7, gaps included, and old entries are trimmed', () => {
  const met = { g: 10, ok: 9, goal: true };
  const days = { '2026-03-10': met, '2026-03-07': met, '2026-03-04': met, '2026-03-03': met, '2026-03-09': { g: 2, ok: 2, goal: false } };
  assert.equal(goalDays(days, '2026-03-10'), 3);
  const trimmed = trimDays({ '2015-01-01': met, '2026-03-10': met }, '2026-03-10');
  assert.deepEqual(Object.keys(trimmed), ['2026-03-10']);
});

test('heat grid: 12 weeks of 7, Monday first, today in the last column', () => {
  const g = heatWeeks('2026-03-11');            // a Wednesday
  assert.equal(g.length, 84);
  assert.equal(g[77].key, '2026-03-09');
  assert.equal(g[79].key, '2026-03-11');
  assert.equal(g.filter(c => c.future).length, 4);
  assert.deepEqual([0, 4, 5, 10, 20].map(heatLevel), [0, 1, 2, 3, 4]);
});

test('backup: round trip keeps only app keys; other files are refused', () => {
  const entries = [['vocab-srs-v1-ar', '{"a":{"b":1}}'], ['vocab-missed-v1-it', '["x"]'], ['vocab-goal-v1', '5'], ['other', 'no'], ['vocab-session-v1', '{}']];
  const data = parseBackup(JSON.stringify(makeBackup(entries, '2026-03-11')));
  assert.deepEqual(Object.keys(data).sort(), ['vocab-goal-v1', 'vocab-missed-v1-it', 'vocab-srs-v1-ar']);
  const file = d => JSON.stringify({ app: 'staunchcards', version: 1, data: d });
  for (const bad of ['nope', '{}', file({}), file({ evil: '1' }), file({ 'vocab-srs-v1-ar': '[1]' }), file({ 'vocab-missed-v1-ar': '{}' }), file({ 'vocab-dir-v1': 'sideways' })])
    assert.equal(parseBackup(bad), null);
});

test('round gains: moved up, now Known, rescued, and only non-zero lines', () => {
  const day = '2026-03-10';
  const rec = (b, m = false) => ({ b, due: day, n: 1, ok: 0, last: day, f: day, d: null, m });
  const run = (from, ok) => cardGain(from, gradeEntry(from, ok, day), ok);
  assert.deepEqual(run(undefined, true), { up: false, known: false, rescued: false });
  assert.deepEqual(run(rec(4), true), { up: true, known: true, rescued: false });
  assert.deepEqual(run(rec(1, true), true), { up: true, known: false, rescued: true });
  assert.equal(run(rec(2, true), false).rescued, false);
  assert.deepEqual(gainLines([run(rec(4), true), run(rec(1, true), true)], true),
    ['↑ 2 words moved up', '★ 1 word now Known', '↺ 1 missed word rescued', 'Daily goal done']);
  assert.deepEqual(gainLines([run(undefined, true)], false), []);
});

test('a backup carries the theme and romanisation choices and rejects a bad theme', () => {
  const f = makeBackup([['vocab-theme-v1', 'dark'], ['vocab-rom-v1', 'false']], '2026-03-10');
  assert.deepEqual(parseBackup(JSON.stringify(f)), { 'vocab-theme-v1': 'dark', 'vocab-rom-v1': 'false' });
  f.data['vocab-theme-v1'] = 'pink';
  assert.equal(parseBackup(JSON.stringify(f)), null);
});

test('milestones: each unlocks on its own condition', () => {
  const day = '2026-03-30';
  const words = Array.from({ length: 120 }, (_, i) => ({ id: 'w' + i, set: i < 20 ? 'A' : 'B' }));
  const boxes = (n, b) => Object.fromEntries(words.slice(0, n).map(w => [w.id, { b }]));
  const got = (srs, days = {}) => satisfied(srs, words, days, day).map(a => a.id);
  assert.deepEqual(got(boxes(9, 3)), []);
  assert.deepEqual(got(boxes(10, 3)), ['familiar10']);
  assert.deepEqual(got(boxes(50, 4)), ['familiar10', 'familiar50']);
  assert.deepEqual(got(boxes(20, 5)), ['familiar10', 'set']);
  assert.deepEqual(got(boxes(100, 5)), ['familiar10', 'familiar50', 'known25', 'known100', 'set']);
  assert.equal(got(boxes(120, 5)).includes('knownall'), true);
  const days = n => Object.fromEntries(Array.from({ length: n }, (_, i) => [addDays(day, -i * 3), { goal: true }]));
  assert.deepEqual(got({}, days(29)), []);
  assert.deepEqual(got({}, days(30)), ['haul']);
  assert.deepEqual(got({}, Object.fromEntries([0, 1, 2, 3, 6].map(i => [addDays(day, -i), { goal: true }]))), ['week']);
  assert.equal(awardKey(AWARDS[0], 'ar'), 'familiar10:ar');
  assert.equal(awardKey(AWARDS[6], 'ar'), 'week');
});

test('mastered: two due reviews got right after becoming Known, lost on a miss', () => {
  let e = { b: 4, due: '2026-01-01', n: 4, ok: 4, last: null, f: '2025-12-01', d: null };
  e = gradeEntry(e, true, '2026-01-01');
  assert.equal(tierOf(e), 'known');
  e = gradeEntry(e, true, '2026-01-02');                 // early practice does not count
  e = gradeEntry(e, true, e.due);
  assert.equal(tierOf(e), 'known');
  e = gradeEntry(e, true, e.due);
  assert.equal(tierOf(e), 'mastered');
  assert.equal(stageOf(e), 'known');
  e = gradeEntry(e, false, e.due);
  assert.equal(tierOf(e), 'familiar');
  assert.equal(e.r, undefined);
});

/* A Due session: n review records due on past days (r0 has waited longest), and 100 words never seen. */
function backlog(n){
  const srs = {}, ids = [];
  for (let i = 0; i < n; i++){ srs['r' + i] = { b: 1, due: addDays(T, i - n), f: '2026-01-01' }; ids.unshift('r' + i); }
  for (let i = 0; i < 100; i++) ids.push('n' + i);
  return { srs, ids };
}
const split = deck => [deck.filter(id => id[0] === 'r').length, deck.filter(id => id[0] === 'n').length];

test('a Due session holds at most 3 x the daily goal, reviews waiting longest first', () => {
  assert.equal(CAP_GOALS, 3);
  const { srs, ids } = backlog(40);
  assert.deepEqual(dueDeck(srs, ids, T, 5), Array.from({ length: 15 }, (_, i) => 'r' + i));
});

test('no new words while the backlog is at or above the cap', () => {
  for (const n of [15, 16, 200]){ const { srs, ids } = backlog(n); assert.deepEqual(split(dueDeck(srs, ids, T, 5)), [15, 0]); }
});

test('below the cap, new words fill the room left, never past the daily share', () => {
  for (const [n, fresh] of [[0, 5], [9, 5], [10, 5], [12, 3], [14, 1]]){
    const { srs, ids } = backlog(n);
    assert.deepEqual(split(dueDeck(srs, ids, T, 5)), [n, fresh], n + ' waiting');
  }
});

test('new words already started today count against the share', () => {
  const { srs, ids } = backlog(2);
  for (let i = 0; i < 4; i++) srs['n' + i] = { b: 1, due: addDays(T, 1), f: T };
  assert.deepEqual(dueDeck(srs, ids, T, 5), ['r0', 'r1', 'n4']);
});

test('records for words that are not in the list are left out', () => {
  assert.deepEqual(dueDeck({ gone: { b: 1, due: T } }, ['a'], T, 5), ['a']);
});

test('a finished Due round offers the rest, or the sets when nothing waits; other rounds restart', () => {
  assert.equal(againOffer('__due', 3), 'more');
  assert.equal(againOffer('__due', 0), 'sets');
  assert.equal(againOffer('Verbs', 0), 'restart');
  assert.equal(againOffer('__missed', 5), 'restart');
});

test('cardKind: harder as the word gets stronger, and a Known word takes turns', () => {
  assert.deepEqual([undefined, 1, 2, 3, 4].map(b => cardKind(b && { b, n: 1 })), [undefined, 'listen', undefined, 'say', 'gap']);
  assert.deepEqual([3, 4, 5].map(n => cardKind({ b: 5, n })), ['listen', 'say', 'gap']);
});
