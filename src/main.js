import './styles/fonts.css';
import './styles/tokens.css';
import './styles/base.css';
import './styles/top.css';
import './styles/menu.css';
import './styles/strip.css';
import './styles/card.css';
import './styles/controls.css';
import './styles/toast.css';

import { $ } from './dom.js';
import { S, L, SETS, LANGS, setLangs, setMissed, hooks, newDeck, idxsFor } from './state.js';
import { saveMissed, LANG_KEY } from './store.js';
import { pick, go, mark } from './actions.js';
import { loadLang, warmLanguages } from './data.js';
import langs from '../public/data/languages.json';
import { speak } from './audio.js';
import { setMenu } from './ui/menu.js';
import { registerSW } from 'virtual:pwa-register';
import { render } from './ui/render.js';

hooks.render = render;

$('menuBtn').addEventListener('click', () => setMenu($('menu').hidden));
$('card').addEventListener('click', () => { if (!S.done && S.order.length && !S.revealed){ S.revealed = true; render(); } });
$('speakBtn').addEventListener('click', e => { e.stopPropagation(); speak(); });
$('revealBtn').addEventListener('click', e => { e.stopPropagation(); S.revealed = true; render(); });
$('missBtn').addEventListener('click', e => { e.stopPropagation(); mark(false); });
$('okBtn').addEventListener('click', e => { e.stopPropagation(); mark(true); });
$('backBtn').addEventListener('click', e => { e.stopPropagation(); go(S.pos - 1); });
$('fwdBtn').addEventListener('click', e => { e.stopPropagation(); go(S.pos + 1); });
$('sumBack').addEventListener('click', () => go(S.order.length - 1));
$('dirBtn').addEventListener('click', () => { S.dir = S.dir === 'fwd' ? 'rev' : 'fwd'; S.revealed = false; render(); });
$('quizBtn').addEventListener('click', () => { S.quiz = !S.quiz; render(); });
$('shuffleBtn').addEventListener('click', () => { S.shuffle = !S.shuffle; pick(S.set); });
$('againBtn').addEventListener('click', () => pick(S.set));
$('resetBtn').addEventListener('click', () => {
  $('confirmText').textContent = 'Clear all missed ' + L.name + ' words and restart this set?';
  $('confirm').hidden = false; $('confirmReset').focus();
});
$('cancelReset').addEventListener('click', () => { $('confirm').hidden = true; });
$('confirmReset').addEventListener('click', () => {
  setMissed(new Set()); saveMissed();
  $('confirm').hidden = true;
  pick(S.set === '__missed' ? SETS[0] : S.set);
});
$('reviewBtn').addEventListener('click', () => {
  const idxs = Object.keys(S.results).filter(i => S.results[i] === 'miss').map(Number);
  newDeck(idxs); render();
});


function start(){
  setLangs(langs);
  let id = null;
  try { id = localStorage.getItem(LANG_KEY); } catch(e){}
  if (!LANGS.some(l => l.id === id)) id = LANGS[0].id;
  loadLang(id).then(() => {
    S.lang = L.id;
    S.set = SETS[0]; newDeck(idxsFor(S.set));
    render();
    warmLanguages();
  }).catch(() => {
    $('prompt').className = 'prompt en';
    $('prompt').textContent = 'Could not load the word lists';
    $('hint').textContent = 'Reload the page to try again.';
  });
}

start();

/* Offline support. A new version is only applied after the person taps Reload. */
if ('serviceWorker' in navigator){
  const updateSW = registerSW({
    onNeedRefresh(){ $('toast').hidden = false; },
  });
  $('toastReload').addEventListener('click', () => updateSW(true));
  $('toastClose').addEventListener('click', () => { $('toast').hidden = true; });
}
