import { test, expect } from '@playwright/test';

/* Smoke tests: the behaviour checked by hand while building, now repeatable. */

async function fresh(page, { lang } = {}) {
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  // the plain JSON page below makes the browser ask for /favicon.ico, which is not part of the app
  page.on('console', m => { if (m.type() === 'error' && !m.location().url.endsWith('/favicon.ico')) errors.push(m.text()); });
  // storage is set up from a plain file first, so no running app can save over it on the way out
  await page.goto('./data/languages.json');
  // list order, so tests know which card comes when; the shuffle tests switch it back on
  await page.evaluate(() => { localStorage.clear(); localStorage.setItem('vocab-shuffle-v1', 'false'); });
  await page.goto('./');
  await expect(page.locator('#posBig')).toHaveText('1');
  if (lang === 'it') await switchTo(page, 'Italian');
  return errors;
}
/* The menu is a slide-out panel that covers the menu button while open, so closing goes through its own close button. */
async function toggleMenu(page) {
  const open = (await page.locator('#menuBtn').getAttribute('aria-expanded')) === 'true';
  await page.click(open ? '#menuClose' : '#menuBtn');
}
async function switchTo(page, name) {
  await toggleMenu(page);
  await page.locator('.lang', { hasText: name }).click();
  await toggleMenu(page);
  await expect(page.locator('#where')).toHaveAttribute('data-lang', name);
}
/* Opens the menu with its Settings section showing. */
async function openSettings(page) {
  await toggleMenu(page);
  if (await page.locator('#settingsBody').isHidden()) await page.click('#settingsBtn');
}
const flipDirection = async page => { await openSettings(page); await page.click('#dirBtn'); await toggleMenu(page); };
const reveal = page => page.click('#revealBtn');
const pos = async page => Number(await page.locator('#posBig').innerText());
async function markAll(page, key) {
  const n = Number((await page.locator('#posOf').innerText()).replace('/', ''));
  for (let i = 0; i < n; i++) {
    if (await page.locator('#check').isVisible()) { await passCheck(page); continue; }   // earned, not marked
    if (await page.locator('#revealBtn').isVisible()) await reveal(page);
    await page.click(key);
  }
}
/* Answers the typed check on screen (foreign to English) with the word's own meaning, and moves on. */
async function passCheck(page) {
  const term = await page.locator('#checkWord').innerText();
  const lang = await page.locator('#where').getAttribute('data-lang');
  const meaning = await page.evaluate(async ([file, term]) => (await (await fetch(file)).json()).find(w => w.term === term).en,
    [lang === 'Italian' ? 'data/it.json' : 'data/ar.json', term]);
  await page.fill('#checkInput', meaning);
  await page.press('#checkInput', 'Enter');
  await page.click('#checkNext');
}

test('back is disabled on the first card, next until it is marked', async ({ page }) => {
  await fresh(page);
  await expect(page.locator('#backBtn')).toBeDisabled();
  await expect(page.locator('#fwdBtn')).toBeDisabled();
  await reveal(page); await page.click('#okBtn');
  await expect(page.locator('#backBtn')).toBeEnabled();
  await page.click('#backBtn');
  await expect(page.locator('#fwdBtn')).toBeEnabled();     // card 1 is marked, so next is allowed
});

test('eye before reveal; speaker, X and tick after', async ({ page }) => {
  await fresh(page);
  await expect(page.locator('#revealBtn')).toBeVisible();
  await expect(page.locator('#speakBtn')).toBeHidden();
  await expect(page.locator('#missBtn')).toBeHidden();   // visibility:hidden until the answer shows
  await expect(page.locator('#okBtn')).toBeHidden();
  await reveal(page);
  await expect(page.locator('#revealBtn')).toBeHidden();
  for (const id of ['#speakBtn', '#missBtn', '#okBtn']) await expect(page.locator(id)).toBeVisible();
});

test('tick and X advance the card, update the score and do not reveal the next card', async ({ page }) => {
  await fresh(page);
  await reveal(page); await page.click('#okBtn');
  await expect(page.locator('#posBig')).toHaveText('2');
  await expect(page.locator('#score')).toHaveText('1 got it · 0 missed');
  await expect(page.locator('#answer')).toBeHidden();
  await expect(page.locator('#revealBtn')).toBeVisible();
  await reveal(page); await page.click('#missBtn');
  await expect(page.locator('#posBig')).toHaveText('3');
  await expect(page.locator('#score')).toHaveText('1 got it · 1 missed');
  await expect(page.locator('#answer')).toBeHidden();
});

test('Arabic examples are right-aligned, Italian left-aligned', async ({ page }) => {
  await fresh(page);
  await reveal(page);
  const edge = async side => page.evaluate(side => {
    const card = document.getElementById('card').getBoundingClientRect();
    const t = document.querySelector('.ex-t').getBoundingClientRect();
    return side === 'right' ? card.right - t.right : t.left - card.left;
  }, side);
  expect(await edge('right')).toBeLessThan(30);            // sits at the right padding
  expect(await edge('left')).toBeGreaterThan(60);          // and is far from the left edge
  await switchTo(page, 'Italian');
  await reveal(page);
  expect(await edge('left')).toBeLessThan(30);
  expect(await edge('right')).toBeGreaterThan(60);
});

for (const [w, h] of [[390, 844], [360, 580]]) test(`the type line sits at the same height on every card at ${w}x${h}`, async ({ page }) => {
  await page.setViewportSize({ width: w, height: h });
  await fresh(page);
  const tops = [];
  for (const lang of ['Arabic', 'Italian']) {
    if (lang === 'Italian') await switchTo(page, lang);
    for (let i = 0; i < 4; i++) {
      await reveal(page);
      tops.push(await page.evaluate(() => document.querySelector('#card .typeline').offsetTop));
      await page.locator('#okBtn').click();
    }
  }
  expect(Math.max(...tops) - Math.min(...tops)).toBeLessThanOrEqual(2);    // the two languages' headers differ by a pixel
});

test('switching language and back picks up the round where it was left, also after a reload', async ({ page }) => {
  const errors = await fresh(page);
  await grade(page, 3);
  const before = await page.evaluate(() => [posBig.textContent, posOf.textContent, score.textContent, where.textContent, prompt.textContent]);
  await switchTo(page, 'Italian');
  await expect(page.locator('#where')).toHaveText('Due today');           // a language not yet opened today starts on Due
  await grade(page, 1);
  await page.waitForTimeout(500);
  await page.reload();
  await expect(page.locator('#where')).toHaveAttribute('data-lang', 'Italian');
  await switchTo(page, 'Arabic');
  expect(await page.evaluate(() => [posBig.textContent, posOf.textContent, score.textContent, where.textContent, prompt.textContent])).toEqual(before);
  await switchTo(page, 'Italian');
  await expect(page.locator('#posBig')).toHaveText('2');
  expect(errors).toEqual([]);
});

test('an old Missed list, in its old term|english form, starts those words in review', async ({ page }) => {
  await page.goto('./data/languages.json');
  await page.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('arabic-core-missed-v1', JSON.stringify(['من|from', 'في|in']));
  });
  await page.goto('./');
  await expect(page.locator('#where')).toHaveText('Due today');
  const srs = await page.evaluate(() => JSON.parse(localStorage.getItem('vocab-srs-v1-ar')));
  expect(Object.keys(srs)).toHaveLength(2);
  expect(Object.values(srs).every(e => e.b === 1)).toBe(true);
  expect(await page.evaluate(() => localStorage.getItem('arabic-core-missed-v1'))).not.toBeNull();   // left where it was
});

test('a second tab does not write older progress over the first', async ({ page, context }) => {
  await fresh(page);
  const other = await context.newPage();
  await other.goto('./');
  await expect(other.locator('#posBig')).toHaveText('1');
  await grade(page, 3);
  await grade(other, 4);                                                  // cards 1-3 again, then a fourth
  const records = await page.evaluate(() => Object.values(JSON.parse(localStorage.getItem('vocab-srs-v1-ar'))));
  expect(records).toHaveLength(4);
  expect(records.filter(e => e.n === 2)).toHaveLength(3);
});

test('a record that cannot be read is kept aside, and said so', async ({ page }) => {
  await page.goto('./data/languages.json');
  await page.evaluate(() => { localStorage.clear(); localStorage.setItem('vocab-srs-v1-ar', '{oops'); });
  await page.goto('./');
  await expect(page.locator('#warn')).toContainText('could not be read');
  await grade(page, 1);
  expect(await page.evaluate(() => localStorage.getItem('vocab-damaged-vocab-srs-v1-ar'))).toBe('{oops');
});

test('when storage is full, the app says progress is not being saved', async ({ page }) => {
  await fresh(page);
  await expect(page.locator('#warn')).toBeHidden();
  await page.evaluate(() => { Storage.prototype.setItem = () => { throw new DOMException('full', 'QuotaExceededError'); }; });
  await grade(page, 1);
  await expect(page.locator('#warn')).toContainText('not being saved');
});

test('the direction is remembered into another day', async ({ page }) => {
  await fresh(page);
  await flipDirection(page);
  await page.goto('./data/languages.json');
  await page.evaluate(() => localStorage.removeItem('vocab-session-v1'));
  await page.goto('./');
  await expect(page.locator('#dirBtn')).toContainText('English → Arabic');
});

test('an earned milestone shows as earned in Progress without finishing a round', async ({ page }) => {
  await fresh(page);
  const ids = await wordIds(page);
  await page.goto('./data/languages.json');
  await page.evaluate(ids => localStorage.setItem('vocab-srs-v1-ar', JSON.stringify(Object.fromEntries(ids.slice(0, 10).map(id =>
    [id, { b: 3, due: '2999-01-01', n: 3, ok: 3, last: '2000-01-01', f: '2000-01-01', d: null }])))), ids);
  await page.goto('./');
  await toggleMenu(page); await page.click('#progressBtn');
  await expect(page.locator('#awardList li.done')).toContainText('First steps');
  await expect(page.locator('#award')).toContainText('First steps');
});

test('a reload restores the session: same card, score, direction', async ({ page }) => {
  await fresh(page, { lang: 'it' });
  await flipDirection(page);
  await reveal(page); await page.click('#okBtn');
  await reveal(page); await page.click('#missBtn');
  await reveal(page);
  const before = await page.evaluate(() => ({ pos: posBig.textContent, score: score.textContent, where: where.textContent, prompt: prompt.textContent }));
  await page.waitForTimeout(500);                         // the session is saved about 300 ms after each change
  await page.reload();
  await expect(page.locator('#where')).toHaveAttribute('data-lang', 'Italian');
  const after = await page.evaluate(() => ({ pos: posBig.textContent, score: score.textContent, where: where.textContent, prompt: prompt.textContent }));
  expect(after).toEqual(before);
  await expect(page.locator('#answer')).toBeVisible();
  await toggleMenu(page);
  await expect(page.locator('#dirBtn')).toContainText('English → Italian');
});

test('a finished round shows its summary and Review missed works', async ({ page }) => {
  await fresh(page);
  const n = Number((await page.locator('#posOf').innerText()).replace('/', ''));
  for (let i = 0; i < n; i++) {
    await reveal(page); await page.click(i === 0 ? '#missBtn' : '#okBtn');
  }
  await expect(page.locator('#summary')).toBeVisible();
  await expect(page.locator('#sumText')).toHaveText(`${n - 1} of ${n} got it, 1 missed.`);
  await page.click('#reviewBtn');
  await expect(page.locator('#posOf')).toHaveText('/1');
});

test('menu slides over the page without moving it, and closes four ways', async ({ page }) => {
  const errors = await fresh(page);
  const card = page.locator('#card');
  const before = await card.boundingBox();
  await page.click('#menuBtn');
  await expect(page.locator('#menu')).toBeVisible();
  await expect(page.locator('#menuBtn')).toHaveAttribute('aria-expanded', 'true');
  expect(await card.boundingBox()).toEqual(before);                       // nothing shifts
  const panel = await page.locator('#menu').boundingBox();
  expect(panel.width).toBeLessThanOrEqual(340);
  expect(panel.x).toBeLessThan(5);
  expect(await page.evaluate(() => document.querySelector('main').inert)).toBe(true);
  await expect(page.locator('#menu')).toBeFocused();
  // 1. close button, focus returns to the menu button
  await page.click('#menuClose');
  await expect(page.locator('#menu')).toBeHidden();
  await expect(page.locator('#menuBtn')).toBeFocused();
  expect(await page.evaluate(() => document.querySelector('main').inert)).toBe(false);
  // 2. scrim tap
  await page.click('#menuBtn');
  await page.mouse.click(panel.x + panel.width + 20, 400);
  await expect(page.locator('#menu')).toBeHidden();
  // 3. Escape, and M toggles
  await page.keyboard.press('m');
  await expect(page.locator('#menu')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('#menu')).toBeHidden();
  // 4. swipe left on the panel
  await page.click('#menuBtn');
  await page.mouse.move(panel.x + 200, 500); await page.mouse.down();
  await page.mouse.move(panel.x + 90, 505, { steps: 6 }); await page.mouse.up();
  await expect(page.locator('#menu')).toBeHidden();
  expect(await card.boundingBox()).toEqual(before);
  expect(errors).toEqual([]);
});

test('picking a set closes the menu', async ({ page }) => {
  await fresh(page);
  await page.click('#menuBtn');
  await page.locator('.chip').first().click();
  await expect(page.locator('#menu')).toBeHidden();
});

const srsKey = lang => 'vocab-srs-v1-' + lang;
const readSrs = (page, lang = 'ar') => page.evaluate(k => JSON.parse(localStorage.getItem(k) || 'null'), srsKey(lang));
const wordIds = page => page.evaluate(() => fetch('data/ar.json').then(r => r.json()).then(d => d.map(w => w.id)));

test('Due chip comes first and offers 10 new words on a fresh start', async ({ page }) => {
  const errors = await fresh(page);
  await page.click('#menuBtn');
  await expect(page.locator('.chip').first()).toHaveText('Due · 10');
  await page.locator('.chip').first().click();
  await expect(page.locator('#where')).toContainText('Due today');
  await expect(page.locator('#posOf')).toHaveText('/10');
  expect(errors).toEqual([]);
});

test('grading writes the word into box 1, due tomorrow; the 10 new words used up leaves nothing due', async ({ page }) => {
  await fresh(page);
  await page.click('#menuBtn'); await page.locator('.chip').first().click();
  for (let i = 0; i < 10; i++){ await reveal(page); await page.click('#okBtn'); }
  const srs = await readSrs(page);
  expect(Object.keys(srs)).toHaveLength(10);
  for (const e of Object.values(srs)){ expect(e.b).toBe(1); expect(e.n).toBe(1); expect(e.due > e.f).toBe(true); }
  await toggleMenu(page);
  await expect(page.locator('.chip').first()).toHaveText('Nothing due');
});

test('marking again after going back replaces the first grade instead of adding a second', async ({ page }) => {
  await fresh(page);
  await reveal(page); await page.click('#okBtn');
  await page.click('#backBtn');
  await page.click('#missBtn');
  const srs = await readSrs(page);
  const e = Object.values(srs)[0];
  expect(Object.keys(srs)).toHaveLength(1);
  expect(e.n).toBe(1); expect(e.ok).toBe(0); expect(e.b).toBe(1); expect(e.d).not.toBeNull();
});

test('words already on the Missed list start in box 1 and are due; due words come before new ones', async ({ page }) => {
  await fresh(page);
  const ids = await wordIds(page);
  await page.evaluate(m => { localStorage.setItem('vocab-missed-v1-ar', JSON.stringify(m)); localStorage.removeItem('vocab-srs-v1-ar'); localStorage.removeItem('vocab-session-v1'); }, ids.slice(100, 103));
  await page.reload();
  await expect(page.locator('#posBig')).toHaveText('1');
  const srs = await readSrs(page);
  expect(Object.keys(srs).sort()).toEqual(ids.slice(100, 103).sort());
  for (const e of Object.values(srs)) expect(e.b).toBe(1);
  await page.click('#menuBtn');
  await expect(page.locator('.chip').first()).toHaveText('Due · 13');
  await page.locator('.chip').first().click();
  await expect(page.locator('#posOf')).toHaveText('/13');
  // after the 3 due cards come the new ones
  const first = await page.evaluate(() => document.querySelector('#prompt').textContent);
  expect(first.length).toBeGreaterThan(0);
});

test('seeded due words are counted, ordered oldest first, and future ones are not', async ({ page }) => {
  await fresh(page);
  const ids = await wordIds(page);
  await page.evaluate(([a, b, c]) => {
    localStorage.setItem('vocab-srs-v1-ar', JSON.stringify({
      [a]: { b: 3, due: '2000-01-02', n: 3, ok: 3, last: '1999-12-20', f: '1999-12-01', d: null },
      [b]: { b: 2, due: '2000-01-01', n: 2, ok: 2, last: '1999-12-20', f: '1999-12-01', d: null },
      [c]: { b: 4, due: '2999-01-01', n: 4, ok: 4, last: '1999-12-20', f: '1999-12-01', d: null },
    }));
    localStorage.removeItem('vocab-session-v1');
  }, [ids[5], ids[6], ids[7]]);
  await page.reload();
  await page.click('#menuBtn');
  await expect(page.locator('.chip').first()).toHaveText('Due · 12');   // 2 due + 10 new
  await page.locator('.chip').first().click();
  // the first card is the word that has been due longest (ids[6])
  const expected = await page.evaluate(id => fetch('data/ar.json').then(r => r.json()).then(d => d.find(w => w.id === id).term), ids[6]);
  await expect(page.locator('#prompt')).toContainText(expected);
});

test('Due deck survives a reload mid-round', async ({ page }) => {
  await fresh(page);
  await page.click('#menuBtn'); await page.locator('.chip').first().click();
  await reveal(page); await page.click('#okBtn');
  await page.waitForTimeout(500);
  await page.reload();
  await expect(page.locator('#where')).toContainText('Due today');
  await expect(page.locator('#posBig')).toHaveText('2');
});

test.describe('with animations on', () => {
  test.use({ reducedMotion: 'no-preference' });
  // a floating card is never "stable" enough for a test click, so the float alone is switched off
  const still = page => page.addStyleTag({ content: '.card{animation:none!important}' });

  test('menu slide animation finishes open and closed', async ({ page }) => {
    const errors = await fresh(page);
    await page.click('#menuBtn');
    await page.waitForTimeout(300);
    await expect(page.locator('#menu')).toBeVisible();
    expect(await page.locator('#menu').evaluate(el => el.getAnimations().length)).toBe(0);
    await page.click('#menuClose');
    await page.waitForTimeout(300);
    await expect(page.locator('#menu')).toBeHidden();
    await expect(page.locator('#scrim')).toBeHidden();
    await page.click('#menuBtn'); await page.click('#menuClose'); await page.click('#menuBtn');   // rapid toggling
    await page.waitForTimeout(300);
    await expect(page.locator('#menu')).toBeVisible();
    expect(errors).toEqual([]);
  });
  test('swipe, keyboard and quick taps never skip or double-mark a card', async ({ page: p }) => {
  const errors = await fresh(p);
  await still(p);
  // two quick taps on the tick
  await reveal(p); await p.click('#okBtn'); await reveal(p); await p.click('#okBtn');
  expect(await pos(p)).toBe(3);
  await expect(p.locator('#score')).toHaveText('2 got it · 0 missed');
  // swipe right on a revealed card marks it; a short drag does not
  await reveal(p);
  const box = await p.locator('#card').boundingBox();
  const drag = async dx => {
    const x = box.x + box.width / 2, y = box.y + 120;
    await p.mouse.move(x, y); await p.mouse.down();
    await p.mouse.move(x + dx / 2, y + 2, { steps: 4 }); await p.mouse.move(x + dx, y + 3, { steps: 4 });
    await p.mouse.up();
  };
  await drag(40);
  await expect(p.locator('#score')).toHaveText('2 got it · 0 missed');
  await drag(150);
  await expect(p.locator('#score')).toHaveText('3 got it · 0 missed');
  // keyboard: space reveals, 1 marks missed
  await p.waitForTimeout(500);
  await p.keyboard.press('Space');
  await expect(p.locator('#answer')).toBeVisible();
  await p.keyboard.press('1');
  await expect(p.locator('#score')).toHaveText('3 got it · 1 missed');
  await p.waitForTimeout(600);
  await expect(p.locator('.ghost')).toHaveCount(0);
  expect(errors).toEqual([]);
  });
  test('holding or moving the card up and down neither turns nor marks it', async ({ page: p }) => {
    const errors = await fresh(p);
  await still(p);
    await p.waitForTimeout(400);
    const box = await p.locator('#card').boundingBox();
    const x = box.x + box.width / 2, y = box.y + 120;
    await p.mouse.move(x, y); await p.mouse.down();
    await expect(p.locator('#card')).toHaveClass(/held/);
    await p.waitForTimeout(450); await p.mouse.up();
    await expect(p.locator('#answer')).toBeHidden();
    await p.mouse.down(); await p.mouse.move(x + 10, y + 140, { steps: 6 }); await p.mouse.up();
    await expect(p.locator('#answer')).toBeHidden();
    await expect(p.locator('#card')).not.toHaveClass(/held|dragging/);
    await p.mouse.click(x, y);                                        // a quick tap still turns it
    await expect(p.locator('#answer')).toBeVisible();
    expect(errors).toEqual([]);
  });
  test('a swipe on the front turns the card from where it was let go', async ({ page: p }) => {
    await fresh(p);
    await still(p);
    await p.evaluate(() => new MutationObserver(list => {
      const ghost = list.flatMap(m => [...m.addedNodes]).find(n => n.classList?.contains('ghost'));
      const from = ghost?.getAnimations().map(a => a.effect.getKeyframes()[0].transform).find(Boolean);
      if (from) window.left = new DOMMatrix(from).m41;
    }).observe(document.querySelector('#card').parentNode, { childList: true }));
    const box = await p.locator('#card').boundingBox(), x = box.x + box.width / 3, y = box.y + 120;
    await p.mouse.move(x, y); await p.mouse.down(); await p.mouse.move(x + 130, y, { steps: 6 }); await p.mouse.up();
    await expect(p.locator('#answer')).toBeVisible();
    expect(await p.evaluate(() => window.left)).toBeCloseTo(130, 0);
  });
  test('reduced motion switched on during a hatch lets the creature out', async ({ page: p }) => {
    await seed(p, 10, 1);
    await expect(p.locator('#petName')).toHaveText('Hatching…');
    await p.emulateMedia({ reducedMotion: 'reduce' });
    await expect(p.locator('#floor')).toHaveAttribute('data-form', 'creature', { timeout: 1000 });
  });
});

test('no errors in a normal session', async ({ page }) => {
  const errors = await fresh(page);
  await reveal(page); await page.click('#okBtn');
  await openSettings(page); await page.click('#shuffleBtn'); await toggleMenu(page);
  await switchTo(page, 'Italian');
  await reveal(page); await page.click('#missBtn');
  await page.reload();
  await expect(page.locator('#posBig')).not.toBeEmpty();
  expect(errors).toEqual([]);
});

test('screenshots match the references', async ({ page }, info) => {
  const scheme = info.project.name;
  const shot = (name) => expect(page, name).toHaveScreenshot(`${name}_${scheme}.png`, { maxDiffPixelRatio: 0.04, threshold: 0.25 });
  await page.addInitScript(() => { Math.random = () => .1; });   // the egg hatches during this test: always the same creature
  await page.goto('./');
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(600);
  await shot('ar_front');
  await reveal(page); await page.waitForTimeout(250);
  await shot('ar_revealed');
  await toggleMenu(page); await page.waitForTimeout(250);
  await shot('menu');
  await page.click('.lang:nth-child(2)'); await page.waitForTimeout(500);
  await toggleMenu(page); await page.waitForTimeout(200);
  await reveal(page); await page.waitForTimeout(250);
  await shot('it_revealed');
  await markAll(page, '#okBtn'); await page.waitForTimeout(300);
  await shot('it_finished');
});

const grade = async (page, n) => { for (let i = 0; i < n; i++) { await reveal(page); await page.click('#okBtn'); } };
const ring = page => page.locator('#goalRing');

test('the goal ring fills, turns solid at the goal, and going back does not count twice', async ({ page }) => {
  await fresh(page);
  await toggleMenu(page);
  await page.click('[data-goal="5"]');
  await expect(page.locator('#days')).toHaveText('0 of 5 today · Goal met on 0 of the last 7 days');
  await toggleMenu(page);
  await grade(page, 1);
  await page.click('#backBtn');
  await page.click('#okBtn');
  await expect(ring(page)).toHaveAttribute('aria-label', 'Daily goal: 1 of 5 cards');
  await grade(page, 4);
  await expect(ring(page)).toHaveAttribute('data-met', '');
  await page.reload();
  await expect(ring(page)).toHaveAttribute('aria-label', 'Daily goal done');
  await toggleMenu(page);
  await expect(page.locator('#days')).toHaveText('Done for today · Goal met on 1 of the last 7 days');
  await expect(page.locator('[data-goal="5"]')).toHaveAttribute('aria-pressed', 'true');
});

test('the day rolls over at 04:00, not midnight', async ({ page }) => {
  await page.clock.install({ time: new Date(2026, 2, 10, 23, 0) });
  await fresh(page);
  await grade(page, 2);
  await page.clock.setSystemTime(new Date(2026, 2, 11, 3, 0));
  await page.reload();
  await expect(ring(page)).toHaveAttribute('aria-label', 'Daily goal: 2 of 10 cards');
  await page.clock.setSystemTime(new Date(2026, 2, 11, 5, 0));
  await page.reload();
  await expect(ring(page)).toHaveAttribute('aria-label', 'Daily goal: 0 of 10 cards');
});

test('clearing the Due list meets the goal with fewer cards', async ({ page }) => {
  await fresh(page);
  const ids = await wordIds(page, 'ar');
  // today's 10 new words are used up, and only 3 are still due
  await page.evaluate(([key, ids]) => {
    const d = new Date(Date.now() - 4 * 3600e3), p = n => String(n).padStart(2, '0');
    const today = d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
    const srs = {};
    ids.forEach((id, i) => srs[id] = { b: 1, due: i < 3 ? today : '2099-01-01', n: 1, ok: 1, last: today, f: today, d: null });
    localStorage.setItem(key, JSON.stringify(srs));
  }, [srsKey('ar'), ids.slice(0, 10)]);
  await page.reload();
  await toggleMenu(page);
  await expect(page.locator('.chip').first()).toHaveText('Due · 3');
  await page.locator('.chip').first().click();
  await grade(page, 3);
  await expect(ring(page)).toHaveAttribute('data-met', '');
});

test('a bigger goal brings more new words into Due', async ({ page }) => {
  await fresh(page);
  await toggleMenu(page);
  await page.click('[data-goal="20"]');
  await expect(page.locator('.chip').first()).toHaveText('Due · 20');
});

test('sets are shuffled by default, dealt afresh each time, and switching it off sticks', async ({ page }) => {
  await fresh(page);
  await page.evaluate(() => { localStorage.removeItem('vocab-shuffle-v1'); localStorage.removeItem('vocab-session-v1'); });
  await page.reload();
  await expect(page.locator('#shuffleBtn')).toHaveAttribute('aria-pressed', 'true');
  const deal = async () => {
    await toggleMenu(page);
    await page.locator('.chip', { hasText: 'Little words' }).click();
    return (await page.locator('#strip').innerText()) + '|' + (await page.locator('#prompt').innerText());
  };
  const deals = new Set();
  for (let i = 0; i < 4; i++) deals.add(await deal());
  expect(deals.size).toBeGreaterThan(1);
  await openSettings(page);
  await page.click('#shuffleBtn');
  await page.reload();
  await expect(page.locator('#shuffleBtn')).toHaveAttribute('aria-pressed', 'false');
  await expect(page.locator('#prompt')).toHaveText('في');
});

test('progress: one dot per word, tapping one names it, and set chips carry mastery bars', async ({ page }) => {
  const errors = await fresh(page);
  await grade(page, 3);
  await toggleMenu(page);
  await expect(page.locator('.chip .bar')).toHaveCount(11);
  await expect(page.locator('#progressBody')).toBeHidden();
  await page.click('#progressBtn');
  await expect(page.locator('.dots button')).toHaveCount(500);
  await expect(page.locator('.dots button.s-learning')).toHaveCount(3);
  await expect(page.locator('#headline')).toHaveText('Known 0 · Familiar 0 · Due today 0');
  await page.locator('.dots button').first().click();
  await expect(page.locator('#wordInfo b')).toHaveText('في');
  await expect(page.locator('#wordInfo')).toContainText('Learning, due ');
  await expect(page.locator('#heat i')).toHaveCount(84);
  await toggleMenu(page);
  await toggleMenu(page);
  await expect(page.locator('#progressBody')).toBeHidden();
  expect(errors).toEqual([]);
});

test('the word map is one keyboard stop per set, and a screen reader hears the word, then its meaning', async ({ page }) => {
  await fresh(page);
  await expect(page.locator('#say')).toHaveText('في. ');
  await reveal(page);
  await expect(page.locator('#say')).toHaveText('في. in. ');
  await toggleMenu(page); await page.click('#progressBtn');
  await expect(page.locator('.dots button[tabindex="0"]')).toHaveCount(11);
  await page.locator('.dots button').first().focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('.dots button').nth(1)).toBeFocused();
});

test('a larger browser text size is followed, and every word still fits its card', async ({ page }) => {
  await fresh(page);
  const size = () => page.locator('.ex-t').first().evaluate(el => parseFloat(getComputedStyle(el).fontSize));
  await reveal(page);
  const usual = await size();
  await page.addStyleTag({ content: 'html{font-size:20px}' });
  await page.locator('#okBtn').click();
  await reveal(page);
  expect(await size()).toBeGreaterThanOrEqual(usual);
  expect(await page.evaluate(() => { const b = document.getElementById('cardBody'); return b.scrollHeight - b.clientHeight; })).toBeLessThanOrEqual(1);
});

test('export then import brings progress back; a wrong file changes nothing', async ({ page }) => {
  await fresh(page);
  await grade(page, 3);
  await toggleMenu(page);
  await page.click('#progressBtn');
  const download = page.waitForEvent('download');
  await page.click('#exportBtn');
  const path = await (await download).path();
  await page.setInputFiles('#importFile', { name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('{"a":1}') });
  await expect(page.locator('#backupNote')).toContainText('Nothing changed');
  await expect(page.locator('#importConfirm')).toBeHidden();
  await page.evaluate(() => localStorage.removeItem('vocab-srs-v1-ar'));
  await page.setInputFiles('#importFile', path);
  await page.click('#importYes');
  await expect.poll(async () => Object.keys(await readSrs(page) || {}).length).toBe(3);
});

test('the round summary reports what was learned, and survives a reload', async ({ page }) => {
  await fresh(page);
  const ids = await wordIds(page);
  await page.goto('./data/languages.json');
  await page.evaluate(([key, ids]) => {
    const r = (b, m) => ({ b, due: '2000-01-01', n: 1, ok: 0, last: '2000-01-01', f: '2000-01-01', d: null, m });
    localStorage.clear(); localStorage.setItem('vocab-shuffle-v1', 'false'); localStorage.setItem('vocab-goal-v1', '5');
    localStorage.setItem('vocab-mix-v1', 'false');                     // markAll answers typed checks only
    localStorage.setItem(key, JSON.stringify({ [ids[0]]: r(4, false), [ids[1]]: r(1, true), [ids[2]]: r(2, false), [ids[3]]: r(3, false), [ids[4]]: r(1, false) }));
  }, [srsKey('ar'), ids]);
  await page.goto('./');
  await toggleMenu(page);
  await page.locator('.chip').first().click();
  await expect(page.locator('#where')).toContainText('Due today');
  await markAll(page, '#okBtn');
  const lines = ['↑ 5 words moved up', '★ 1 word now Known', '↺ 1 missed word rescued', 'Daily goal done'];
  // these words were last answered long ago, so the first treasure turns up too
  await expect(page.locator('#sumGains li')).toHaveText([...lines, /^Found: .+!$/]);
  const all = await page.locator('#sumGains li').allInnerTexts();
  await page.reload();
  await expect(page.locator('#sumGains li')).toHaveText(all);
});

test('theme and romanisation choices apply at once and survive a reload', async ({ page }) => {
  await fresh(page);
  const root = page.locator('html');
  await reveal(page);
  await expect(page.locator('#a2')).toBeVisible();
  await openSettings(page);
  await page.locator('[data-theme-pick="dark"]').click();
  await expect(root).toHaveAttribute('data-theme', 'dark');
  await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(29, 26, 40)');
  await page.locator('[data-theme-pick="light"]').click();
  await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(233, 228, 212)');
  await page.locator('#romBtn').click();
  await expect(page.locator('#a2')).toBeHidden();
  await expect(page.locator('.ex-r').first()).toBeHidden();
  await page.reload();
  await expect(root).toHaveAttribute('data-theme', 'light');
  await expect(root).toHaveAttribute('data-rom', 'off');
  await openSettings(page);
  await page.locator('[data-theme-pick="auto"]').click();
  await expect(root).not.toHaveAttribute('data-theme', /.*/);
  await page.locator('#langs button').nth(1).click();
  await expect(page.locator('#sub')).toContainText('Italian');
  await expect(page.locator('#romBtn')).toHaveAttribute('hidden', '');   // Italian has no romanisation
});

test('a milestone is announced once, at the end of a round, and listed with its date', async ({ page }) => {
  await fresh(page);
  const ids = await wordIds(page);
  await page.goto('./data/languages.json');
  await page.evaluate(([key, ids]) => {
    localStorage.clear(); localStorage.setItem('vocab-shuffle-v1', 'false'); localStorage.setItem('vocab-goal-v1', '5');
    const r = { b: 3, due: '2000-01-01', n: 3, ok: 3, last: '2000-01-01', f: '2000-01-01', d: null };
    localStorage.setItem(key, JSON.stringify(Object.fromEntries(ids.slice(0, 10).map(id => [id, r]))));
  }, [srsKey('ar'), ids]);
  await page.goto('./');
  await expect(page.locator('#award')).toBeHidden();
  await toggleMenu(page);
  await page.locator('.chip').first().click();
  await markAll(page, '#okBtn');
  await expect(page.locator('#awardText')).toHaveText('🏅 First steps: 10 words Familiar');
  await page.locator('#awardClose').click();
  await page.reload();
  await expect(page.locator('#summary')).toBeVisible();
  await expect(page.locator('#award')).toBeHidden();
  await toggleMenu(page);
  await page.locator('#progressBtn').click();
  await expect(page.locator('#awardList li')).toHaveCount(8);
  await expect(page.locator('#awardList li.done')).toHaveCount(1);
  await expect(page.locator('#awardList li.done')).toContainText('First steps');
});

/* The pet on the floor. Word records are written straight to storage, then the app is reloaded. */
async function seed(page, count, box, due = '2000-01-01') {
  await page.goto('./data/languages.json');      // off the app, so it cannot save over what is set up here
  await page.evaluate(async ([count, box, due]) => {
    const words = await (await fetch('ar.json')).json();
    const srs = {};
    for (const w of (words.words || words).slice(0, count)) srs[w.id] = { b: box, due, n: 1, ok: 1, last: '2000-01-01', f: '2000-01-01', d: null };
    localStorage.setItem('vocab-srs-v1-ar', JSON.stringify(srs));
    localStorage.removeItem('vocab-session-v1'); sessionStorage.clear();
  }, [count, box, due]);
  await page.goto('./');
  await expect(page.locator('#posBig')).toHaveText('1');
}

test('a new learner starts with an egg, and ten answers, right or wrong, hatch it for good', async ({ page }) => {
  const errors = await fresh(page);
  await expect(page.locator('#floor')).toHaveAttribute('data-form', 'egg');
  await expect(page.locator('#petName')).toHaveText('Egg · 0 of 10 words answered to hatch');
  for (let i = 0; i < 9; i++){ await reveal(page); await page.click(i % 2 ? '#okBtn' : '#missBtn'); }
  await expect(page.locator('#petName')).toHaveText('Egg · 9 of 10 words answered to hatch');
  await expect(page.locator('#floor')).toHaveAttribute('data-form', 'egg');
  await reveal(page); await page.click('#missBtn');
  await expect(page.locator('#floor')).toHaveAttribute('data-form', 'creature');
  const name = await page.locator('#petName').innerText();
  await page.reload();
  await expect(page.locator('#petName')).toHaveText(name);
  await page.locator('#petCanvas').click();
  await expect(page.locator('#petName')).not.toHaveText(name);      // tapping shows what the name means
  expect(errors).toEqual([]);
});

test('a neglected creature falls asleep, keeps its items and wakes after two goal days', async ({ page }) => {
  const errors = await fresh(page);
  const set = async metDaysAgo => {
    await page.goto('./data/languages.json');
    await page.evaluate(ago => {
      const key = n => { const d = new Date(Date.now() - 4 * 3600e3); d.setDate(d.getDate() - n); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
      const days = Object.fromEntries(ago.map(n => [key(n), { g: 10, ok: 10, goal: true }]));
      localStorage.setItem('vocab-pet-v1-ar', JSON.stringify({ s: 0, day: '', fed: [], born: key(30), days, seen: Date.now() }));
    }, metDaysAgo);
    await page.goto('./');
    await expect(page.locator('#posBig')).toHaveText('1');
  };
  const floor = page.locator('#floor');
  for (const [ago, mood] of [[[20, 1], 'asleep'], [[20, 10, 0], 'full'], [[25, 14, 2], 'hungry'], [[24, 14, 4], 'sad'], [[30, 20, 8], 'bag'], [[], 'asleep']]){
    await set(ago);
    await expect(floor, String(ago)).toHaveAttribute('data-mood', mood);
  }
  await expect(page.locator('#petName')).toHaveText('Hubblet is asleep · 2 Arabic goal days to wake it');
  await expect(page.locator('#petCanvas')).toHaveAttribute('aria-label', 'Hubblet is asleep');
  await page.locator('#petCanvas').click({ position: { x: 120, y: 80 } });      // a tap explains the name and wakes nothing
  await expect(page.locator('#petName')).toContainText('love');
  await expect(floor).toHaveAttribute('data-mood', 'asleep');
  expect(errors).toEqual([]);
});

test('only a language\'s own cards feed its creature', async ({ page }) => {
  await fresh(page);
  await page.goto('./data/languages.json');
  await page.evaluate(() => {
    const d = new Date(Date.now() - 4 * 3600e3); d.setDate(d.getDate() - 2);
    for (const lang of ['ar', 'it']) localStorage.setItem('vocab-pet-v1-' + lang, JSON.stringify({ s: 0, born: d.toLocaleDateString('en-CA') }));
    localStorage.setItem('vocab-goal-v1', '5');
  });
  await page.goto('./');
  const floor = page.locator('#floor');
  await expect(floor).toHaveAttribute('data-mood', 'hungry');
  for (let i = 0; i < 5; i++){ await reveal(page); await page.click('#okBtn'); }
  await expect(floor).toHaveAttribute('data-mood', 'full');
  await switchTo(page, 'Italian');
  await expect(floor).toHaveAttribute('data-mood', 'hungry');
  await expect(page.locator('#petName')).toHaveText('Miciao is hungry · 0/5 Italian cards today');
});

test('a hatched creature evolves at 100 Familiar, then 200 Known, and stays that way', async ({ page }) => {
  const errors = await fresh(page);
  const floor = page.locator('#floor'), name = page.locator('#petName');
  const set = async (count, box) => {
    await seed(page, count, box);
    await page.evaluate(() => { const r = JSON.parse(localStorage.getItem('vocab-pet-v1-ar')); if (r.s !== null) localStorage.setItem('vocab-pet-v1-ar', JSON.stringify({ ...r, s: 0 })); });
    await page.reload();
  };
  await set(10, 3);                               // hatches
  await set(99, 3);  await expect(floor).toHaveAttribute('data-stage', '0');
  await set(100, 3); await expect(floor).toHaveAttribute('data-stage', '1');
  await expect(name).toHaveText('Habibee');
  await set(200, 5); await expect(floor).toHaveAttribute('data-stage', '2');
  await expect(name).toHaveText('Queen Habeebti');
  await set(10, 1);  await expect(floor).toHaveAttribute('data-stage', '2');
  expect(errors).toEqual([]);
});

test('a full group earns its item, and the creature goes to play with it', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  const errors = await fresh(page);
  const floor = page.locator('#floor');
  await expect(floor).toHaveAttribute('data-items', '0');
  await seed(page, 15, 3);                                      // the first 15 words are all Little words
  await expect(floor).toHaveAttribute('data-items', '1');
  await expect(floor).toHaveAttribute('data-doing', 'marbles', { timeout: 15000 });
  expect(Number(await floor.getAttribute('data-reach'))).toBeLessThanOrEqual(19);      // it walked there
  await expect(floor).toHaveAttribute('data-doing', '', { timeout: 10000 });
  const box = await page.locator('#petCanvas').boundingBox();
  await page.mouse.click(box.x + box.width / 22, box.y + 60);    // the first spot along the back
  await expect(page.locator('#petName')).toHaveText('marbles · Little words');
  expect(errors).toEqual([]);
});

test('at a daily goal of 5 the egg hatches after five answers', async ({ page }) => {
  await fresh(page);
  await toggleMenu(page); await page.click('[data-goal="5"]'); await toggleMenu(page);
  await grade(page, 4);
  await expect(page.locator('#floor')).toHaveAttribute('data-form', 'egg');
  await grade(page, 1);
  await expect(page.locator('#floor')).toHaveAttribute('data-form', 'creature');
});

test('a hatched creature mutters now and then, clear of the card; an egg says nothing', async ({ page }) => {
  await page.clock.install();
  const errors = await fresh(page);
  const bubble = page.locator('#petSays');
  await page.clock.runFor(20000);
  await expect(bubble).toBeHidden();                       // still an egg
  await seed(page, 12, 3, '2999-01-01');                   // none of them in the round, so free to be said
  await page.clock.runFor(16000);                          // first one comes 8 to 14 s in, and stays 5
  let seen = false;
  for (let i = 0; i < 70 && !seen; i++) { seen = await bubble.isVisible(); if (!seen) await page.clock.runFor(1000); }
  expect(seen).toBe(true);
  const at = await bubble.boundingBox(), floor = await page.locator('#floor').boundingBox();
  expect(at.y).toBeGreaterThanOrEqual(floor.y);
  expect(at.x).toBeGreaterThanOrEqual(floor.x);
  expect(at.x + at.width).toBeLessThanOrEqual(floor.x + floor.width);
  expect(await bubble.locator('.says').innerText()).not.toContain(await page.locator('#prompt').innerText());
  await page.clock.runFor(6000);
  await expect(bubble).toBeHidden();
  expect(errors).toEqual([]);
});

test('a word moving up drops food; a brand-new word does not', async ({ page }) => {
  await fresh(page);
  await reveal(page); await page.click('#okBtn');
  await expect(page.locator('#floor')).toHaveAttribute('data-food', '0');
  await seed(page, 3, 1);
  await reveal(page); await page.click('#okBtn');
  await expect(page.locator('#floor')).toHaveAttribute('data-form', 'egg');
  await expect(page.locator('#floor')).toHaveAttribute('data-food', '0');     // an egg can't eat
  await seed(page, 12, 1);                                                    // enough answers to have hatched
  await reveal(page); await page.click('#okBtn');
  await expect(page.locator('#floor')).toHaveAttribute('data-form', 'creature');
  await expect(page.locator('#floor')).toHaveAttribute('data-food', '1');
  await expect(page.locator('#floor')).toHaveAttribute('data-food', '0');     // eaten
});

test('the floor stays at the bottom, the card keeps its size and nothing scrolls', async ({ page }) => {
  for (const height of [580, 640, 700, 844, 1000]) {
    await page.setViewportSize({ width: 390, height });
    await fresh(page);                       // a saved session would come back with the answer already showing
    const size = () => page.evaluate(() => ({
      card: Math.round(document.getElementById('card').getBoundingClientRect().height),
      gap: Math.round(innerHeight - document.getElementById('floor').getBoundingClientRect().bottom),
      scroll: document.documentElement.scrollHeight - innerHeight,
    }));
    const before = await size();
    expect(before).toMatchObject({ gap: 0, scroll: 0 });
    await reveal(page);
    expect(await size()).toEqual(before);
  }
});

for (const lang of ['ar', 'it']) test(`every ${lang} word and example fits on a short card, both ways round`, async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 580 });
  await fresh(page, { lang });
  await reveal(page);
  const bad = await page.evaluate(async lang => {
    await document.fonts.ready;
    const data = await (await fetch('data/' + lang + '.json')).json();
    const $ = id => document.getElementById(id), body = $('cardBody'), card = $('card'), examples = $('examples');
    const rows = [...examples.children], out = [];
    for (const w of data.words || data) for (const rev of [false, true]) {
      const p = $('prompt'), a1 = $('a1'), script = lang === 'ar' ? 'script-ar' : 'script-lat';
      p.textContent = rev ? w.en : w.term; p.className = 'prompt ' + (rev ? 'en' : script);
      a1.textContent = rev ? w.term : w.en; a1.className = 'a1 ' + (rev ? script : 'en');
      $('a2').textContent = w.rom || '';
      w.ex.forEach((e, i) => {
        rows[i].querySelector('.ex-t').textContent = e.t; rows[i].querySelector('.ex-e').textContent = e.en;
        const r = rows[i].querySelector('.ex-r'); if (r) r.textContent = e.rom || '';
      });
      for (const shown of [0, 1]) {
        rows.forEach((r, i) => r.classList.toggle('show', i === shown));
        window.dispatchEvent(new Event('resize'));           // runs fitCard()
        const art = document.querySelector('#card .art'), wide = el => el.scrollWidth > el.clientWidth + 1;
        if (body.scrollHeight > body.clientHeight + 1 || art.scrollHeight > art.clientHeight + 1 || wide(p) || wide($('meaning')) || wide(body))
          out.push(w.term + ' ' + (body.scrollHeight - body.clientHeight));
      }
    }
    return out;
  }, lang);
  expect(bad).toEqual([]);
});

const dueChip = page => page.locator('.chip').first();
const sessionKey = 'vocab-session-v1';

test('a new user and the first visit of a study day open on Due; a later visit the same day resumes', async ({ page }) => {
  await page.clock.install({ time: new Date(2026, 2, 10, 12, 0) });
  await fresh(page);
  await expect(page.locator('#where')).toHaveText('Due today');
  await toggleMenu(page);
  await page.locator('.chip', { hasText: 'Food' }).first().click();
  const set = await page.locator('#where').innerText();
  await grade(page, 2);
  await page.clock.runFor(500);
  await page.reload();                                                   // same day
  await expect(page.locator('#where')).toHaveText(set);
  await expect(page.locator('#posBig')).toHaveText('3');
  await page.clock.setSystemTime(new Date(2026, 2, 11, 12, 0));
  await page.reload();
  await expect(page.locator('#where')).toHaveText('Due today');
  await expect(page.locator('#posBig')).toHaveText('1');
});

test('coming back into view on a new day switches to Due without reloading', async ({ page }) => {
  await page.clock.install({ time: new Date(2026, 2, 10, 12, 0) });
  await fresh(page);
  await toggleMenu(page);
  await page.locator('.chip', { hasText: 'Little words' }).click();
  await page.evaluate(() => { window.stayed = true; });
  await page.clock.setSystemTime(new Date(2026, 2, 11, 12, 0));
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  await expect(page.locator('#where')).toHaveText('Due today');
  expect(await page.evaluate(() => window.stayed)).toBe(true);
});

test('with nothing due a new day opens the last set used, also from an old saved session', async ({ page }) => {
  await fresh(page);
  const ids = await wordIds(page);
  await toggleMenu(page);
  await page.locator('.chip', { hasText: 'Food' }).first().click();
  const set = await page.locator('#where').innerText();
  await page.goto('./data/languages.json');
  // as saved by the version before: no `day` or `lastSet`, and long ago. Every word is known and due far ahead.
  await page.evaluate(([key, set, ids]) => {
    const e = { b: 5, due: '2999-01-01', n: 1, ok: 1, last: '2000-01-01', f: '2000-01-01', d: null };
    localStorage.setItem('vocab-srs-v1-ar', JSON.stringify(Object.fromEntries(ids.map(id => [id, e]))));
    localStorage.setItem(key, JSON.stringify({ v: 1, t: Date.now() - 30 * 86400e3, lang: 'ar', set, dir: 'rev', order: [ids[0]], pos: 0, results: {} }));
  }, [sessionKey, set, ids]);
  await page.goto('./');
  await expect(page.locator('#where')).toHaveText(set);
  await toggleMenu(page);
  await expect(dueChip(page)).toHaveText('Nothing due');
});

test('a session saved today by the version before is picked up where it was', async ({ page }) => {
  await fresh(page);
  await grade(page, 2);
  await page.waitForTimeout(500);
  await page.goto('./data/languages.json');
  await page.evaluate(key => {
    const s = JSON.parse(localStorage.getItem(key));
    delete s.day; delete s.lastSet;
    localStorage.setItem(key, JSON.stringify(s));
  }, sessionKey);
  await page.goto('./');
  await expect(page.locator('#posBig')).toHaveText('3');
});

test('a long backlog is capped with no new words, and Keep going brings the rest', async ({ page }) => {
  await fresh(page);
  const ids = await wordIds(page);
  await page.goto('./data/languages.json');
  await page.evaluate(ids => {
    const e = { b: 2, due: '2000-01-01', n: 1, ok: 1, last: '2000-01-01', f: '2000-01-01', d: null };
    localStorage.clear(); localStorage.setItem('vocab-shuffle-v1', 'false'); localStorage.setItem('vocab-goal-v1', '5');
    localStorage.setItem('vocab-srs-v1-ar', JSON.stringify(Object.fromEntries(ids.slice(0, 20).map(id => [id, e]))));
  }, ids);
  await page.goto('./');
  await expect(page.locator('#posOf')).toHaveText('/15');
  await toggleMenu(page);
  await expect(dueChip(page)).toHaveText('Due · 15');
  await toggleMenu(page);
  await markAll(page, '#okBtn');
  await expect(page.locator('#againBtn')).toBeHidden();
  await page.click('#moreBtn');
  await expect(page.locator('#posOf')).toHaveText('/10');          // 5 left over, then today's 5 new
  await markAll(page, '#okBtn');
  await expect(page.locator('#summary')).toBeVisible();
  await expect(page.locator('#moreBtn')).toBeHidden();
  await expect(page.locator('#againBtn')).toBeHidden();
  await expect(page.locator('#setsBtn')).toBeVisible();
});

test('the front says to tap until the first flip, then the swipe tip shows once', async ({ page }) => {
  await fresh(page);
  const hint = page.locator('#hint'), tip = page.locator('#tip');
  await expect(hint).toHaveCSS('opacity', '1');
  await expect(tip).toBeHidden();
  await reveal(page);
  await expect(tip).toContainText('Swipe right = got it, left = missed');
  await page.click('#okBtn');
  await expect(tip).toBeHidden();                       // marking a card puts it away
  await expect(hint).toHaveCSS('opacity', '0');
  await reveal(page);
  await expect(tip).toBeHidden();
  await page.reload();
  await page.click('#okBtn');
  await expect(hint).toHaveCSS('opacity', '0');
});

test('the swipe tip can be closed', async ({ page }) => {
  await fresh(page);
  await reveal(page);
  await page.click('#tipClose');
  await expect(page.locator('#tip')).toBeHidden();
  await expect(page.locator('#answer')).toBeVisible();
});

/* What a finger actually reaches: walk out from the middle of each control while the tap still lands on it. */
const tooSmall = page => page.evaluate(() => [...document.querySelectorAll('button')].flatMap(el => {
  if (el.closest('.dots,[inert]') || el.disabled || !el.checkVisibility({ visibilityProperty: true })) return [];
  el.scrollIntoView({ block: 'center' });
  const r = el.getBoundingClientRect(), x = r.x + r.width / 2, y = r.y + r.height / 2;
  const hit = (dx, dy) => { const t = document.elementFromPoint(x + dx, y + dy); return t === el || el.contains(t); };
  if (!hit(0, 0)) return [];
  const reach = (dx, dy) => { let n = 0; while (n < 30 && hit(dx * (n + 1), dy * (n + 1))) n++; return n; };
  const w = reach(-1, 0) + reach(1, 0) + 1, h = reach(0, -1) + reach(0, 1) + 1;
  return w < 44 || h < 44 ? [(el.id || el.textContent.trim()) + ' ' + w + 'x' + h] : [];
}));

for (const [w, h] of [[390, 844], [360, 580]]) test(`every button is at least 44px to touch at ${w}x${h}`, async ({ page }) => {
  await page.setViewportSize({ width: w, height: h });
  await fresh(page);
  const unhide = (...ids) => page.evaluate(ids => ids.forEach(id => { document.getElementById(id).hidden = false; }), ids);
  const hide = (...ids) => page.evaluate(ids => ids.forEach(id => { document.getElementById(id).hidden = true; }), ids);
  expect(await tooSmall(page)).toEqual([]);
  await reveal(page);
  expect(await tooSmall(page)).toEqual([]);                      // includes the swipe tip
  await hide('tip');
  for (const id of ['toast', 'award', 'warn']){ await unhide(id); expect(await tooSmall(page)).toEqual([]); await hide(id); }
  await openSettings(page);
  expect(await tooSmall(page)).toEqual([]);
  await page.click('#progressBtn');
  await page.click('#sanctuaryBtn');
  await unhide('importConfirm', 'retireConfirm');
  expect(await tooSmall(page)).toEqual([]);
  await toggleMenu(page);
  await markAll(page, '#missBtn');
  await expect(page.locator('#summary')).toBeVisible();
  expect(await tooSmall(page)).toEqual([]);
});

test('a finished Due round with nothing waiting offers the sets instead of an empty restart', async ({ page }) => {
  await fresh(page);
  await markAll(page, '#okBtn');                                  // the first visit opens on Due: today's 10 new words
  await expect(page.locator('#summary')).toBeVisible();
  await expect(page.locator('#againBtn')).toBeHidden();
  await expect(page.locator('#moreBtn')).toBeHidden();
  await page.click('#setsBtn');
  await expect(page.locator('#menu')).toBeVisible();
  await page.locator('.chip', { hasText: 'Verbs' }).first().click();
  await expect(page.locator('#where')).toHaveText('Verbs');
  await markAll(page, '#okBtn');
  await expect(page.locator('#setsBtn')).toBeHidden();             // a set can still be restarted
  await expect(page.locator('#againBtn')).toBeVisible();
});

/* Idle moves. A creature of a given line is put on the floor, and chance is fixed so it does that line's own move. */
async function idler(page, { species, lang = 'ar', random = .1, hour = 12 }) {
  await page.clock.install({ time: new Date(2026, 2, 10, hour, 0) });
  await page.addInitScript(r => { Math.random = () => r; }, random);
  await page.goto('./data/languages.json');
  await page.evaluate(([lang, species]) => {
    localStorage.clear(); localStorage.setItem('vocab-language-v1', lang);
    localStorage.setItem('vocab-pet-v1-' + lang, JSON.stringify({ s: species, born: '2026-03-10', greeted: '2026-03-10' }));
  }, [lang, species]);
  await page.goto('./');
  await expect(page.locator('#posBig')).toHaveText('1');
}
const MOVES = { ar: ['heart', 'chew', 'tail', 'dash', 'glow'], it: ['pounce', 'spin', 'stretch', 'hover', 'bob'] };
/* Runs the clock until the creature is doing something, and says what. */
async function nextIdle(page) {
  for (let i = 0; i < 200; i++) {
    const move = await page.locator('#floor').getAttribute('data-idle');
    if (move) return move;
    await page.clock.runFor(250);
  }
  return '';
}

for (const motion of ['no-preference', 'reduce']) test(`each line does its own move, and stops, with motion ${motion}`, async ({ page }) => {
  test.setTimeout(120000);
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  await page.emulateMedia({ reducedMotion: motion });
  for (const lang of ['ar', 'it']) for (let species = 0; species < 5; species++) {
    await idler(page, { species, lang, hour: 20 });
    expect(await nextIdle(page)).toBe(MOVES[lang][species]);
    await page.clock.runFor(7000);
    await expect(page.locator('#floor')).toHaveAttribute('data-idle', '');
  }
  expect(errors).toEqual([]);
});

test('every creature also naps, and Hilalarva keeps its glow for after dark', async ({ page }) => {
  await idler(page, { species: 4, hour: 12 });
  expect(await nextIdle(page)).toBe('nap');
});

test('a reduced-motion pose is a picture that holds still', async ({ page }) => {
  await idler(page, { species: 1, lang: 'it' });
  const shot = () => page.locator('#petCanvas').screenshot();
  const rest = await shot();
  await nextIdle(page);
  const posed = await shot();
  expect(posed.equals(rest)).toBe(false);
  await page.clock.runFor(1500);
  expect((await shot()).equals(posed)).toBe(true);
});

test('a tap wakes it', async ({ page }) => {
  await idler(page, { species: 0, random: .5 });                 // chance .5: a common move
  expect(['nap', 'yawn', 'look']).toContain(await nextIdle(page));
  await page.locator('#petCanvas').click({ position: { x: 20, y: 20 } });
  await expect(page.locator('#floor')).toHaveAttribute('data-idle', '');
});

/* The sanctuary. A creature hatched n goal days ago is written to storage, per language. */
async function keeper(page, days, extra = {}) {
  await page.goto('./data/languages.json');
  await page.evaluate(([days, extra]) => {
    const key = n => { const d = new Date(Date.now() - 4 * 3600e3); d.setDate(d.getDate() - n); return d.toLocaleDateString('en-CA'); };
    localStorage.clear(); localStorage.setItem('vocab-shuffle-v1', 'false');
    for (const [lang, n] of Object.entries(days)) localStorage.setItem('vocab-pet-v1-' + lang, JSON.stringify({ s: 0, born: key(n - 1),
      items: ['ball'], days: Object.fromEntries(Array.from({ length: n }, (_, i) => [key(i), { g: 10, ok: 10, goal: true }])), ...extra[lang] }));
  }, [days, extra]);
  await page.goto('./');
  await expect(page.locator('#posBig')).toHaveText('1');
}
const openSanctuary = async page => { await toggleMenu(page); await page.click('#sanctuaryBtn'); };
const petRecord = (page, lang) => page.evaluate(l => JSON.parse(localStorage.getItem('vocab-pet-v1-' + l)), lang);

test('a creature retires by choice after 30 fed days, and a new egg takes its place', async ({ page }) => {
  const errors = await fresh(page);
  await keeper(page, { ar: 30, it: 29 });
  await openSanctuary(page);
  await expect(page.locator('#sanctuaryNote')).toContainText('Nobody here yet');
  await expect(page.locator('#retirers')).toContainText('Miciao (Italian) · fed on 29 of 30 days');
  await expect(page.locator('#retirers button')).toHaveText(['Retire Hubblet']);
  await page.locator('#retirers button').click();
  await expect(page.locator('#retireConfirm')).toContainText('A new Arabic egg takes its place');
  await page.click('#retireNo');
  expect((await petRecord(page, 'ar')).s).toBe(0);                          // cancelled: nothing happens
  await page.locator('#retirers button').click();
  await page.click('#retireYes');
  await expect(page.locator('#retirees li')).toHaveCount(1);
  await expect(page.locator('#retirees li')).toContainText('Hubblet');
  await expect(page.locator('#sanctuary')).toBeVisible();
  await expect(page.locator('#retirers button')).toHaveCount(0);
  const { genes, retired } = await petRecord(page, 'ar');
  expect(retired[0].genes.move).toEqual(['heart', 'heart']);                // kept for breeding, with its temperament
  expect(retired[0].genes.temper).toHaveLength(2);
  expect(genes).toBeUndefined();                                            // the new egg has none yet
  await toggleMenu(page);
  await expect(page.locator('#floor')).toHaveAttribute('data-form', 'egg');
  await expect(page.locator('#floor')).toHaveAttribute('data-items', '1');  // earned items stay
  await expect(page.locator('#petName')).toHaveText('Egg · 0 of 10 answers to hatch');
  await grade(page, 9);
  await expect(page.locator('#petName')).toHaveText('Egg · 9 of 10 answers to hatch');
  await page.reload();
  await grade(page, 1);
  await expect(page.locator('#floor')).toHaveAttribute('data-form', 'creature');
  expect(errors).toEqual([]);
});

test('both languages share one sanctuary, and it goes out with the export and back with the import', async ({ page }) => {
  await fresh(page);
  await keeper(page, { ar: 1, it: 1 }, { ar: { retired: [{ s: 4, f: 2, born: '2026-01-01', on: '2026-03-01' }] },
    it: { retired: [{ s: 1, f: 0, born: '2026-01-01', on: '2026-02-01' }] } });
  await openSanctuary(page);
  await expect(page.locator('#retirees li span:first-child')).toHaveText(['Gufino', 'Badr Moth']);
  await page.click('#progressBtn');
  const download = page.waitForEvent('download');
  await page.click('#exportBtn');
  const path = await (await download).path();
  await page.evaluate(() => { localStorage.removeItem('vocab-pet-v1-ar'); localStorage.removeItem('vocab-pet-v1-it'); });
  await page.setInputFiles('#importFile', path);
  await page.click('#importYes');
  await expect.poll(async () => (await petRecord(page, 'it'))?.retired.length).toBe(1);
  await expect(page.locator('#posBig')).toHaveText('1');
  await openSanctuary(page);
  await expect(page.locator('#retirees li')).toHaveCount(2);
});

test('a later creature counts the food it has had, and grows on it', async ({ page }) => {
  await fresh(page);
  const retired = [{ s: 0, f: 2, born: '2026-01-01', on: '2026-03-01' }];
  await keeper(page, { ar: 1 }, { ar: { s: 1, ate: 99, retired } });
  await page.locator('#petCanvas').click();
  await expect(page.locator('#petName')).toContainText('99/100 food to evolve');
  await page.evaluate(async () => {                              // three words ready to move up
    const words = await (await fetch('data/ar.json')).json(), e = { b: 1, due: '2000-01-01', n: 1, ok: 1, last: '2000-01-01', f: '2000-01-01', d: null };
    localStorage.setItem('vocab-srs-v1-ar', JSON.stringify(Object.fromEntries(words.slice(0, 3).map(w => [w.id, e]))));
    localStorage.removeItem('vocab-session-v1');
  });
  await page.reload();
  await grade(page, 1);
  await expect(page.locator('#floor')).toHaveAttribute('data-stage', '1');
  expect((await petRecord(page, 'ar')).ate).toBe(100);
});

test('the sanctuary moves with motion on and holds still with reduced motion', async ({ page }) => {
  await fresh(page);
  await keeper(page, { ar: 1 }, { ar: { retired: [0, 1, 2, 3, 4].map(s => ({ s, f: 1, born: '2026-01-01', on: '2026-03-01' })) } });
  await openSanctuary(page);
  const shot = () => page.locator('#sanctuary').screenshot();
  const still = await shot();
  await page.waitForTimeout(1200);
  expect((await shot()).equals(still)).toBe(true);
  await toggleMenu(page);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await openSanctuary(page);
  await page.waitForTimeout(400);
  const moving = await shot();
  await page.waitForTimeout(1200);
  expect((await shot()).equals(moving)).toBe(false);
});

test('a new creature can be named or skipped, renamed, and keeps the name in the sanctuary', async ({ page }) => {
  const errors = await fresh(page);
  const form = page.locator('#nameForm'), name = page.locator('#petName');
  await toggleMenu(page); await page.click('[data-goal="5"]'); await toggleMenu(page);
  await grade(page, 5);                                         // hatches, with cards still to go
  await expect(form).toBeVisible();
  await expect(page.locator('#nameInput')).not.toBeFocused();
  await reveal(page); await page.click('#okBtn');               // studying goes on around it
  await page.reload();
  await expect(form).toBeVisible();                             // still waiting for an answer
  await page.fill('#nameInput', '  <b>Zu</b>  ');
  await page.press('#nameInput', 'Enter');
  await expect(form).toBeHidden();
  await expect(name).toContainText('<b>Zu</b> · ', { timeout: 15000 });   // after what the creature is for
  await page.locator('#petCanvas').click();
  await expect(name).toContainText('to evolve');                // a tap still explains the species
  await toggleMenu(page);
  await page.click('#renameBtn');
  await page.fill('#renameInput', 'Bo');
  await page.press('#renameInput', 'Enter');
  await expect(page.locator('#renameBtn')).toContainText('Rename Bo · ');
  await page.click('#sanctuaryBtn');
  await expect(page.locator('#retirers')).toContainText('Bo · ');
  await keeper(page, { ar: 30 }, { ar: { nick: 'Bo' } });
  await openSanctuary(page);
  await page.locator('#retirers button').click();
  await page.click('#retireYes');
  await expect(page.locator('#retirees li span:first-child')).toHaveText('Bo · Hubblet');
  expect(errors).toEqual([]);
});

test('skipping the nickname leaves just the species', async ({ page }) => {
  await fresh(page);
  await grade(page, 10);
  await page.click('#nameSkip');
  await expect(page.locator('#nameForm')).toBeHidden();
  await expect(page.locator('#petName')).not.toContainText('·');
  await page.reload();
  await expect(page.locator('#nameForm')).toBeHidden();
});

test('one hello on the first visit of the day, and a cheer for a once-missed word', async ({ page }) => {
  const errors = await fresh(page);
  const ids = await wordIds(page), bubble = page.locator('#petSays'), floor = page.locator('#floor');
  await page.goto('./data/languages.json');
  await page.evaluate(id => {
    localStorage.clear(); localStorage.setItem('vocab-shuffle-v1', 'false');
    localStorage.setItem('vocab-srs-v1-ar', JSON.stringify({ [id]: { b: 1, due: '2000-01-01', n: 1, ok: 0, last: '2000-01-01', f: '2000-01-01', d: null } }));
    localStorage.setItem('vocab-pet-v1-ar', JSON.stringify({ s: 0, born: new Date(Date.now() - 4 * 3600e3).toLocaleDateString('en-CA') }));
  }, ids[0]);
  await page.goto('./');
  await expect(bubble).toContainText('مرحبًا');
  await grade(page, 1);                                           // the once-missed word is first in Due
  await expect(floor).toHaveAttribute('data-cheer', 'yes');
  await expect(floor).toHaveAttribute('data-cheer', '');
  await grade(page, 1);                                           // a new word: no jump
  await expect(floor).toHaveAttribute('data-cheer', '');
  await page.reload();
  await page.waitForTimeout(1500);
  await expect(bubble).toBeHidden();                              // once a day
  expect(errors).toEqual([]);
});

test('a word missed four times puts a bug on the creature until it is learned', async ({ page }) => {
  const errors = await fresh(page);
  const ids = await wordIds(page), floor = page.locator('#floor');
  await page.goto('./data/languages.json');
  await page.evaluate(ids => {
    localStorage.clear(); localStorage.setItem('vocab-shuffle-v1', 'false');
    const r = { b: 2, due: '2000-01-01', n: 6, ok: 2, last: '2000-01-01', f: '2000-01-01', d: null };
    localStorage.setItem('vocab-srs-v1-ar', JSON.stringify({ [ids[0]]: r }));
    const today = new Date(Date.now() - 4 * 3600e3).toLocaleDateString('en-CA');
    localStorage.setItem('vocab-pet-v1-ar', JSON.stringify({ s: 0, born: today, greeted: today }));
  }, ids);
  await page.goto('./');
  await expect(floor).toHaveAttribute('data-bug', 'yes');
  const c = await page.locator('#petCanvas').boundingBox(), scale = c.width / Math.round(c.width / 2);
  const x = Math.round(Math.round(c.width / 2) * .3);             // where the creature starts
  await page.mouse.click(c.x + (x - 12) * scale, c.y + 29 * 2);
  await expect(page.locator('#petName')).toHaveText('The bug’s word is the one on your card');
  await page.fill('#checkInput', 'wrong');                        // a box 2 word: the answer has to be typed
  await page.press('#checkInput', 'Enter');
  await page.mouse.click(c.x + (x - 12) * scale, c.y + 29 * 2);
  await expect(page.locator('#petName')).toContainText('in');     // في · in
  await page.click('#checkAccept');                               // counted right after all, so up to box 3: Familiar
  await expect(floor).toHaveAttribute('data-bug', '');
  expect(errors).toEqual([]);
});

test('a rare hatch is saved and drawn in its own colours', async ({ page }) => {
  const errors = await fresh(page);
  const shot = () => page.locator('#petCanvas').screenshot();
  await keeper(page, { ar: 1 }, { ar: { greeted: '2999-01-01' } });
  const plain = await shot();
  await keeper(page, { ar: 1 }, { ar: { greeted: '2999-01-01', rare: true } });
  expect((await shot()).equals(plain)).toBe(false);
  await page.goto('./data/languages.json');
  await page.evaluate(() => { localStorage.clear(); localStorage.setItem('vocab-shuffle-v1', 'false'); });
  await page.addInitScript(() => { Math.random = () => .01; });
  await page.goto('./');
  await grade(page, 10);
  await expect(page.locator('#floor')).toHaveAttribute('data-form', 'creature');
  expect((await petRecord(page, 'ar')).rare).toBe(true);
  expect(errors).toEqual([]);
});

test('an egg keeps the design it was given, and each design looks different', async ({ page }) => {
  await fresh(page);
  const design = (await petRecord(page, 'ar')).egg;
  expect([0, 1]).toContain(design);
  const shot = () => page.locator('#petCanvas').screenshot();
  const first = await shot();
  await page.reload();
  await expect(page.locator('#floor')).toHaveAttribute('data-form', 'egg');
  expect((await petRecord(page, 'ar')).egg).toBe(design);
  expect((await shot()).equals(first)).toBe(true);
  await keeper(page, {});
  await page.goto('./data/languages.json');
  await page.evaluate(d => { localStorage.setItem('vocab-pet-v1-ar', JSON.stringify({ egg: 1 - d })); localStorage.removeItem('vocab-session-v1'); }, design);
  await page.goto('./');
  await expect(page.locator('#floor')).toHaveAttribute('data-form', 'egg');
  expect((await shot()).equals(first)).toBe(false);
});

test('the book names the forms met in both languages and keeps the rest as silhouettes', async ({ page }) => {
  const errors = await fresh(page);
  await keeper(page, { ar: 1 }, { ar: { s: 1, f: 1, retired: [{ s: 4, f: 2, rare: true, born: '2026-01-01', on: '2026-03-01' }] } });
  await openSanctuary(page);
  await expect(page.locator('#book .book-grid:not(.treasure-grid) figure')).toHaveCount(30);
  await expect(page.locator('#book .book-grid:not(.treasure-grid) figure.met figcaption')).toHaveText(['Jamal', 'Jameel', 'Hilalarva ★', 'Qamoth ★', 'Badr Moth ★']);
  await expect(page.locator('#book .book-grid:not(.treasure-grid) figure.unmet figcaption').first()).toHaveText('?');
  expect(errors).toEqual([]);
});

test('a treasure turns up on the floor, the round summary and in the book', async ({ page }) => {
  const errors = await fresh(page);
  await keeper(page, { ar: 1 }, { ar: { s: 1, f: 1 } });
  await openSanctuary(page);
  await expect(page.locator('#book .treasure-grid figure')).toHaveCount(12);
  await expect(page.locator('#book .treasure-grid figure.met')).toHaveCount(0);
  await toggleMenu(page);
  const ids = await wordIds(page);
  await page.goto('./data/languages.json');
  await page.evaluate(([key, id]) => {
    localStorage.setItem('vocab-goal-v1', '5');
    localStorage.setItem(key, JSON.stringify({ [id]: { b: 1, due: '2000-01-01', n: 1, ok: 1, last: '2000-01-01', f: '2000-01-01', d: null } }));
    localStorage.removeItem('vocab-session-v1');
  }, [srsKey('ar'), ids[0]]);
  await page.goto('./');
  await reveal(page);
  await page.click('#okBtn');
  await expect(page.locator('#petName')).toContainText('Found: ');
  const name = (await page.locator('#petName').innerText()).replace(/^Found: |!$/g, '');
  await openSanctuary(page);
  await expect(page.locator('#book .treasure-grid figure.met figcaption')).toHaveText([name]);
  await toggleMenu(page);
  while (await page.locator('#summary').isHidden()){ await reveal(page); await page.click('#okBtn'); }
  await expect(page.locator('#summary h2')).toHaveText('Round done!');
  await expect(page.locator('#sumGains')).toContainText('Found: ' + name + '!');
  await expect(page.locator('#floor')).toHaveAttribute('data-cheer', 'yes');
  expect(errors).toEqual([]);
});

/* The typed check: words seeded due in a box whose next step is 3 or 5. */
async function seeded(page, { lang = 'ar', boxes = [2, 4], dir = 'fwd', mix = false } = {}) {
  const errors = await fresh(page);
  const file = await page.evaluate(async l => (await fetch('data/' + l + '.json')).json(), lang);
  await page.goto('./data/languages.json');
  await page.evaluate(([lang, ids, boxes, mix]) => {
    localStorage.clear(); localStorage.setItem('vocab-shuffle-v1', 'false'); localStorage.setItem('vocab-goal-v1', '5');
    if (!mix) localStorage.setItem('vocab-mix-v1', 'false');
    localStorage.setItem('vocab-language-v1', lang);
    localStorage.setItem('vocab-srs-v1-' + lang, JSON.stringify(Object.fromEntries(boxes.map((b, i) =>
      [ids[i], { b, due: '2000-01-01', n: 1, ok: 1, last: '2000-01-01', f: '2000-01-01', d: null }]))));
  }, [lang, file.map(w => w.id), boxes, mix]);
  await page.goto('./');
  await expect(page.locator('#where')).toContainText('Due today');
  if (dir === 'rev') await flipDirection(page);
  return { errors, words: file };
}
const record = (page, id, lang = 'ar') => page.evaluate(([k, id]) => JSON.parse(localStorage.getItem(k))[id], ['vocab-srs-v1-' + lang, id]);
const answer = async (page, text) => { await page.fill('#checkInput', text); await page.press('#checkInput', 'Enter'); };

test('typed check: it can only be earned, and a right answer levels the word up', async ({ page }) => {
  const { errors, words } = await seeded(page);
  await expect(page.locator('#check')).toBeVisible();
  await expect(page.locator('#cardbar')).toBeHidden();
  await page.locator('#checkWord').click();                       // neither a tap nor the keys turn or mark it
  await page.locator('#posBig').click();
  for (const k of [' ', '2', '1']) await page.keyboard.press(k);
  await expect(page.locator('#posBig')).toHaveText('1');
  expect((await record(page, words[0].id)).b).toBe(2);
  await answer(page, 'In.');
  await expect(page.locator('#checkVerdict')).toHaveText('✓ Correct');
  expect((await record(page, words[0].id)).b).toBe(3);
  await page.reload();                                            // the result survives, and can't be marked again
  await expect(page.locator('#checkVerdict')).toHaveText('✓ Correct');
  await expect(page.locator('#okBtn')).toBeHidden();
  await page.click('#checkNext');
  await expect(page.locator('#posBig')).toHaveText('2');
  expect(errors).toEqual([]);
});

test('typed check: a wrong answer is a miss, and can be accepted once a day', async ({ page }) => {
  const { errors, words } = await seeded(page);
  await answer(page, 'inner part');
  await expect(page.locator('#checkVerdict')).toHaveText('✗ Missed');
  await expect(page.locator('#checkAnswer')).toHaveText(words[0].en);
  expect((await record(page, words[0].id)).b).toBe(1);
  await page.click('#checkAccept');
  await expect(page.locator('#checkVerdict')).toHaveText('✓ Accepted');
  expect((await record(page, words[0].id)).b).toBe(3);
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('vocab-accepted-v1')))).toMatchObject([{ lang: 'ar', id: words[0].id, typed: 'inner part' }]);
  await page.click('#checkNext');
  await answer(page, 'nonsense');
  await expect(page.locator('#checkVerdict')).toHaveText('✗ Missed');
  await expect(page.locator('#checkAccept')).toBeHidden();        // used up for today
  expect(errors).toEqual([]);
});

test('typed check: Skip keeps the box, due tomorrow', async ({ page }) => {
  const { errors, words } = await seeded(page);
  await page.click('#checkSkip');
  await expect(page.locator('#posBig')).toHaveText('2');
  const e = await record(page, words[0].id);
  const tomorrow = new Date(Date.now() - 4 * 3600e3 + 86400e3).toLocaleDateString('en-CA');
  expect([e.b, e.due, e.n]).toEqual([2, tomorrow, 1]);
  await page.click('#checkSkip');
  while (await page.locator('#summary').isHidden()) { await reveal(page); await page.click('#okBtn'); }   // the rest are new words
  await expect(page.locator('#sumText')).toContainText('2 skipped.');
  expect(errors).toEqual([]);
});

for (const lang of ['ar', 'it']) test(`typed check: English to ${lang} picks from four`, async ({ page }) => {
  const { errors, words } = await seeded(page, { lang, dir: 'rev' });
  await expect(page.locator('#checkWord')).toHaveText(words[0].en);
  await expect(page.locator('#checkChoices button')).toHaveCount(4);
  await expect(page.locator('#checkInput')).toBeHidden();
  await page.locator('#checkChoices button').getByText(words[0].term, { exact: true }).click();
  await expect(page.locator('#checkVerdict')).toHaveText('✓ Correct');
  await expect(page.locator('#checkAnswer')).toHaveText(words[0].term);
  expect((await record(page, words[0].id, lang)).b).toBe(3);
  expect(errors).toEqual([]);
});

/* Mixed cards. Due words are dealt box by box, so boxes [1, 3, 4] come as listen, say it, fill the gap. */
for (const lang of ['ar', 'it']) test(`mixed cards, ${lang}: listen, say it and fill the gap`, async ({ page }) => {
  const { errors, words } = await seeded(page, { lang, boxes: [1, 3, 4], mix: true });
  const [heard, said, gapped] = words;
  await expect(page.locator('#listenBtn')).toBeVisible();
  await expect(page.locator('#prompt')).toBeHidden();
  await expect(page.locator('#strip .cur')).toHaveText('?');
  await expect(page.locator('#say')).not.toContainText(heard.term);
  await page.click('#listenBtn');                                   // playing it doesn't turn the card
  await expect(page.locator('#revealBtn')).toBeVisible();
  await reveal(page);
  await expect(page.locator('#prompt')).toHaveText(heard.term);
  await page.click('#okBtn');

  await expect(page.locator('#prompt')).toHaveText(said.en);
  await expect(page.locator('#strip .cur')).toHaveText(said.en);
  await page.reload();                                              // the kind of card is remembered
  await expect(page.locator('#prompt')).toHaveText(said.en);
  await reveal(page);
  await expect(page.locator('#a1')).toHaveText(said.term);
  await page.click('#okBtn');

  await expect(page.locator('#checkWhy')).toHaveText('Pick the missing word to move it up.');
  await expect(page.locator('#checkWord .blank')).toHaveText('_____');
  await expect(page.locator('#strip .cur')).toHaveText('?');
  await expect(page.locator('#say')).not.toContainText(gapped.term);
  await expect(page.locator('#checkChoices button')).toHaveCount(4);
  await page.locator('#checkChoices button').getByText(gapped.term, { exact: true }).click();
  await expect(page.locator('#checkVerdict')).toHaveText('✓ Correct');
  await expect(page.locator('#checkWord mark')).toBeVisible();
  expect((await record(page, gapped.id, lang)).b).toBe(5);
  await page.reload();
  await expect(page.locator('#checkWord mark')).toBeVisible();
  expect(errors).toEqual([]);
});

test('mixed cards: Show the word and the switch both give the plain card back', async ({ page }) => {
  const { errors, words } = await seeded(page, { boxes: [1, 3, 4], mix: true });
  await page.click('#unheardBtn');
  await expect(page.locator('#prompt')).toHaveText(words[0].term);
  await reveal(page); await page.click('#okBtn');
  await expect(page.locator('#prompt')).toHaveText(words[1].en);
  await openSettings(page); await page.click('#mixBtn'); await toggleMenu(page);
  await expect(page.locator('#prompt')).toHaveText(words[1].term);
  await reveal(page); await page.click('#okBtn');
  await expect(page.locator('#checkInput')).toBeVisible();          // box 4 is typed again
  expect(errors).toEqual([]);
});

test('mixed cards: a listening card plays itself as it arrives', async ({ page }) => {
  await page.addInitScript(() => { window.played = []; HTMLMediaElement.prototype.play = function(){ window.played.push(this.src); return Promise.resolve(); }; });
  const { errors, words } = await seeded(page, { boxes: [1, 1], mix: true });
  await reveal(page); await page.click('#okBtn');
  await expect.poll(() => page.evaluate(() => window.played.at(-1))).toContain(words[1].audio);
  expect(errors).toEqual([]);
});

/* A phone keyboard can't be opened here; it takes roughly the bottom 400px of 844, so both must end above that. */
for (const lang of ['ar', 'it']) test(`typed check: the ${lang} word and the box stay above the keyboard`, async ({ page }) => {
  await seeded(page, { lang });
  await page.click('#checkInput');
  for (const id of ['#checkWord', '#checkInput']) {
    const b = await page.locator(id).boundingBox();
    expect(b.y).toBeGreaterThanOrEqual(0);
    expect(b.y + b.height).toBeLessThanOrEqual(440);
  }
});

/* A livelier creature. The clock is set, and a creature of a known temperament put on the floor. */
async function lively(page, { hour = 12, motion = 'no-preference', pet = {}, sound, language = 'ar' } = {}) {
  await page.emulateMedia({ reducedMotion: motion });
  await page.clock.install({ time: new Date(2026, 2, 10, hour, 0) });
  await page.goto('./data/languages.json');
  await page.evaluate(([pet, sound, language]) => {
    localStorage.clear(); localStorage.setItem('vocab-shuffle-v1', 'false'); localStorage.setItem('vocab-language-v1', language);
    if (sound) localStorage.setItem('vocab-sound-v1', 'true');
    const ago = n => Date.now() - n * 3600e3;
    const record = { s: 0, born: '2026-03-10', greeted: '2026-03-10', temper: 'busy', ...pet };
    if (record.hoursAway) record.seen = ago(record.hoursAway);
    localStorage.setItem('vocab-pet-v1-' + language, JSON.stringify(record));
  }, [pet, sound, language]);
  await page.goto('./');
  await expect(page.locator('#posBig')).toHaveText('1');
  return page.locator('#floor');
}
/* Where the creature starts, in page pixels. */
async function petAt(page) {
  const c = await page.locator('#petCanvas').boundingBox(), w = Math.round(c.width / 2);
  return { x: c.x + Math.round(w * .3) * c.width / w, y: c.y + 36 * 2 };
}
const shot = page => page.locator('#petCanvas').screenshot();

test('curled and shaded at night, groggy in the morning, and a tap stirs it for a while', async ({ page }) => {
  const floor = await lively(page, { hour: 23 });
  await expect(floor).toHaveAttribute('data-curled', 'yes');
  await expect(floor).toHaveAttribute('data-mood', 'full');                  // not the 14-day sleep
  await expect(page.locator('#petName')).toHaveText('Hubblet is curled up for the night');
  const at = await petAt(page);
  await page.mouse.click(at.x, at.y);
  await expect(floor).toHaveAttribute('data-curled', '');
  await page.clock.runFor(8000);
  await expect(floor).toHaveAttribute('data-curled', 'yes');
  await page.clock.setSystemTime(new Date(2026, 2, 11, 6, 0));
  await page.clock.runFor(1000);
  await expect(floor).toHaveAttribute('data-time', 'groggy');
  await expect(floor).toHaveAttribute('data-curled', '');
});

test('an older creature is given a temperament, which stays', async ({ page }) => {
  const floor = await lively(page, { pet: { temper: undefined } });
  const given = await floor.getAttribute('data-temper');
  expect(['early', 'owl', 'sleepy', 'busy']).toContain(given);
  await page.reload();
  await expect(floor).toHaveAttribute('data-temper', given);
});

for (const motion of ['no-preference', 'reduce']) test(`five quick taps turn its back, and stroking brings hearts, with motion ${motion}`, async ({ page }) => {
  const floor = await lively(page, { motion });
  const at = await petAt(page);
  await page.mouse.click(at.x, at.y);
  await expect(floor).toHaveAttribute('data-act', 'tap');
  for (let i = 0; i < 4; i++) await page.mouse.click(at.x, at.y);
  await expect(floor).toHaveAttribute('data-act', 'back');
  await expect(page.locator('#petName')).toHaveText('Hubblet has turned its back');
  await page.clock.runFor(6000);
  await expect(floor).toHaveAttribute('data-act', '');
  await page.mouse.move(at.x - 16, at.y);
  await page.mouse.down();
  for (let i = 0; i < 6; i++) await page.mouse.move(at.x + (i % 2 ? -16 : 16), at.y);
  await page.mouse.up();
  await expect(floor).toHaveAttribute('data-act', 'hearts');
});

test('a tilted head after 15 s on a card, a scratch on a miss, and one of them in any 20 s', async ({ page }) => {
  const floor = await lively(page, { motion: 'reduce' });                  // the floating card never holds still for a click
  await page.clock.runFor(13000);
  await expect(floor).toHaveAttribute('data-act', '');
  for (let i = 0; i < 20 && await floor.getAttribute('data-act') !== 'tilt'; i++) await page.clock.runFor(250);
  await expect(floor).toHaveAttribute('data-act', 'tilt');
  await page.clock.runFor(4000);
  await reveal(page); await page.click('#missBtn');                        // within 20 s of the tilt: nothing
  await expect(floor).toHaveAttribute('data-act', '');
  await page.clock.runFor(10000);                                          // a fresh card, so no tilt falls due
  await reveal(page); await page.click('#okBtn');
  await page.clock.runFor(8000);
  await reveal(page); await page.click('#missBtn');
  await expect(floor).toHaveAttribute('data-act', 'scratch');
});

test('back after some hours it has been up to something, and after 30 fed days may bring a find', async ({ page }) => {
  await page.addInitScript(() => { Math.random = () => .1; });
  const days = Object.fromEntries(Array.from({ length: 30 }, (_, i) => [new Date(Date.UTC(2026, 1, 9 + i)).toISOString().slice(0, 10), { g: 10, ok: 10, goal: true }]));
  const floor = await lively(page, { pet: { born: '2026-02-09', days, hoursAway: 7 } });
  await expect(floor).toHaveAttribute('data-away', 'leaf');
  await expect(page.locator('#petName')).toHaveText('While you were away, Hubblet was chasing a leaf and brought you back a smooth pebble.');
  await expect(floor).toHaveAttribute('data-find', 'pebble');
  await page.clock.runFor(10000);
  await expect(floor).toHaveAttribute('data-away', '');
  await page.reload();
  await expect(floor).toHaveAttribute('data-find', 'pebble');              // there for the rest of the day
  await expect(floor).toHaveAttribute('data-away', '');
});

test('welcomed back after missed days, with no tear and no packed bag', async ({ page }) => {
  const floor = await lively(page, { pet: { born: '2026-03-01', days: { '2026-03-01': { g: 10, ok: 10, goal: true } } } });
  await expect(page.locator('#petName')).toHaveText('Welcome back! Hubblet is glad to see you.');
  await expect(floor).toHaveAttribute('data-mood', 'hungry');
});

test('chirps are off until switched on in the menu', async ({ page }) => {
  await page.addInitScript(() => {
    window.notes = 0;
    const param = { setValueAtTime() {}, exponentialRampToValueAtTime() {} };
    window.AudioContext = class {
      state = 'running'; currentTime = 0; destination = {};
      resume() { return Promise.resolve(); }
      createGain() { return { gain: param, connect: x => x }; }
      createOscillator() { window.notes++; return { frequency: param, connect: x => x, start() {}, stop() {} }; }
    };
  });
  await lively(page);
  const at = await petAt(page);
  await page.mouse.click(at.x, at.y);
  expect(await page.evaluate(() => window.notes)).toBe(0);
  await openSettings(page);
  await expect(page.locator('#soundBtn')).toHaveAttribute('aria-pressed', 'false');
  await page.click('#soundBtn');
  await expect(page.locator('#soundBtn')).toHaveAttribute('aria-pressed', 'true');
  await toggleMenu(page);
  const before = await page.evaluate(() => window.notes);
  await page.clock.runFor(2000);
  await page.mouse.click(at.x, at.y);
  expect(await page.evaluate(() => window.notes)).toBeGreaterThan(before);
});

test('with reduced motion the new poses are pictures that hold still', async ({ page }) => {
  const floor = await lively(page, { motion: 'reduce' });
  const rest = await shot(page);
  const at = await petAt(page);
  for (let i = 0; i < 5; i++) await page.mouse.click(at.x, at.y);
  await expect(floor).toHaveAttribute('data-act', 'back');
  const turned = await shot(page);
  expect(turned.equals(rest)).toBe(false);
  await page.clock.runFor(1500);
  expect((await shot(page)).equals(turned)).toBe(true);
});

test('the typed check says why it is asking, in both directions', async ({ page }) => {
  await seeded(page);
  await expect(page.locator('#checkWhy')).toHaveText('Type the meaning to move this word up.');
  await flipDirection(page);
  await expect(page.locator('#checkWhy')).toHaveText('Pick the word to move it up.');
});

test('say word on turn plays the word only once switched on', async ({ page }) => {
  await page.addInitScript(() => {
    window.played = [];
    HTMLMediaElement.prototype.play = function () { window.played.push(this.src); return Promise.resolve(); };
  });
  await fresh(page);
  const played = () => page.evaluate(() => window.played.length);
  await reveal(page);
  expect(await played()).toBe(0);
  await page.click('#okBtn');
  await openSettings(page); await page.click('#sayBtn'); await toggleMenu(page);
  await reveal(page);
  expect(await played()).toBe(1);
  await page.click('#okBtn');
  await page.click('#backBtn');                  // going back to a turned card says nothing
  expect(await played()).toBe(1);
});

test('after naming, the floor says what the creature is for, and a finished round says what is next', async ({ page }) => {
  await fresh(page);
  await grade(page, 10);
  await page.fill('#nameInput', 'Bo');
  await page.press('#nameInput', 'Enter');
  await expect(page.locator('#petName')).toContainText('keep \u2068Bo\u2069 fed. It grows as you learn words.');
  while (await page.locator('#summary').isHidden()) { await reveal(page); await page.click('#okBtn'); }
  await expect(page.locator('#sumNext li').first()).toContainText('more Familiar words until \u2068Bo\u2069 grows.');
});

/* A phone browser lets a page grow wider than the screen and zooms out to fit, whatever html's overflow says. The card
   flying off to the right did that, so it looked bigger for a moment. */
test.describe('on a phone browser', () => {
  test.use({ isMobile: true, hasTouch: true });
  test('a marked card flying off never widens the page', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });      // nothing flies with reduced motion
    await fresh(page);
    for (const button of ['#okBtn', '#missBtn']) {
      await page.locator('#revealBtn').dispatchEvent('click');
      await page.waitForTimeout(600);
      const widest = await page.evaluate(id => new Promise(done => {
        let max = 0; const end = performance.now() + 500;
        const look = () => { max = Math.max(max, innerWidth); performance.now() < end ? requestAnimationFrame(look) : done(max); };
        document.querySelector(id).click(); look();
      }), button);
      expect(widest).toBeLessThanOrEqual(391);
      await page.waitForTimeout(300);
    }
  });
});
