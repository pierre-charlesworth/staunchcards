/* What makes the creature feel alive: time of day, temperament, touch, study reactions, coming back, and chirps.
   Pure functions only (no DOM, no storage). The pet needs no chores, shop or currency: nothing here asks for anything.
   It adds to the pet record (see pet-core.js): temper, seen (ms of the last visit), find { id, on }, back (the day of a
   welcome back). */
import { addDays, dayKey } from './srs-core.js';

/* ---- temperament and time of day -------------------------------------------------------------------------------- */

/* groggy: [from, to) and night: [from, to), local hours; night runs over midnight unless it starts at 0.
   idle: how long it stands about before a move, times this. */
export const TEMPERS = {
  early: { name: 'early bird', groggy: [5, 7], night: [22, 5], idle: 1 },
  owl: { name: 'night owl', groggy: [5, 10], night: [0, 5], idle: 1 },
  sleepy: { name: 'sleepyhead', groggy: [5, 11], night: [22, 5], idle: 1.4 },
  busy: { name: 'busybody', groggy: [5, 10], night: [22, 5], idle: .5 },
};
/* A creature without a temperament is given one, once: at hatching, or the first time an older save is opened. */
export function giveTemper(rec, random = Math.random){
  if (rec.s === null || TEMPERS[rec.temper]) return rec;
  const ids = Object.keys(TEMPERS);
  return { ...rec, temper: ids[Math.floor(random() * ids.length)] };
}
const inside = ([from, to], hour) => from < to ? hour >= from && hour < to : hour >= from || hour < to;
/* 'night' (curled up and dim), 'groggy' or 'day'. hour: 0-23, local time. */
export function timeOfDay(temper, hour){
  const t = TEMPERS[temper] || TEMPERS.busy;
  return inside(t.night, hour) ? 'night' : inside(t.groggy, hour) ? 'groggy' : 'day';
}
export const STIR_FOR = 6;       // seconds a touch at night keeps it up

/* ---- touch ------------------------------------------------------------------------------------------------------ */

export const QUICK_TAPS = 5, TAP_GAP = .6, BACK_FOR = 5;     // seconds
/* taps: the times, in seconds, of the run of quick taps so far. turn: this one was the fifth, and the run starts again. */
export function quickTap(taps, now){
  const run = taps.length && now - taps[taps.length - 1] <= TAP_GAP ? [...taps, now] : [now];
  return run.length >= QUICK_TAPS ? { taps: [], turn: true } : { taps: run, turn: false };
}
export const STROKE_AT = 36, HEART_EVERY = .7;   // CSS pixels moved over the creature, and seconds between hearts
/* One movement of a finger over the creature. s: { run, last } (pixels since the last heart, and when it was). */
export function stroke(s, moved, now){
  const run = s.run + Math.abs(moved);
  if (run < STROKE_AT || now - s.last < HEART_EVERY) return { s: { ...s, run }, heart: false };
  return { s: { run: 0, last: now }, heart: true };
}

/* ---- study reactions -------------------------------------------------------------------------------------------- */

/* Seconds. Nothing here looks at how fast cards are answered or how many wait. */
export const TILT_AFTER = 15, REACT_EVERY = 20;
export const mayReact = (last, now) => now - last >= REACT_EVERY;

/* ---- coming back ------------------------------------------------------------------------------------------------ */

export const AWAY_HOURS = 6, FIND_AFTER = 30, FIND_CHANCE = 1 / 3, MISSED_DAYS = 3;
/* What it got up to. move: one of pet-core's IDLES to play; prop: the icon beside it. */
export const DOINGS = [
  { id: 'leaf', text: 'was chasing a leaf', move: 'look', prop: 'leaf' },
  { id: 'dig', text: 'dug a very small hole', move: 'look', prop: 'puff' },
  { id: 'song', text: 'was making up a song', move: 'yawn', prop: 'note' },
  { id: 'sun', text: 'found a warm spot', move: 'nap', prop: 'sun' },
  { id: 'flower', text: 'was minding a flower', move: 'look', prop: 'flower' },
];
export const FINDS = {
  pebble: 'a smooth pebble', feather: 'a blue feather', shell: 'a little shell', button: 'a lost button', acorn: 'an acorn',
};
/* Days with no card and no visit between the last one and today. */
export function missedDays(rec, today){
  const visits = Object.keys(rec.days).filter(k => rec.days[k]?.g > 0 && k <= today);
  if (rec.seen) visits.push(dayKey(rec.seen));
  const last = visits.sort().pop();
  if (!last || last >= today) return 0;
  let n = 0;
  for (let k = addDays(last, 1); k < today && n < 999; k = addDays(k, 1)) n++;
  return n;
}
/* Every look at the creature. now: ms. fed: its goal days since hatching. Returns the record with this visit noted, and
   welcome (back after missed days), doing (it was up to something) and found (the id of a new find). */
export function visit(rec, now, today, { fed = 0, asleep = false } = {}, random = Math.random){
  const away = !!rec.seen && now - rec.seen >= AWAY_HOURS * 3600e3;
  const welcome = missedDays(rec, today) >= MISSED_DAYS && rec.back !== today;
  let next = { ...rec, seen: now }, doing = null, found = null;
  if (welcome) next.back = today;
  if (away && rec.s !== null && !asleep){
    if (!welcome) doing = DOINGS[Math.floor(random() * DOINGS.length)];
    if (fed >= FIND_AFTER && rec.find?.on !== today && random() < FIND_CHANCE){
      const ids = Object.keys(FINDS);
      found = ids[Math.floor(random() * ids.length)];
      next.find = { id: found, on: today };
    }
  }
  return { rec: next, welcome, doing, found };
}
/* The find lies on the floor for the rest of the day it came. */
export const findOn = (rec, today) => rec.s !== null && rec.find?.on === today ? rec.find.id : null;
/* On the day of a welcome back nothing reproaches: no tear and no packed bag, at worst a thought of food. */
export const gentle = (mood, rec, today) => rec.back === today && (mood === 'sad' || mood === 'bag') ? 'hungry' : mood;

/* ---- chirps ----------------------------------------------------------------------------------------------------- */

/* Each chirp is a few notes: [start, length, from Hz, to Hz], seconds. */
export const CHIRPS = {
  right: [[0, .07, 660, 990]],
  up: [[0, .07, 660, 880], [.08, .12, 990, 1320]],
  tap: [[0, .09, 620, 900]],
  hearts: [[0, .08, 700, 880], [.1, .12, 880, 1180]],
  back: [[0, .16, 330, 220]],
  tilt: [[0, .07, 520, 520], [.09, .12, 560, 820]],
  scratch: [[0, .06, 430, 400], [.09, .06, 430, 400], [.18, .1, 380, 330]],
  eat: [[0, .05, 500, 350], [.09, .05, 520, 360]],
  welcome: [[0, .09, 520, 660], [.11, .09, 660, 780], [.22, .16, 780, 1040]],
  hatch: [[0, .1, 600, 1200], [.14, .14, 900, 1400]],
};
/* Each line has its own voice: the same chirps, higher or lower. */
export const pitchOf = (lang, species) => [1.35, .75, .9, .85, 1.2, 1.15, .8, .7, 1, 1.25][(lang === 'it' ? 5 : 0) + (species ?? 0)];
