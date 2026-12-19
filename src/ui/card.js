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

