/* Timing and easing for every animation. Only transform and opacity are animated (the reveal also grows the answer's height). */
export const DUR = { fast: 140, base: 220, slow: 320 };
export const EASE = { enter: 'cubic-bezier(.2,.8,.2,1)', exit: 'cubic-bezier(.4,0,1,1)', spring: 'cubic-bezier(.3,1.5,.5,1)' };

const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
/* With reduced motion on, animations are skipped and changes are instant. */
export const reduced = () => mq.matches;

/* The distance and direction of a swipe that just ended, handed to the animation that follows it. */
/* side: which half of the card was last tapped (1 right, -1 left), so the flip turns that way. */
export const gesture = { dx: 0, dy: 0, side: 1 };

export const buzz = () => { try { navigator.vibrate && navigator.vibrate(10); } catch(e){} };
