import { L, missed, setMissed } from './state.js';

export const MISSED_PREFIX = 'vocab-missed-v1-';
export const LANG_KEY = 'vocab-language-v1';

export function loadMissed(){
  try {
    let raw = localStorage.getItem(MISSED_PREFIX + L.id);
    if (raw === null && L.id === 'ar') raw = localStorage.getItem('arabic-core-missed-v1'); // older Arabic-only version
    setMissed(new Set(JSON.parse(raw || '[]')));
  } catch(e){ setMissed(new Set()); }
}
export function saveMissed(){ try { localStorage.setItem(MISSED_PREFIX + L.id, JSON.stringify([...missed])); } catch(e){} }
