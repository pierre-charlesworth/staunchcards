/* Page used only at build time: renders every clip of one model into a sprite sheet, one clip per row. */
import { makeModel, pose } from './models.js';
import { clipsFor } from '../../src/pet-sheets.js';
import { makeRenderer, CELL } from './render.js';

const view = makeRenderer();
window.bake = (id, rare) => {
  const model = makeModel(id, rare), CLIPS = clipsFor(model), names = Object.keys(CLIPS);
  const out = document.createElement('canvas');
  out.width = CELL * Math.max(...names.map(n => CLIPS[n].frames)); out.height = CELL * names.length;
  const ctx = out.getContext('2d');
  names.forEach((name, row) => {
    for (let f = 0; f < CLIPS[name].frames; f++){
      pose(model, name, f / CLIPS[name].frames);
      ctx.drawImage(view.draw(model), f * CELL, row * CELL);
    }
  });
  return out.toDataURL('image/png');
};
