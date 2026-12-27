import { $ } from './dom.js';
import { LANGS, L, setLang } from './state.js';
import { park, parkedRound } from './session.js';
import { loadGoal } from './goal.js';
import { loadSrs } from './srs.js';
import { dispatch } from './actions.js';

const cache = {};
/* leaving: called just before the new language replaces the old one. */
export function loadLang(id, leaving = () => {}){
  const lang = LANGS.find(l => l.id === id) || LANGS[0];
  const ready = cache[lang.id] ? Promise.resolve(cache[lang.id]) : fetch(lang.file).then(r => r.json()).then(d => (cache[lang.id] = d));
  return ready.then(d => { leaving(); setLang(lang, d, [...new Set(d.map(w => w.set))]); loadSrs(); loadGoal(); });
}
export function switchLang(id){
  if (L && L.id === id) return;
  loadLang(id, park).then(() => {
    dispatch({ type: 'lang', round: parkedRound(id) });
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
