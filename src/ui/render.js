import { $ } from '../dom.js';
import { S, L, WORDS, srs, ui, DUE_NOTE, keyOf, idxsFor, kindOf } from '../state.js';
import { stopAudio, prefetchAudio, speak } from '../audio.js';
import { sayOn } from '../prefs.js';
import { nextGoals } from '../pet.js';
import { hasFlipped } from '../store.js';
import { renderLangs, renderChips } from './menu.js';
import { announceAwards } from './award-toast.js';
import { gainLines, tierOf, againOffer } from '../srs-core.js';
import { today } from '../goal.js';
import { progressOpen, renderProgressView } from './progress-view.js';
import { sanctuaryOpen, renderSanctuary } from './sanctuary.js';
import { renderRename } from './rename.js';
import { DUR, EASE, reduced } from '../motion.js';
import { renderStrip } from './strip.js';
import { renderExamples, fitCard } from './card.js';
import { setIconPath } from './set-icons.js';
import { beforeUpdate, afterUpdate } from './anim.js';
import { renderFloor } from './floor.js';
import { renderCheck } from './check.js';
import { chirp } from '../chirp.js';
import { treasureName } from '../pet-core.js';

function tally(){
  const results = Object.values(S.results);
  const n = v => results.filter(r => r === v).length;
  return { okN: n('ok'), missN: n('miss'), skipN: n('skip'), marked: results.length };
}

/* Menu: language buttons, set chips, switches. Redrawn only when it opens or language, set or switches change. */
export function renderMenu(){
  renderLangs();
  renderChips();
  $('sub').textContent = L.name + ' · ' + WORDS.length + ' words';
  $('dirBtn').textContent = S.dir === 'fwd' ? L.name + ' → English' : 'English → ' + L.name;
  $('shuffleBtn').setAttribute('aria-pressed', String(S.shuffle));
  $('romBtn').hidden = !L.rom;
  $('mixBtn').hidden = S.dir !== 'fwd';          // asking English first keeps every card plain
  if (progressOpen()) renderProgressView();
  if (sanctuaryOpen()) renderSanctuary();
  renderRename();
  const t = today();
  for (const b of document.querySelectorAll('[data-goal]')) b.setAttribute('aria-pressed', String(Number(b.dataset.goal) === t.goal));
  $('days').textContent = (t.met ? 'Done for today' : t.done + ' of ' + t.goal + ' today') + ' · Goal met on ' + t.week + ' of the last 7 days';
}

/* The ring around the counter dot fills towards today's goal; once met, the dot turns solid. */
function renderGoal(){
  const t = today(), ring = $('goalRing');
  $('goalArc').style.strokeDashoffset = String(100 - Math.min(100, 100 * t.done / t.goal));
  ring.toggleAttribute('data-met', t.met);
  ring.setAttribute('aria-label', t.met ? 'Daily goal done' : 'Daily goal: ' + t.done + ' of ' + t.goal + ' cards');
}

/* Header counter, progress bar, score line and the back/forward buttons. */
export function renderProgress(){
  renderGoal();
  const n = S.order.length;
  const { okN, missN, marked } = tally();
  const prevMark = !S.done && n ? S.results[S.order[S.pos]] : undefined;
  $('where').textContent = S.set === '__due' ? 'Due today' : S.set;
  $('where').dataset.lang = L.name;                  // shown on the back of the card, not here
  $('fill').style.width = n ? (100 * S.pos / n) + '%' : '0';
  $('posBig').textContent = n ? Math.min(S.pos + 1, n) : '';
  $('posOf').textContent = n ? '/' + n : '';
  $('pos').textContent = prevMark === 'skip' ? 'Skipped' : prevMark ? 'Marked ' + (prevMark === 'ok' ? 'got it' : 'missed') : '';
  $('score').textContent = marked && !S.done ? okN + ' got it · ' + missN + ' missed' : '';
  $('backBtn').disabled = !n || (!S.done && S.pos === 0);
  $('fwdBtn').disabled = !n || S.done || prevMark === undefined;
}

/* What a screen reader is told about the card: each part in its own language, and only when it changes. */
let said = '';
function announce(...parts){
  const key = parts.map(([text]) => text).join('|');
  if (key === said) return;
  said = key;
  $('say').replaceChildren(...parts.filter(([text]) => text).map(([text, lang]) => Object.assign(document.createElement('span'), { textContent: text + '. ', lang })));
}

/* The card (or the end-of-round summary). Text and attributes are updated in place. */
export function renderCard(){
  const n = S.order.length;
  const { okN, missN, skipN } = tally();
  if (!n || S.done) renderCheck(null);
  $('note').textContent = S.set === '__due' ? DUE_NOTE : ((L.notes && L.notes[S.set]) || '');
  const card = $('card'), sum = $('summary');
  if (!n){
    stopAudio(); ui.spokenKey = '';
    delete card.dataset.tier; $('tier').hidden = true; $('listen').hidden = true;
    $('cardbar').hidden = true;
    sum.hidden = true; card.hidden = false; $('award').hidden = true;
    $('prompt').className = 'prompt en'; $('prompt').textContent = 'Nothing here yet'; card.classList.remove('open');
    $('answer').hidden = true; $('hint').hidden = false; $('hint').textContent = 'Open the menu and pick a set to start.';
    announce(['Nothing here yet', 'en']);
    return;
  }
  if (S.done){
    stopAudio(); ui.spokenKey = ''; announce();
    card.hidden = true; sum.hidden = false;
    $('sumText').textContent = okN + ' of ' + n + ' got it, ' + missN + ' missed.' + (skipN ? ' ' + skipN + ' skipped.' : '');
    const found = Object.values(S.gains).filter(g => g.treasure).map(g => 'Found: ' + treasureName(g.treasure) + '!');
    $('sumGains').replaceChildren(...[...gainLines(Object.values(S.gains), S.goalMet), ...found].map(text => {
      const li = document.createElement('li'); li.textContent = text; return li;
    }));
    announceAwards();
    const offer = againOffer(S.set, idxsFor('__due').length);
    $('moreBtn').hidden = offer !== 'more'; $('setsBtn').hidden = offer !== 'sets'; $('againBtn').hidden = offer !== 'restart';
    $('reviewBtn').hidden = missN === 0;
    $('reviewBtn').textContent = 'Review missed (' + missN + ')';
    return;
  }
  sum.hidden = true; card.hidden = false; $('cardbar').hidden = false;
  const w = WORDS[S.order[S.pos]];
  // the card's frame shows how well the word is known
  const tier = tierOf(srs[w.id]);
  card.dataset.tier = tier;
  $('tier').hidden = false; $('tier').textContent = tier;
  const show = S.revealed;
  const i = S.order[S.pos], kind = kindOf(i);
  const listening = kind === 'listen' && !show && S.results[i] === undefined;
  const fwd = S.dir === 'fwd' && kind !== 'say';          // say it: English first, this one card
  const script = L.rtl ? 'script-ar' : 'script-lat';
  const p = $('prompt'), a1 = $('a1'), a2 = $('a2');
  const setTerm = (el, cls) => { el.className = cls + ' ' + script; el.lang = L.id; el.dir = L.rtl ? 'rtl' : 'ltr'; el.textContent = w.term; };
  const setPlain = (el, cls, text, lang) => { el.className = cls; el.lang = lang || 'en'; el.dir = 'ltr'; el.textContent = text || ''; };
  if (fwd){
    setTerm(p, 'prompt');
    setPlain(a1, 'a1 en', w.en);
    if (L.rom) setPlain(a2, 'a2 rom', w.rom); else setPlain(a2, 'a2', '');
  } else {
    setPlain(p, 'prompt en', w.en);
    setTerm(a1, 'a1');
    if (L.rom) setPlain(a2, 'a2 rom', w.rom); else setPlain(a2, 'a2', '');
  }
  a2.hidden = !a2.textContent;
  p.hidden = listening; $('listen').hidden = !listening;
  card.classList.toggle('listening', listening);
  $('setName').textContent = w.set;
  $('setLang').textContent = L.name;
  $('setIcon').setAttribute('d', setIconPath(w.set));
  renderExamples(w);
  const wordKey = L.id + '|' + S.pos + '|' + keyOf(w);
  if (wordKey !== ui.spokenKey){ stopAudio(); ui.spokenKey = wordKey; }
  $('missBtn').classList.toggle('off', !show); $('okBtn').classList.toggle('off', !show);
  $('speakBtn').hidden = !show; $('revealBtn').hidden = show;
  $('answer').hidden = !show;
  card.classList.toggle('open', show);
  $('hint').hidden = show;
  $('hint').textContent = 'Tap to show the answer';
  card.toggleAttribute('data-flipped', hasFlipped());
  const word = [w.term, L.id], meaning = [w.en, 'en'], asked = fwd ? word : meaning;
  if (listening) announce(['Listening card', 'en']);
  else if (S.checks[i]?.gap || (kind === 'gap' && S.results[i] === undefined)) announce(['Fill the gap card', 'en']);    // the word is the answer
  else announce(...(show && !S.checks[i] ? [asked, fwd ? meaning : word] : [asked]));
  renderCheck(w);                                     // takes the card over when this one has to be earned
  prefetchAudio();
}

function renderNextGoals(){
  if (!S.done) return;
  $('sumNext').replaceChildren(...nextGoals().map(text => {
    const li = document.createElement('li'); li.textContent = text; return li;
  }));
}

export function renderAll(){ renderMenu(); renderProgress(); renderStrip(); renderCard(); }

const PARTS = { menu: renderMenu, progress: renderProgress, strip: renderStrip, card: renderCard };
/* Called by dispatch with {changed, anim}. Redraws only what changed; anim.js reads anim. */
let heard = '';        // the listening card that has already played itself
export function update(res){
  const ctx = beforeUpdate(res);          // snapshot of the outgoing card, if it will animate
  for (const part of ['menu', 'progress', 'strip', 'card']) if (res.changed.includes(part)) PARTS[part]();
  renderFloor(res);
  renderNextGoals();                                   // after the floor, which hatches and grows
  // in the same tap that turned it, or a phone won't play it
  const saying = (res.type === 'reveal' || res.type === 'check') && sayOn();
  if (saying) speak();
  // a listening card plays as it arrives, inside the same tap where there was one, or a phone won't play it
  if (res.anim === 'set-change') heard = '';
  const i = S.order[S.pos], listening = !S.done && S.order.length && !S.revealed && S.results[i] === undefined && kindOf(i) === 'listen';
  const key = listening ? L.id + '|' + S.pos + '|' + WORDS[i].id : '';
  const playing = listening && key !== heard;
  heard = key;
  if (playing) speak(true);
  // a right answer chirps (nothing for a miss), except over the word being said
  if (res.right && !saying && !playing) chirp(res.up ? 'up' : 'right', L.id, null);
  if (res.firstFlip) $('tip').hidden = false;          // once ever; gone when closed or a card is marked
  else if (res.type === 'mark') $('tip').hidden = true;
  fitCard();                               // after the floor, which decides how tall the card is
  afterUpdate(res, ctx);
  if (res.goalMet && !reduced())
    $('goalRing').animate([{ scale: '1' }, { scale: '1.6' }, { scale: '1' }], { duration: DUR.slow * 1.5, easing: EASE.enter });
}
