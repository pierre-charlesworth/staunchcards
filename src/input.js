import { $ } from './dom.js';
import { S } from './state.js';
import { dispatch, go, mark } from './actions.js';
import { speak } from './audio.js';
import { setMenu, isMenuOpen } from './ui/menu.js';
import { finishAll } from './ui/anim.js';
import { DUR, EASE, gesture, reduced } from './motion.js';

/* Swipe on the card, and keyboard shortcuts. Taps still work: a move under 8 px counts as a tap. */
const card = $('card'), glow = $('glow');
const THRESHOLD = 90, TAP = 8;
let st = null, suppress = false;
const shown = () => S.revealed || S.quiz;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

card.addEventListener('click', e => { if (suppress){ suppress = false; e.stopImmediatePropagation(); e.preventDefault(); } }, true);

card.addEventListener('pointerdown', e => {
  if (e.pointerType === 'mouse' && e.button !== 0) return;
  if (e.target.closest('button') || S.done || !S.order.length) return;
  finishAll();
  st = { id: e.pointerId, x: e.clientX, y: e.clientY, drag: false, dx: 0, vx: 0, lastX: e.clientX, lastT: e.timeStamp };
});
card.addEventListener('pointermove', e => {
  if (!st || e.pointerId !== st.id) return;
  const dx = e.clientX - st.x, dy = e.clientY - st.y;
  if (!st.drag){
    if (Math.abs(dx) > TAP && Math.abs(dx) > Math.abs(dy)){
      st.drag = true; card.setPointerCapture(e.pointerId); card.classList.add('dragging');
    } else { if (Math.abs(dy) > TAP * 1.5) st = null; return; }
  }
  const dt = e.timeStamp - st.lastT;
  if (dt > 0) st.vx = (e.clientX - st.lastX) / dt;
  st.lastX = e.clientX; st.lastT = e.timeStamp; st.dx = dx;
  card.style.transform = `translateX(${dx}px) rotate(${clamp(dx / 16, -8, 8)}deg)`;
  if (shown()){ glow.className = 'glow ' + (dx > 0 ? 'ok' : 'miss'); glow.style.opacity = String(Math.min(1, Math.abs(dx) / THRESHOLD)); }
});
function end(e, cancelled){
  if (!st || e.pointerId !== st.id) return;
  const s = st; st = null;
  if (!s.drag) return;
  card.classList.remove('dragging');
  suppress = true; setTimeout(() => { suppress = false; }, 60);
  const pass = !cancelled && (Math.abs(s.dx) > THRESHOLD || (Math.abs(s.vx) > .6 && Math.abs(s.dx) > 30));
  const cur = card.style.transform;
  glow.style.opacity = '0';
  if (pass && shown()){
    card.style.transform = '';
    gesture.dx = s.dx;
    mark(s.dx > 0);
    return;
  }
  card.style.transform = '';
  if (!reduced()) card.animate([{ transform: cur }, { transform: 'none' }], { duration: DUR.base, easing: EASE.enter });
  if (pass && !shown()) dispatch({ type: 'reveal' });   // before the answer is showing, a swipe either way reveals
}
card.addEventListener('pointerup', e => end(e, false));
card.addEventListener('pointercancel', e => end(e, true));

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
