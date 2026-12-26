/* The sanctuary section of the menu: retired creatures of both languages wandering together, never hungry, and the way a
   creature gets there. The canvas runs only while the section is open; with reduced motion they stand still. */
import { $ } from '../dom.js';
import { LANGS } from '../state.js';
import { sanctuary } from '../pet.js';
import { dispatch } from '../actions.js';
import { RETIRE_AFTER, IDLES, spriteRow, pickIdle, idlePose, isDark } from '../pet-core.js';
import { drawCreature } from './pet-draw.js';
import { sheetFor, onSheets } from './sheets.js';
import { renderBook } from './book.js';
import { reduced } from '../motion.js';

const SCALE = 2, TOP = 36, ROW = 30, MIN_H = 80;
const canvas = $('sanctuary'), ctx = canvas.getContext('2d');
onSheets(() => { if (sanctuaryOpen()) renderSanctuary(); });

let herd = [], asked = null, frame = 0, last = 0;
const between = (a, b) => a + Math.random() * (b - a);
const nice = key => { const [y, m, d] = key.split('-').map(Number); return new Date(y, m - 1, d).toLocaleDateString('en-AU', { day: 'numeric', month: 'short', year: 'numeric' }); };

export const sanctuaryOpen = () => !$('sanctuaryBody').hidden;
export function setSanctuary(open){
  $('sanctuaryBody').hidden = !open;
  $('sanctuaryBtn').setAttribute('aria-expanded', String(open));
  asked = null;
  cancelAnimationFrame(frame); frame = 0;
  if (open){ renderSanctuary(); if (!reduced()) frame = requestAnimationFrame(loop); }
}

export function renderSanctuary(){
  const { retired, living } = sanctuary(LANGS), n = retired.length;
  canvas.hidden = !n;
  if (n){
    // places spread over a grid, so nobody starts on top of anybody
    const W = Math.round((canvas.clientWidth || 300) / SCALE), across = Math.max(1, Math.floor(W / 34));
    const H = Math.max(MIN_H, TOP + Math.ceil(n / across) * ROW);
    if (canvas.width !== W || canvas.height !== H || herd.length !== n){
      canvas.width = W; canvas.height = H;
      herd = retired.map((c, i) => {
        const x = (i % across + .5) * W / across, y = TOP + Math.floor(i / across) * ROW + (i % 2) * 6;
        return { ...c, x, y, home: { x, y }, tx: x, ty: y, wait: between(1, 5), idle: null, flip: false, walking: false };
      });
    }
    ctx.imageSmoothingEnabled = false;
    canvas.setAttribute('aria-label', 'Creatures in the sanctuary: ' + retired.map(c => c.name).join(', '));
    draw(0);
  }
  $('sanctuaryNote').textContent = n ? '' : 'Nobody here yet. A creature fed on ' + RETIRE_AFTER + ' days can retire here.';
  $('retirees').replaceChildren(...retired.map(c => {
    const li = document.createElement('li');
    for (const text of [c.name, 'retired ' + nice(c.on)]) li.append(Object.assign(document.createElement('span'), { textContent: text }));
    return li;
  }));
  $('retirers').replaceChildren(...living.map(c => {
    const row = document.createElement('div'); row.className = 'retirer';
    const note = Object.assign(document.createElement('p'), { className: 'note', textContent:
      c.name + ' (' + c.language + ') · fed on ' + Math.min(c.fed, RETIRE_AFTER) + ' of ' + RETIRE_AFTER + ' days' });
    row.append(note);
    if (c.fed >= RETIRE_AFTER){
      const b = Object.assign(document.createElement('button'), { type: 'button', className: 'tog', textContent: 'Retire ' + c.name });
      b.addEventListener('click', () => ask(c));
      row.append(b);
    }
    return row;
  }));
  if (asked && !living.some(c => c.lang === asked.lang && c.fed >= RETIRE_AFTER)) asked = null;
  $('retireConfirm').hidden = !asked;
  renderBook();
}
function ask(c){
  asked = c;
  $('retireText').textContent = 'Retire ' + c.name + ' to the sanctuary? It will not come back to the floor. A new ' + c.language + ' egg takes its place.';
  $('retireConfirm').hidden = false;
  $('retireYes').focus();
}
$('sanctuaryBtn').addEventListener('click', () => setSanctuary(!sanctuaryOpen()));
$('retireNo').addEventListener('click', () => { asked = null; $('retireConfirm').hidden = true; });
$('retireYes').addEventListener('click', () => {
  if (!asked) return;
  const { lang } = asked;
  asked = null; $('retireConfirm').hidden = true;
  dispatch({ type: 'retire', lang });
  $('sanctuaryBtn').focus({ preventScroll: true });
});

function move(c, dt){
  if (c.idle){
    c.idle.t += dt;
    if (c.idle.t >= IDLES[c.idle.name].dur){ c.idle = null; c.wait = between(2, 7); }
    return;
  }
  const dx = c.tx - c.x, dy = c.ty - c.y, d = Math.hypot(dx, dy), s = 9 * dt;
  c.walking = d > s;
  if (c.walking){ c.x += dx / d * s; c.y += dy / d * s; c.flip = dx > 0; return; }
  if ((c.wait -= dt) > 0) return;
  if (Math.random() < .4) c.idle = { name: pickIdle(c.lang, c.s, { dark: isDark(new Date().getHours()) }), t: 0 };
  else {
    // never far from its own spot, so a full sanctuary doesn't end up in one heap
    c.tx = Math.max(16, Math.min(canvas.width - 16, c.home.x + between(-22, 22)));
    c.ty = Math.max(TOP, Math.min(canvas.height - 4, c.home.y + between(-9, 9)));
    c.wait = between(2, 7);
  }
}
function draw(t){
  if (!herd.length || canvas.hidden || !sheetFor(false).complete || !sheetFor(true).complete) return;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  for (const c of [...herd].sort((a, b) => a.y - b.y)){
    const pose = c.idle && idlePose(c.idle.name, c.idle.t / IDLES[c.idle.name].dur);
    // the moves that travel do so towards the middle, and these creatures end up where they began
    const dir = c.x < canvas.width / 2 ? 1 : -1;
    if (pose && IDLES[c.idle.name].travel) pose.lean *= dir;
    const still = reduced(), step = c.walking && !still ? Math.floor(t * 6) % 2 : 0;
    drawCreature(ctx, sheetFor(c.rare), { x: pose ? Math.max(12, Math.min(canvas.width - 12, c.x + dir * pose.x)) : c.x, y: c.y,
      lang: c.lang, species: c.s, form: c.f, row: spriteRow(c.lang, c.s, c.f),
      frame: pose ? pose.frame : still ? 0 : step || Math.floor(t * 2 + c.x) % 2, lift: pose ? pose.lift : step, flip: c.flip, pose });
  }
}
function loop(ms){
  frame = requestAnimationFrame(loop);
  const t = ms / 1000;
  if (t - last < 1 / 30) return;
  const dt = Math.min(.05, t - last); last = t;
  for (const c of herd) move(c, dt);
  draw(t);
}
