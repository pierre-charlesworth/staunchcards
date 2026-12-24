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

/* The word and meaning shrink until they fit their window. */
function fitWindow(){
  const art = document.querySelector('#card .art');
  const words = [$('prompt'), $('a1'), $('a2')];
  words.forEach(el => el.style.fontSize = '');
  if (!$('card').classList.contains('open') || !art.clientHeight) return;
  const wide = el => el.scrollWidth > el.clientWidth + 1;                       // one long word cannot wrap
  const over = () => art.scrollHeight > art.clientHeight + 1 || wide($('prompt')) || wide($('meaning'));
  for (let i = 0; i < 20 && over(); i++)
    for (const el of words){
      const size = parseFloat(getComputedStyle(el).fontSize);
      if (size > 12) el.style.fontSize = size * .92 + 'px';
    }
}

/* The card never changes size or scrolls, so the sentences are made to fit it: first one at a time, then smaller type. */
export function fitCard(){
  const card = $('card'), body = $('cardBody'), examples = $('examples');
  card.classList.remove('tight', 'tighter'); examples.classList.remove('one');
  if (!card.classList.contains('open') || !body.clientHeight){ fitWindow(); return; }
  const over = () => body.scrollHeight > body.clientHeight + 1 || body.scrollWidth > body.clientWidth + 1;
  if (over() && examples.children.length > 1){
    examples.classList.add('one');
    if (!examples.querySelector('.show')) examples.firstElementChild.classList.add('show');
  }
  if (over()) card.classList.add('tight');
  if (over()) card.classList.add('tighter');
  fitWindow();                                    // last: the tightest step changes the window's size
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

