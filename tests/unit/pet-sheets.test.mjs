import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CELL, clipsFor, artId, frameFor, stepGait, STRIDE, STILL_AT } from '../../src/pet-sheets.js';
import { LINES, IDLES, idlePose, stillPose } from '../../src/pet-core.js';

const every = ['ar', 'it'].flatMap(lang => LINES[lang].flatMap((_, species) => [0, 1, 2].map(form => ({ lang, species, form }))));

test('every form has a sheet of the size its clips need', () => {
  for (const c of every) for (const rare of [false, true]){
    const png = readFileSync(new URL('../../public/pet/forms/' + artId(c.lang, c.species, c.form, rare) + '.png', import.meta.url));
    const clips = Object.values(clipsFor(c));
    assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [CELL * Math.max(...clips.map(k => k.frames)), CELL * clips.length], artId(c.lang, c.species, c.form, rare));
  }
});

test('every move, moving or still, shows frames that are in the sheet', () => {
  for (const creature of every) for (const move of Object.keys(IDLES)) for (let i = 0; i <= 100; i++) for (const still of [false, true]){
    const p = i / 100, pose = still ? stillPose(move) : idlePose(move, p);
    const got = frameFor(creature, { t: i / 7, pose, still, idle: { move, p, dir: -1, travel: !!IDLES[move].travel } });
    const clip = clipsFor(creature)[got.clip];
    assert.ok(Number.isInteger(got.col) && got.col >= 0 && got.col < clip.frames, move + ' ' + got.clip + ' ' + got.col);
    assert.ok([got.sx, got.sy, got.lean, got.x, got.lift].every(Number.isFinite), move);
  }
});

test('it walks the way it is going, and with reduced motion holds one frame', () => {
  const c = { lang: 'it', species: 0 };
  assert.equal(frameFor(c, { walking: true, right: true }).clip, 'walkR');
  assert.equal(frameFor(c, { walking: true }).clip, 'walkL');
  assert.deepEqual([0, 1.3, 2.9].map(t => frameFor(c, { t, still: true, walking: true }).col), [0, 0, 0]);
  assert.equal(frameFor(c, { eyes: 'asleep' }).clip, 'sleep');
});

test('every act has a clip in every sheet, and holds one telling frame with reduced motion', () => {
  for (const creature of every) for (const act of Object.keys(STILL_AT)) for (const t of [0, .7, 9.4]){
    const clip = clipsFor(creature)[act];
    for (const still of [false, true]){
      const got = frameFor(creature, { t, still, act, walking: true });
      assert.equal(got.clip, act);
      assert.ok(Number.isInteger(got.col) && got.col >= 0 && got.col < clip.frames);
    }
    assert.equal(frameFor(creature, { t, still: true, act }).col, Math.floor(STILL_AT[act] * clip.frames));
  }
});

test('walking goes by the ground covered, within reason, and flying by the clock', () => {
  const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, a + ' ' + b);
  for (const form of [0, 1, 2]) near(stepGait(1, { lang: 'it', species: 2, form }, STRIDE[form], 1), 2);
  const c = { lang: 'it', species: 2, form: 0 };
  near(stepGait(0, c, .1, 1), .6);                                 // never stuck
  near(stepGait(0, c, 500, 1), 2.5);                               // nor a blur
  for (const moved of [1, 40]) near(stepGait(0, { lang: 'ar', species: 0, form: 2 }, moved, .8), 1);
});

test('a bee keeps its wings going with its eyes shut, and its clips beat them at a like rate', () => {
  const bee = { lang: 'ar', species: 0 }, cols = [0, 1 / 16, 2 / 16].map(t => frameFor(bee, { t, eyes: 'shut' }).col);
  assert.deepEqual(cols, [29, 30, 29]);
  assert.equal(frameFor({ lang: 'it', species: 0 }, { t: 1.7, eyes: 'shut' }).col, 15);
  const clips = clipsFor(bee);
  for (const name of ['idle', 'walkR', 'walkL', 'turn', 'tilt', 'scratch', 'back'])
    assert.ok(clips[name].frames / clips[name].dur >= 13, name);
});
