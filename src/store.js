/* Small settings: shuffle, direction, the first-flip flag and the answers accepted by hand. */
import * as store from './storage.js';

export const LANG_KEY = 'vocab-language-v1';

/* Shuffle is on unless it has been switched off in the menu. */
export const SHUFFLE_KEY = 'vocab-shuffle-v1';
export const loadShuffle = () => store.get(SHUFFLE_KEY) !== 'false';
export const saveShuffle = on => store.set(SHUFFLE_KEY, String(on));

/* Which way round the cards are asked: 'fwd' (foreign to English), 'rev', or null when never chosen. */
export const DIR_KEY = 'vocab-dir-v1';
export function loadDir(){ const d = store.get(DIR_KEY); return d === 'fwd' || d === 'rev' ? d : null; }
export const saveDir = d => store.set(DIR_KEY, d);

/* Set at the first card flip: the front then drops its "Tap to show the answer", and the swipe tip has had its one showing. */
export const TIPS_KEY = 'vocab-tips-v1';
export function hasFlipped(){ try { return localStorage.getItem(TIPS_KEY) !== null; } catch(e){ return true; } }
export const saveFlipped = () => store.set(TIPS_KEY, 'flipped');

/* The typed answers accepted by hand, kept so the accept lists can be improved. Export progress carries them. */
export const ACCEPTED_KEY = 'vocab-accepted-v1';
export const loadAccepted = () => store.getJSON(ACCEPTED_KEY, Array.isArray) || [];
export const saveAccepted = list => store.setJSON(ACCEPTED_KEY, list);
