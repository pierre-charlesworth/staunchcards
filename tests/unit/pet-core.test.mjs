import { test } from 'node:test';
import assert from 'node:assert/strict';
import { collection, EGGS, dressEgg, RARE_CHANCE, leeches, leechToName, bugSpot, floorTap, greet, cheer, GREETINGS, cleanNick, fullName, rename, LINES, RETIRE_AFTER, fedDays, canRetire, retire, isLater, eggAnswers, LATER_MIDDLE_AT, LATER_FINAL_AT, COMMON, IDLES, pickIdle, idlePose, stillPose, isDark, itemSpot, itemAt, hatchAt, answeredCount, familiarCount, cracks, eggRow, toRecord, feed, hatch, care, evolve, knownCount, earnItems, ITEMS, ITEM_AT, chatter, givesAway, nextGoals, TREASURES, findTreasure } from '../../src/pet-core.js';
import { makeBackup, parseBackup } from '../../src/srs-core.js';

test('five lines of three forms in each language', () => {
  for (const lang of ['ar', 'it']){
    assert.equal(LINES[lang].length, 5);
    LINES[lang].forEach(line => assert.equal(line.names.length, 3));
  }
});

test('the egg waits for 10 answered words, or 5 at a daily goal of 5', () => {
  assert.deepEqual([5, 10, 20].map(hatchAt), [5, 10, 10]);
});

test('every answered word counts, right or wrong; a seeded one not yet answered does not', () => {
  const srs = { right: { b: 3, n: 2, ok: 2 }, wrong: { b: 1, n: 1, ok: 0 }, seeded: { b: 1, n: 0 } };
  assert.equal(answeredCount(srs, ['right', 'wrong', 'seeded', 'unseen']), 2);
});

test('the egg cracks on the way, sooner when fewer answers are needed', () => {
  assert.deepEqual([0, 3, 7].map(n => eggRow('ar', 0, n)), [0, 1, 2]);
  assert.deepEqual([0, 1, 2, 3, 4].map(n => cracks(n, 5)), [0, 0, 1, 1, 2]);
});

test('only Familiar and Known words count as Familiar', () => {
  assert.equal(familiarCount({ a: { b: 1 }, b: { b: 2 }, c: { b: 3 }, d: { b: 5 } }, ['a', 'b', 'c', 'd', 'e']), 2);
});

test('a word drops food once a day', () => {
  let r = feed(toRecord({ s: 0 }), 'a', '2026-01-01');
  assert.equal(r.drop, true);
  assert.equal(feed(r.rec, 'a', '2026-01-01').drop, false);
  assert.equal(feed(r.rec, 'b', '2026-01-01').drop, true);
  assert.equal(feed(r.rec, 'a', '2026-01-02').drop, true);
});

test('an egg is given no food', () => {
  const egg = toRecord(null);
  assert.deepEqual(feed(egg, 'a', '2026-01-01'), { rec: egg, drop: false });
});

test('hatches at the threshold, once, and stays hatched', () => {
  const egg = toRecord(null);
  assert.equal(hatch(egg, 9, 10).s, null);
  assert.equal(hatch(egg, 4, 5).s, null);
  assert.equal(hatch(egg, 5, 5, () => 0).s, 0);
  const born = hatch(egg, 10, 20, () => .5);
  assert.equal(born.s, 2);
  assert.equal(hatch(born, 0, 10).s, 2);
  assert.equal(hatch(born, 99, 10, () => .9).s, 2);
});

test('a broken record becomes a fresh egg', () => {
  for (const raw of [null, [], 'x', { s: 9 }, { s: '1', fed: 3 }]) assert.deepEqual(toRecord(raw), { s: null, day: '', fed: [], born: '', days: {}, items: [], f: 0, retired: [], answers: 0, ate: 0 });
});

test('the pet goes into a progress backup and comes back', () => {
  const file = makeBackup([['vocab-pet-v1-ar', JSON.stringify({ s: 1, day: '', fed: [] })]], '2026-01-01');
  assert.deepEqual(Object.keys(parseBackup(JSON.stringify(file))), ['vocab-pet-v1-ar']);
});

const met = (...keys) => Object.fromEntries(keys.map(k => [k, { goal: true }]));

test('hungry after 2 unfed days, not 1', () => {
  const on = day => care('2026-01-01', met('2026-01-05'), '2026-01-' + day).mood;
  assert.deepEqual(['05', '06', '07'].map(on), ['full', 'full', 'hungry']);
});

test('a lazy day, 2 cards or more, gets it no hungrier; 1 card does', () => {
  const days = { '2026-01-05': { g: 10, goal: true }, '2026-01-07': { g: 2, goal: false }, '2026-01-08': { g: 2, goal: false } };
  assert.equal(care('2026-01-01', days, '2026-01-08').mood, 'full');         // only the 6th counts
  assert.equal(care('2026-01-01', days, '2026-01-09').mood, 'hungry');
  assert.equal(care('2026-01-01', { ...days, '2026-01-07': { g: 1 }, '2026-01-08': { g: 1 } }, '2026-01-08').mood, 'sad');
  // 14 unfed days put it to sleep, unless enough of them were lazy
  const lazy = Object.fromEntries(Array.from({ length: 13 }, (_, i) => ['2026-01-' + String(i + 2).padStart(2, '0'), { g: 2 }]));
  assert.equal(care('2026-01-01', lazy, '2026-01-15').mood, 'full');
  assert.equal(care('2026-01-01', {}, '2026-01-15').mood, 'asleep');
});

test('unfed, it gets hungry, then sad, packs a bag, then falls asleep', () => {
  const on = day => care('2026-01-01', {}, '2026-01-' + day).mood;
  assert.deepEqual(['01', '03', '04', '08', '14', '15'].map(on), ['full', 'hungry', 'sad', 'bag', 'bag', 'asleep']);
});

test('meeting the goal fills it up again', () => {
  assert.equal(care('2026-01-01', met('2026-01-10'), '2026-01-10').mood, 'full');
  assert.equal(care('2026-01-01', met('2026-01-10', '2026-01-20'), '2026-01-22').mood, 'hungry');
});

test('a sleeper wakes after two goal days, which need not be in a row', () => {
  assert.deepEqual(care('2026-01-01', met('2026-02-01'), '2026-02-01'), { mood: 'asleep', woken: 1 });
  assert.equal(care('2026-01-01', met('2026-02-01'), '2026-03-01').mood, 'asleep');
  assert.equal(care('2026-01-01', met('2026-02-01', '2026-03-05'), '2026-03-05').mood, 'full');
});

test('goal days from before it hatched do not count', () => {
  assert.equal(care('2026-02-01', met('2026-01-01'), '2026-02-01').mood, 'full');
});

test('it evolves at 100 Familiar then 200 Known, and never goes back', () => {
  const baby = { ...toRecord(null), s: 0 };
  assert.equal(evolve(baby, 99, 0).f, 0);
  const middle = evolve(baby, 100, 0);
  assert.equal(middle.f, 1);
  assert.equal(evolve(middle, 300, 199).f, 1);
  assert.equal(evolve(middle, 300, 200).f, 2);
  assert.equal(evolve(baby, 300, 200).f, 2);
  assert.equal(evolve(middle, 0, 0).f, 1);
  assert.equal(evolve(toRecord(null), 300, 300).f, 0);
  assert.equal(knownCount({ a: { b: 3 }, b: { b: 5 } }, ['a', 'b']), 1);
});

test('15 Familiar words in a group earns its item, for good', () => {
  const words = Array.from({ length: 20 }, (_, i) => ({ id: 'w' + i, set: 'Verbs' }));
  const known = n => Object.fromEntries(words.slice(0, n).map(w => [w.id, { b: 3 }]));
  const egg = toRecord(null);
  assert.equal(earnItems(egg, words, known(ITEM_AT - 1)), egg);
  const got = earnItems(egg, words, known(ITEM_AT));
  assert.deepEqual(got.items, ['ball']);
  assert.deepEqual(earnItems(got, words, {}).items, ['ball']);
  assert.deepEqual(toRecord({ items: ['ball', 'nonsense'] }).items, ['ball']);
});

test('every word group in both languages has its own item', async () => {
  const { readFile } = await import('node:fs/promises');
  for (const lang of ['ar', 'it']){
    const words = JSON.parse(await readFile(new URL('../../public/data/' + lang + '.json', import.meta.url)));
    assert.deepEqual([...new Set(words.map(w => w.set))].sort(), ITEMS.map(i => i.group).sort());
  }
});

test('chatter: only met words, never the card on screen, help only while shaky', () => {
  const words = [
    { id: 'a', set: 'Verbs', term: 'and', en: 'and', ex: [] },
    { id: 'b', set: 'Verbs', term: 'tea', en: 'tea', ex: [{ t: 'tea and coffee', en: 'x' }] },
    { id: 'c', set: 'Home', term: 'house', en: 'house', ex: [{ t: 'a big house', en: 'A big house.' }] },
    { id: 'd', set: 'Home', term: 'unseen', en: 'unseen', ex: [] },
  ];
  const srs = { a: { box: 1 }, b: { box: 1 }, c: { box: 5 } };
  assert.equal(chatter(words, {}), null);
  assert.deepEqual(chatter(words, srs, { group: 'Home' }), { id: 'c', text: 'house', help: '' });
  assert.equal(chatter(words, { ...srs, c: { box: 5, m: true } }, { group: 'Home' }).help, 'house');
  assert.equal(chatter(words, srs, { avoid: words[0], group: 'Verbs' }).id, 'b');
  // the only example holds the word on screen, so the word alone is said
  assert.equal(chatter(words, srs, { form: 2, avoid: words[0], group: 'Verbs' }).text.startsWith('tea'), true);
  assert.equal(chatter(words, srs, { form: 2, avoid: words[0], group: 'Verbs' }).text.includes('coffee'), false);
  assert.equal(chatter(words, srs, { form: 2, group: 'Home' }).text, 'a big house');
  assert.match(chatter(words, srs, { form: 1, group: 'Home' }).text, /^house[!?]$/);
});

test('an item takes taps 44px wide and tall, and the nearer of two neighbours wins', () => {
  const W = 179, back = 37, at = itemSpot('ball', W), hit = (dx, y = 30, earned = ['ball']) => itemAt(at + dx, y, earned, W, back)?.id;
  assert.equal(hit(10.5), 'ball');
  assert.equal(hit(-10.5), 'ball');
  assert.equal(hit(11.5), undefined);
  assert.equal(hit(0, back - 18), 'ball');
  assert.equal(hit(0, back + 3), 'ball');
  assert.equal(hit(0, back - 19), undefined);
  const next = itemSpot('skateboard', W);
  assert.equal(itemAt(at + 7, 30, ['ball', 'skateboard'], W, back).id, 'ball');
  assert.equal(itemAt(next - 7, 30, ['ball', 'skateboard'], W, back).id, 'skateboard');
});

const own = lang => LINES[lang].map(l => l.move);

test('each line has its own move, the one asked for', () => {
  assert.deepEqual(own('ar'), ['heart', 'chew', 'tail', 'dash', 'glow']);       // Hubblet, Jamal, Kalboo, Shwayama, Hilalarva
  assert.deepEqual(own('it'), ['pounce', 'spin', 'stretch', 'hover', 'bob']);   // Miciao, Gufino, Grazietta, Amorino, Allorino
  assert.deepEqual(Object.keys(IDLES).sort(), [...COMMON, ...own('ar'), ...own('it')].sort());
});

test('every creature naps, yawns and looks around, and only its own line does its move', () => {
  for (const lang of ['ar', 'it']) for (let s = 0; s < 5; s++){
    let n = 0;
    const seen = new Set(Array.from({ length: 300 }, () => pickIdle(lang, s, { dark: true }, () => (n = (n + .137) % 1))));
    assert.deepEqual([...seen].sort(), [...COMMON, LINES[lang][s].move].sort());
  }
});

test('Hilalarva glows only after dark', () => {
  assert.deepEqual([18, 19, 23, 0, 5, 6, 12].map(isDark), [false, true, true, true, true, false, false]);
  assert.equal(pickIdle('ar', 4, { dark: true }, () => 0), 'glow');
  assert.ok(COMMON.includes(pickIdle('ar', 4, { dark: false }, () => 0)));
});

const moved = p => p.x || p.lift || p.sx !== 1 || p.sy !== 1 || p.lean || p.frame || p.glow || p.neck || p.turn || p.head || p.muzzle;

test('every move changes the creature along the way, and ends where it can stand', () => {
  for (const [name, idle] of Object.entries(IDLES)){
    const poses = Array.from({ length: 101 }, (_, i) => idlePose(name, i / 100));
    assert.ok(poses.some(moved), name);
    for (const p of poses) for (const v of [p.x, p.lift, p.sx, p.sy, p.lean, p.glow, p.neck]) assert.ok(Number.isFinite(v), name);
    for (const p of poses) assert.ok(Math.abs(p.x) <= 45 && p.neck <= 7 && p.lift >= 0 && p.lift <= 12, name);
    const end = idlePose(name, 1);
    assert.ok(!end.lift, name);                     // 0 or -0
    if (!idle.travel) assert.ok(!end.x, name);
    for (const [at] of idle.puffs) assert.ok(at > 0 && at < 1, name);
  }
});

test('with reduced motion every move has a still pose of its own that goes nowhere', () => {
  for (const name of Object.keys(IDLES)){
    const still = stillPose(name);
    assert.ok(moved(still) || IDLES[name].mark, name);
    assert.ok(!still.x, name);
  }
});

test('the owl turns its head all the way round, pausing with its back to you', () => {
  const turn = p => idlePose('spin', p).turn;
  assert.deepEqual([0, .15, .5, .85, 1].map(turn), [0, 0, .5, 1, 1]);
  for (let i = 1; i <= 100; i++) assert.ok(turn(i / 100) >= turn((i - 1) / 100));
  assert.equal(stillPose('spin').turn, .5);
});

/* n goal days in a row from 2026-01-01 */
const goalRun = n => Object.fromEntries(Array.from({ length: n }, (_, i) => [new Date(Date.UTC(2026, 0, 1 + i)).toISOString().slice(0, 10), { g: 10, goal: true }]));
const grown = (days, over = {}) => toRecord({ s: 2, f: 1, born: '2026-01-01', days: goalRun(days), items: ['ball'], day: '2026-03-01', fed: ['w'], ...over });

test('a creature can retire once fed on 30 days, counted from when it hatched', () => {
  assert.equal(RETIRE_AFTER, 30);
  assert.equal(canRetire(grown(29), '2026-03-01'), false);
  assert.equal(canRetire(grown(30), '2026-03-01'), true);
  assert.equal(fedDays(grown(40, { born: '2026-01-11' }), '2026-03-01'), 30);
  assert.equal(fedDays(grown(40), '2026-01-05'), 5);                      // nothing from the future
  assert.equal(fedDays(toRecord({ days: goalRun(40) }), '2026-03-01'), 0); // an egg
});

test('retiring sends it to the sanctuary and leaves a new egg, keeping items, goal days and food given', () => {
  const rec = grown(30), after = retire(rec, '2026-03-01');
  assert.equal(after.s, null);
  assert.deepEqual(after.retired, [{ s: 2, f: 1, born: '2026-01-01', on: '2026-03-01' }]);
  assert.deepEqual([after.f, after.born, after.answers, after.ate], [0, '', 0, 0]);
  assert.deepEqual([after.items, after.days, after.fed, after.day], [rec.items, rec.days, rec.fed, rec.day]);
  assert.equal(retire(grown(29), '2026-03-01').s, 2);                     // not before its time
  assert.equal(retire(after, '2026-03-01'), after);                       // nor an egg
});

test('the first egg goes by words ever answered; a later one by answers since it arrived', () => {
  assert.equal(eggAnswers(toRecord(null), 300), 300);
  const egg = retire(grown(30), '2026-03-01');
  assert.equal(isLater(egg), true);
  assert.equal(eggAnswers(egg, 300), 0);
  assert.equal(hatch(egg, eggAnswers({ ...egg, answers: 9 }, 300), 10).s, null);
  assert.equal(hatch(egg, eggAnswers({ ...egg, answers: 5 }, 300), 5, () => 0).s, 0);
});

test('a later creature grows on the food it has had, not on the word totals', () => {
  const later = ate => toRecord({ s: 1, ate, retired: [{ s: 0, f: 2 }] });
  assert.equal(evolve(later(LATER_MIDDLE_AT - 1), 500, 500).f, 0);
  assert.equal(evolve(later(LATER_MIDDLE_AT), 0, 0).f, 1);
  assert.equal(evolve({ ...later(LATER_FINAL_AT - 1), f: 1 }, 500, 500).f, 1);
  assert.equal(evolve({ ...later(LATER_FINAL_AT), f: 1 }, 0, 0).f, 2);
});

test('the sanctuary reads back from storage, goes into a backup, and nonsense in it is dropped', () => {
  const rec = retire(grown(30), '2026-03-01');
  assert.deepEqual(toRecord(JSON.parse(JSON.stringify(rec))), rec);
  const bad = toRecord({ retired: [null, 'x', { s: 9, f: 0 }, { s: 1, f: 7 }, { s: 3, f: 0, born: 5, on: 'soon' }], answers: -2, ate: '4' });
  assert.deepEqual(bad.retired, [{ s: 3, f: 0, born: '', on: '' }]);
  assert.deepEqual([bad.answers, bad.ate], [0, 0]);
  const file = parseBackup(JSON.stringify(makeBackup([['vocab-pet-v1-it', JSON.stringify(rec)]], '2026-03-01')));
  assert.deepEqual(toRecord(JSON.parse(file['vocab-pet-v1-it'])).retired, rec.retired);
});

test('a nickname is trimmed, cut at 12 characters and shown before the species', () => {
  assert.equal(cleanNick('  Bo  the\nbee '), 'Bo the bee');
  assert.equal(cleanNick('abcdefghijklmnop'), 'abcdefghijkl');
  assert.equal(cleanNick('abcdefghijk lmn'), 'abcdefghijk');
  assert.equal([...cleanNick('🐝'.repeat(20))].length, 12);
  assert.equal(cleanNick(7), '');
  assert.equal(fullName('Jamal', 'Sandy'), 'Sandy · Jamal');
  assert.equal(fullName('Jamal', ''), 'Jamal');
  assert.equal(fullName('Jamal', 'نور'), '\u2068نور\u2069 · Jamal');
});

test('a new creature is asked its name once; saving, skipping and renaming', () => {
  const born = hatch(toRecord(null), 10, 10, () => .5);
  assert.equal(born.naming, true);
  assert.deepEqual([rename(born, 'Zu').nick, rename(born, 'Zu').naming], ['Zu', undefined]);
  assert.deepEqual([rename(born, null).nick, rename(born, null).naming], [undefined, undefined]);
  const zu = rename(born, 'Zu');
  assert.equal(rename(zu, null).nick, 'Zu');
  assert.equal(rename(zu, '  ').nick, undefined);
  assert.equal(rename(toRecord(null), 'egg').nick, undefined);
  assert.equal(toRecord({ s: 1 }).naming, undefined);       // hatched before nicknames: not asked
});

test('each creature keeps its own name, also in the sanctuary and in a backup', () => {
  const rec = retire(grown(30, { nick: 'Zu' }), '2026-03-01');
  assert.equal(rec.nick, undefined);
  assert.equal(rec.retired[0].nick, 'Zu');
  assert.deepEqual(toRecord(JSON.parse(JSON.stringify(rec))), rec);
  const file = parseBackup(JSON.stringify(makeBackup([['vocab-pet-v1-ar', JSON.stringify(rec)]], '2026-03-01')));
  assert.equal(toRecord(JSON.parse(file['vocab-pet-v1-ar'])).retired[0].nick, 'Zu');
});

test('one hello per study day, never from an egg or a sleeper, and the day is used up either way', () => {
  const pet = toRecord({ s: 0, born: '2026-01-01' });
  const first = greet(pet, '2026-01-02');
  assert.equal(first.hello, true);
  assert.equal(greet(first.rec, '2026-01-02').hello, false);
  assert.equal(greet(first.rec, '2026-01-03').hello, true);
  for (const quiet of [toRecord(null), toRecord({ s: 0, born: '2025-01-01' })]){
    const r = greet(quiet, '2026-01-02');
    assert.deepEqual([r.hello, r.rec.greeted], [false, '2026-01-02']);
  }
  assert.deepEqual(toRecord(JSON.parse(JSON.stringify(first.rec))), first.rec);
});

test('it jumps for a once-missed word got right, once per word a day, never asleep or on a miss', () => {
  const pet = toRecord({ s: 0, born: '2026-01-01' }), shaky = { n: 3, ok: 2 }, today = '2026-01-02';
  const first = cheer(pet, 'a', shaky, true, today);
  assert.equal(first.jump, true);
  assert.equal(cheer(first.rec, 'a', shaky, true, today).jump, false);
  assert.equal(cheer(first.rec, 'b', shaky, true, today).jump, true);
  assert.equal(cheer(first.rec, 'a', shaky, true, '2026-01-03').jump, true);
  assert.equal(cheer(pet, 'a', shaky, false, today).jump, false);
  assert.equal(cheer(pet, 'a', { n: 2, ok: 2 }, true, today).jump, false);
  assert.equal(cheer(toRecord(null), 'a', shaky, true, today).jump, false);
  assert.equal(cheer(pet, 'a', shaky, true, '2026-03-01').jump, false);        // asleep
  assert.deepEqual(toRecord(JSON.parse(JSON.stringify(first.rec))), first.rec);
});

test('the greetings are words from the lists', async () => {
  const { readFile } = await import('node:fs/promises');
  for (const [lang, { text }] of Object.entries(GREETINGS)){
    const words = JSON.parse(await readFile(new URL('../../public/data/' + lang + '.json', import.meta.url)));
    assert.ok(words.some(w => w.term === text.replace('!', '').toLowerCase()), text);
  }
});

test('a bug for words missed 4 times and still New or Learning, the most missed first', () => {
  const words = ['a', 'b', 'c', 'd', 'e'].map(id => ({ id, term: id, en: id }));
  const srs = { a: { b: 1, n: 4, ok: 0 }, b: { b: 2, n: 9, ok: 3 }, c: { b: 3, n: 9, ok: 0 }, d: { b: 1, n: 3, ok: 0 } };
  const found = leeches(words, srs);
  assert.deepEqual(found.map(w => w.id), ['b', 'a']);
  assert.equal(leechToName(found, null).word.id, 'b');
  assert.equal(leechToName(found, words[1]).word.id, 'a');
  assert.deepEqual(leechToName([words[0]], words[0]), { word: words[0], hidden: true });
  assert.equal(leechToName([], null), null);
});

test('the bug and the creature each keep a 44px target, side by side', () => {
  const W = 195;
  for (const x of [12, 40, 100, 183]){
    const pet = { x, y: 44 }, bug = bugSpot(pet, W), count = what => {
      let n = 0;
      for (let i = 0; i < W; i++) if (floorTap(i + .5, bug.y, pet, W, true) === what) n++;
      return n;
    };
    assert.ok(count('bug') >= 22, 'bug ' + x);
    assert.ok(count('pet') >= (x > 183 - 12 ? 10 : 22), 'pet ' + x);
  }
  assert.equal(floorTap(40, 30, { x: 40, y: 44 }, W, false), 'pet');
  assert.equal(floorTap(28, 30, { x: 40, y: 44 }, W, false), null);
});

test('1 hatch in 20 is rare, saved with the creature and kept in the sanctuary', () => {
  assert.equal(RARE_CHANCE, 1 / 20);
  const rolls = (...r) => () => r.shift();
  const rare = hatch(toRecord(null), 10, 10, rolls(.5, .049)), plain = hatch(toRecord(null), 10, 10, rolls(.5, .05));
  assert.deepEqual([rare.rare, plain.rare], [true, undefined]);
  assert.equal(evolve(rare, 100, 0).rare, true);
  assert.equal(toRecord({ s: 1, rare: 'yes' }).rare, undefined);          // and one already hatched stays normal
  const after = retire(grown(30, { rare: true }), '2026-03-01');
  assert.deepEqual([after.rare, after.retired[0].rare], [undefined, true]);
  assert.deepEqual(toRecord(JSON.parse(JSON.stringify(after))), after);
  const file = parseBackup(JSON.stringify(makeBackup([['vocab-pet-v1-it', JSON.stringify(rare)]], '2026-03-01')));
  assert.equal(toRecord(JSON.parse(file['vocab-pet-v1-it'])).rare, true);
});

test('every language has two egg designs, each with three crack stages on its own rows', () => {
  assert.deepEqual(Object.keys(EGGS), Object.keys(LINES));
  const rows = [];
  for (const lang in EGGS){
    assert.equal(EGGS[lang].length, 2);
    for (const design of [0, 1]) for (const n of [0, 3, 7]) rows.push(eggRow(lang, design, n, 10));
  }
  assert.deepEqual(rows, [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
});

test('an egg is given a design once, which stays until the next egg', () => {
  const egg = dressEgg(toRecord(null), () => .7);
  assert.equal(egg.egg, 1);
  assert.equal(dressEgg(egg, () => 0), egg);
  assert.equal(dressEgg(toRecord(null), () => .2).egg, 0);
  assert.deepEqual(toRecord(JSON.parse(JSON.stringify(egg))), egg);
  assert.equal(dressEgg(toRecord({ s: 2 })).egg, undefined);                 // not for one already hatched
  assert.equal(hatch(egg, 10, 10, () => .5).egg, 1);                         // still needed while it hatches
  assert.equal(retire(grown(30, { egg: 1 }), '2026-03-01').egg, undefined);  // the next egg rolls again
});

test('the book has every form each creature has been through, rare ones marked, retired ones included', () => {
  const rec = toRecord({ s: 1, f: 1, retired: [{ s: 4, f: 2, rare: true }, { s: 1, f: 0 }] });
  const got = collection(rec);
  assert.deepEqual(got[1].map(c => c.met), [true, true, false]);
  assert.deepEqual(got[4].map(c => [c.met, c.rare]), [[true, true], [true, true], [true, true]]);
  assert.equal(got[1][0].rare, false);
  assert.equal(got.flat().filter(c => c.met).length, 5);
  assert.equal(collection(toRecord(null)).flat().some(c => c.met), false);
});

test('chatter and the bug hold back every word still to come in the round', () => {
  const words = [
    { id: 'a', set: 'Verbs', term: 'tea', en: 'tea', ex: [] },
    { id: 'b', set: 'Verbs', term: 'house / home', en: 'house', ex: [] },
    { id: 'c', set: 'Verbs', term: 'big', en: 'big', ex: [{ t: 'a big home', en: 'x' }, { t: 'a big dog', en: 'y' }] },
  ];
  const srs = { a: { b: 1 }, b: { b: 1 }, c: { b: 1 } }, held = [words[0], words[1]];
  for (let i = 0; i < 20; i++) assert.equal(chatter(words, srs, { avoid: held, form: 2 }).text, 'a big dog');
  assert.equal(chatter(words, srs, { avoid: words }), null);
  assert.equal(givesAway(words[2], 'a big home', held), true);
  assert.equal(givesAway(words[2], 'a big dog', held), false);
  assert.equal(givesAway(words[0], 'tea!', held), true);
  assert.deepEqual(leechToName([words[0], words[2]], held), { word: words[2], hidden: false });
  assert.deepEqual(leechToName([words[0]], held), { word: words[0], hidden: true });
});

test('the round summary names what is left to the next goal', () => {
  const words = Array.from({ length: 20 }, (_, i) => ({ id: 'w' + i, set: 'Verbs' }));
  const srs = Object.fromEntries(words.slice(0, 12).map(w => [w.id, { b: 3 }]));
  const p = { lang: 'ar', species: 1, form: 0, nick: '', later: false, ate: 0, familiar: 88, known: 0, mood: 'full', woken: 0, fed: 0, items: [], answered: 0, hatchAt: 10 };
  const lines = over => nextGoals({ ...p, ...over }, words, srs);
  assert.deepEqual(lines(), ['12 more Familiar words until Jamal grows.', '3 more Familiar words in Verbs bring Jamal something new.']);
  assert.equal(lines({ form: 1, known: 199 })[0], '1 more Known word until Jameel grows.');
  assert.equal(lines({ later: true, form: 1, ate: 260 })[0], 'Move words up 40 more times and Jameel grows.');
  assert.equal(lines({ form: 2, fed: 18 })[0], 'Meet your goal on 12 more days and Jamalik can retire.');
  assert.equal(lines({ mood: 'asleep' })[0], '2 more goal days will wake Jamal.');
  assert.deepEqual(lines({ form: 2, fed: 30, items: ['ball'] }), []);
  assert.deepEqual(nextGoals({ ...p, species: null, answered: 6 }, words, srs), ['Answer 4 more words to hatch your egg.']);
  assert.deepEqual(nextGoals({ ...p, species: null, later: true, answered: 9 }, words, srs), ['Answer 1 more card to hatch your egg.']);
});

test('treasures: a right review after 3 days; the first is certain, then 1 in 60; one per word', () => {
  const rec = toRecord({}), from = { b: 2, n: 2, ok: 2, last: '2026-01-01' };
  const first = findTreasure(rec, 'ar', 'w', from, true, '2026-01-04', () => .99);
  assert.ok(TREASURES.ar.some(t => t.id === first.found));
  assert.deepEqual(first.rec.treasures, [{ id: first.found, on: '2026-01-04' }]);
  assert.deepEqual(first.rec.gave, ['w']);
  assert.equal(findTreasure(rec, 'ar', 'w', from, false, '2026-01-04').found, null);            // missed
  assert.equal(findTreasure(rec, 'ar', 'w', from, true, '2026-01-03').found, null);             // too soon
  assert.equal(findTreasure(rec, 'ar', 'w', undefined, true, '2026-01-04').found, null);        // a new word
  assert.equal(findTreasure(first.rec, 'ar', 'x', from, true, '2026-01-04', () => .5).found, null);   // missed the 1 in 60
  const second = findTreasure(first.rec, 'ar', 'x', from, true, '2026-01-04', () => 0);
  assert.notEqual(second.found, first.found);                                                    // never one already had
  assert.ok(second.found);
  assert.equal(findTreasure(first.rec, 'ar', 'w', from, true, '2026-01-04', () => 0).found, null);   // that word gave one
  const all = { ...rec, treasures: TREASURES.ar.map(t => ({ id: t.id, on: '2026-01-01' })) };
  assert.equal(findTreasure(all, 'ar', 'x', from, true, '2026-01-04', () => 0).found, null);
});

test('treasures are kept by a stored record and through retiring', () => {
  const rec = toRecord({ s: 1, born: '2026-01-01', treasures: [{ id: 'oud', on: '2026-01-04' }, { id: 'nonsense' }], gave: ['w', 3],
    days: Object.fromEntries(Array.from({ length: 30 }, (_, i) => ['2026-01-' + String(i + 1).padStart(2, '0'), { goal: true }])) });
  assert.deepEqual(rec.treasures, [{ id: 'oud', on: '2026-01-04' }]);
  assert.deepEqual(rec.gave, ['w']);
  assert.deepEqual(retire(rec, '2026-02-01').treasures, rec.treasures);
});
