/* The pet's rules, pure functions only (no DOM, no storage). See docs/ARCHITECTURE.md.
   Record per language: { s: species number or null while still an egg, day: 'YYYY-MM-DD', fed: word ids that dropped food that day,
   born: the day it hatched, which hunger counts from,
   f: form, 0 baby, 1 middle, 2 final,
   days: this language's own daily-goal record, in the same shape as the app's (see recordDay),
   items: the home items earned, by id } */
import { stageOf } from './srs-core.js';

/* Words answered, right or wrong, before the egg hatches: low enough to happen in the first session. */
export const hatchAt = goal => goal === 5 ? 5 : 10;
export const answeredCount = (srs, ids) => ids.filter(id => srs[id]?.n > 0).length;

/* Five lines per language, three forms each, in the order of the rows in public/pet/sprites.png (tools/make_sprites.py). */
export const LINES = {
  ar: [
    { names: ['Hubblet', 'Habibee', 'Queen Habeebti'], words: 'ḥubb love · ḥabībī my love', fx: 'heart' },
    { names: ['Jamal', 'Jameel', 'Jamalik'], words: 'jamal camel · jamīl beautiful · malik king', fx: 'spark' },
    { names: ['Kalboo', 'Qalbi', 'Qalbi Kabeer'], words: 'kalb dog · qalb heart · kabīr big', fx: 'heart' },
    { names: ['Shwayama', 'Yallama', 'Khalaslama'], words: 'shwayya a little · yalla let’s go · khalaṣ done', fx: 'spark' },
    { names: ['Hilalarva', 'Qamoth', 'Badr Moth'], words: 'hilāl crescent · qamar moon · badr full moon', fx: 'moon' },
  ],
  it: [
    { names: ['Miciao', 'Ciaow', 'Ciaone'], words: 'micio kitty · ciao hi · ciaone big cheeky bye', fx: 'note' },
    { names: ['Gufino', 'Buongufo', 'Gufissimo'], words: 'gufo owl · buongiorno good day · -issimo very', fx: 'sun' },
    { names: ['Grazietta', 'Graziraffe', 'Milleraffe'], words: 'grazie thanks · mille a thousand', fx: 'flower' },
    { names: ['Amorino', 'Amoray', 'Amorone'], words: 'amore love · amorino little cupid · -one big', fx: 'heart' },
    { names: ['Allorino', 'Allorikeet', 'Alloro'], words: 'allora so, well then · alloro laurel', fx: 'leaf' },
  ],
};

export const familiarCount = (srs, ids) => ids.filter(id => { const s = stageOf(srs[id]); return s === 'familiar' || s === 'known'; }).length;
export const cracks = (n, at) => n >= .7 * at ? 2 : n >= .3 * at ? 1 : 0;

/* The sprite sheet row: three egg rows, then 5 lines x 3 forms for Arabic, then the same for Italian. */
export const spriteRow = (lang, species, form, answered = 0, at = 10) =>
  species === null ? cracks(answered, at) : 3 + (lang === 'it' ? 15 : 0) + species * 3 + form;

export const ITEM_AT = 15;   // words at Familiar or better in one group
/* In the order of the cells in public/pet/items.png (tools/make_items.py). */
export const ITEMS = [
  { id: 'marbles', group: 'Little words' },
  { id: 'ball', group: 'Verbs' },
  { id: 'skateboard', group: 'More verbs' },
  { id: 'pot', group: 'Home and food' },
  { id: 'suitcase', group: 'Town and travel' },
  { id: 'lamp', group: 'Work and study' },
  { id: 'plant', group: 'Body, health and nature' },
  { id: 'globe', group: 'Places, body & nature' },
  { id: 'paint', group: 'Adjectives, colours & numbers' },
  { id: 'bunting', group: 'Describing and linking words' },
  { id: 'clock', group: 'People, time & food' },
];

/* Each item's own fixed place along the back of a floor w pixels wide (canvas pixels, half of CSS pixels). */
export const itemSpot = (id, w) => Math.round((ITEMS.findIndex(i => i.id === id) + .5) * w / ITEMS.length);

export const TAP_REACH = 11;    // canvas pixels either side, so a target is 44 CSS pixels wide
/* The earned item a tap lands on, or undefined. back: the line the items stand on; the target is 44 CSS pixels tall.
   Neighbours are closer than 44px, so where two reach, the nearer one wins. */
export function itemAt(x, y, earned, w, back){
  if (y <= back - 19 || y > back + 3) return undefined;
  const away = i => Math.abs(x - itemSpot(i.id, w));
  return ITEMS.filter(i => earned.includes(i.id) && away(i) < TAP_REACH).sort((a, b) => away(a) - away(b))[0];
}

/* Adds the items whose group has reached ITEM_AT. Earned items stay, even if words slip later. */
export function earnItems(rec, words, srs){
  const has = ITEMS.filter(i => rec.items.includes(i.id) || familiarCount(srs, words.filter(w => w.set === i.group).map(w => w.id)) >= ITEM_AT).map(i => i.id);
  return has.length === rec.items.length ? rec : { ...rec, items: has };
}

/* A clean record from whatever was stored. */
export function toRecord(raw){
  const r = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  return {
    s: Number.isInteger(r.s) && r.s >= 0 && r.s < 5 ? r.s : null,
    day: typeof r.day === 'string' ? r.day : '',
    fed: Array.isArray(r.fed) ? r.fed.filter(x => typeof x === 'string') : [],
    f: r.f === 1 || r.f === 2 ? r.f : 0,
    born: typeof r.born === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(r.born) ? r.born : '',
    days: r.days && typeof r.days === 'object' && !Array.isArray(r.days) ? r.days : {},
    items: Array.isArray(r.items) ? ITEMS.map(i => i.id).filter(id => r.items.includes(id)) : [],
  };
}

/* A word moved up. Each word drops food once a day, so going back and marking it again adds nothing. */
export function feed(rec, id, today){
  const fed = rec.day === today ? rec.fed : [];
  if (fed.includes(id)) return { rec, drop: false };
  return { rec: { ...rec, day: today, fed: [...fed, id] }, drop: true };
}

/* Hatches once, into a random line, and never goes back to being an egg. */
export function hatch(rec, answered, goal, random = Math.random){
  if (rec.s !== null || answered < hatchAt(goal)) return rec;
  return { ...rec, s: Math.floor(random() * 5) };
}

export const MIDDLE_AT = 100;   // words at Familiar or better
export const FINAL_AT = 200;    // words at Known
export const knownCount = (srs, ids) => ids.filter(id => stageOf(srs[id]) === 'known').length;

/* A creature grows when its numbers are reached, and never goes back if words slip later. */
export function evolve(rec, familiar, known){
  if (rec.s === null) return rec;
  let f = rec.f;
  if (f === 0 && familiar >= MIDDLE_AT) f = 1;
  if (f === 1 && known >= FINAL_AT) f = 2;
  return f === rec.f ? rec : { ...rec, f };
}

/* Days unfed before each mood. Meeting the daily goal is a feed. */
export const HUNGRY = 1, SAD = 3, BAG = 7, GONE = 14, RETURN_DAYS = 2;
const daysBetween = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);

/* Worked out afresh from the goal days since hatching, so nothing about running away needs saving.
   mood: full, hungry, sad, bag or gone. back: goal days met since it left. */
export function care(born, days, today){
  let last = born, gone = false, back = 0;
  for (const d of Object.keys(days).filter(k => days[k]?.goal && k >= born && k <= today).sort()){
    if (!gone && daysBetween(last, d) >= GONE){ gone = true; back = 0; }
    if (gone && ++back >= RETURN_DAYS) gone = false;
    last = d;
  }
  const gap = daysBetween(last, today);
  if (!gone && gap >= GONE){ gone = true; back = 0; }
  const mood = gone ? 'gone' : gap >= BAG ? 'bag' : gap >= SAD ? 'sad' : gap >= HUNGRY ? 'hungry' : 'full';
  return { mood, back: gone ? back : 0 };
}

export const SAY_MAX = 30;       // longest example sentence that fits in a bubble
export const SHAKY_SHARE = .75;  // how often it picks a word still being learned over one already Familiar

const tokens = text => text.toLowerCase().split(/[^\p{L}\p{M}]+/u).filter(Boolean);

/* Something for a creature to mutter: { id, text, help } from a word already met, or null.
   Never the card on screen (avoid), nor a sentence containing it. group narrows it to one word set.
   A word still being learned comes with its meaning; a Familiar one is left to be read. */
export function chatter(words, srs, missed, { form = 0, avoid = null, group = null, ar = false } = {}, random = Math.random){
  const shaky = [], strong = [];
  for (const w of words){
    if ((group && w.set !== group) || (avoid && (w.id === avoid.id || w.term === avoid.term || w.en === avoid.en))) continue;
    if (!srs[w.id] && !missed.has(w.id)) continue;
    const s = stageOf(srs[w.id]);
    (!missed.has(w.id) && (s === 'familiar' || s === 'known') ? strong : shaky).push(w);
  }
  const pool = shaky.length && (!strong.length || random() < SHAKY_SHARE) ? shaky : strong;
  if (!pool.length) return null;
  const w = pool[Math.floor(random() * pool.length)], help = meaning => pool === shaky ? meaning : '';
  if (form === 2){
    const held = avoid ? avoid.term.toLowerCase() : null;
    const fits = (w.ex || []).filter(e => e.t.length <= SAY_MAX && !(held && tokens(e.t).includes(held)));
    if (fits.length){ const e = fits[Math.floor(random() * fits.length)]; return { id: w.id, text: e.t, help: help(e.en) }; }
  }
  const mark = form === 0 ? '' : random() < .5 ? '!' : ar ? '؟' : '?';
  return { id: w.id, text: w.term + mark, help: help(w.en) };
}
