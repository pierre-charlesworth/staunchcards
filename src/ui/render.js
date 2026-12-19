import { $ } from '../dom.js';
import { S, L, WORDS, missed, ui, MISSED_NOTE, keyOf } from '../state.js';
import { stopAudio, prefetchAudio } from '../audio.js';
import { renderLangs, renderChips } from './menu.js';
import { renderStrip } from './strip.js';
import { renderExamples } from './card.js';

export function render(){
  renderLangs();
  renderChips();
  $('sub').textContent = L.name + ' · ' + WORDS.length + ' words. Order within each set is approximate, not a strict frequency rank.';
  $('note').textContent = S.set === '__missed' ? MISSED_NOTE : ((L.notes && L.notes[S.set]) || '');
  $('where').textContent = L.name + ' · ' + (S.set === '__missed' ? 'Missed words' : S.set);
  $('dirBtn').textContent = S.dir === 'fwd' ? L.name + ' → English' : 'English → ' + L.name;
  $('quizBtn').setAttribute('aria-pressed', String(S.quiz));
  $('shuffleBtn').setAttribute('aria-pressed', String(S.shuffle));

  const n = S.order.length;
  const results = Object.values(S.results);
  const okN = results.filter(r => r === 'ok').length, missN = results.length - okN;
  const prevMark = !S.done && n ? S.results[S.order[S.pos]] : undefined;
  $('fill').style.width = n ? (100 * S.pos / n) + '%' : '0';
  $('posBig').textContent = n ? Math.min(S.pos + 1, n) : '';
  $('posOf').textContent = n ? '/' + n : '';
  $('pos').textContent = prevMark ? 'Marked ' + (prevMark === 'ok' ? 'got it' : 'missed') : '';
  $('score').textContent = results.length ? okN + ' got it · ' + missN + ' missed' : '';
  $('backBtn').disabled = !n || (!S.done && S.pos === 0);
  $('fwdBtn').disabled = !n || S.done || prevMark === undefined;
  renderStrip();

  const card = $('card'), sum = $('summary');
  if (!n){
    stopAudio(); ui.spokenKey = '';
    $('cardbar').hidden = true;
    sum.hidden = true; card.hidden = false;
    $('prompt').className = 'prompt en'; $('prompt').textContent = 'Nothing here yet';
    $('answer').hidden = true; $('hint').hidden = false; $('hint').textContent = 'Open the menu and pick a set to start.';
    return;
  }
  if (S.done){
    stopAudio(); ui.spokenKey = '';
    card.hidden = true; sum.hidden = false;
    $('sumText').textContent = okN + ' of ' + n + ' got it, ' + missN + ' missed.';
    $('reviewBtn').hidden = missN === 0;
    $('reviewBtn').textContent = 'Review missed (' + missN + ')';
    return;
  }
  sum.hidden = true; card.hidden = false; $('cardbar').hidden = false;
  const w = WORDS[S.order[S.pos]];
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
  $('tag').textContent = w.set;
  renderExamples(w);
  const wordKey = L.id + '|' + S.pos + '|' + keyOf(w);
  if (wordKey !== ui.spokenKey){ stopAudio(); ui.spokenKey = wordKey; }
  $('missBtn').classList.toggle('off', !show); $('okBtn').classList.toggle('off', !show);
  $('speakBtn').hidden = !show; $('revealBtn').hidden = show;
  $('answer').hidden = !show;
  $('hint').hidden = show;
  $('hint').textContent = 'Tap to show the answer';
  prefetchAudio();
}
