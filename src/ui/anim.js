import { $ } from '../dom.js';
import { S, WORDS } from '../state.js';
import { DUR, EASE, reduced, gesture, buzz } from '../motion.js';

/* Animations that follow a state change. update() in render.js calls beforeUpdate() (which takes a snapshot of the
   outgoing card) and afterUpdate() (which plays the motion). A new change always finishes the running animation first,
   so a quick second tap never queues up or skips a card. */
const active = new Set();
let ghost = null;

function run(el, keyframes, options){
  const a = el.animate(keyframes, options);
  active.add(a);
  const done = () => active.delete(a);
  a.finished.then(done, done);
  return a;
}
export function finishAll(){
  for (const a of [...active]){ try { a.finish(); } catch(e){} }
  active.clear();
  if (ghost){ ghost.remove(); ghost = null; }
  document.querySelectorAll('.confetti').forEach(n => n.remove());
}

const visibleBlock = () => !$('card').hidden ? $('card') : (!$('summary').hidden ? $('summary') : null);

function makeGhost(src){
  if (!src) return null;
  const g = src.cloneNode(true);
  g.removeAttribute('id'); g.removeAttribute('aria-live'); g.removeAttribute('hidden');
  g.querySelectorAll('[id]').forEach(n => n.removeAttribute('id'));
  g.setAttribute('aria-hidden', 'true'); g.setAttribute('inert', '');
  g.classList.add('ghost'); g.classList.remove('dragging', 'held');
  g.style.cssText = `top:${src.offsetTop}px;left:${src.offsetLeft}px;width:${src.offsetWidth}px;height:${src.offsetHeight}px;`;
  for (const cls of ['ok', 'miss']){ const t = document.createElement('div'); t.className = 'tint ' + cls; t.hidden = true; g.appendChild(t); }
  src.parentNode.insertBefore(g, src.nextSibling);
  ghost = g;
  return g;
}

const MOVES = new Set(['advance', 'back', 'mark-ok', 'mark-miss', 'set-change']);

export function beforeUpdate(res){
  finishAll();
  if (reduced() || !res.anim || (res.anim !== 'reveal' && !MOVES.has(res.anim))) return null;
  return { ghost: makeGhost(visibleBlock()) };
}

export function afterUpdate(res, ctx){
  const swipe = gesture.dx, lift = gesture.dy; gesture.dx = gesture.dy = 0;
  const side = gesture.side; gesture.side = 1;
  if (reduced() || !res.anim) return;
  const incoming = visibleBlock();
  const w = incoming ? incoming.offsetWidth : 360;
  const enter = { duration: DUR.base, easing: EASE.enter, fill: 'backwards' };

  if (!ctx || !ctx.ghost || !incoming) return finishUp(res);
  const g = ctx.ghost;
  if (res.anim === 'reveal') return playFlip(g, side);

  if (res.anim === 'advance' || res.anim === 'back'){
    const dir = res.anim === 'advance' ? -1 : 1;           // advance: old card leaves left, new one arrives from the right
    run(g, [{ transform: 'translateX(0)', opacity: 1 }, { transform: `translateX(${dir * 0.3 * w}px)`, opacity: 0 }],
      { duration: DUR.base, easing: EASE.exit, fill: 'forwards' }).finished.then(() => g.remove(), () => {});
    run(incoming, [{ transform: `translateX(${-dir * 0.3 * w}px)`, opacity: 0 }, { transform: 'none', opacity: 1 }], enter);
    slideStrip(-dir, 0);
  } else if (res.anim === 'mark-ok' || res.anim === 'mark-miss'){
    const ok = res.anim === 'mark-ok';
    buzz();
    const tint = g.querySelector('.tint.' + (ok ? 'ok' : 'miss')); tint.hidden = false;
    // The card flies off the way it was swiped, or right for got it and left for missed, and the next one rises from behind.
    const s = ok ? 1 : -1, total = swipe ? DUR.base : DUR.slow;
    run(g, [{ transform: `translate(${swipe}px,${lift}px) rotate(${Math.max(-8, Math.min(8, swipe / 16))}deg)`, opacity: 1 },
            { transform: `translate(${s * 1.15 * w}px,${lift - 20}px) rotate(${s * 16}deg)`, opacity: 0 }],
      { duration: total, easing: EASE.exit, fill: 'forwards' }).finished.then(() => g.remove(), () => {});
    tint.style.opacity = '0.18';
    run(incoming, [{ transform: 'translateY(16px) scale(.92)', opacity: 0 }, { transform: 'none', opacity: 1 }],
      { ...enter, duration: DUR.slow, delay: 60 });
    slideStrip(1, 0);
  } else if (res.anim === 'set-change'){
    run(g, [{ opacity: 1 }, { opacity: 0 }], { duration: DUR.fast, easing: EASE.exit, fill: 'forwards' })
      .finished.then(() => g.remove(), () => {});
    run(incoming, [{ transform: 'translateY(10px)', opacity: 0 }, { transform: 'none', opacity: 1 }], enter);
  }
  finishUp(res, ctx);
}

/* The strip's five words slide one slot, so the current word's dot travels instead of jumping. */
function slideStrip(dir, delay){
  const box = $('strip');
  const slot = box.clientWidth / 5;
  for (const s of box.children){
    run(s, [{ transform: `translateX(${dir * slot}px)` }, { transform: 'none' }],
      { duration: DUR.base, easing: EASE.enter, delay, fill: 'backwards' });
  }
}

/* The card turns over: the front (a copy) turns until it is edge on, then the back carries on round from the other edge.
   side is 1 to push the right edge away, -1 the left. */
function playFlip(front, side){
  const at = deg => ({ transform: `perspective(1100px) rotateY(${deg}deg)` });
  const half = DUR.slow * .75;
  run(front, [at(0), at(90 * side)], { duration: half, easing: EASE.exit, fill: 'forwards' })
    .finished.then(() => front.remove(), () => {});
  // The back waits out the first half unseen but not turned, so a quick swipe or tap still lands on it.
  run($('card'), [{ ...at(0), opacity: 0 }, { ...at(0), opacity: 0, offset: .5 }, { ...at(-90 * side), opacity: 1, offset: .5, easing: EASE.enter }, { ...at(0), opacity: 1 }],
    { duration: half * 2 });
}

/* Round finished: the numbers count up, and a perfect round gets a small burst. */
let countToken = 0;
function finishUp(res){
  if (!S.done || $('summary').hidden) return;
  const n = S.order.length;
  const results = Object.values(S.results);
  const okN = results.filter(r => r === 'ok').length, missN = results.filter(r => r === 'miss').length;
  const skipN = results.length - okN - missN, skipped = skipN ? ' ' + skipN + ' skipped.' : '';
  const t = ++countToken, start = performance.now(), D = 700;
  const el = $('sumText');
  el.textContent = '0 of ' + n + ' got it, 0 missed.' + skipped;
  const tick = now => {
    if (t !== countToken) return;
    const p = Math.min(1, (now - start) / D), e = 1 - Math.pow(1 - p, 3);
    el.textContent = Math.round(okN * e) + ' of ' + n + ' got it, ' + Math.round(missN * e) + ' missed.' + skipped;
    if (p < 1) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
  if (missN === 0 && skipN === 0 && n > 0) confetti();
}
function confetti(){
  const box = document.createElement('div'); box.className = 'confetti'; box.setAttribute('aria-hidden', 'true');
  const colors = ['var(--bright)', 'var(--ok-fill)', 'var(--ink)', 'var(--miss-fill)', 'var(--accent)'];
  for (let i = 0; i < 36; i++){
    const p = document.createElement('i');
    const a = (Math.PI * 2 * i) / 36 + (Math.random() - .5) * .3, d = 90 + Math.random() * 130;
    p.style.cssText = `--dx:${Math.cos(a) * d}px;--dy:${Math.sin(a) * d * .8 - 20 + 120}px;--r:${(Math.random() - .5) * 720}deg;--c:${colors[i % colors.length]};animation-delay:${Math.random() * 90}ms`;
    box.appendChild(p);
  }
  $('summary').appendChild(box);
  setTimeout(() => box.remove(), 1300);
}
