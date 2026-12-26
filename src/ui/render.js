import { $ } from '../dom.js';
import { S, L, WORDS, srs, missed, ui, MISSED_NOTE, DUE_NOTE, keyOf, idxsFor } from '../state.js';
import { stopAudio, prefetchAudio } from '../audio.js';
import { hasFlipped } from '../store.js';
import { renderLangs, renderChips } from './menu.js';
import { claimAwards } from '../awards.js';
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

function tally(){
  const results = Object.values(S.results);
  const n = v => results.filter(r => r === v).length;
  return { okN: n('ok'), missN: n('miss'), skipN: n('skip'), marked: results.length };
}

/* Menu: language buttons, set chips, switches. Redrawn only when it opens or language, set, missed count or switches change. */
export function renderMenu(){
  renderLangs();
  renderChips();
  $('sub').textContent = L.name + ' · ' + WORDS.length + ' words. Order within each set is approximate, not a strict frequency rank.';
  $('dirBtn').textContent = S.dir === 'fwd' ? L.name + ' → English' : 'English → ' + L.name;
  $('quizBtn').setAttribute('aria-pressed', String(S.quiz));
  $('shuffleBtn').setAttribute('aria-pressed', String(S.shuffle));
  $('romBtn').hidden = !L.rom;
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
  $('where').textContent = S.set === '__missed' ? 'Missed words' : S.set === '__due' ? 'Due today' : S.set;
  $('where').dataset.lang = L.name;                  // shown on the back of the card, not here
  $('fill').style.width = n ? (100 * S.pos / n) + '%' : '0';
  $('posBig').textContent = n ? Math.min(S.pos + 1, n) : '';
  $('posOf').textContent = n ? '/' + n : '';
  $('pos').textContent = prevMark === 'skip' ? 'Skipped' : prevMark ? 'Marked ' + (prevMark === 'ok' ? 'got it' : 'missed') : '';
  $('score').textContent = marked ? okN + ' got it · ' + missN + ' missed' : '';
  $('backBtn').disabled = !n || (!S.done && S.pos === 0);
  $('fwdBtn').disabled = !n || S.done || prevMark === undefined;
}

/* The card (or the end-of-round summary). Text and attributes are updated in place. */
export function renderCard(){
  const n = S.order.length;
  const { okN, missN, skipN } = tally();
  if (!n || S.done) renderCheck(null);
  $('note').textContent = S.set === '__missed' ? MISSED_NOTE : S.set === '__due' ? DUE_NOTE : ((L.notes && L.notes[S.set]) || '');
  const card = $('card'), sum = $('summary');
  if (!n){
    stopAudio(); ui.spokenKey = '';
    delete card.dataset.tier; $('tier').hidden = true;
    $('cardbar').hidden = true;
    sum.hidden = true; card.hidden = false; $('award').hidden = true;
    $('prompt').className = 'prompt en'; $('prompt').textContent = 'Nothing here yet'; card.classList.remove('open');
    $('answer').hidden = true; $('hint').hidden = false; $('hint').textContent = 'Open the menu and pick a set to start.';
    return;
  }
  if (S.done){
    stopAudio(); ui.spokenKey = '';
    card.hidden = true; sum.hidden = false;
    $('sumText').textContent = okN + ' of ' + n + ' got it, ' + missN + ' missed.' + (skipN ? ' ' + skipN + ' skipped.' : '');
    $('sumGains').replaceChildren(...gainLines(Object.values(S.gains), S.goalMet).map(text => {
      const li = document.createElement('li'); li.textContent = text; return li;
    }));
    const won = claimAwards();                        // empty on every later redraw, so the bar is left as it is
    if (won.length){
      $('awardText').textContent = won.map(a => '🏅 ' + a.name + ': ' + a.when).join('\n');
      $('award').hidden = false;
    }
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
  const show = S.revealed || S.quiz;
  const script = L.rtl ? 'script-ar' : 'script-lat';
  const p = $('prompt'), a1 = $('a1'), a2 = $('a2');
  const setTerm = (el, cls) => { el.className = cls + ' ' + script; el.lang = L.id; el.dir = L.rtl ? 'rtl' : 'ltr'; el.textContent = w.term; };
  const setPlain = (el, cls, text, lang) => { el.className = cls; el.lang = lang || 'en'; el.dir = 'ltr'; el.textContent = text || ''; };
  if (S.dir === 'fwd'){
    setTerm(p, 'prompt');
    setPlain(a1, 'a1 en', w.en);
    if (L.rom) setPlain(a2, 'a2 rom', w.rom); else setPlain(a2, 'a2', '');
  } else {
    setPlain(p, 'prompt en', w.en);
    setTerm(a1, 'a1');
    if (L.rom) setPlain(a2, 'a2 rom', w.rom); else setPlain(a2, 'a2', '');
  }
  a2.hidden = !a2.textContent;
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
  renderCheck(w);                                     // takes the card over when this one has to be earned
  prefetchAudio();
}

export function renderAll(){ renderMenu(); renderProgress(); renderStrip(); renderCard(); }

const PARTS = { menu: renderMenu, progress: renderProgress, strip: renderStrip, card: renderCard };
/* Called by dispatch with {changed, anim}. Redraws only what changed; Phase 4 reads anim to animate. */
export function update(res){
  const ctx = beforeUpdate(res);          // snapshot of the outgoing card, if it will animate
  for (const part of ['menu', 'progress', 'strip', 'card']) if (res.changed.includes(part)) PARTS[part]();
  renderFloor(res);
  if (res.firstFlip) $('tip').hidden = false;          // once ever; gone when closed or a card is marked
  else if (res.type === 'mark') $('tip').hidden = true;
  fitCard();                               // after the floor, which decides how tall the card is
  afterUpdate(res, ctx);
  if (res.goalMet && !reduced())
    $('goalRing').animate([{ scale: '1' }, { scale: '1.6' }, { scale: '1' }], { duration: DUR.slow * 1.5, easing: EASE.enter });
}
