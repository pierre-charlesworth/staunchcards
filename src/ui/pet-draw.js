/* Puts a creature's sprite together for one pose, on a small canvas of its own. A pose that moves one part copies that part
   of the sprite somewhere else; only the owl's head turn has pictures of its own. Where the parts are was read off
   public/pet/sprites.png. */
import { OWL_TURN_ROW } from '../pet-core.js';

export const PAD = 8;       // room above the 32px sprite for a stretched neck

/* By language, line and form, as [x, y, w, h] in the sprite. HEADS: the pieces that move as the head, the first one
   giving the line it turns around. NECKS: where the neck row goes, and which row of which form to copy it from
   ([form, x, y, w]); the baby giraffe has no neck of its own, so it borrows the middle one's. MUZZLES: the jaw. */
const rows = h => [[0, 0, 32, h]];
const HEADS = { it: {
  0: [rows(22), rows(22), rows(20)],                                      // the cat
  1: [[[8, 0, 17, 23]], [[6, 0, 21, 21]], [[5, 0, 23, 20]]],              // the owl: the face only, so the wings stay
  2: [[[0, 0, 32, 21], [0, 21, 17, 2]], [[0, 0, 32, 19], [0, 19, 17, 1]], rows(16)],   // the giraffe
  4: [rows(23), rows(21), rows(19)],                                      // the parrot
} };
const NECKS = { it: { 2: [{ y: 23, from: [1, 10, 21, 8] }, { y: 20, from: [1, 10, 21, 8] }, { y: 16, from: [2, 9, 16, 9] }] } };
const MUZZLES = { ar: { 1: [[6, 16, 9, 7], [4, 13, 9, 7], [2, 10, 10, 8]] } };

const off = document.createElement('canvas');
off.width = 32; off.height = 32 + PAD;
const ctx = off.getContext('2d');

export function composeSprite(sheet, { lang, species, form, frame, row, pose }){
  const sx = 32 * frame, sy = 32 * row;
  const part = (x, y, w, h, toX = x, toY = y) => ctx.drawImage(sheet, sx + x, sy + y, w, h, toX, toY + PAD, w, h);
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, off.width, off.height);
  part(0, 0, 32, 32);
  const head = HEADS[lang]?.[species]?.[form], neck = NECKS[lang]?.[species]?.[form], muzzle = MUZZLES[lang]?.[species]?.[form];
  if (head && pose?.head){
    const { dx, dy, sx: turn } = pose.head, mid = head[0][0] + head[0][2] / 2;
    for (const [x, y, w, h] of head) ctx.clearRect(x, y + PAD, w, h);
    ctx.save();
    ctx.translate(mid + dx, 0); ctx.scale(turn, 1);
    for (const [x, y, w, h] of head) part(x, y, w, h, x - mid, y + dy);
    ctx.restore();
  }
  if (lang === 'it' && species === 1 && pose?.turn > 0 && pose.turn < 1){
    // a head going round: the face slides off one side, the back of the head shows, and it comes on again from the other
    const angle = pose.turn * 2 * Math.PI, near = Math.cos(angle), [[x, y, w, h]] = head, mid = x + w / 2;
    const cell = (column) => [32 * column + x, 32 * (OWL_TURN_ROW + form) + y, w, h];
    ctx.clearRect(x, y + PAD, w, h);
    ctx.drawImage(sheet, ...cell(near < -.5 ? 0 : 2), x, y + PAD, w, h);
    if (near > -.5){
      const wide = Math.max(.35, near);
      ctx.save();
      ctx.globalCompositeOperation = 'source-atop';                 // the face stays on the head
      ctx.drawImage(sheet, ...cell(1), Math.round(mid + Math.sin(angle) * w * .42 - w * wide / 2), y + PAD, Math.round(w * wide), h);
      ctx.restore();
    }
  }
  if (head && neck && pose?.neck){
    const up = pose.neck, [other, x, y, w] = neck.from;
    for (const [hx, hy, hw, hh] of head) ctx.clearRect(hx, hy + PAD, hw, hh);
    ctx.drawImage(sheet, sx + x, 32 * (row - form + other) + y, w, 1, x, neck.y - up + PAD, w, up);      // one row, drawn out
    for (const [hx, hy, hw, hh] of head) part(hx, hy, hw, hh, hx, hy - up);
  }
  if (muzzle && pose?.muzzle){
    const [x, y, w, h] = muzzle;
    part(x, y, w, h, x + pose.muzzle[0], y + pose.muzzle[1]);
  }
  return off;
}

/* A creature standing at (x, y) on a canvas, in a pose or none, with its shadow and any glow. row: in the sheet.
   squash: the breathing height, when there is no pose. flip: the cat faces the other way. */
export function drawCreature(to, sheet, { x, y, lang, species, form, row, frame = 0, squash = 1, lift = 0, flip = false, pose = null }){
  const sy = pose ? pose.sy : squash;
  const w = pose ? 32 : Math.round(32 / sy), h = pose ? 32 * sy : Math.round(32 * sy), tall = h * (32 + PAD) / 32;
  if (pose?.glow){
    const light = to.createRadialGradient(x, y - 10, 3, x, y - 10, 22);
    light.addColorStop(0, 'rgba(255,214,60,' + pose.glow + ')'); light.addColorStop(1, 'rgba(255,214,60,0)');
    to.fillStyle = light; to.fillRect(x - 22, y - 32, 44, 44);
  }
  to.fillStyle = 'rgba(0,0,0,.16)';
  const off = pose ? Math.max(.5, 1 - pose.lift / 20) : 1;            // a smaller shadow the higher it floats
  to.beginPath(); to.ellipse(x, y, 11 * off, 2.5 * off, 0, 0, 7); to.fill();
  to.save();
  to.translate(Math.round(x), Math.round(y + 2 - lift));
  if (pose?.lean) to.transform(1, 0, pose.lean, 1, 0, 0);             // feet stay put
  if (flip && species === 0 && lang === 'it') to.scale(-1, 1);        // only the cat has a side
  if (pose) to.scale(pose.sx, 1);
  to.drawImage(composeSprite(sheet, { lang, species, form, frame, row, pose }), -w / 2, -tall, w, tall);
  to.restore();
}
