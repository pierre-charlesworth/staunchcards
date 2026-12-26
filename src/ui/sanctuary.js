/* The sanctuary section of the menu: retired creatures of both languages wandering together, never hungry, and the way a
   creature gets there. The canvas runs only while the section is open; with reduced motion they stand still. */
import { $ } from '../dom.js';
import { LANGS } from '../state.js';
import { sanctuary } from '../pet.js';
import { dispatch } from '../actions.js';
import { RETIRE_AFTER, IDLES, pickIdle, idlePose, isDark } from '../pet-core.js';
import { drawCreature, sizeOf, lowest, onArt } from './pet-draw.js';
import { frameFor, stepGait } from '../pet-sheets.js';
import { renderBook } from './book.js';
import { reduced, onReduced, ticker } from '../motion.js';

const SCALE = 2, TOP = 50, ROW = 38, MIN_H = 96;
const canvas = $('sanctuary'), ctx = canvas.getContext('2d');
onArt(() => draw());

let herd = [], asked = null, clock = 0, seen = false;
const loop = ticker((t, dt) => { clock = t; for (const c of herd) move(c, dt); draw(); });
/* It runs only while the canvas is on screen: not with the section or the menu shut, nor scrolled out of view. */
const run = () => { if (seen && !reduced()) loop.start(); else loop.stop(); };
new IntersectionObserver(([e]) => { seen = e.isIntersecting; run(); }).observe(canvas);
onReduced(() => { for (const c of herd){ c.idle = null; c.walking = false; } run(); draw(); });
const between = (a, b) => a + Math.random() * (b - a);
const nice = key => { const [y, m, d] = key.split('-').map(Number); return new Date(y, m - 1, d).toLocaleDateString('en-AU', { day: 'numeric', month: 'short', year: 'numeric' }); };

export const sanctuaryOpen = () => !$('sanctuaryBody').hidden;
export function setSanctuary(open){
  $('sanctuaryBody').hidden = !open;
  $('sanctuaryBtn').setAttribute('aria-expanded', String(open));
  asked = null;
  if (open) renderSanctuary();
}

export function renderSanctuary(){
  const { retired, living } = sanctuary(LANGS), n = retired.length;
  canvas.hidden = !n;
  if (n){
    // places spread over a grid, so nobody starts on top of anybody
    const W = Math.round((canvas.clientWidth || 300) / SCALE), across = Math.max(1, Math.floor(W / 44));
    const H = Math.max(MIN_H, TOP + Math.ceil(n / across) * ROW);
    if (canvas.width !== W || canvas.height !== H || herd.length !== n){
      canvas.width = W; canvas.height = H;
      herd = retired.map((c, i) => {
        const x = (i % across + .5) * W / across, y = TOP + Math.floor(i / across) * ROW + (i % 2) * 6;
        return { ...c, x, y, home: { x, y }, tx: x, ty: y, wait: between(1, 5), idle: null, flip: false, walking: false, gait: 0 };
      });
    }
    ctx.imageSmoothingEnabled = false;
    canvas.setAttribute('aria-label', 'Creatures in the sanctuary: ' + retired.map(c => c.name).join(', '));
    draw();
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

const sizeFor = c => sizeOf(c.lang, c.s, c.f, c.rare);
const within = (c, x) => { const edge = Math.max(12, sizeFor(c).half); return Math.max(edge, Math.min(canvas.width - edge, x)); };
const footing = (c, y) => Math.max(TOP, Math.min(lowest(canvas.height, sizeFor(c)), y));
/* The moves that travel do so towards the middle. */
const way = c => c.x < canvas.width / 2 ? 1 : -1;
function move(c, dt){
  c.x = within(c, c.x); c.y = footing(c, c.y);
  if (c.idle){
    c.idle.t += dt;
    if (c.idle.t >= IDLES[c.idle.name].dur){
      c.x = c.tx = within(c, c.x + way(c) * idlePose(c.idle.name, 1).x);        // it stays where the move left it, and walks home later
      c.idle = null; c.wait = between(2, 7);
    }
    return;
  }
  const dx = c.tx - c.x, dy = c.ty - c.y, d = Math.hypot(dx, dy), s = 9 * dt;
  if (!c.walking) c.gait = 0;
  c.walking = d > s;
  if (c.walking){ c.gait = stepGait(c.gait, { lang: c.lang, species: c.s, form: c.f }, s, dt); c.x += dx / d * s; c.y += dy / d * s; c.flip = dx > 0; return; }
  if ((c.wait -= dt) > 0) return;
  if (Math.random() < .4) c.idle = { name: pickIdle(c.lang, c.s, { dark: isDark(new Date().getHours()) }), t: 0 };
  else {
    // never far from its own spot, so a full sanctuary doesn't end up in one heap
    c.tx = within(c, c.home.x + between(-22, 22));
    c.ty = footing(c, c.home.y + between(-9, 9));
    c.wait = between(2, 7);
  }
}
function draw(){
  if (!herd.length || canvas.hidden) return;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  const still = reduced();
  // each a little out of step with the rest
  for (const c of [...herd].sort((a, b) => a.y - b.y)){
    const p = c.idle ? c.idle.t / IDLES[c.idle.name].dur : 0, pose = c.idle && idlePose(c.idle.name, p);
    const dir = way(c);
    const show = frameFor({ lang: c.lang, species: c.s }, { t: still ? 0 : clock + c.home.x / 17, still, gait: c.gait, walking: c.walking, right: c.flip, pose,
      idle: pose && { move: c.idle.name, p, dir, travel: IDLES[c.idle.name].travel } });
    drawCreature(ctx, { x: within(c, c.x + dir * show.x), y: footing(c, c.y),
      lang: c.lang, species: c.s, form: c.f, rare: c.rare, show, glow: pose?.glow });
  }
}
