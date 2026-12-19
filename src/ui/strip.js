import { $ } from '../dom.js';
import { S, L, WORDS } from '../state.js';

/* The strip shows the two words before and after the current one, in the language you are being asked in. */
export function renderStrip(){
  const box = $('strip');
  box.textContent = '';
  if (S.done || !S.order.length) return;
  for (let d = -2; d <= 2; d++){
    const s = document.createElement('span');
    const w = WORDS[S.order[S.pos + d]];
    if (w){
      if (S.dir === 'fwd'){ s.textContent = w.term; s.lang = L.id; s.dir = L.rtl ? 'rtl' : 'ltr'; if (L.rtl) s.className = 'script-ar'; }
      else { s.textContent = w.en; s.lang = 'en'; }
    }
    if (d === 0) s.classList.add('cur');
    box.appendChild(s);
  }
}
