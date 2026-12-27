import test from 'node:test';
import assert from 'node:assert/strict';
import { captionFor, clipNow, playing } from '../../src/floor-core.js';
import { LINES } from '../../src/pet-core.js';

const line = LINES.ar[0];
const state = { form: 0, mood: 'full', nick: '', woken: 0, done: 3, goal: 10, answered: 12, hatchAt: 10, later: false, ate: 0, familiar: 4, known: 0, temper: 'owl' };
const say = (s = {}, o = {}) => captionFor({ ...state, ...s }, { line, language: 'Arabic', ...o });

test('the caption: a tap, then hatching, then what it is up to, then how it feels', () => {
  assert.equal(say({}, { told: 'hello', hatching: true }), 'hello');
  assert.equal(say({}, { hatching: true }), 'Hatching…');
  assert.equal(say(), line.names[0]);
  assert.equal(say({ mood: 'hungry' }), line.names[0] + ' is hungry · 3/10 Arabic cards today');
  assert.equal(say({ mood: 'asleep', woken: 1 }), line.names[0] + ' is asleep · 1 more Arabic goal day to wake it');
  assert.equal(say({}, { curled: true }), line.names[0] + ' is curled up for the night');
  assert.equal(say({}, { story: 'While you were away' }), 'While you were away');
  assert.equal(captionFor(state, { language: 'Arabic' }), 'Egg · 10 of 10 words answered to hatch');
});

test('one clip at a time: turned away, then curled, then a reaction, then groggy when nothing else is going on', () => {
  assert.equal(clipNow({ act: 'back', curled: true }), 'back');
  assert.equal(clipNow({ act: 'tilt', curled: true }), 'curl');
  assert.equal(clipNow({ act: 'scratch', groggy: true }), 'scratch');
  assert.equal(clipNow({ groggy: true }), 'groggy');
  assert.equal(clipNow({ groggy: true, busy: true }), '');
  assert.equal(clipNow({ act: 'tap', groggy: true }), '');
});

test('an item ends play where it began', () => {
  for (const id of ['marbles', 'ball', 'skateboard']) assert.equal(Math.abs(playing(id, 1).dx), 0);
  assert.deepEqual(playing('lamp', .5), {});
});
