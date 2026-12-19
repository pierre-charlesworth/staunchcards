import { $ } from './dom.js';
import { S, L, WORDS } from './state.js';

/* Audio. Plays the word's MP3 (w.audio, made by tools/make_audio.py). If a word has none, or the file fails,
   it falls back to the browser's own voice for the language (L.speech, for example "it-IT"). */
let player = null;
export function setSpeaking(on){ $('speakBtn').setAttribute('aria-pressed', String(on)); }
export function stopAudio(){
  if (player){ player.onended = player.onerror = null; player.pause(); player = null; }
  try { window.speechSynthesis && window.speechSynthesis.cancel(); } catch(e){}
  setSpeaking(false);
}
function speakFallback(w){
  if (!('speechSynthesis' in window) || typeof SpeechSynthesisUtterance === 'undefined'){
    $('note').textContent = 'No audio for this word, and this browser has no built-in voice.';
    return;
  }
  const u = new SpeechSynthesisUtterance(w.term.replace(' / ', ', '));
  u.lang = L.speech || L.id; u.rate = 0.85;
  u.onstart = () => setSpeaking(true);
  u.onend = u.onerror = () => setSpeaking(false);
  window.speechSynthesis.speak(u);
}
export function speak(){
  if (S.done || !S.order.length) return;
  const w = WORDS[S.order[S.pos]];
  stopAudio();
  if (!w.audio) return speakFallback(w);
  const a = new Audio(w.audio);
  player = a;
  a.onended = () => { if (player === a){ player = null; setSpeaking(false); } };
  a.onerror = () => { if (player === a){ player = null; setSpeaking(false); speakFallback(w); } };
  setSpeaking(true);
  a.play().catch(() => { if (player === a){ player = null; setSpeaking(false); speakFallback(w); } });
}

