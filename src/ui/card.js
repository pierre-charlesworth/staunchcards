import { $ } from '../dom.js';
import { L } from '../state.js';

export function renderExamples(w){
  const box = $('examples');
  box.textContent = '';
  box.className = 'examples' + (L.rtl ? ' rtl' : '');
  for (const e of (w.ex || [])){
    const row = document.createElement('div'); row.className = 'ex'; row.dir = L.rtl ? 'rtl' : 'ltr';
    const main = document.createElement('div'); main.className = 'ex-main';
    const t = document.createElement('p'); t.className = 'ex-t' + (L.rtl ? ' script-ar' : ''); t.lang = L.id; t.dir = L.rtl ? 'rtl' : 'ltr'; t.textContent = e.t;
    main.appendChild(t);
    if (e.rom){ const r = document.createElement('p'); r.className = 'ex-r'; r.lang = 'en'; r.dir = 'ltr'; r.textContent = e.rom; main.appendChild(r); }
    const n = document.createElement('p'); n.className = 'ex-e'; n.lang = 'en'; n.dir = 'ltr'; n.textContent = e.en;
    row.append(main, n);
    box.appendChild(row);
  }
}

/* The card never changes size or scrolls, so the words are made to fit it: first one example at a time, then smaller type. */
export function fitCard(){
  const card = $('card'), body = $('cardBody'), examples = $('examples');
  card.classList.remove('tight', 'tighter'); examples.classList.remove('one');
  if (!card.classList.contains('open') || !body.clientHeight) return;
  const wide = el => el.scrollWidth > el.clientWidth + 1;                       // one long word cannot wrap
  const over = () => body.scrollHeight > body.clientHeight + 1 || wide($('prompt')) || wide(body);
  if (over() && examples.children.length > 1){
    examples.classList.add('one');
    if (!examples.querySelector('.show')) examples.firstElementChild.classList.add('show');
  }
  if (over()) card.classList.add('tight');
  if (over()) card.classList.add('tighter');
}
window.addEventListener('resize', fitCard);
document.fonts?.ready.then(fitCard);
/* With one example showing, a tap on it swaps to the other. */
$('examples').addEventListener('click', e => {
  const box = $('examples');
  if (!box.classList.contains('one')) return;
  e.stopPropagation();
  const rows = [...box.children], next = (rows.findIndex(r => r.classList.contains('show')) + 1) % rows.length;
  rows.forEach((r, i) => r.classList.toggle('show', i === next));
  fitCard();
});

