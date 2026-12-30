/* The typed check, shown on the card in place of front and back: type the meaning (foreign to English), or pick the word
   from four (English to foreign). The rules are in match.js; actions.js does the grading. */
import { $ } from '../dom.js';
import { S, L, WORDS, isCheck } from '../state.js';
import { dispatch, go } from '../actions.js';
import { choices, canAccept } from '../match.js';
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
  const fwd = S.dir === 'fwd', key = L.id + '|' + S.pos + '|' + w.id + '|' + S.dir;
  if (fwd){ foreign($('checkWord'), 'check-word', w.term); english($('checkRom'), 'check-rom rom', L.rom ? w.rom : ''); }
  else { english($('checkWord'), 'check-word', w.en); $('checkRom').textContent = ''; }
  $('checkRom').hidden = !$('checkRom').textContent;
  if (key !== shownKey){ shownKey = key; $('checkInput').value = ''; }
  $('checkAsk').hidden = !!c;
  $('checkResult').hidden = !c;
  $('checkForm').hidden = !fwd;
  $('checkWhy').textContent = fwd ? 'Type the meaning to move this word up.' : 'Pick the word to move it up.';
  const box = $('checkChoices');
  box.hidden = fwd;
  box.replaceChildren(...(fwd || c ? [] : choices(w, WORDS, w.id + dayKey()).map(o => {
    const b = document.createElement('button'); b.type = 'button';
    foreign(b, 'tog', o.term);
    b.addEventListener('click', () => dispatch({ type: 'check', pick: o.id }));
    return b;
  })));
  if (!c) return;
  $('checkResult').dataset.r = c.r;
  $('checkVerdict').textContent = c.accepted ? '✓ Accepted' : c.r === 'ok' ? '✓ Correct' : c.r === 'skip' ? 'Skipped' : '✗ Missed';
  if (fwd) english($('checkAnswer'), 'check-answer', w.en);
  else foreign($('checkAnswer'), 'check-answer', w.term);
  const typed = c.r === 'miss' && c.typed, offer = typed && canAccept(loadAccepted(), dayKey()) && canRegrade(w.id);
  $('checkTyped').textContent = typed ? 'You typed: ' + c.typed : '';
  $('checkAccept').hidden = !offer;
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
