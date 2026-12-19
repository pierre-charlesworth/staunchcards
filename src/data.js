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

/* After the first card is up, quietly fetch the other languages too, so switching is instant and works offline. */
export function warmLanguages(){
  if (navigator.connection && navigator.connection.saveData) return;
  const run = () => {
    for (const l of LANGS){
      if (!cache[l.id]) fetch(l.file).then(r => r.json()).then(d => { cache[l.id] = d; }).catch(() => {});
    }
  };
  (window.requestIdleCallback || (f => setTimeout(f, 1500)))(run);
}
