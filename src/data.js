import { $ } from './dom.js';
import { LANGS, L, S, SETS, setLang } from './state.js';
import { loadMissed, LANG_KEY } from './store.js';
import { pick } from './actions.js';

const cache = {};
export function loadLang(id){
  const lang = LANGS.find(l => l.id === id) || LANGS[0];
  const ready = cache[lang.id] ? Promise.resolve(cache[lang.id]) : fetch(lang.file).then(r => r.json()).then(d => (cache[lang.id] = d));
  return ready.then(d => { setLang(lang, d, [...new Set(d.map(w => w.set))]); loadMissed(); });
}
export function switchLang(id){
  if (L && L.id === id) return;
  loadLang(id).then(() => {
    S.lang = L.id;
    try { localStorage.setItem(LANG_KEY, L.id); } catch(e){}
    $('confirm').hidden = true;
    pick(SETS[0]);
  }).catch(() => { $('note').textContent = 'Could not load that language. Check your connection and try again.'; });
}
