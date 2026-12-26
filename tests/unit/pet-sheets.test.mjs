import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CELL, clipsFor, artId, frameFor } from '../../src/pet-sheets.js';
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
