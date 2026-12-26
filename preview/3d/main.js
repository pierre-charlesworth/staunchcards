/* The comparison page: (a) the app's own 2D drawing code, (b) the models rendered live, (c) the baked sheets. */
import { drawCreature } from '../../src/ui/pet-draw.js';
import { spriteRow, idlePose } from '../../src/pet-core.js';
import { FORMS, CLIPS, makeModel, pose } from './models.js';
import { makeRenderer, CELL, FEET } from './render.js';

const $ = id => document.getElementById(id);
const load = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });

const H = 52, GROUND = 44;               // the app's floor, in canvas pixels, shown at 2x
let action = 'idle', close = 'badr', stepped = true, W = 195, view, models, sprites, sheets = {};

/* Where the parade is and which way it is heading. */
function place(t){
  if (action !== 'walk') return { dx: 0, clip: action, t };
  const room = Math.max(10, (W - 4 * 40) / 2 + 6), span = 4 * room / 14;     // 14 px/s, the app's walking speed
  const u = (t % span) / span, tri = u < .5 ? 4 * u - 1 : 3 - 4 * u;
  return { dx: tri * room, clip: u < .5 ? 'walkR' : 'walkL', t };
}
const homeX = i => W / 2 + (i - 1.5) * 42;
const phase = (clip, t) => {
  const c = CLIPS[clip];
  return stepped ? Math.floor(t / c.dur * c.frames) % c.frames / c.frames : t / c.dur % 1;
};

/* (a): what the app does today. It has no turning round, so that shows the mirror squash its tail-chase uses. */
function draw2d(ctx, f, x, t, clip){
  const walking = clip === 'walkR' || clip === 'walkL';
  let p = null, frame = t % 3.7 < .15 ? 2 : Math.floor(t * (walking ? 6 : 2)) % 2;
  let squash = 1 + Math.sin(t * 2) * .03, lift = walking && Math.floor(t * 6) % 2 ? 1 : 0;
  if (clip === 'sleep') p = idlePose('nap', t / 6 % 1);
  if (clip === 'turn'){
    const c = Math.cos(t / CLIPS.turn.dur * Math.PI * 2);
    p = { ...idlePose('look', 0), sx: (c < 0 ? -1 : 1) * Math.max(.15, Math.abs(c)) };
  }
  if (p){ frame = p.frame; lift = p.lift; }
  drawCreature(ctx, sprites, { x, y: GROUND, lang: 'ar', species: f.species, form: f.form,
    row: spriteRow('ar', f.species, f.form), frame, squash, lift, pose: p });
}
const shadow = (ctx, x) => { ctx.fillStyle = 'rgba(0,0,0,.16)'; ctx.beginPath(); ctx.ellipse(x, GROUND, 11, 2.5, 0, 0, 7); ctx.fill(); };
const blit3d = (ctx, f, x, clip, t) => {
  const m = models[f.id];
  pose(m, clip, phase(clip, t));
  ctx.drawImage(view.draw(m), Math.round(x - CELL / 2), GROUND + 2 - (CELL - FEET));
};
const blitSheet = (ctx, f, x, clip, t) => {
  const row = Object.keys(CLIPS).indexOf(clip), n = CLIPS[clip].frames, col = Math.floor(t / CLIPS[clip].dur * n) % n;
  ctx.drawImage(sheets[f.id], col * CELL, row * CELL, CELL, CELL, Math.round(x - CELL / 2), GROUND + 2 - (CELL - FEET), CELL, CELL);
};
const DRAW = {
  a: (ctx, f, x, clip, t) => draw2d(ctx, f, x, t, clip),
  b: (ctx, f, x, clip, t) => { shadow(ctx, x); blit3d(ctx, f, x, clip, t); },
  c: (ctx, f, x, clip, t) => { shadow(ctx, x); blitSheet(ctx, f, x, clip, t); },
};

/* The app's little z's while asleep. */
function zed(ctx, x, t){
  const up = t % 1.5 / 1.5;
  ctx.fillStyle = '#5060a8'; ctx.globalAlpha = 1 - up;
  ['kkkk', '..k.', '.k..', 'kkkk'].forEach((row, j) => [...row].forEach((c, i) => {
    if (c === 'k') ctx.fillRect(Math.round(x + 9 + up * 4) + i, Math.round(GROUND - 26 - up * 10) + j, 1, 1);
  }));
  ctx.globalAlpha = 1;
}

function drawFloor(which, t){
  const canvas = $('floor-' + which), ctx = canvas.getContext('2d'), at = place(t);
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, W, H);
  FORMS.forEach((f, i) => {
    const x = Math.round(homeX(i) + at.dx);
    DRAW[which](ctx, f, x, at.clip, t);
    if (action === 'sleep') zed(ctx, x, t + i * .4);
  });
}
function drawClose(which, t){
  const canvas = $('close-' + which), ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, CELL, CELL);
  ctx.save(); ctx.translate(0, (CELL - FEET + 2) - GROUND);
  DRAW[which](ctx, FORMS.find(f => f.id === close), CELL / 2, action === 'walk' ? (t % 4 < 2 ? 'walkR' : 'walkL') : action, t);
  ctx.restore();
}

function resize(){
  W = Math.round(($('floor-a').clientWidth || 390) / 2);
  for (const k of 'abc'){ const c = $('floor-' + k); c.width = W; c.height = H; }
}

/* ---- measuring --------------------------------------------------------------------------------------------------- */
let frames = 0, since = performance.now();
const spent = { a: 0, b: 0, c: 0 };
function frame(now){
  const t = now / 1000;
  if (!busy){
    for (const k of 'abc'){
      const from = performance.now(); drawFloor(k, t); drawClose(k, t); spent[k] += performance.now() - from;
    }
    frames++;
    if (now - since > 1000){
      $('fps').textContent = Math.round(frames * 1000 / (now - since)) + ' frames a second';
      frames = 0; since = now;
    }
  }
  requestAnimationFrame(frame);
}

/* Draws each version's floor many times flat out. Reading a pixel back makes the phone finish the drawing first. */
let busy = false;
async function benchmark(){
  busy = true;
  const out = $('result'), names = { a: '(a) 2D now', b: '(b) 3D live', c: '(c) sheets' }, lines = [], N = 300;
  const keep = action; action = 'walk';
  for (const k of 'abc'){
    out.textContent = 'Measuring ' + names[k] + '…';
    await new Promise(r => setTimeout(r, 60));
    const probe = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
    probe.canvas.width = probe.canvas.height = 1;
    const run = () => { probe.drawImage($('floor-' + k), 100, 30, 1, 1, 0, 0, 1, 1); probe.getImageData(0, 0, 1, 1); };
    for (let i = 0; i < 20; i++) drawFloor(k, i / 60);
    run();
    const from = performance.now();
    for (let i = 0; i < N; i++){ drawFloor(k, i / 60); if (i % 10 === 9) run(); }
    const ms = (performance.now() - from) / N;
    lines.push(names[k].padEnd(14) + ms.toFixed(2).padStart(6) + ' ms a frame  ' + (ms / 16.7 * 100).toFixed(0).padStart(3) + '% of a 60 fps frame');
  }
  action = keep; busy = false;
  const gl = view.renderer.getContext(), info = gl.getExtension('WEBGL_debug_renderer_info');
  lines.push('', 'Four creatures on the floor. 3D set-up: ' + setup.toFixed(0) + ' ms', 'GPU: ' + gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER), navigator.userAgent);
  out.textContent = lines.join('\n');
  $('copy').hidden = false;
}

let setup = 0;
async function start(){
  const data = window.ASSETS;
  sprites = await load(data.sprites);
  for (const f of FORMS) sheets[f.id] = await load(data.sheets[f.id]);
  const from = performance.now();
  view = makeRenderer();
  models = Object.fromEntries(FORMS.map(f => [f.id, makeModel(f.id)]));
  for (const f of FORMS){ pose(models[f.id], 'idle', 0); view.draw(models[f.id]); }
  view.renderer.getContext().finish();
  setup = performance.now() - from;
  resize();
  window.addEventListener('resize', resize);
  const press = (group, value) => { for (const b of $(group).children) b.setAttribute('aria-pressed', String(b.value === value)); };
  $('actions').onclick = e => { if (e.target.value){ action = e.target.value; press('actions', action); } };
  $('who').onclick = e => { if (e.target.value){ close = e.target.value; press('who', close); } };
  $('smooth').onchange = e => { stepped = !e.target.checked; };
  $('dark').onchange = e => { document.documentElement.dataset.theme = e.target.checked ? 'dark' : 'light'; };
  $('dark').checked = document.documentElement.dataset.theme === 'dark' || (!document.documentElement.dataset.theme && matchMedia('(prefers-color-scheme: dark)').matches);
  $('run').onclick = benchmark;
  $('copy').onclick = () => navigator.clipboard.writeText($('result').textContent).then(() => { $('copy').textContent = 'Copied'; }, () => { $('copy').textContent = 'Select the text to copy'; });
  if (matchMedia('(prefers-reduced-motion: reduce)').matches){
    // nothing moves: one still of each action, redrawn when something is chosen
    const still = () => { for (const k of 'abc'){ drawFloor(k, 1); drawClose(k, 1); } };
    for (const id of ['actions', 'who']) $(id).addEventListener('click', still);
    still();
  } else requestAnimationFrame(frame);
  window.ready = true;
}
start().catch(e => { $('fps').textContent = 'Could not start: ' + e.message; });
