import test from 'node:test';
import assert from 'node:assert/strict';
import { founderGenes, giveGenes } from '../../src/genes.js';
import { toRecord, retire, RETIRE_AFTER } from '../../src/pet-core.js';

const first = () => 0, last = () => .999;
const kept = { colour: ['n', 'r'], move: ['chew', 'pounce'], temper: ['owl', 'busy'] };

test('founder genes match the creature as it is', () => {
  assert.deepEqual(founderGenes({ s: 1, temper: 'owl' }, 'ar', last), { colour: ['n', 'n'], move: ['chew', 'chew'], temper: ['owl', 'owl'] });
  assert.deepEqual(founderGenes({ s: 0, temper: 'busy', rare: true }, 'it', first).colour, ['r', 'r']);
  assert.deepEqual(founderGenes({ s: 0, temper: 'busy' }, 'it', first).colour, ['n', 'r']);     // a hidden carrier
});

test('a creature retired without a temperament is given one', () => {
  assert.deepEqual(founderGenes({ s: 2 }, 'ar', first).temper, ['early', 'early']);
});

test('genes are given once, to the floor creature and the retired', () => {
  const rec = toRecord({ s: 0, temper: 'owl', retired: [{ s: 3, f: 2, born: '2026-01-01', on: '2026-03-01' }] });
  const given = giveGenes(rec, 'ar', last);
  assert.deepEqual(given.genes.move, ['heart', 'heart']);
  assert.deepEqual(given.retired[0].genes.move, ['dash', 'dash']);
  assert.equal(giveGenes(given, 'ar', first), given);
});

test('an egg has no genes of its own', () => {
  const rec = toRecord(null);
  assert.equal(giveGenes(rec, 'ar'), rec);
});

test('genes survive a save and load', () => {
  const raw = { s: 1, genes: kept, retired: [{ s: 1, f: 0, born: '2026-01-01', on: '2026-03-01', genes: kept }] };
  const rec = toRecord(JSON.parse(JSON.stringify(toRecord(raw))));
  assert.deepEqual(rec.genes, kept);
  assert.deepEqual(rec.retired[0].genes, kept);
});

test('broken genes are dropped, so they are given again', () => {
  for (const genes of [null, {}, { ...kept, colour: ['r'] }, { ...kept, move: ['chew', 'fly'] }, { ...kept, temper: ['owl', 'toString'] }])
    assert.equal(toRecord({ s: 1, genes }).genes, undefined);
});

test('retiring takes the genes to the sanctuary and leaves the new egg without any', () => {
  const days = Object.fromEntries(Array.from({ length: RETIRE_AFTER }, (_, i) => [`2026-03-${String(i + 1).padStart(2, '0')}`, { goal: true }]));
  const rec = retire(toRecord({ s: 1, born: '2026-03-01', temper: 'owl', genes: kept, days }), '2026-04-01');
  assert.equal(rec.s, null);
  assert.equal(rec.genes, undefined);
  assert.deepEqual(rec.retired[0].genes, kept);
});
