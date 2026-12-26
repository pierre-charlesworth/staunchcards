import { L, WORDS, missed, setMissed } from './state.js';

export const MISSED_PREFIX = 'vocab-missed-v1-';
export const LEGACY_PREFIX = 'vocab-missed-legacy-';
export const LANG_KEY = 'vocab-language-v1';

/* The Missed list is stored as word ids. Older versions stored "term|english"; those are converted on first load.
   The untouched old list is kept once under vocab-missed-legacy-<lang>, as a fallback for one release. */
export function loadMissed(){
  try {
    let raw = localStorage.getItem(MISSED_PREFIX + L.id);
    if (raw === null && L.id === 'ar') raw = localStorage.getItem('arabic-core-missed-v1'); // older Arabic-only version
    const keys = JSON.parse(raw || '[]');
    const byOld = new Map(WORDS.map(w => [w.term + '|' + w.en, w.id]));
    const ids = new Set();
    let migrated = false;
    for (const k of keys){
      if (byOld.has(k)){ ids.add(byOld.get(k)); migrated = true; }
      else if (WORDS.some(w => w.id === k)) ids.add(k);
    }
    setMissed(ids);
    if (migrated){
      try {
        if (localStorage.getItem(LEGACY_PREFIX + L.id) === null) localStorage.setItem(LEGACY_PREFIX + L.id, raw);
        localStorage.setItem(MISSED_PREFIX + L.id, JSON.stringify([...ids]));
      } catch(e){}
    }
  } catch(e){ setMissed(new Set()); }
}
export function saveMissed(){ try { localStorage.setItem(MISSED_PREFIX + L.id, JSON.stringify([...missed])); } catch(e){} }

/* Shuffle is on unless it has been switched off in the menu. */
export const SHUFFLE_KEY = 'vocab-shuffle-v1';
export function loadShuffle(){ try { return localStorage.getItem(SHUFFLE_KEY) !== 'false'; } catch(e){ return true; } }
export function saveShuffle(on){ try { localStorage.setItem(SHUFFLE_KEY, String(on)); } catch(e){} }

/* Set at the first card flip: the front then drops its "Tap to show the answer", and the swipe tip has had its one showing. */
export const TIPS_KEY = 'vocab-tips-v1';
export function hasFlipped(){ try { return localStorage.getItem(TIPS_KEY) !== null; } catch(e){ return true; } }
export function saveFlipped(){ try { localStorage.setItem(TIPS_KEY, 'flipped'); } catch(e){} }

/* The typed answers accepted by hand, kept so the accept lists can be improved. Export progress carries them. */
export const ACCEPTED_KEY = 'vocab-accepted-v1';
export function loadAccepted(){
  try { const a = JSON.parse(localStorage.getItem(ACCEPTED_KEY) || '[]'); return Array.isArray(a) ? a : []; } catch(e){ return []; }
}
export function saveAccepted(list){ try { localStorage.setItem(ACCEPTED_KEY, JSON.stringify(list)); } catch(e){} }
