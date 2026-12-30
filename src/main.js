import { applyPrefs, chooseTheme, toggleRom, toggleSound, toggleSay, toggleMix } from './prefs.js';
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
import * as store from './storage.js';
import { SRS_PREFIX, loadSrs, forgetGrades } from './srs.js';
import { DAYS_KEY, GOAL_KEY, loadGoal } from './goal.js';
import { dispatch, go, mark } from './actions.js';
import { readSession, toState, savedToday, savedLastSet, flushOnLeave, loadRounds } from './session.js';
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
$('sayBtn').addEventListener('click', toggleSay);
$('mixBtn').addEventListener('click', () => { toggleMix(); dispatch({ type: 'mix' }); });
$('listenBtn').addEventListener('click', e => { e.stopPropagation(); speak(); });
$('unheardBtn').addEventListener('click', e => { e.stopPropagation(); dispatch({ type: 'unheard' }); });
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
$('shuffleBtn').addEventListener('click', () => dispatch({ type: 'shuffle' }));
for (const b of document.querySelectorAll('[data-goal]')) b.addEventListener('click', () => dispatch({ type: 'goal', n: Number(b.dataset.goal) }));
// back in view: on a new study day this counts as that day's first visit
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && L && S.day) dispatch({ type: S.day === dayKey() ? 'refresh' : 'open-day' });
});
$('moreBtn').addEventListener('click', () => dispatch({ type: 'pick', set: '__due' }));
$('setsBtn').addEventListener('click', () => setMenu(true));
$('againBtn').addEventListener('click', () => dispatch({ type: 'pick', set: S.set }));
$('reviewBtn').addEventListener('click', () => {
  dispatch({ type: 'review' });
});


function start(){
  setLangs(langs);
  const saved = readSession();
  loadRounds(saved);
  let id = store.get(LANG_KEY);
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

/* Saving that fails, or a saved record that can't be read, is said out loud. */
const PROBLEMS = {
  damaged: 'Some saved progress could not be read. A copy was kept on this device.',
  unsaved: 'Your progress is not being saved. This browser’s storage is full or blocked.',
};
const shownProblems = new Set();
store.onProblem(kind => {
  if (shownProblems.has(kind)) return;             // once a visit is enough
  shownProblems.add(kind);
  $('warnText').textContent = [...shownProblems].map(k => PROBLEMS[k]).join('\n');
  $('warn').hidden = false;
});
$('warnClose').addEventListener('click', () => { $('warn').hidden = true; });
/* Another tab saved: read its progress in, so this one does not write older records over it. */
addEventListener('storage', e => {
  if (!L || ![null, SRS_PREFIX + L.id, DAYS_KEY, GOAL_KEY].includes(e.key)) return;
  loadSrs(); loadGoal(); forgetGrades();
  if (S.day) dispatch({ type: 'synced' });
});

/* Offline support. A new version is only applied after the person taps Reload. */
if ('serviceWorker' in navigator){
  const updateSW = registerSW({
    onNeedRefresh(){ $('toast').hidden = false; },
  });
  $('toastReload').addEventListener('click', () => {
    // a tab open since before the app was first installed is not reloaded by the plugin, so reload here as well
    navigator.serviceWorker.addEventListener('controllerchange', () => location.reload(), { once: true });
    updateSW(true);
  });
  $('toastClose').addEventListener('click', () => { $('toast').hidden = true; });
}
