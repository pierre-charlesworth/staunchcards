/* The pet's rules, pure functions only (no DOM, no storage). See docs/ARCHITECTURE.md.
   Record per language: { s: species number or null while still an egg, day: 'YYYY-MM-DD', fed: word ids that dropped food that day,
   born: the day it hatched, which hunger counts from,
   f: form, 0 baby, 1 middle, 2 final,
   days: this language's own daily-goal record, in the same shape as the app's (see recordDay),
   items: the home items earned, by id,
   egg: which of its language's two egg designs it has or came from, 0 or 1,
   rare: true for a creature in its line's rare colour, settled as it hatches,
   nick: this creature's nickname, if it has one. naming: true from hatching until the nickname prompt is answered,
   greeted: the study day of its last hello. cheerDay, cheered: the day and the word ids it has jumped for,
   retired: the creatures gone to the sanctuary, each { s, f, born, on: the day it retired, nick, rare },
   temper, seen, find, back: see pet-life.js,
   genes: what breeding will pass on, see genes.js. A retired creature keeps its own,
   answers: cards graded since this egg arrived, ate: food this creature has had. Both only matter once one has retired } */
import { stageOf } from './srs-core.js';
import { TEMPERS, FINDS } from './pet-life.js';

/* Words answered, right or wrong, before the egg hatches: low enough to happen in the first session. */
export const hatchAt = goal => goal === 5 ? 5 : 10;
export const answeredCount = (srs, ids) => ids.filter(id => srs[id]?.n > 0).length;

/* Five lines per language, three forms each, in the order of the rows in public/pet/sprites.png (tools/make_sprites.py). */
export const LINES = {
  ar: [
    { move: 'heart', names: ['Hubblet', 'Habibee', 'Queen Habeebti'], words: 'ḥubb love · ḥabībī my love', fx: 'heart' },
    { move: 'chew', names: ['Jamal', 'Jameel', 'Jamalik'], words: 'jamal camel · jamīl beautiful · malik king', fx: 'spark' },
    { move: 'tail', names: ['Kalboo', 'Qalbi', 'Qalbi Kabeer'], words: 'kalb dog · qalb heart · kabīr big', fx: 'heart' },
    { move: 'dash', names: ['Shwayama', 'Yallama', 'Khalaslama'], words: 'shwayya a little · yalla let’s go · khalaṣ done', fx: 'spark' },
    { move: 'glow', names: ['Hilalarva', 'Qamoth', 'Badr Moth'], words: 'hilāl crescent · qamar moon · badr full moon', fx: 'moon' },
  ],
  it: [
    { move: 'pounce', names: ['Miciao', 'Ciaow', 'Ciaone'], words: 'micio kitty · ciao hi · ciaone big cheeky bye', fx: 'note' },
    { move: 'spin', names: ['Gufino', 'Buongufo', 'Gufissimo'], words: 'gufo owl · buongiorno good day · -issimo very', fx: 'sun' },
    { move: 'stretch', names: ['Grazietta', 'Graziraffe', 'Milleraffe'], words: 'grazie thanks · mille a thousand', fx: 'flower' },
    { move: 'hover', names: ['Amorino', 'Amoray', 'Amorone'], words: 'amore love · amorino little cupid · -one big', fx: 'heart' },
    { move: 'bob', names: ['Allorino', 'Allorikeet', 'Alloro'], words: 'allora so, well then · alloro laurel', fx: 'leaf' },
  ],
};

export const familiarCount = (srs, ids) => ids.filter(id => { const s = stageOf(srs[id]); return s === 'familiar' || s === 'known'; }).length;
export const cracks = (n, at) => n >= .7 * at ? 2 : n >= .3 * at ? 1 : 0;

/* Two egg designs per language, in the order of the rows in public/pet/eggs.png. A new language needs two of its own. */
export const EGGS = { ar: ['tilework', 'night'], it: ['majolica', 'terrazzo'] };
/* An egg without a design is given one, once. Its own roll: it says nothing about what will hatch. */
export const dressEgg = (rec, random = Math.random) =>
  rec.s !== null || rec.egg !== undefined ? rec : { ...rec, egg: random() < .5 ? 0 : 1 };

/* The sprite sheet row. An egg's is in eggs.png: three crack stages per design. A creature's is in sprites.png: three
   empty rows, then 5 lines x 3 forms for Arabic, then the same for Italian.
   After those come three rows, one per form, for the owl turning its head: its back, its face alone, and no face. */
export const eggRow = (lang, egg, answered, at = 10) => ((lang === 'it' ? 2 : 0) + egg) * 3 + cracks(answered, at);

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

/* Treasures: small collectables, looks only, six per language, in the order of the cells in public/pet/treasures.png
   (tools/make_items.py), Arabic's first. */
export const TREASURES = {
  ar: [{ id: 'coffeepot', name: 'Coffee pot' }, { id: 'lantern', name: 'Lantern' }, { id: 'pomegranate', name: 'Pomegranate' },
    { id: 'datepalm', name: 'Date palm' }, { id: 'oud', name: 'Oud' }, { id: 'astrolabe', name: 'Astrolabe' }],
  it: [{ id: 'mokapot', name: 'Moka pot' }, { id: 'mask', name: 'Carnival mask' }, { id: 'lemon', name: 'Lemon branch' },
    { id: 'olivejar', name: 'Olive jar' }, { id: 'violin', name: 'Violin' }, { id: 'gondola', name: 'Gondola' }],
};
export const TREASURE_GAP = 3;          // days since the word was last answered
export const TREASURE_CHANCE = 1 / 60;
export const treasureName = id => Object.values(TREASURES).flat().find(t => t.id === id)?.name ?? '';
/* One right answer on a review, TREASURE_GAP days or more after the last, may turn one up. from: the word's record before
   this grade. The first of a language is certain, then 1 in 60. A word gives at most one. found: its id, or null. */
export function findTreasure(rec, lang, wordId, from, ok, today, random = Math.random){
  const none = { rec, found: null };
  if (!ok || !from?.n || !day(from.last) || daysBetween(from.last, today) < TREASURE_GAP) return none;
  const have = rec.treasures || [], gave = rec.gave || [];
  const left = (TREASURES[lang] || []).filter(t => !have.some(h => h.id === t.id));
  if (!left.length || gave.includes(wordId) || (have.length && random() >= TREASURE_CHANCE)) return none;
  const found = left[Math.floor(random() * left.length)].id;
  return { rec: { ...rec, treasures: [...have, { id: found, on: today }], gave: [...gave, wordId] }, found };
}
const treasures = r => {
  const list = Array.isArray(r.treasures) ? r.treasures.filter(t => t && treasureName(t.id)).map(t => ({ id: t.id, on: day(t.on) })) : [];
  const gave = Array.isArray(r.gave) ? r.gave.filter(x => typeof x === 'string') : [];
  return { ...(list.length ? { treasures: list } : {}), ...(gave.length ? { gave } : {}) };
};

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
    retired: Array.isArray(r.retired) ? r.retired.filter(isCreature).map(c => ({ s: c.s, f: c.f, born: day(c.born), on: day(c.on), ...named(c), ...colour(c), ...genes(c) })) : [],
    answers: count(r.answers),
    ate: count(r.ate),
    ...(r.egg === 0 || r.egg === 1 ? { egg: r.egg } : {}),
    ...named(r),
    ...colour(r),
    ...genes(r),
    ...(Object.hasOwn(TEMPERS, r.temper) ? { temper: r.temper } : {}),
    ...(Number.isFinite(r.seen) && r.seen > 0 ? { seen: r.seen } : {}),
    ...(r.find && Object.hasOwn(FINDS, r.find.id) && day(r.find.on) ? { find: { id: r.find.id, on: r.find.on } } : {}),
    ...(day(r.back) ? { back: r.back } : {}),
    ...(r.naming === true ? { naming: true } : {}),
    ...(day(r.greeted) ? { greeted: r.greeted } : {}),
    ...treasures(r),
    ...(day(r.cheerDay) && Array.isArray(r.cheered) ? { cheerDay: r.cheerDay, cheered: r.cheered.filter(x => typeof x === 'string') } : {}),
  };
}
const isCreature = c => !!c && typeof c === 'object' && Number.isInteger(c.s) && c.s >= 0 && c.s < 5 && [0, 1, 2].includes(c.f);
const count = n => Number.isInteger(n) && n > 0 ? n : 0;
const day = k => typeof k === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(k) ? k : '';
const colour = r => r.rare === true ? { rare: true } : {};
/* Saved genes, kept only when whole (see genes.js). */
const pair = (g, ok) => Array.isArray(g) && g.length === 2 && g.every(ok);
const isMove = m => Object.values(LINES).some(lines => lines.some(l => l.move === m));
const genes = ({ genes: g }) => g && pair(g.colour, a => a === 'n' || a === 'r') && pair(g.move, isMove) && pair(g.temper, t => Object.hasOwn(TEMPERS, t))
  ? { genes: { colour: [...g.colour], move: [...g.move], temper: [...g.temper] } } : {};
const named = r => { const nick = cleanNick(r.nick); return nick ? { nick } : {}; };

/* Nicknames: trimmed, at most NICK_MAX characters, and only ever shown as plain text. */
export const NICK_MAX = 12;
export const cleanNick = text => typeof text !== 'string' ? '' : [...text.replace(/\s+/g, ' ').trim()].slice(0, NICK_MAX).join('').trim();
/* "Nickname · Species", or just the species. A right-to-left nickname is isolated, so the dot stays between the two. */
export const fullName = (species, nick) => !nick ? species
  : (/[\u0590-\u08ff\ufb1d-\ufefc]/.test(nick) ? '\u2068' + nick + '\u2069' : nick) + ' · ' + species;
/* Names (or renames) the creature; empty text takes the nickname away. null: the prompt was skipped, the name stays. */
export function rename(rec, text){
  if (rec.s === null) return rec;
  const { naming, nick, ...rest } = rec, next = text === null ? nick : cleanNick(text);
  return next ? { ...rest, nick: next } : rest;
}

/* The sanctuary. A creature fed on RETIRE_AFTER days may retire there, if the person chooses. */
export const RETIRE_AFTER = 30;
/* Days its language's goal was met since it hatched. */
export const fedDays = (rec, today) => rec.s === null || !rec.born ? 0
  : Object.keys(rec.days).filter(k => rec.days[k]?.goal && k >= rec.born && k <= today).length;
export const canRetire = (rec, today) => fedDays(rec, today) >= RETIRE_AFTER;
/* The creature goes to the sanctuary and a new egg takes the floor. The goal days, the items and today's food stay. */
export function retire(rec, today){
  if (!canRetire(rec, today)) return rec;
  const { nick, naming, rare, egg, temper, find, genes: kept, ...rest } = rec;
  return { ...rest, s: null, f: 0, born: '', answers: 0, ate: 0,
    retired: [...rec.retired, { s: rec.s, f: rec.f, born: rec.born, on: today, ...(nick ? { nick } : {}), ...(rare ? { rare } : {}), ...(kept ? { genes: kept } : {}) }] };
}
/* The collection book, worked out from the records, so creatures from before it count too and nothing new is saved.
   Per line and form: { met, rare }. A creature in form f has been through every form before it. */
export function collection(rec){
  const had = [...rec.retired, ...(rec.s === null ? [] : [rec])];
  return [0, 1, 2, 3, 4].map(s => [0, 1, 2].map(f => {
    const these = had.filter(c => c.s === s && c.f >= f);
    return { met: these.length > 0, rare: these.some(c => c.rare) };
  }));
}

/* Whether this egg or creature came after a retirement, and so goes by its own answers and food rather than the word totals
   (which would hatch and grow it at once). */
export const isLater = rec => rec.retired.length > 0;
/* The answers that count towards hatching. answered: every word ever answered, for the first egg. */
export const eggAnswers = (rec, answered) => isLater(rec) ? rec.answers : answered;

/* A word moved up. Each word drops food once a day, so going back and marking it again adds nothing. An egg can't eat. */
export function feed(rec, id, today){
  if (rec.s === null) return { rec, drop: false };
  const fed = rec.day === today ? rec.fed : [];
  if (fed.includes(id)) return { rec, drop: false };
  return { rec: { ...rec, day: today, fed: [...fed, id] }, drop: true };
}

export const RARE_CHANCE = 1 / 20;
/* Hatches once, into a random line and, 1 time in 20, its rare colour. It never goes back to being an egg: after a
   retirement it is a new egg. */
export function hatch(rec, answered, goal, random = Math.random){
  if (rec.s !== null || answered < hatchAt(goal)) return rec;
  const s = Math.floor(random() * 5);
  return { ...rec, s, naming: true, ...(random() < RARE_CHANCE ? { rare: true } : {}) };
}

export const MIDDLE_AT = 100;   // words at Familiar or better
export const FINAL_AT = 200;    // words at Known
export const LATER_MIDDLE_AT = 100, LATER_FINAL_AT = 300;   // pieces of food, for a creature hatched after a retirement
export const knownCount = (srs, ids) => ids.filter(id => stageOf(srs[id]) === 'known').length;

/* A creature grows when its numbers are reached, and never goes back if words slip later. */
export function evolve(rec, familiar, known){
  if (rec.s === null) return rec;
  let f = rec.f;
  const later = isLater(rec);
  if (f === 0 && (later ? rec.ate >= LATER_MIDDLE_AT : familiar >= MIDDLE_AT)) f = 1;
  if (f === 1 && (later ? rec.ate >= LATER_FINAL_AT : known >= FINAL_AT)) f = 2;
  return f === rec.f ? rec : { ...rec, f };
}

/* What is left to the next things, as the round summary words them: growth (or waking, or retiring), then the nearest
   floor item. p: what petState() knows, with fed (days, see fedDays). */
export function nextGoals(p, words, srs){
  const count = (n, one, many = one + 's') => n + ' ' + (n === 1 ? one : many);
  if (p.species === null){
    const n = p.hatchAt - p.answered;
    return n > 0 ? ['Answer ' + count(n, p.later ? 'more card' : 'more word') + ' to hatch your egg.'] : [];
  }
  const name = p.nick ? '\u2068' + p.nick + '\u2069' : LINES[p.lang][p.species].names[p.form];
  const out = [];
  if (p.mood === 'asleep') out.push(count(WAKE_DAYS - p.woken, 'more goal day') + ' will wake ' + name + '.');
  else if (p.form === 2){
    const n = RETIRE_AFTER - p.fed;
    if (n > 0) out.push('Meet your goal on ' + count(n, 'more day') + ' and ' + name + ' can retire.');
  } else if (p.later){
    const n = (p.form ? LATER_FINAL_AT : LATER_MIDDLE_AT) - p.ate;
    if (n > 0) out.push('Move words up ' + count(n, 'more time') + ' and ' + name + ' grows.');
  } else {
    const n = p.form ? FINAL_AT - p.known : MIDDLE_AT - p.familiar;
    if (n > 0) out.push(count(n, 'more ' + (p.form ? 'Known' : 'Familiar') + ' word') + ' until ' + name + ' grows.');
  }
  const item = ITEMS.filter(i => !p.items.includes(i.id)).map(i => {
    const ids = words.filter(w => w.set === i.group).map(w => w.id);
    return { group: i.group, n: ids.length >= ITEM_AT ? ITEM_AT - familiarCount(srs, ids) : 0 };
  }).filter(i => i.n > 0).sort((a, b) => a.n - b.n)[0];
  if (item) out.push(count(item.n, 'more Familiar word') + ' in ' + item.group + (item.n === 1 ? ' brings ' : ' bring ') + name + ' something new.');
  return out;
}

/* Days unfed before each mood. Meeting the daily goal is a feed. A lazy day, LAZY_CARDS cards or more without
   meeting it, isn't counted: it gets no hungrier. */
export const HUNGRY = 2, SAD = 3, BAG = 7, ASLEEP = 14, WAKE_DAYS = 2, LAZY_CARDS = 2;
const daysBetween = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);

/* Worked out afresh from the goal days since hatching, so nothing about falling asleep needs saving.
   mood: full, hungry, sad, bag or asleep. woken: goal days met since it dozed off. */
export function care(born, days, today){
  let last = born, asleep = false, woken = 0;
  const lazy = Object.keys(days).filter(k => !days[k]?.goal && days[k]?.g >= LAZY_CARDS);
  const unfed = to => daysBetween(last, to) - lazy.filter(k => k > last && k <= to).length;
  for (const d of Object.keys(days).filter(k => days[k]?.goal && k >= born && k <= today).sort()){
    if (!asleep && unfed(d) >= ASLEEP){ asleep = true; woken = 0; }
    if (asleep && ++woken >= WAKE_DAYS) asleep = false;
    last = d;
  }
  const gap = unfed(today);
  if (!asleep && gap >= ASLEEP){ asleep = true; woken = 0; }
  const mood = asleep ? 'asleep' : gap >= BAG ? 'bag' : gap >= SAD ? 'sad' : gap >= HUNGRY ? 'hungry' : 'full';
  return { mood, woken: asleep ? woken : 0 };
}

/* The hello and the cheer. Neither happens while asleep. */
export const GREETINGS = { ar: { text: 'مرحبًا', help: 'hello' }, it: { text: 'Ciao!', help: 'hi' } };
const asleep = (rec, today) => rec.s === null || care(rec.born || today, rec.days, today).mood === 'asleep';
/* The first visit of a study day, per language. The day is used up even with nobody to say it (an egg, or asleep),
   so a hello never turns up half way through the day. */
export function greet(rec, today){
  if (rec.greeted === today) return { rec, hello: false };
  return { rec: { ...rec, greeted: today }, hello: !asleep(rec, today) };
}
/* A right answer on a word with any earlier miss (n > ok, after grading), at most once per word a day. */
export function cheer(rec, id, entry, ok, today){
  const done = rec.cheerDay === today ? rec.cheered : [];
  if (!ok || !entry || !(entry.n > entry.ok) || done.includes(id) || asleep(rec, today)) return { rec, jump: false };
  return { rec: { ...rec, cheerDay: today, cheered: [...done, id] }, jump: true };
}

/* The leech bug: a word missed this often and still New or Learning puts a tiny bug on the creature. Looks only. */
export const LEECH_MISSES = 4;
const misses = e => e ? e.n - e.ok : 0;
/* Every word that qualifies, the most missed first. */
export const leeches = (words, srs) => words.filter(w => misses(srs[w.id]) >= LEECH_MISSES && ['new', 'learning'].includes(stageOf(srs[w.id])))
  .sort((a, b) => misses(srs[b.id]) - misses(srs[a.id]));
/* The one a tap on the bug names: a held word (avoid) only when no other qualifies, and then hidden. */
export function leechToName(list, avoid){
  const held = [avoid || []].flat();
  const other = list.find(w => !held.some(h => same(w, h)));
  return other ? { word: other, hidden: false } : list.length ? { word: list[0], hidden: true } : null;
}
/* Where a tap on the floor lands, in canvas pixels: 'bug', 'pet' or null. pet: where the creature stands. With a bug
   on its left, the creature's own 44px target shifts right so the two never overlap. */
/* size: how tall the creature stands and how far it reaches to one side, both in canvas pixels. */
const SMALL = { tall: 26, half: TAP_REACH };
export const bugSpot = (pet, w, { tall } = SMALL) =>
  ({ x: Math.max(TAP_REACH, Math.min(w - TAP_REACH, pet.x - 12)), y: pet.y - Math.max(9, Math.min(16, Math.round(tall * .36))) });
export function floorTap(x, y, pet, w, bug, size = SMALL){
  const half = Math.max(TAP_REACH, size.half), top = pet.y - Math.max(26, size.tall);
  if (!bug) return Math.abs(x - pet.x) < half && y > top ? 'pet' : null;
  const at = bugSpot(pet, w, size);
  if (Math.abs(x - at.x) < TAP_REACH && Math.abs(y - at.y) < TAP_REACH) return 'bug';
  return x > at.x - TAP_REACH && x < Math.max(at.x + 3 * TAP_REACH, pet.x + half) && y > top ? 'pet' : null;
}

export const SAY_MAX = 30;       // longest example sentence that fits in a bubble
export const SHAKY_SHARE = .75;  // how often it picks a word still being learned over one already Familiar

const tokens = text => text.toLowerCase().split(/[^\p{L}\p{M}]+/u).filter(Boolean);

const same = (w, h) => w.id === h.id || w.term === h.term || w.en === h.en;
/* Whether text says one of the held words, as a whole word or phrase ("a / b" counts as either). */
const says = (text, held) => {
  const line = ' ' + tokens(text).join(' ') + ' ';
  return held.some(h => h.term.split('/').some(part => { const t = tokens(part).join(' '); return !!t && line.includes(' ' + t + ' '); }));
};
/* Whether a bubble about word w, reading text, would give away one of the held words. */
export const givesAway = (w, text, held) => !!w && held.some(h => same(w, h)) || says(text, held);

/* Something for a creature to mutter: { id, text, help } from a word already met, or null.
   Never a held word (avoid: the card on screen and those still to come), nor a sentence containing one.
   group narrows it to one word set.
   A word still being learned comes with its meaning; a Familiar one is left to be read. */
export function chatter(words, srs, { form = 0, avoid = null, group = null, ar = false } = {}, random = Math.random){
  const shaky = [], strong = [], held = [avoid || []].flat();
  for (const w of words){
    if ((group && w.set !== group) || held.some(h => same(w, h))) continue;
    if (!srs[w.id]) continue;
    const s = stageOf(srs[w.id]);
    (!srs[w.id].m && (s === 'familiar' || s === 'known') ? strong : shaky).push(w);
  }
  const pool = shaky.length && (!strong.length || random() < SHAKY_SHARE) ? shaky : strong;
  if (!pool.length) return null;
  const w = pool[Math.floor(random() * pool.length)], help = meaning => pool === shaky ? meaning : '';
  if (form === 2){
    const fits = (w.ex || []).filter(e => e.t.length <= SAY_MAX && !says(e.t, held));
    if (fits.length){ const e = fits[Math.floor(random() * fits.length)]; return { id: w.id, text: e.t, help: help(e.en) }; }
  }
  const mark = form === 0 ? '' : random() < .5 ? '!' : ar ? '؟' : '?';
  return { id: w.id, text: w.term + mark, help: help(w.en) };
}

/* Idle behaviour. Every creature naps, yawns and looks around; each line also has a move of its own (LINES[..].move),
   kept through its evolutions. The moves shift, squash and slice the sprite that is already there; ui/pet-draw.js draws them.
   dur: seconds. puffs: [when 0-1, icon, x, y] thrown off along the way, x and y from the creature's feet. travel: it moves
   across the floor. still: the pose held instead with reduced motion, with mark, an [icon, x, y] that does not move. */
export const COMMON = ['nap', 'yawn', 'look'];
export const SIGNATURE_SHARE = .5;
export const STILL_FOR = 4;      // seconds a reduced-motion pose is held
export const IDLES = {
  nap: { dur: 6, puffs: [.1, .3, .5, .7, .85].map(at => [at, 'z', 9, -20]), still: { frame: 2, sy: .92 }, mark: ['z', 11, -22] },
  yawn: { dur: 2.6, puffs: [[.45, 'puff', 12, -14]], still: { frame: 2, sy: 1.12 }, mark: ['puff', 13, -14] },
  look: { dur: 3.2, puffs: [], still: { lean: -.16 } },
  heart: { dur: 3.6, puffs: [[.05, 'heart', 0, -28], [.45, 'heart', 3, -28]], still: { frame: 2 }, mark: ['heart', 0, -30] },
  chew: { dur: 5, puffs: [], still: { frame: 2, muzzle: [2, 0] } },
  tail: { dur: 2.6, puffs: [[.25, 'puff', -13, -2], [.6, 'puff', 13, -2]], still: { lean: .22 }, mark: ['puff', -13, -4] },
  dash: { dur: 5.5, travel: true, puffs: [[.1, 'z', 9, -20], [.3, 'z', 9, -20], [.5, 'z', 9, -20], [.7, 'puff', -8, -2], [.85, 'puff', 8, -2]], still: { frame: 2, sy: .92 }, mark: ['z', 11, -22] },
  glow: { dur: 6, puffs: [[.25, 'moon', -13, -18], [.6, 'moon', 13, -20]], still: { glow: .8 } },
  pounce: { dur: 4.5, travel: true, puffs: [[.93, 'puff', 0, -2]], still: { frame: 2, sx: 1.1, sy: .82 } },
  spin: { dur: 3.4, puffs: [], still: { turn: .5 } },
  stretch: { dur: 3.8, puffs: [], still: { neck: 7 } },
  hover: { dur: 4.5, puffs: [[.3, 'spark', -10, -6], [.55, 'spark', 10, -6], [.8, 'heart', 0, -4]], still: { lift: 8 } },
  bob: { dur: 3, puffs: [[.1, 'note', 10, -22], [.55, 'note', -10, -22]], still: { head: { dx: 0, dy: 2, sx: 1 } } },
};

/* After dark, for the moves that only show then. hour: 0-23, local time. */
export const isDark = hour => hour >= 19 || hour < 6;

export function pickIdle(lang, species, { dark = false } = {}, random = Math.random){
  const own = LINES[lang][species].move;
  if ((own !== 'glow' || dark) && random() < SIGNATURE_SHARE) return own;
  return COMMON[Math.floor(random() * COMMON.length)];
}

const REST = { x: 0, lift: 0, sx: 1, sy: 1, lean: 0, frame: 0, glow: 0, neck: 0, turn: 0, head: null, muzzle: null };
const clamp01 = v => Math.max(0, Math.min(1, v));
const span = (p, from, to) => clamp01((p - from) / (to - from));
const wave = (p, times) => Math.sin(p * times * 2 * Math.PI);
/* Rises over the first part, holds, and falls over the last. */
const hold = (p, edge) => Math.min(1, p / edge, (1 - p) / edge);

/* The pose at p, 0 to 1 through the move. x is forwards, lift is up, both in canvas pixels. */
const POSES = {
  nap: p => ({ frame: 2, sy: .93 + .03 * wave(p, 3) }),
  yawn: p => { const q = Math.sin(Math.PI * span(p, .2, .85)); return q ? { frame: 2, sy: 1 + .14 * q, sx: 1 - .07 * q } : {}; },
  look: p => ({ lean: p < .1 || p > .9 ? 0 : p < .42 ? -.16 : p < .58 ? 0 : .16, frame: p > .46 && p < .54 ? 2 : 0 }),
  heart: p => ({ lift: Math.round(2 * Math.sin(Math.PI * p)), frame: p > .5 ? 2 : 0 }),
  chew: p => ({ frame: p > .2 && p < .8 ? 2 : 0, muzzle: [Math.round(2 * wave(p, 5)), wave(p + .05, 5) > .3 ? 1 : 0] }),
  tail: p => { const c = Math.cos(p * 3 * 2 * Math.PI); return { x: Math.round(6 * wave(p, 3)), sx: (c < 0 ? -1 : 1) * Math.max(.65, Math.abs(c)), lean: .2 * wave(p, 3), frame: Math.floor(p * 16) % 2 }; },
  dash: p => {
    if (p < .62) return { frame: 2, sy: .92 };
    if (p < .68) return { lift: 4 };
    const q = span(p, .68, 1);
    return { x: Math.round(42 * Math.sin(Math.PI * q)), lean: q < .5 ? -.25 : .25, frame: Math.floor(p * 60) % 2 };
  },
  glow: p => ({ glow: hold(p, .2) * (.8 + .2 * wave(p, 4)) }),
  pounce: p => {
    if (p < .55){ const lick = Math.floor(p * 30) % 2; return { frame: 2, head: { dx: -2 * lick, dy: 2 * lick, sx: 1 } }; }   // washing
    if (p < .76) return { x: Math.floor(p * 40) % 2, sy: .82, sx: 1.1 };                                           // ready...
    const q = span(p, .76, .93);
    return q < 1 ? { x: Math.round(18 * q), lift: Math.round(11 * Math.sin(Math.PI * q)), sy: 1.08 } : { x: 18, sy: .9 };
  },
  // round to the back, a pause there, and on round to the front
  spin: p => ({ turn: (span(p, .15, .42) + span(p, .58, .85)) / 2 }),
  stretch: p => ({ neck: Math.round(7 * hold(p, .3)) }),
  hover: p => ({ lift: Math.round(hold(p, .2) * (8 + 2 * wave(p, 3))), frame: Math.floor(p * 36) % 2 }),
  bob: p => { const down = p < .96 && Math.floor(p * 10) % 2; return { head: { dx: 0, dy: down ? 2 : 0, sx: 1 }, frame: p > .7 ? 2 : 0 }; },
};
export const idlePose = (move, p) => ({ ...REST, ...POSES[move](clamp01(p)) });
export const stillPose = move => ({ ...REST, ...IDLES[move].still });
