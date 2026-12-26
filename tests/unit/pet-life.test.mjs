import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TEMPERS, giveTemper, timeOfDay, quickTap, stroke, HEART_EVERY, STROKE_AT, mayReact, TILT_AFTER, REACT_EVERY,
  visit, missedDays, findOn, gentle, DOINGS, FINDS, FIND_AFTER, CHIRPS, pitchOf } from '../../src/pet-life.js';
import { toRecord, retire, IDLES, LINES } from '../../src/pet-core.js';
import { dayKey, parseBackup, makeBackup } from '../../src/srs-core.js';

const hours = temper => Array.from({ length: 24 }, (_, h) => timeOfDay(temper, h)[0]).join('');

test('groggy 05:00-10:00, curled 22:00-05:00, shifted by temperament', () => {
  assert.equal(hours('busy'), 'nnnnnggggg' + 'd'.repeat(12) + 'nn');
  assert.equal(hours('early'), 'nnnnnggddd' + 'd'.repeat(12) + 'nn');
  assert.equal(hours('owl'), 'nnnnnggggg' + 'd'.repeat(14));
  assert.equal(hours('sleepy'), 'nnnnnggggg' + 'g' + 'd'.repeat(11) + 'nn');
});

test('a hatched creature without a temperament gets one, once; an egg has none', () => {
  const egg = toRecord(null), old = toRecord({ s: 2, born: '2026-01-01' });
  assert.equal(giveTemper(egg), egg);
  assert.equal(old.temper, undefined);
  const given = [0, .25, .5, .99].map(r => giveTemper(old, () => r).temper);
  assert.deepEqual(given, Object.keys(TEMPERS));
  const rec = giveTemper(old, () => .5);
  assert.equal(giveTemper(rec, () => 0), rec);
  assert.equal(toRecord(JSON.parse(JSON.stringify(rec))).temper, 'sleepy');
});

test('five quick taps turn it round; a pause starts the run again', () => {
  const run = times => times.reduce((a, t) => { const q = quickTap(a.taps, t); return { taps: q.taps, turns: a.turns + q.turn }; }, { taps: [], turns: 0 });
  assert.equal(run([0, .3, .6, .9]).turns, 0);
  assert.equal(run([0, .3, .6, .9, 1.2]).turns, 1);
  assert.equal(run([0, .3, .6, .9, 2, 2.3]).turns, 0);
  assert.equal(run([0, .3, .6, .9, 1.2, 1.5, 1.8, 2.1, 2.4, 2.7]).turns, 2);
});

test('stroking brings a heart after some distance either way, not too often', () => {
  let s = { run: 0, last: -9 };
  const move = (dx, now) => { const got = stroke(s, dx, now); s = got.s; return got.heart; };
  assert.equal(move(STROKE_AT - 1, 0), false);
  assert.equal(move(-5, 0), true);
  assert.equal(move(100, HEART_EVERY / 2), false);
  assert.equal(move(1, HEART_EVERY), true);
});

test('a tilt after 15 s on a card, and at most one reaction in 20 s', () => {
  assert.equal(TILT_AFTER, 15);
  assert.equal(REACT_EVERY, 20);
  assert.equal(mayReact(-Infinity, 0), true);
  assert.equal(mayReact(10, 29.9), false);
  assert.equal(mayReact(10, 30), true);
});

const NOON = Date.parse('2026-03-20T12:00:00'), today = dayKey(NOON), hoursAgo = h => NOON - h * 3600e3;
const creature = extra => ({ ...toRecord({ s: 0, born: '2026-01-01' }), ...extra });

test('after 6 hours or more away it has been doing something', () => {
  const seen = h => visit(creature({ seen: hoursAgo(h), days: { [today]: { g: 1 } } }), NOON, today, {}, () => 0);
  assert.equal(seen(5.9).doing, null);
  assert.equal(seen(6).doing, DOINGS[0]);
  assert.equal(seen(6).rec.seen, NOON);
  assert.equal(visit(creature(), NOON, today, {}, () => 0).doing, null);           // an old save: nothing yet
  assert.equal(visit(creature({ seen: hoursAgo(9) }), NOON, today, { asleep: true }, () => 0).doing, null);
  assert.equal(visit({ ...toRecord(null), seen: hoursAgo(9) }, NOON, today, {}, () => 0).doing, null);
  for (const d of DOINGS) assert.ok(IDLES[d.move], d.id);
});

test('after 30 goal days it may bring a find: 1 time in 3, once a day at most', () => {
  const rec = creature({ seen: hoursAgo(7), days: { [today]: { g: 1 } } });
  const roll = (fed, r, from = rec) => visit(from, NOON, today, { fed }, () => r);
  assert.equal(roll(FIND_AFTER - 1, 0).found, null);
  assert.equal(roll(FIND_AFTER, .34).found, null);
  const got = roll(FIND_AFTER, .33);
  assert.ok(FINDS[got.found]);
  assert.equal(findOn(got.rec, today), got.found);
  assert.equal(findOn(got.rec, '2026-03-21'), null);
  assert.equal(roll(FIND_AFTER, 0, { ...got.rec, seen: hoursAgo(7) }).found, null);
  assert.equal(roll(FIND_AFTER, 0, { ...rec, seen: hoursAgo(1) }).found, null);
});

test('welcomed back after 3 missed days, once, with nothing reproachful that day', () => {
  const last = d => creature({ days: { [d]: { g: 4 } } });
  assert.equal(missedDays(last('2026-03-17'), today), 2);
  assert.equal(missedDays(last('2026-03-16'), today), 3);
  assert.equal(visit(last('2026-03-17'), NOON, today).welcome, false);
  const back = visit(last('2026-03-16'), NOON, today);
  assert.equal(back.welcome, true);
  assert.equal(back.doing, null);
  assert.equal(visit(back.rec, NOON + 1000, today).welcome, false);
  assert.deepEqual(['sad', 'bag', 'hungry', 'asleep', 'full'].map(m => gentle(m, back.rec, today)), ['hungry', 'hungry', 'hungry', 'asleep', 'full']);
  assert.equal(gentle('sad', back.rec, '2026-03-21'), 'sad');
  // a visit without studying is not a missed day
  assert.equal(missedDays(creature({ seen: hoursAgo(30), days: { '2026-03-01': { g: 4 } } }), today), 0);
  assert.equal(missedDays(creature(), today), 0);
});

test('the new fields are read back and backed up, nonsense is dropped, and a new egg starts without them', () => {
  const rec = { s: 1, born: '2026-01-01', temper: 'owl', seen: NOON, find: { id: 'shell', on: today }, back: today };
  const read = toRecord(rec);
  for (const k of ['temper', 'seen', 'find', 'back']) assert.deepEqual(read[k], rec[k], k);
  const bad = toRecord({ temper: 'toString', seen: 'x', find: { id: 'gold', on: today }, back: 5 });
  for (const k of ['temper', 'seen', 'find', 'back']) assert.equal(bad[k], undefined, k);
  const days = Object.fromEntries(Array.from({ length: 30 }, (_, i) => ['2026-01-' + String(i + 1).padStart(2, '0'), { goal: true }]));
  const gone = retire(toRecord({ ...rec, days }), today);
  assert.equal(gone.temper, undefined);
  assert.equal(gone.find, undefined);
  const file = makeBackup([['vocab-sound-v1', 'true'], ['vocab-pet-v1-ar', JSON.stringify(rec)]], today);
  assert.deepEqual(Object.keys(parseBackup(JSON.stringify(file))).sort(), ['vocab-pet-v1-ar', 'vocab-sound-v1']);
});

test('chirps are short, and every line has its own pitch', () => {
  for (const notes of Object.values(CHIRPS)) for (const [start, length, from, to] of notes) assert.ok(start + length < .5 && from > 0 && to > 0);
  const pitches = ['ar', 'it'].flatMap(l => LINES[l].map((_, s) => pitchOf(l, s)));
  assert.equal(new Set(pitches).size, 10);
});
