/* The creature's chirps, made in code from the notes in pet-life.js. Off unless switched on in the menu. */
import { CHIRPS, pitchOf } from './pet-life.js';
import { soundOn } from './prefs.js';

let audio = null;
/* Browsers only let sound start from a tap or a key, so the first of those gets the context going. */
export function unlock(){
  if (!soundOn()) return;
  try {
    audio ||= new (window.AudioContext || window.webkitAudioContext)();
    if (audio.state !== 'running') audio.resume()?.catch(() => {});
  } catch(e){}
}
export function chirp(kind, lang, species){
  if (!soundOn() || !audio || document.hidden) return;
  const pitch = species === null ? 1 : pitchOf(lang, species);
  const play = () => {
    for (const [start, length, from, to] of CHIRPS[kind]){
      const at = audio.currentTime + start, note = audio.createOscillator(), volume = audio.createGain();
      note.type = 'square';
      note.frequency.setValueAtTime(from * pitch, at);
      note.frequency.exponentialRampToValueAtTime(to * pitch, at + length);
      volume.gain.setValueAtTime(.0001, at);
      volume.gain.exponentialRampToValueAtTime(.04, at + .01);
      volume.gain.exponentialRampToValueAtTime(.0001, at + length);
      note.connect(volume).connect(audio.destination);
      note.start(at); note.stop(at + length + .02);
    }
  };
  try {
    if (audio.state === 'running') return play();
    const asked = Date.now();                                   // too late is worse than never
    audio.resume()?.then(() => { if (Date.now() - asked < 500) play(); }).catch(() => {});
  } catch(e){}
}
document.addEventListener('pointerdown', unlock, true);
document.addEventListener('keydown', unlock, true);
