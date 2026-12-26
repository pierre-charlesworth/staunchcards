/* The review page: every creature as the app's own 2D code draws it, above its baked sheet. */
import { drawCreature } from '../../src/ui/pet-draw.js';
import { LINES, spriteRow, idlePose } from '../../src/pet-core.js';
import { FORMS } from './models.js';
import { CLIPS, clipsFor } from './clips.js';
import { CELL, FEET } from './render.js';

const $ = id => document.getElementById(id);
const load = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
const H = 52, GROUND = 44, W = 180;              // the app's floor, in canvas pixels, shown at about 2x
const homeX = i => [24, 68, 136][i];             // more room for the grown forms

let action = 'idle', sprites;
const sheets = {}, rows = [];

function draw2d(ctx, f, x, t, clip){
  const walking = clip.startsWith('walk');
  let p = null, frame = t % 3.7 < .15 ? 2 : Math.floor(t * (walking ? 6 : 2)) % 2;
  const squash = 1 + Math.sin(t * 2) * .03;
  let lift = walking && Math.floor(t * 6) % 2 ? 1 : 0;
  if (clip === 'sleep') p = idlePose('nap', t / 6 % 1);
  if (clip === 'turn'){
    const c = Math.cos(t / CLIPS.turn.dur * Math.PI * 2);
    p = { ...idlePose('look', 0), sx: (c < 0 ? -1 : 1) * Math.max(.15, Math.abs(c)) };
  }
  if (p){ frame = p.frame; lift = p.lift; }
  drawCreature(ctx, sprites, { x, y: GROUND, lang: f.lang, species: f.species, form: f.form,
    row: spriteRow(f.lang, f.species, f.form), frame, squash, lift, pose: p });
}
const SHADOW = [7, 11, 18];
function drawSheet(ctx, f, x, t, clip){
  const clips = clipsFor(f), row = Object.keys(clips).indexOf(clip), n = clips[clip].frames, col = Math.floor(t / clips[clip].dur * n) % n;
  ctx.fillStyle = 'rgba(0,0,0,.16)'; ctx.beginPath(); ctx.ellipse(x, GROUND, SHADOW[f.form], 2.5, 0, 0, 7); ctx.fill();
  ctx.drawImage(sheets[f.id], col * CELL, row * CELL, CELL, CELL, Math.round(x - CELL / 2), GROUND + 2 - (CELL - FEET), CELL, CELL);
}

function draw(t){
  const clip = action === 'walk' ? (t % 4 < 2 ? 'walkR' : 'walkL') : action;
  for (const row of rows){
    if (!row.seen) continue;
    for (const [canvas, paint] of [[row.old, draw2d], [row.new, drawSheet]]){
      const ctx = canvas.getContext('2d');
      ctx.imageSmoothingEnabled = false; ctx.clearRect(0, 0, W, H);
      row.forms.forEach((f, i) => paint(ctx, f, homeX(i), t, clip));
    }
  }
}

function build(){
  const seen = new IntersectionObserver(list => { for (const e of list) rows.find(r => r.box === e.target).seen = e.isIntersecting; });
  for (const lang of ['ar', 'it']) LINES[lang].forEach((line, species) => {
    const forms = FORMS.filter(f => f.lang === lang && f.species === species);
    const box = document.createElement('section');
    const floor = label => '<p class="tag">' + label + '</p><div class="floor"><canvas width="' + W + '" height="' + H + '" role="img" aria-label="' + line.names.join(', ') + ', ' + label + '"></canvas></div>';
    box.innerHTML = '<h2>' + line.names[0] + ' · ' + (lang === 'ar' ? 'Arabic' : 'Italian') + '</h2>' + floor('Now') + floor('New') +
      '<div class="names">' + line.names.map(n => '<span>' + n + '</span>').join('') + '</div>';
    $('lines').append(box);
    const [old, fresh] = box.querySelectorAll('canvas');
    rows.push({ box, old, new: fresh, forms, seen: true });
    seen.observe(box);
  });
}

async function start(){
  const data = window.ASSETS;
  sprites = await load(data.sprites);
  await Promise.all(FORMS.map(async f => { sheets[f.id] = await load(data.sheets[f.id]); }));
  build();
  $('actions').onclick = e => {
    if (!e.target.value) return;
    action = e.target.value;
    for (const b of $('actions').children) b.setAttribute('aria-pressed', String(b.value === action));
  };
  $('dark').onchange = e => { document.documentElement.dataset.theme = e.target.checked ? 'dark' : 'light'; };
  $('dark').checked = document.documentElement.dataset.theme === 'dark' || (!document.documentElement.dataset.theme && matchMedia('(prefers-color-scheme: dark)').matches);
  $('status').textContent = '';
  if (matchMedia('(prefers-reduced-motion: reduce)').matches){
    // nothing moves: one still of each action, redrawn when something is chosen
    $('actions').addEventListener('click', () => draw(1));
    draw(1);
  } else {
    const frame = now => { draw(now / 1000); requestAnimationFrame(frame); };
    requestAnimationFrame(frame);
  }
  window.ready = true;
}
start().catch(e => { $('status').textContent = 'Could not start: ' + e.message; });
