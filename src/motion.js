/* Timing and easing for every animation, for the CSS too (as --fast, --enter and so on). Only transform and opacity are
   animated, and the shadow of a card being picked up. fast: a press, a hold, something leaving. base: something moving or
   arriving. slow: the card turning, flying off or springing back. */
export const DUR = { fast: 140, base: 220, slow: 320, count: 700, burst: 1000 };
export const EASE = { enter: 'cubic-bezier(.2,.8,.2,1)', exit: 'cubic-bezier(.4,0,1,1)', spring: 'cubic-bezier(.3,1.5,.5,1)' };
for (const k in DUR) document.documentElement.style.setProperty('--' + k, DUR[k] + 'ms');
for (const k in EASE) document.documentElement.style.setProperty('--' + k, EASE[k]);

const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
/* Chromium drops the change event if the setting is read between the change and the event, as a running ticker does. So
   every read looks for a change too, and whichever sees it first tells the listeners, once. */
let was = mq.matches;
const listeners = [];
const check = () => {
  if (mq.matches !== was){ was = mq.matches; for (const fn of listeners) queueMicrotask(fn); }    // never in the middle of a draw
  return was;
};
mq.addEventListener('change', check);
/* With reduced motion on, animations are skipped and changes are instant. */
export const reduced = () => check();
/* fn runs when the setting is changed while the app is open. */
export const onReduced = fn => listeners.push(fn);

/* Runs step(t, dt) about 30 times a second, in seconds: plenty for pixel art. Screens tick a hair either side of a
   thirtieth, so it allows some slack; without it every other frame came late and the creature ran at 20 a second. */
export function ticker(step){
  let id = 0, last = 0;
  const loop = ms => {
    id = requestAnimationFrame(loop);
    const t = ms / 1000;
    if (t - last < 1 / 30 - .004) return;
    const dt = Math.min(.05, t - last); last = t;
    step(t, dt);
  };
  return { start(){ id ||= requestAnimationFrame(loop); }, stop(){ cancelAnimationFrame(id); id = 0; } };
}

/* The distance and direction of a swipe that just ended, handed to the animation that follows it. */
/* side: which half of the card was last tapped (1 right, -1 left), so the flip turns that way.
   from: the transform the card was let go in. */
export const gesture = { dx: 0, dy: 0, side: 1, from: '' };

export const buzz = () => { try { navigator.vibrate && navigator.vibrate(10); } catch(e){} };
