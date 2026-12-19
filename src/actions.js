import { S, WORDS, missed, keyOf, idxsFor, newDeck, hooks } from './state.js';
import { saveMissed } from './store.js';

export function pick(set){ S.set = set; newDeck(idxsFor(set)); hooks.render(); }
export function go(p){
  if (p >= S.order.length){ S.pos = S.order.length; S.done = true; S.revealed = false; }
  else { S.pos = Math.max(0, p); S.done = false; S.revealed = S.results[S.order[S.pos]] !== undefined; }
  hooks.render();
}
export function mark(ok){
  const i = S.order[S.pos], k = keyOf(WORDS[i]), prev = S.results[i];
  S.results[i] = ok ? 'ok' : 'miss';
  if (ok){ if (S.set === '__missed' || prev === 'miss') missed.delete(k); } else missed.add(k);
  saveMissed();
  go(S.pos + 1);
}

