/* Every read and write of localStorage goes through here, so that nothing is lost quietly:
   - a saved record that can't be read is copied to vocab-damaged-<key> before anything can write over it;
   - a write that fails is reported.
   onProblem(fn) is told 'damaged' or 'unsaved'; main.js turns those into messages. */
export const DAMAGED_PREFIX = 'vocab-damaged-';
let report = () => {};
const early = [];                         // problems met before anyone was listening
let listening = false;
export function onProblem(fn){ report = fn; listening = true; for (const p of early.splice(0)) fn(p); }
const problem = kind => listening ? report(kind) : early.push(kind);

export function get(key){ try { return localStorage.getItem(key); } catch(e){ return null; } }
/* False when the value could not be saved: storage is full or blocked. */
export function set(key, value){
  try { localStorage.setItem(key, value); return true; }
  catch(e){ problem('unsaved'); return false; }
}
export const setJSON = (key, value) => set(key, JSON.stringify(value));

export const isObject = v => !!v && typeof v === 'object' && !Array.isArray(v);

/* The parsed record, or null when there is none or it can't be used. valid(value) says whether it can.
   The first unreadable copy of each record is kept; a later one does not replace it. */
export function getJSON(key, valid = isObject){
  const raw = get(key);
  if (raw === null) return null;
  let value;
  try { value = JSON.parse(raw); } catch(e){ value = undefined; }
  if (value !== undefined && valid(value)) return value;
  if (get(DAMAGED_PREFIX + key) === null) set(DAMAGED_PREFIX + key, raw);
  problem('damaged');
  return null;
}

/* Ask the browser not to clear the progress when space runs short or the site goes unused. It may say no. */
let asked = false;
export function keepData(){
  if (asked) return;
  asked = true;
  try { navigator.storage?.persist?.().catch(() => {}); } catch(e){}
}
