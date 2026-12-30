import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { norm, meanings, vocabulary, oneTypo, isCorrect, choices, canAccept, gap } from '../../src/match.js';
import { needsCheck, skipEntry, parseBackup, makeBackup } from '../../src/srs-core.js';

const load = l => JSON.parse(readFileSync(new URL(`../../public/data/${l}.json`, import.meta.url)));
const it = load('it'), ar = load('ar');
const word = (words, term) => words.find(w => w.term === term);
const ok = (typed, term, words = it) => isCorrect(typed, word(words, term), vocabulary(words));

test('capitals, punctuation, brackets and leading articles are ignored', () => {
  assert.equal(norm('  The Car! '), 'car');
  assert.equal(norm('to know (a fact)'), 'know');
  assert.equal(norm("you're welcome"), norm('Youre Welcome'));
  assert.equal(norm('(yes/no question word)'), 'yes no question word');
  assert.equal(norm('to'), 'to');
  assert.ok(ok('TO KNOW.', 'sapere'));
  assert.ok(ok('know a fact', 'sapere'));
  assert.ok(ok('to', 'a'));
});

test('any part of the meaning, or the accept list, is right', () => {
  assert.ok(ok('hear', 'sentire'));
  assert.ok(ok('to feel', 'sentire'));
  assert.ok(ok('smell', 'sentire'));
  assert.ok(ok('hi, bye', 'ciao'));
  assert.ok(ok('hello, goodbye', 'ciao'));
  assert.ok(!ok('hello, table', 'ciao'));
  assert.ok(ok('have', 'عند', ar));
  assert.ok(!ok('dog', 'il gatto'));
  assert.ok(!ok('', 'ciao'));
});

test('one typo in 5 letters or more, unless it spells another answer', () => {
  assert.ok(oneTypo('friend', 'freind'));
  assert.ok(oneTypo('house', 'houses'));
  assert.ok(!oneTypo('house', 'hxusx'));
  assert.ok(ok('freind', "l'amico"));
  assert.ok(ok('brakfast', 'la colazione'));
  assert.ok(!ok('brakfst', 'la colazione'));
  assert.ok(!ok('dg', 'il cane'));                 // too short for a typo
  assert.ok(!ok('there', 'dove'));                 // "where" with a typo, but it means là
  assert.ok(!ok('there', 'qui'));
});

test('every word has an accept list, and its own meanings pass', () => {
  for (const words of [it, ar]){
    const vocab = vocabulary(words);
    for (const w of words){
      assert.ok(Array.isArray(w.accept), w.term);
      assert.ok(meanings(w).length, w.term);
      for (const a of w.accept) assert.ok(isCorrect(a, w, vocab), `${w.term}: ${a}`);
      assert.ok(isCorrect(w.en, w, vocab), `${w.term}: ${w.en}`);
    }
  }
});

test('four choices: the word and three with other meanings, the same for the same seed', () => {
  for (const words of [it, ar]) for (const w of words){
    const c = choices(w, words, w.id + '2026-01-01');
    assert.equal(c.length, 4);
    assert.ok(c.includes(w));
    const all = c.flatMap(meanings);
    assert.equal(new Set(all).size, all.length, w.term);
  }
  const w = it[100];
  assert.deepEqual(choices(w, it, 'a'), choices(w, it, 'a'));
});

test('only a move into box 3 or 5 needs the check, and a skip keeps the box', () => {
  const e = b => ({ b, due: '2026-01-10', n: 3, ok: 3 });
  assert.deepEqual([1, 2, 3, 4, 5].map(b => needsCheck(e(b), '2026-01-10')), [false, true, false, true, false]);
  assert.equal(needsCheck(e(2), '2026-01-09'), false);    // early review is practice
  assert.equal(needsCheck(undefined, '2026-01-10'), false);
  assert.deepEqual(skipEntry(e(4), '2026-01-10'), { ...e(4), due: '2026-01-11' });
});

test('accept once a day, and backups with and without the list still load', () => {
  assert.ok(canAccept([], '2026-01-10'));
  assert.ok(!canAccept([{ day: '2026-01-10' }], '2026-01-10'));
  assert.ok(canAccept([{ day: '2026-01-09' }], '2026-01-10'));
  const file = entries => JSON.stringify(makeBackup(entries, '2026-01-10'));
  assert.ok(parseBackup(file([['vocab-accepted-v1', '[{"typed":"x"}]']])));
  assert.ok(parseBackup(file([['vocab-goal-v1', '10']])));
  assert.equal(parseBackup(file([['vocab-accepted-v1', '{}']])), null);
});

test('gap: the word as written, whole, whatever its vowel marks, or a noun without its article', () => {
  const word = (term, ...t) => ({ term, ex: t.map(x => ({ t: x, en: '' })) });
  assert.equal(gap(word('في', 'الكتاب في الحقيبة.')).answer, 'في');
  assert.equal(gap(word('كتب', 'هُوَ كَتَبَ.')).answer, 'كَتَبَ');
  assert.equal(gap(word('بيت', 'البيت كبير.')), null);
  assert.equal(gap(word('di', 'Vedi? Sono di Roma.')).before, 'Vedi? Sono ');
  assert.equal(gap(word('volere', 'Voglio un caffè.')), null);
  const sister = gap(word('la sorella', 'Mia sorella è qui.'));
  assert.deepEqual([sister.answer, sister.short], ['sorella', true]);
  assert.equal(gap(word("l'acqua", 'Dov’è l’acqua?')).answer, 'l’acqua');
  assert.equal(gap(word('uno', 'Uno solo.')).answer, 'Uno');
  assert.equal(gap(word('tra / fra', 'Fra poco.', 'Tra noi.'), 1).answer, 'Tra');
});
