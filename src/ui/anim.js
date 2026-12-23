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
  g.classList.add('ghost'); g.classList.remove('dragging');
  g.style.cssText = `top:${src.offsetTop}px;left:${src.offsetLeft}px;width:${src.offsetWidth}px;height:${src.offsetHeight}px;`;
  for (const cls of ['ok', 'miss']){ const t = document.createElement('div'); t.className = 'tint ' + cls; t.hidden = true; g.appendChild(t); }
  src.parentNode.insertBefore(g, src.nextSibling);
  ghost = g;
  return g;
}

const MOVES = new Set(['advance', 'back', 'mark-ok', 'mark-miss', 'set-change']);

/* Where the word is and how big, so the reveal can glide it from there to its new place. */
const spot = () => { const el = $('prompt'), r = el.getBoundingClientRect(); return { y: r.top + r.height / 2, size: parseFloat(getComputedStyle(el).fontSize) }; };

export function beforeUpdate(res){
  finishAll();
  if (!reduced() && res.anim === 'reveal') return { word: spot() };
  if (reduced() || !res.anim || !MOVES.has(res.anim)) return null;
  return { ghost: makeGhost(visibleBlock()) };
}

export function afterUpdate(res, ctx){
  const swipe = gesture.dx; gesture.dx = 0;
  if (reduced() || !res.anim) return;
  const incoming = visibleBlock();
  const w = incoming ? incoming.offsetWidth : 360;
  const enter = { duration: DUR.base, easing: EASE.enter, fill: 'backwards' };

  if (res.anim === 'reveal') return playReveal(ctx.word);
  if (!ctx || !ctx.ghost || !incoming) return finishUp(res);
  const g = ctx.ghost;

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
    let lead = 0, total;
    if (swipe){
      // The card was already being dragged: carry on in the same direction.
      const s = swipe > 0 ? 1 : -1;
      total = DUR.base;
      run(g, [{ transform: `translateX(${swipe}px) rotate(${Math.max(-8, Math.min(8, swipe / 16))}deg)`, opacity: 1 },
              { transform: `translateX(${s * 1.15 * w}px) rotate(${s * 12}deg)`, opacity: 0 }],
        { duration: total, easing: EASE.exit, fill: 'forwards' }).finished.then(() => g.remove(), () => {});
      tint.style.opacity = '0.18';
      run(incoming, [{ transform: `translateX(${-s * 0.15 * w}px) scale(.97)`, opacity: 0 }, { transform: 'none', opacity: 1 }],
        { ...enter, delay: 40 });
    } else {
      lead = 200; total = lead + DUR.base;
      const f = lead / total;
      const frames = ok
        ? [{ offset: 0, transform: 'translate(0,0)', opacity: 1 },
           { offset: f, transform: 'translate(0,-6px)', opacity: 1, easing: EASE.exit },
           { offset: 1, transform: `translate(${-0.3 * w}px,-6px)`, opacity: 0 }]
        : [{ offset: 0, transform: 'translate(0,0)', opacity: 1 },
           { offset: f * .15, transform: 'translate(-6px,0)', opacity: 1 },
           { offset: f * .4, transform: 'translate(6px,0)', opacity: 1 },
           { offset: f * .65, transform: 'translate(-6px,0)', opacity: 1 },
           { offset: f * .85, transform: 'translate(6px,0)', opacity: 1 },
           { offset: f, transform: 'translate(0,0)', opacity: 1, easing: EASE.exit },
           { offset: 1, transform: `translate(${-0.3 * w}px,0)`, opacity: 0 }];
      run(g, frames, { duration: total, easing: 'linear', fill: 'forwards' }).finished.then(() => g.remove(), () => {});
      run(tint, [{ opacity: 0 }, { opacity: .2, offset: .25 }, { opacity: .2, offset: f }, { opacity: 0 }],
        { duration: total, easing: 'linear', fill: 'forwards' });
      run(incoming, [{ transform: `translateX(${0.3 * w}px)`, opacity: 0 }, { transform: 'none', opacity: 1 }], { ...enter, delay: lead });
    }
    slideStrip(1, lead);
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

/* The word glides up and shrinks, then the meaning and each example fade in, and the buttons pop. */
function playReveal(from){
  const to = spot();
  run($('prompt'), [{ transform: `translateY(${from.y - to.y}px) scale(${from.size / to.size})` }, { transform: 'none' }],
    { duration: DUR.slow, easing: EASE.enter });
  const rise = (el, delay) => run(el, [{ opacity: 0, transform: 'translateY(14px)' }, { opacity: 1, transform: 'none' }],
    { duration: DUR.slow, easing: EASE.enter, delay, fill: 'backwards' });
  [$('a1'), $('a2'), ...$('examples').children].forEach((el, i) => rise(el, 90 + 70 * Math.max(0, i - 1)));
  const pop = (el, delay) => run(el, [{ opacity: 0, transform: 'scale(.6)' }, { opacity: 1, transform: 'scale(1)' }],
    { duration: DUR.base, easing: EASE.enter, delay, fill: 'backwards' });
  pop($('speakBtn'), 200); pop($('missBtn'), 250); pop($('okBtn'), 300);
}

/* Round finished: the numbers count up, and a perfect round gets a small burst. */
let countToken = 0;
function finishUp(res){
  if (!S.done || $('summary').hidden) return;
  const n = S.order.length;
  const results = Object.values(S.results);
  const okN = results.filter(r => r === 'ok').length, missN = results.length - okN;
  const t = ++countToken, start = performance.now(), D = 700;
  const el = $('sumText');
  el.textContent = '0 of ' + n + ' got it, 0 missed.';
  const tick = now => {
    if (t !== countToken) return;
    const p = Math.min(1, (now - start) / D), e = 1 - Math.pow(1 - p, 3);
    el.textContent = Math.round(okN * e) + ' of ' + n + ' got it, ' + Math.round(missN * e) + ' missed.';
    if (p < 1) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
  if (missN === 0 && n > 0) confetti();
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
