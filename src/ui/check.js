/* The check, shown on the card in place of front and back: type the meaning (foreign to English), pick the word from
   four (English to foreign), or with mixed cards pick the word missing from a sentence. The rules are in match.js; actions.js does the grading. */
import { $ } from '../dom.js';
import { S, L, WORDS, srs, isCheck, kindOf } from '../state.js';
import { dispatch, go } from '../actions.js';
import { choices, canAccept, gap, bare } from '../match.js';
import { canRegrade } from '../srs.js';
import { loadAccepted } from '../store.js';
import { dayKey } from '../srs-core.js';

let shownKey = '';   // which card and direction the panel is showing, so a redraw keeps what has been typed

const foreign = (el, cls, text) => { el.className = cls + ' ' + (L.rtl ? 'script-ar' : 'script-lat'); el.lang = L.id; el.dir = L.rtl ? 'rtl' : 'ltr'; el.textContent = text; };
const english = (el, cls, text) => { el.className = cls; el.lang = 'en'; el.dir = 'ltr'; el.textContent = text; };

/* w: the word on the card, or null when there is no card. Called after the card itself has been drawn. */
export function renderCheck(w){
  const card = $('card'), panel = $('check');
  const i = S.order[S.pos], on = !!w && isCheck(i), c = on ? S.checks[i] : null;
  panel.hidden = !on; $('cardBody').hidden = on;
  card.classList.toggle('checking', on);
  card.classList.toggle('answered', !!c);
  if (!on){ shownKey = ''; return; }
  card.classList.remove('open');
  // only the speaker, and only once answered: it would give the word away before
  $('cardbar').hidden = !c;
  if (c){
    $('missBtn').classList.add('off'); $('okBtn').classList.add('off');
    $('speakBtn').hidden = false; $('revealBtn').hidden = true;
  }
  const asGap = c ? !!c.gap : kindOf(i) === 'gap';
  const seed = w.id + dayKey();
  const g = asGap ? gap(w, Number(dayKey().slice(-2)) % 2) : null;      // the two sentences take turns by the day
  const typing = S.dir === 'fwd' && !asGap;                               // a gap with no sentence to cut asks from English
  const key = L.id + '|' + S.pos + '|' + w.id + '|' + S.dir + '|' + asGap;
  panel.classList.toggle('gap', !!g);
  if (g) sentence($('checkWord'), g, !!c);
  else if (typing){ foreign($('checkWord'), 'check-word', w.term); english($('checkRom'), 'check-rom rom', L.rom ? w.rom : ''); }
  else { english($('checkWord'), 'check-word', w.en); $('checkRom').textContent = ''; }
  // a gap's translation says which word is wanted; its romanisation would give it away, so that waits
  if (g) english($('checkRom'), 'check-rom', g.ex.en);
  $('checkSaid').textContent = g && c && L.rom ? g.ex.rom || '' : '';
  $('checkSaid').hidden = !$('checkSaid').textContent;
  $('checkRom').hidden = !$('checkRom').textContent;
  if (key !== shownKey){ shownKey = key; $('checkInput').value = ''; }
  $('checkAsk').hidden = !!c;
  $('checkResult').hidden = !c;
  $('checkForm').hidden = !typing;
  $('checkWhy').textContent = typing ? 'Type the meaning to move this word up.'
    : srs[w.id]?.b === 5 ? (g ? 'Pick the missing word.' : 'Pick the word.')
    : g ? 'Pick the missing word to move it up.' : 'Pick the word to move it up.';
  const box = $('checkChoices');
  box.hidden = typing;
  box.replaceChildren(...(typing || c ? [] : choices(w, WORDS, seed).map(o => {
    const b = document.createElement('button'); b.type = 'button';
    foreign(b, 'tog', g?.short ? bare(o.term) : o.term);      // as the sentence takes it
    b.addEventListener('click', () => dispatch({ type: 'check', pick: o.id }));
    return b;
  })));
  if (!c) return;
  $('checkResult').dataset.r = c.r;
  $('checkVerdict').textContent = c.accepted ? '✓ Accepted' : c.r === 'ok' ? '✓ Correct' : c.r === 'skip' ? 'Skipped' : '✗ Missed';
  if (typing) english($('checkAnswer'), 'check-answer', w.en);
  else foreign($('checkAnswer'), 'check-answer', w.term);
  const typed = c.r === 'miss' && c.typed, offer = typed && canAccept(loadAccepted(), dayKey()) && canRegrade(w.id);
  $('checkTyped').textContent = typed ? 'You typed: ' + c.typed : '';
  $('checkAccept').hidden = !offer;
}

/* The sentence with its word left out, or put back and marked once answered. */
function sentence(el, g, answered){
  foreign(el, 'check-sentence', '');
  const blank = document.createElement(answered ? 'mark' : 'span');
  blank.className = 'blank';
  blank.textContent = answered ? g.answer : '_____';
  if (!answered) blank.setAttribute('aria-label', 'blank');
  el.append(g.before, blank, g.after);
}

/* Taps in here never turn the card. */
$('check').addEventListener('click', e => e.stopPropagation());
$('checkForm').addEventListener('submit', e => {
  e.preventDefault();
  if (dispatch({ type: 'check', typed: $('checkInput').value })){ $('checkInput').blur(); $('checkNext').focus({ preventScroll: true }); }
});
$('checkSkip').addEventListener('click', () => dispatch({ type: 'skip' }));
$('checkAccept').addEventListener('click', () => dispatch({ type: 'accept' }));
$('checkNext').addEventListener('click', () => go(S.pos + 1));
/* With the keyboard up, bring the card to the top of what is left, so the word and the box stay in sight. */
$('checkInput').addEventListener('focus', () => setTimeout(() => $('card').scrollIntoView({ block: 'start' }), 300));
