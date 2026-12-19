import { $ } from '../dom.js';
import { L, SETS, S, missed, idxsFor } from '../state.js';
import { pick } from '../actions.js';
import { switchLang } from '../data.js';
import { LANGS } from '../state.js';

export function setMenu(open){
  $('menu').hidden = !open;
  $('menuBtn').setAttribute('aria-expanded', String(open));
}

export function renderLangs(){
  const box = $('langs');
  box.textContent = '';
  for (const l of LANGS){
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'lang';
    b.setAttribute('aria-pressed', String(L.id === l.id));
    const nm = document.createElement('span'); nm.className = 'nm'; nm.textContent = l.name;
    const nat = document.createElement('span'); nat.className = 'nat'; nat.textContent = l.native; nat.lang = l.id; nat.dir = l.rtl ? 'rtl' : 'ltr';
    b.append(nm, nat);
    b.addEventListener('click', () => switchLang(l.id));
    box.appendChild(b);
  }
}
export function renderChips(){
  const box = $('chips');
  box.textContent = '';
  const names = SETS.map(s => [s, s + ' · ' + idxsFor(s).length]);
  if (missed.size) names.push(['__missed', 'Missed · ' + missed.size]);
  for (const [id, label] of names){
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'chip'; b.textContent = label;
    b.setAttribute('aria-pressed', String(S.set === id));
    b.addEventListener('click', () => { pick(id); setMenu(false); });
    box.appendChild(b);
  }
}
