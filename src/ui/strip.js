import { $ } from '../dom.js';
import { S, L, WORDS, kindOf } from '../state.js';

/* The strip shows the two words before and after the current one, in the language you are being asked in. A card still
   to be answered that hides its word shows ? (listening, fill the gap) or the English (say it).
   Its five spans are made once and only their text is updated. */
let spans = null;
function build(){
  const box = $('strip');
  spans = [];
  for (let d = -2; d <= 2; d++){
    const s = document.createElement('span');
    spans.push(s); box.appendChild(s);
  }
}
export function renderStrip(){
  if (!spans) build();
  const live = !S.done && S.order.length;
  spans.forEach((s, k) => {
    const d = k - 2;
    const w = live ? WORDS[S.order[S.pos + d]] : null;
    let text = '', lang = '', dir = '', cls = '';
    if (w){
      const i = S.order[S.pos + d];
      const kind = S.results[i] === undefined && !(d === 0 && (S.revealed || S.checks[i])) ? kindOf(i) : undefined;
      if (kind === 'listen' || kind === 'gap') text = '?';
      else if (S.dir === 'fwd' && kind !== 'say'){ text = w.term; lang = L.id; dir = L.rtl ? 'rtl' : 'ltr'; if (L.rtl) cls = 'script-ar'; }
      else { text = w.en; lang = 'en'; }
    }
    if (live && d === 0) cls += (cls ? ' ' : '') + 'cur';
    s.textContent = text; s.className = cls;
    if (lang) s.lang = lang; else s.removeAttribute('lang');
    if (dir) s.dir = dir; else s.removeAttribute('dir');
  });
}
