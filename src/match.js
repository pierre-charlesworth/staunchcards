/* The typed check's matching, pure functions only (no DOM, no storage). A word here is { id, set, en, accept }. */

/* Lower case, no punctuation, no leading to/a/an/the. The last word is never stripped, so "to" is still an answer. */
function tidy(s){
  const words = s.toLowerCase().replace(/['’]/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim().split(' ');
  while (words.length > 1 && /^(to|a|an|the)$/.test(words[0])) words.shift();
  return words.join(' ');
}
const unbracket = s => s.replace(/\([^)]*\)/g, ' ');
/* Brackets are ignored: "to know (a fact)" means "know". A meaning that is all brackets keeps its contents. */
export const norm = s => tidy(unbracket(s)) || tidy(s);

const SPLIT = /[;,\/]/;
/* Every answer that is right for a word: each part of its card meaning, the meaning as a whole, and its accept list. */
export function meanings(w){
  const bare = unbracket(w.en).trim() ? unbracket(w.en) : w.en;
  const parts = bare.split(/[;,]/).concat(w.accept || []);
  return [...new Set([...parts.map(norm), norm(w.en), tidy(w.en)].filter(Boolean))];   // tidy: brackets typed without ( )
}
/* Every answer to any word of a language, so a typo that spells another one is not forgiven. */
export const vocabulary = words => new Set(words.flatMap(meanings));

/* At most one typo: a letter added, dropped or changed, or two neighbours swapped. */
export function oneTypo(a, b){
  if (a === b) return true;
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  if (a.length === b.length)
    return a.slice(i + 1) === b.slice(i + 1) || (a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2));
  const [long, short] = a.length > b.length ? [a, b] : [b, a];
  return long.slice(i + 1) === short.slice(i);
}
export const TYPO_LETTERS = 5;   // shorter answers must be exact

/* Is what was typed a right meaning of the word? vocab: vocabulary() of the word's language. */
export function isCorrect(typed, w, vocab){
  const right = meanings(w);
  const one = t => !!t && (right.includes(t) ||
    (!vocab.has(t) && right.some(m => m.replace(/ /g, '').length >= TYPO_LETTERS && oneTypo(t, m))));
  if (one(norm(typed)) || one(tidy(typed))) return true;       // brackets typed out or left out
  const parts = typed.split(SPLIT).filter(p => p.trim());     // "hi, goodbye": every part has to be right
  return parts.length > 1 && parts.every(p => one(norm(p)));
}

/* A small seeded random number generator, so a card's choices hold still across redraws and reloads. */
function random(seed){
  let h = 2166136261;
  for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
}
function shuffle(a, rnd){
  for (let i = a.length - 1; i > 0; i--){ const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
/* The word and three others to pick from: its own set first, and never one that shares a meaning with it or each other. */
export function choices(word, words, seed, n = 4){
  const rnd = random(seed), taken = new Set(meanings(word)), out = [word];
  const others = shuffle(words.filter(w => w.id !== word.id), rnd);
  others.sort((a, b) => (b.set === word.set) - (a.set === word.set));
  for (const w of others){
    if (out.length === n) break;
    const m = meanings(w);
    if (m.some(x => taken.has(x))) continue;
    m.forEach(x => taken.add(x)); out.push(w);
  }
  return shuffle(out, rnd);
}

/* "Accept my answer": once a day, over both languages. list: the answers accepted so far, { day, lang, id, typed }. */
export const canAccept = (list, today) => !list.some(a => a.day === today);
