/* Draws an egg or a creature on a canvas. Eggs come from public/pet/eggs.png; each creature has a sheet of its own,
   loaded the first time it is wanted. */
import { CELL, FEET, CLIPS, artId, clipsFor } from '../pet-sheets.js';

const sheets = new Map(), waiting = new Set();
/* fn runs whenever another sheet has arrived. */
export const onArt = fn => waiting.add(fn);

export function art(lang, species, form, rare){
  const id = artId(lang, species, form, rare);
  let sheet = sheets.get(id);
  if (!sheet){
    sheet = new Image();
    sheet.onload = () => waiting.forEach(fn => fn());
    sheet.src = import.meta.env.BASE_URL + 'pet/forms/' + id + '.png';
    sheets.set(id, sheet);
  }
  return sheet.complete && sheet.naturalWidth ? sheet : null;
}

/* How tall a creature stands, and how far it reaches to one side, read off its first frame. under: how many pixels below
   its feet its lowest pose goes (lying down, or a long tail), so that it can be kept clear of the bottom edge. */
const sizes = new Map(), UNKNOWN = { tall: 32, half: 16, under: 2 };
export function sizeOf(lang, species, form, rare){
  const id = artId(lang, species, form, rare), sheet = art(lang, species, form, rare);
  if (sizes.has(id)) return sizes.get(id);
  if (!sheet) return UNKNOWN;
  const c = document.createElement('canvas'); c.width = c.height = CELL;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(sheet, 0, 0);
  const data = ctx.getImageData(0, 0, CELL, CELL).data;
  let top = CELL, half = 0;
  for (let y = 0; y < CELL; y++) for (let x = 0; x < CELL; x++){
    if (!data[4 * (y * CELL + x) + 3]) continue;
    top = Math.min(top, y); half = Math.max(half, CELL / 2 - x, x + 1 - CELL / 2);
  }
  const wide = c.width = sheet.naturalWidth;             // every clip's rows below the feet, one clip under another
  Object.keys(CLIPS).forEach((_, row) => ctx.drawImage(sheet, 0, CELL * (row + 1) - FEET, wide, FEET, 0, row * FEET, wide, FEET));
  const low = ctx.getImageData(0, 0, wide, CELL).data;
  let under = 0;
  for (let y = 0; y < FEET * Object.keys(CLIPS).length; y++) for (let x = 0; x < wide; x++)
    if (low[4 * (y * wide + x) + 3]) under = Math.max(under, y % FEET + 1);
  const size = { tall: CELL - FEET - top, half, under };
  sizes.set(id, size);
  return size;
}

/* The furthest down a creature may stand on a floor h pixels high with all its poses in view. */
export const lowest = (h, { under }) => h - 2 - under;

function shadow(to, x, y, wide, lift){
  const off = Math.max(.5, 1 - lift / 20);            // a smaller shadow the higher it floats
  to.fillStyle = 'rgba(0,0,0,.16)';
  to.beginPath(); to.ellipse(Math.round(x), Math.round(y), wide * off, 2.5 * off, 0, 0, 7); to.fill();
}

export function drawEgg(to, sheet, { x, y, row, frame = 0, squash = 1, lift = 0 }){
  const w = Math.round(32 / squash), h = Math.round(32 * squash);
  shadow(to, x, y, 11, 0);
  to.drawImage(sheet, 32 * frame, 32 * row, 32, 32, Math.round(x) - w / 2, Math.round(y + 2 - lift) - h, w, h);
}

const WIDE = [7, 11, 18];       // the shadow, by form
/* A creature standing at (x, y). show: a frame from frameFor(). glow: 0 to 1. Draws nothing until its sheet is in. */
export function drawCreature(to, { x, y, lang, species, form, rare, show, lift = show.lift, glow = 0 }){
  const sheet = art(lang, species, form, rare);
  if (!sheet) return false;
  const { tall } = sizeOf(lang, species, form, rare);
  // never off the top: a tall one lifts and stretches less
  const sy = Math.min(show.sy, Math.max(1, (y + 2) / tall));
  lift = Math.max(0, Math.min(lift, y + 2 - tall * sy));
  if (glow){
    const mid = y - tall / 2, r = Math.max(22, tall * .8);
    const light = to.createRadialGradient(x, mid, 3, x, mid, r);
    light.addColorStop(0, 'rgba(255,214,60,' + glow + ')'); light.addColorStop(1, 'rgba(255,214,60,0)');
    to.fillStyle = light; to.fillRect(x - r, mid - r, 2 * r, 2 * r);
  }
  shadow(to, x, y, WIDE[form], lift);
  const row = Object.keys(clipsFor({ lang, species })).indexOf(show.clip);
  to.save();
  to.translate(Math.round(x), Math.round(y + 2 - lift));
  if (show.lean) to.transform(1, 0, show.lean, 1, 0, 0);             // feet stay put
  to.scale(show.sx, sy);
  to.drawImage(sheet, CELL * show.col, CELL * row, CELL, CELL, -CELL / 2, FEET - CELL, CELL, CELL);
  to.restore();
  return true;
}
