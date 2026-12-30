import { $ } from './dom.js';
import { S, L, WORDS } from './state.js';

/* Audio. Plays the word's MP3 (w.audio, made by tools/make_audio.py). If a word has none, or the file fails,
   it falls back to the browser's own voice for the language (L.speech, for example "it-IT"). */
/* One <audio> element is reused for every word, so playback starts faster and iOS keeps permission to play. */
const el = new Audio();
el.preload = 'auto';
let player = null;
export function setSpeaking(on){ $('speakBtn').setAttribute('aria-pressed', String(on)); }
export function stopAudio(){
  if (player){ el.onended = el.onerror = null; el.pause(); player = null; }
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
/* auto: a listening card playing itself. If the browser wants a tap first, stay quiet and leave it to the button. */
export function speak(auto){
  if (S.done || !S.order.length) return;
  const w = WORDS[S.order[S.pos]];
  stopAudio();
  if (!w.audio) return speakFallback(w);
  const a = {};
  player = a;
  el.onended = () => { if (player === a){ player = null; setSpeaking(false); } };
  el.onerror = () => { if (player === a){ player = null; setSpeaking(false); speakFallback(w); } };
  setSpeaking(true);
  el.src = w.audio;
  warm(w);
  el.play().catch(e => { if (player === a){ player = null; setSpeaking(false); if (!(auto === true && e?.name === 'NotAllowedError')) speakFallback(w); } });
}

/* Quietly fetch the next card's MP3 so the speaker button answers instantly. The service worker keeps the copy for offline.
   Skipped when the person has Data Saver on. */
const prefetched = new Set();
function warm(w){
  if (!w || !w.audio || prefetched.has(w.audio)) return;
  prefetched.add(w.audio);
  fetch(w.audio).catch(() => prefetched.delete(w.audio));
}
export function prefetchAudio(){
  if (navigator.connection && navigator.connection.saveData) return;
  if (S.done || !S.order.length) return;
  warm(WORDS[S.order[S.pos + 1]]);
}

