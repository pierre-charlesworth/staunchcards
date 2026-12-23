import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LINES, HATCH_AT, familiarCount, cracks, spriteRow, toRecord, feed, hatch } from '../../src/pet-core.js';
import { makeBackup, parseBackup } from '../../src/srs-core.js';

test('five lines of three forms in each language, on their own sprite rows', () => {
  const rows = new Set();
  for (const lang of ['ar', 'it']){
    assert.equal(LINES[lang].length, 5);
    LINES[lang].forEach((line, s) => { assert.equal(line.names.length, 3); for (let f = 0; f < 3; f++) rows.add(spriteRow(lang, s, f)); });
  }
  assert.equal(rows.size, 30);
  assert.equal(Math.min(...rows), 3);
  assert.equal(Math.max(...rows), 32);
});

test('only Familiar and Known words count towards hatching, and the egg cracks on the way', () => {
  const srs = { a: { b: 1 }, b: { b: 2 }, c: { b: 3 }, d: { b: 5 } };
  assert.equal(familiarCount(srs, ['a', 'b', 'c', 'd', 'e']), 2);
  assert.deepEqual([0, 3, 7].map(n => spriteRow('ar', null, 0, n)), [0, 1, 2]);
  assert.equal(cracks(2), 0);
});

test('a word drops food once a day', () => {
  let r = feed(toRecord(null), 'a', '2026-01-01');
  assert.equal(r.drop, true);
  assert.equal(feed(r.rec, 'a', '2026-01-01').drop, false);
  assert.equal(feed(r.rec, 'b', '2026-01-01').drop, true);
  assert.equal(feed(r.rec, 'a', '2026-01-02').drop, true);
});

test('hatches at the threshold, once, and stays hatched', () => {
  const egg = toRecord(null);
  assert.equal(hatch(egg, HATCH_AT - 1).s, null);
  const born = hatch(egg, HATCH_AT, () => .5);
  assert.equal(born.s, 2);
  assert.equal(hatch(born, 0).s, 2);
  assert.equal(hatch(born, 99, () => .9).s, 2);
});

test('a broken record becomes a fresh egg', () => {
  for (const raw of [null, [], 'x', { s: 9 }, { s: '1', fed: 3 }]) assert.deepEqual(toRecord(raw), { s: null, day: '', fed: [] });
});

test('the pet goes into a progress backup and comes back', () => {
  const file = makeBackup([['vocab-pet-v1-ar', JSON.stringify({ s: 1, day: '', fed: [] })]], '2026-01-01');
  assert.deepEqual(Object.keys(parseBackup(JSON.stringify(file))), ['vocab-pet-v1-ar']);
});
