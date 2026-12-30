/* Each language's pet: loading, saving, feeding, hatching and retiring. The rules are in pet-core.js. */
import { L, WORDS, srs, goal, idxsFor } from './state.js';
import { toRecord, feed, hatch, familiarCount, answeredCount, hatchAt, eggAnswers, isLater, fedDays, retire, rename, fullName, dressEgg, collection, findTreasure, greet, cheer, LINES, care, evolve, knownCount, earnItems, nextGoals as goalsFor } from './pet-core.js';
import { giveTemper, visit, findOn, gentle } from './pet-life.js';
import { giveGenes } from './genes.js';
import { dayKey, recordDay } from './srs-core.js';
import * as store from './storage.js';

export const PET_PREFIX = 'vocab-pet-v1-';

const load = (lang = L.id) => toRecord(store.getJSON(PET_PREFIX + lang));
const save = (rec, lang = L.id) => store.setJSON(PET_PREFIX + lang, rec);

/* True if this word earns a piece of food now. */
export function feedPet(id){
  const { rec, drop } = feed(load(), id, dayKey());
  if (drop) save(rec.s === null ? rec : { ...rec, ate: rec.ate + 1 });
  return drop;
}
/* The treasure a graded card turns up, or null. from: the word's record before the grade. */
export function treasurePet(id, from, ok){
  const { rec, found } = findTreasure(load(), L.id, id, from, ok, dayKey());
  return found && save(rec) ? found : null;
}
/* Ids of the treasures found, per language. */
export const treasuresFound = lang => (load(lang).treasures || []).map(t => t.id);
/* Count one graded card towards this language's own goal, which is what feeds its creature. */
export function countPetCard(ok){
  const rec = load();
  save({ ...rec, answers: rec.s === null ? rec.answers + 1 : rec.answers,
    days: recordDay(rec.days, dayKey(), ok, goal, idxsFor('__due').length === 0) });
}
/* Where the pet stands. justHatched is true only on the call that hatched it. */
export function petState(){
  const old = load(), ids = WORDS.map(w => w.id), familiar = familiarCount(srs, ids), known = knownCount(srs, ids);
  const answered = eggAnswers(old, answeredCount(srs, ids));
  const dressed = dressEgg(old);
  let rec = hatch(dressed, answered, goal);
  const justHatched = rec !== dressed;
  rec = giveTemper(rec);                     // new hatchlings, and creatures from before temperaments
  rec = giveGenes(rec, L.id);                // likewise, and those already in the sanctuary
  // a creature from before hunger existed starts counting today, so it is never asleep on arrival
  if (rec.s !== null && !rec.born) rec = { ...rec, born: dayKey() };
  // a goal lowered to what has already been done today counts as met
  const today = dayKey(), d = rec.days[today];
  if (d && !d.goal && d.g >= goal) rec = { ...rec, days: { ...rec.days, [today]: { ...d, goal: true } } };
  const cared = rec.s === null ? { mood: 'full', woken: 0 } : care(rec.born, rec.days, today), { woken } = cared;
  const back = visit(rec, Date.now(), today, { fed: fedDays(rec, today), asleep: cared.mood === 'asleep' });
  rec = back.rec;
  const mood = gentle(cared.mood, rec, today);
  // grows only while awake, and not in the same breath as hatching
  const form = rec.f;
  if (!justHatched && mood !== 'asleep') rec = evolve(rec, familiar, known);
  const had = rec.items;
  rec = earnItems(rec, WORDS, srs);
  const hi = greet(rec, today);
  rec = hi.rec;
  if (rec !== old) save(rec);
  return { temper: rec.temper, welcome: back.welcome, doing: back.doing, found: back.found, find: findOn(rec, today), hello: hi.hello, species: rec.s, rare: !!rec.rare, egg: rec.egg ?? 0, nick: rec.nick ?? '', naming: !!rec.naming, later: isLater(rec), ate: rec.ate, answered, hatchAt: hatchAt(goal), familiar, justHatched, mood, woken, form: rec.f, evolvedFrom: rec.f > form ? form : null, known,
    items: rec.items, newItems: rec.items.filter(id => !had.includes(id)), done: rec.days[today]?.g ?? 0, goal };
}

/* The round summary's lines on what comes next. Only reads: petState() has already brought the record up to date. */
export function nextGoals(){
  if (!LINES[L.id]) return [];
  const rec = load(), ids = WORDS.map(w => w.id), today = dayKey();
  const cared = rec.s === null ? { mood: 'full', woken: 0 } : care(rec.born, rec.days, today);
  return goalsFor({ lang: L.id, species: rec.s, form: rec.f, nick: rec.nick, later: isLater(rec), ate: rec.ate,
    answered: eggAnswers(rec, answeredCount(srs, ids)), hatchAt: hatchAt(goal), familiar: familiarCount(srs, ids),
    known: knownCount(srs, ids), mood: cared.mood, woken: cared.woken, fed: fedDays(rec, today), items: rec.items }, WORDS, srs);
}

/* The app is being put away: note when, so that coming back can tell how long it has been. */
export function leavePet(lang){
  const rec = load(lang);
  if (rec.seen) save({ ...rec, seen: Date.now() }, lang);
}

/* For the sanctuary, which both languages share: who has retired there, oldest first, and who could. */
export function sanctuary(langs){
  const today = dayKey(), retired = [], living = [];
  for (const { id, name } of langs){
    if (!LINES[id]) continue;
    const rec = load(id);
    for (const c of rec.retired) retired.push({ ...c, lang: id, name: fullName(LINES[id][c.s].names[c.f], c.nick) });
    if (rec.s !== null) living.push({ lang: id, language: name, name: fullName(LINES[id][rec.s].names[rec.f], rec.nick), fed: fedDays(rec, today) });
  }
  return { retired: retired.sort((a, b) => a.on < b.on ? -1 : a.on > b.on ? 1 : 0), living };
}
/* True if that language's creature went to the sanctuary. */
export function retirePet(lang){
  // its temperament and genes are settled before it goes, as this language may not have been on screen since they came
  const old = load(lang), ready = giveGenes(giveTemper(old), lang), rec = retire(ready, dayKey());
  return rec !== ready && save(rec, lang);
}
/* The creature on that language's floor, for the menu's Rename: null while there is none. */
export function petName(lang){
  const rec = load(lang);
  return rec.s === null || !LINES[lang] ? null : { nick: rec.nick ?? '', species: LINES[lang][rec.s].names[rec.f] };
}
/* text null: the nickname prompt was skipped. */
export function namePet(lang, text){
  const old = load(lang), rec = rename(old, text);
  return rec !== old && save(rec, lang);
}
/* True if getting this word right is worth a jump. entry: its review record, after grading. */
export function cheerPet(id, entry, ok){
  const { rec, jump } = cheer(load(), id, entry, ok, dayKey());
  if (jump) save(rec);
  return jump;
}
/* The book, one part per language: its five lines with their forms' names, met and rare. */
export function book(langs){
  return langs.filter(({ id }) => LINES[id]).map(({ id, name }) => ({ lang: id, language: name,
    lines: collection(load(id)).map((forms, s) => forms.map((c, f) => ({ ...c, s, f, name: LINES[id][s].names[f] }))) }));
}
