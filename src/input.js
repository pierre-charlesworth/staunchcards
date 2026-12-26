import { $ } from './dom.js';
import { S } from './state.js';
import { dispatch, go, mark } from './actions.js';
import { speak } from './audio.js';
import { setMenu, isMenuOpen } from './ui/menu.js';
import { finishAll, cardPose, pickUp, springBack } from './ui/anim.js';
import { gesture, reduced } from './motion.js';

/* Grab and swipe on the card, and keyboard shortcuts. A press lifts the card, which then follows the finger.
   A quick move under 8 px counts as a tap; a longer hold is only a grab, so letting go doesn't turn the card. */
const card = $('card'), glow = $('glow');
const THRESHOLD = 90, TAP = 8, HOLD = 300;
let st = null, suppress = false;
const shown = () => S.revealed || S.quiz;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

card.addEventListener('click', e => {
  const r = card.getBoundingClientRect();
  gesture.side = e.detail && e.clientX < r.left + r.width / 2 ? -1 : 1;      // detail is 0 for a key press
}, true);
card.addEventListener('click', e => { if (suppress){ suppress = false; e.stopImmediatePropagation(); e.preventDefault(); } }, true);

/* Tilt towards where the finger is on the card, and put the glint there. Skipped with reduced motion. */
function pose(x, y, dx, dy){
  if (reduced()){ card.style.transform = dx ? `translateX(${dx}px)` : ''; return; }
  const r = st.box, px = clamp((x - dx - r.left) / r.width, 0, 1), py = clamp((y - dy - r.top) / r.height, 0, 1);
  card.style.setProperty('--gx', px * 100 + '%'); card.style.setProperty('--gy', py * 100 + '%');
  card.style.transform = `translate(${dx}px,${dy}px) perspective(1100px) rotateX(${(.5 - py) * 9}deg) rotateY(${(px - .5) * 11}deg) rotate(${clamp(dx / 16, -8, 8)}deg)`;
}

card.addEventListener('contextmenu', e => { if (!e.target.closest('input')) e.preventDefault(); });                 // a long press is a grab, not a menu
card.addEventListener('pointerdown', e => {
  if (e.pointerType === 'mouse' && e.button !== 0) return;
  if (st || e.target.closest('button,form') || S.done || !S.order.length) return;
  finishAll();
  const from = cardPose();
  st = { id: e.pointerId, x: e.clientX, y: e.clientY, t: e.timeStamp, box: card.getBoundingClientRect(),
         drag: false, dx: 0, dy: 0, vx: 0, lastX: e.clientX, lastT: e.timeStamp };
  card.classList.add('held');
  pose(e.clientX, e.clientY, 0, 0);
  pickUp(from);
});
card.addEventListener('pointermove', e => {
  if (!st || e.pointerId !== st.id) return;
  const dx = e.clientX - st.x, dy = e.clientY - st.y;
  if (!st.drag){
    if (Math.hypot(dx, dy) <= TAP) return;
    st.drag = true; card.setPointerCapture(e.pointerId); card.classList.add('dragging');
  }
  const dt = e.timeStamp - st.lastT;
  if (dt > 0) st.vx = (e.clientX - st.lastX) / dt;
  st.lastX = e.clientX; st.lastT = e.timeStamp; st.dx = dx;
  st.dy = reduced() ? 0 : clamp(dy * .6, -60, 60);                             // up and down only a little
  pose(e.clientX, e.clientY, dx, st.dy);
  const sideways = Math.abs(dx) > Math.abs(dy);
  glow.className = 'glow ' + (dx > 0 ? 'ok' : 'miss');
  glow.style.opacity = shown() && sideways ? String(Math.min(1, Math.abs(dx) / THRESHOLD)) : '0';
});
function end(e, cancelled){
  if (!st || e.pointerId !== st.id) return;
  const s = st; st = null;
  const cur = card.style.transform;
  card.classList.remove('dragging', 'held');
  card.style.transform = '';
  glow.style.opacity = '0';
  if (s.drag || e.timeStamp - s.t > HOLD){ suppress = true; setTimeout(() => { suppress = false; }, 60); }
  const sideways = Math.abs(s.dx) > Math.abs(e.clientY - s.y);
  const pass = s.drag && !cancelled && sideways && (Math.abs(s.dx) > THRESHOLD || (Math.abs(s.vx) > .6 && Math.abs(s.dx) > 30));
  if (pass){                                                       // a swipe marks the back, and turns the front
    gesture.from = cur;
    if (shown()){ gesture.dx = s.dx; gesture.dy = s.dy; } else gesture.side = s.dx > 0 ? 1 : -1;
    if (shown() ? mark(s.dx > 0) : dispatch({ type: 'reveal' })) return;
    gesture.dx = gesture.dy = 0; gesture.side = 1; gesture.from = '';     // a card that has to be earned stays
  }
  springBack(cur);
}
card.addEventListener('pointerup', e => end(e, false));
card.addEventListener('pointercancel', e => end(e, true));
// a mouse that leaves before dragging never sends pointerup here
card.addEventListener('pointerleave', e => { if (st && !st.drag && e.pointerType === 'mouse') end(e, true); });

document.addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
  const k = e.key;
  const menuOpen = isMenuOpen();
  if (k === 'Escape'){
    if (!$('confirm').hidden) $('confirm').hidden = true; else if (menuOpen) setMenu(false);
    return;
  }
  if (e.target.closest('input,textarea,select')) return;
  if (k === 'm' || k === 'M'){ setMenu(!menuOpen); return; }
  if (menuOpen) return;
  const onButton = !!e.target.closest('button,a');
  if ((k === ' ' || k === 'Enter') && !onButton){ e.preventDefault(); dispatch({ type: 'reveal' }); }
  else if (k === 'ArrowRight' && !$('fwdBtn').disabled) go(S.pos + 1);
  else if (k === 'ArrowLeft' && !$('backBtn').disabled) go(S.pos - 1);
  else if ((k === '1' || k === 'x' || k === 'X') && shown() && !S.done) mark(false);
  else if ((k === '2' || k === 'c' || k === 'C') && shown() && !S.done) mark(true);
  else if ((k === 's' || k === 'S') && shown() && !S.done) speak();
});
