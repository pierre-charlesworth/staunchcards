import { applyPrefs, chooseTheme, toggleRom, toggleSound } from './prefs.js';
import { unlock, chirp } from './chirp.js';
import './styles/fonts.css';
import './styles/tokens.css';
import './styles/base.css';
import './styles/top.css';
import './styles/menu.css';
import './styles/strip.css';
import './styles/card.css';
import './styles/check.css';
import './styles/controls.css';
import './styles/motion.css';
import './styles/toast.css';
import './styles/floor.css';
import './styles/pixel.css';

import { $ } from './dom.js';
import { S, L, LANGS, SETS, setLangs, hooks } from './state.js';
import { LANG_KEY, loadShuffle } from './store.js';
import { dispatch, go, mark } from './actions.js';
import { readSession, toState, savedToday, savedLastSet, flushOnLeave } from './session.js';
import { dayKey } from './srs-core.js';
import { loadLang, warmLanguages } from './data.js';
import langs from '../public/data/languages.json';
import { speak } from './audio.js';
import { setMenu, isMenuOpen, initMenu } from './ui/menu.js';
import './input.js';
import { registerSW } from 'virtual:pwa-register';
import { update } from './ui/render.js';

hooks.update = update;

initMenu();
$('awardClose').addEventListener('click', () => { $('award').hidden = true; });
applyPrefs();
$('tipClose').addEventListener('click', () => { $('tip').hidden = true; });
$('romBtn').addEventListener('click', toggleRom);
$('soundBtn').addEventListener('click', () => { toggleSound(); unlock(); chirp('hearts', L.id, null); });    // silent when off
for (const b of document.querySelectorAll('[data-theme-pick]')) b.addEventListener('click', () => chooseTheme(b.dataset.themePick));
$('menuBtn').addEventListener('click', () => setMenu(!isMenuOpen()));
$('card').addEventListener('click', () => dispatch({ type: 'reveal' }));
$('speakBtn').addEventListener('click', e => { e.stopPropagation(); speak(); });
$('revealBtn').addEventListener('click', e => { e.stopPropagation(); dispatch({ type: 'reveal' }); });
$('missBtn').addEventListener('click', e => { e.stopPropagation(); mark(false); });
$('okBtn').addEventListener('click', e => { e.stopPropagation(); mark(true); });
$('backBtn').addEventListener('click', e => { e.stopPropagation(); go(S.pos - 1); });
$('fwdBtn').addEventListener('click', e => { e.stopPropagation(); go(S.pos + 1); });
$('sumBack').addEventListener('click', () => go(S.order.length - 1));
$('dirBtn').addEventListener('click', () => dispatch({ type: 'dir' }));
$('quizBtn').addEventListener('click', () => dispatch({ type: 'quiz' }));
$('shuffleBtn').addEventListener('click', () => dispatch({ type: 'shuffle' }));
for (const b of document.querySelectorAll('[data-goal]')) b.addEventListener('click', () => dispatch({ type: 'goal', n: Number(b.dataset.goal) }));
// back in view: on a new study day this counts as that day's first visit
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && L && S.day) dispatch({ type: S.day === dayKey() ? 'refresh' : 'open-day' });
});
$('moreBtn').addEventListener('click', () => dispatch({ type: 'pick', set: '__due' }));
$('setsBtn').addEventListener('click', () => setMenu(true));
$('againBtn').addEventListener('click', () => dispatch({ type: 'pick', set: S.set }));
$('resetBtn').addEventListener('click', () => {
  $('confirmText').textContent = 'Clear all missed ' + L.name + ' words and restart this set?';
  $('confirm').hidden = false; $('confirmReset').focus();
});
$('cancelReset').addEventListener('click', () => { $('confirm').hidden = true; });
$('confirmReset').addEventListener('click', () => {
  $('confirm').hidden = true;
  dispatch({ type: 'reset-missed' });
});
$('reviewBtn').addEventListener('click', () => {
  dispatch({ type: 'review' });
});


function start(){
  setLangs(langs);
  const saved = readSession();
  let id = null;
  try { id = localStorage.getItem(LANG_KEY); } catch(e){}
  if (saved && LANGS.some(l => l.id === saved.lang)) id = saved.lang;
  if (!LANGS.some(l => l.id === id)) id = LANGS[0].id;
  loadLang(id).then(() => {
    const sameDay = savedToday(saved);
    let t = sameDay ? toState(saved) : null;
    if (t && loadShuffle() && !t.shuffle && !Object.keys(t.results).length) t = null;    // saved unshuffled, untouched: deal again
    const lastSet = savedLastSet(saved);
    if (t) dispatch({ type: 'restore', state: t });
    else if (sameDay && saved.lang === id && SETS.includes(saved.set)) dispatch({ type: 'pick', set: saved.set, day: dayKey(), lastSet });
    else dispatch({ type: 'open-day', lastSet });
    flushOnLeave();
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
