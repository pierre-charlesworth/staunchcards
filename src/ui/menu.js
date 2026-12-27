import { $ } from '../dom.js';
import { L, SETS, S, idxsFor } from '../state.js';
import { pick } from '../actions.js';
import { switchLang } from '../data.js';
import { LANGS } from '../state.js';
import { DUR, EASE, reduced } from '../motion.js';
import { stageBar, setProgress, initProgressView } from './progress-view.js';
import { setSanctuary } from './sanctuary.js';
import { setRename, renderRename } from './rename.js';
import { WORDS } from '../state.js';

/* The menu is a left slide-out over a dimmed scrim. The page behind is inert while it is open, so focus and taps stay inside. */
let anims = [];
export const isMenuOpen = () => $('menu').dataset.open === 'true';

/* Settings: the switches that are set once and left. */
export function setSettings(open){
  $('settingsBody').hidden = !open;
  $('settingsBtn').setAttribute('aria-expanded', String(open));
}

export function setMenu(open){
  const menu = $('menu'), scrim = $('scrim');
  if (open === isMenuOpen()) return;
  // stopped part way, it carries on from there
  const css = getComputedStyle, from = !menu.hidden && { x: css(menu).transform, o: css(scrim).opacity };
  anims.forEach(a => a.cancel()); anims = [];
  menu.dataset.open = scrim.dataset.open = String(open);
  $('menuBtn').setAttribute('aria-expanded', String(open));
  document.querySelector('main').inert = open;
  const instant = reduced();
  if (open){
    renderRename();                  // a creature may have hatched since the menu was last drawn
    menu.hidden = scrim.hidden = false;
    menu.focus({ preventScroll: true });
    if (!instant){
      const o = { duration: DUR.base, easing: EASE.enter, fill: 'none' };
      anims = [menu.animate([{ transform: from ? from.x : 'translateX(-100%)' }, { transform: 'none' }], o),
               scrim.animate([{ opacity: from ? from.o : 0 }, { opacity: 1 }], o)];
    }
  } else {
    if (menu.contains(document.activeElement)) $('menuBtn').focus({ preventScroll: true });
    const done = () => {
      if (isMenuOpen()) return;
      menu.hidden = scrim.hidden = true;
      setProgress(false); setSanctuary(false); setRename(false); setSettings(false);      // out of sight, so nothing collapses as it slides away
    };
    if (instant) done();
    else {
      const o = { duration: DUR.fast, easing: EASE.exit, fill: 'forwards' };
      anims = [menu.animate([{ transform: from.x }, { transform: 'translateX(-100%)' }], o),
               scrim.animate([{ opacity: from.o }, { opacity: 0 }], o)];
      anims[0].onfinish = done;
    }
  }
}

/* Swipe the panel left to close it. Vertical scrolling still works (touch-action: pan-y). */
export function initMenu(){
  initProgressView();
  $('settingsBtn').addEventListener('click', () => setSettings($('settingsBody').hidden));
  const menu = $('menu');
  let x0 = 0, y0 = 0, id = null;
  menu.addEventListener('pointerdown', e => { id = e.pointerId; x0 = e.clientX; y0 = e.clientY; });
  menu.addEventListener('pointerup', e => {
    if (e.pointerId !== id) return; id = null;
    const dx = e.clientX - x0, dy = e.clientY - y0;
    if (dx < -60 && Math.abs(dx) > Math.abs(dy) * 1.5) setMenu(false);
  });
  menu.addEventListener('pointercancel', () => { id = null; });
  $('scrim').addEventListener('click', () => setMenu(false));
  $('menuClose').addEventListener('click', () => setMenu(false));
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
  const due = idxsFor('__due').length;
  const names = [['__due', due ? 'Due · ' + due : 'Nothing due']].concat(SETS.map(s => [s, s + ' · ' + idxsFor(s).length]));
  for (const [id, label] of names){
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'chip'; b.textContent = label;
    b.setAttribute('aria-pressed', String(S.set === id));
    if (SETS.includes(id)){
      const { bar, label: stages } = stageBar(WORDS.filter(w => w.set === id).map(w => w.id));
      b.append(bar); b.title = stages; b.setAttribute('aria-description', stages);
    }
    b.addEventListener('click', () => { pick(id); setMenu(false); });
    box.appendChild(b);
  }
}
