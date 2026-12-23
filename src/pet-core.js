/* The pet's rules, pure functions only (no DOM, no storage). See docs/PET.md.
   Record per language: { s: species number or null while still an egg, day: 'YYYY-MM-DD', fed: word ids that dropped food that day } */
import { stageOf } from './srs-core.js';

export const HATCH_AT = 10;   // words at Familiar or better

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
export const cracks = n => n >= 7 ? 2 : n >= 3 ? 1 : 0;

/* The sprite sheet row: three egg rows, then 5 lines x 3 forms for Arabic, then the same for Italian. */
export const spriteRow = (lang, species, form, familiar = 0) =>
  species === null ? cracks(familiar) : 3 + (lang === 'it' ? 15 : 0) + species * 3 + form;

/* A clean record from whatever was stored. */
export function toRecord(raw){
  const r = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  return {
    s: Number.isInteger(r.s) && r.s >= 0 && r.s < 5 ? r.s : null,
    day: typeof r.day === 'string' ? r.day : '',
    fed: Array.isArray(r.fed) ? r.fed.filter(x => typeof x === 'string') : [],
  };
}

/* A word moved up. Each word drops food once a day, so going back and marking it again adds nothing. */
export function feed(rec, id, today){
  const fed = rec.day === today ? rec.fed : [];
  if (fed.includes(id)) return { rec, drop: false };
  return { rec: { ...rec, day: today, fed: [...fed, id] }, drop: true };
}

/* Hatches once, into a random line, and never goes back to being an egg. */
export function hatch(rec, familiar, random = Math.random){
  if (rec.s !== null || familiar < HATCH_AT) return rec;
  return { ...rec, s: Math.floor(random() * 5) };
}
