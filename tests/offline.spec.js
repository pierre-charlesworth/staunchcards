import { test, expect } from '@playwright/test';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';

/* Offline use and the "new version" message. These need the service worker, which the other tests block. */
test.use({ serviceWorkers: 'allow' });

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png',
  '.woff2': 'font/woff2', '.mp3': 'audio/mpeg', '.webmanifest': 'application/manifest+json' };
const ready = page => expect(page.locator('#posBig')).toHaveText('1');
const installed = page => page.evaluate(async () => {
  await navigator.serviceWorker.ready;
  if (!navigator.serviceWorker.controller) await new Promise(r => navigator.serviceWorker.addEventListener('controllerchange', r, { once: true }));
});

test('with no network the app reloads, studies and switches language', async ({ page, context }) => {
  await page.goto('./');
  await ready(page);
  await installed(page);
  await context.setOffline(true);
  await page.reload();
  await ready(page);
  await page.click('#revealBtn');
  await page.click('#okBtn');
  await expect(page.locator('#score')).toHaveText('1 got it · 0 missed');
  await page.click('#menuBtn');
  await page.locator('.lang', { hasText: 'Italian' }).click();
  await expect(page.locator('#where')).toHaveAttribute('data-lang', 'Italian');
});

/* A server of its own over the built site, so that a new version can be put out without touching the build. */
test('a new version waits for Reload, then takes over', async ({ page }) => {
  let version = 1;
  const server = createServer(async (req, res) => {
    let path = normalize(new URL(req.url, 'http://x').pathname.replace(/^\/staunchcards\//, ''));
    if (path === '.' || path === '/') path = 'index.html';
    try {
      let body = await readFile(join('dist', path));
      if (path === 'sw.js') body = Buffer.concat([body, Buffer.from('\n// version ' + version)]);
      res.writeHead(200, { 'content-type': TYPES[extname(path)] || 'application/octet-stream', 'cache-control': 'no-cache' });
      res.end(body);
    } catch { res.writeHead(404); res.end(); }
  });
  await new Promise(r => server.listen(0, r));
  try {
    await page.goto(`http://localhost:${server.address().port}/staunchcards/`);
    await ready(page);
    await installed(page);
    await page.evaluate(() => { window.before = true; });
    version = 2;
    await page.evaluate(async () => (await navigator.serviceWorker.getRegistration()).update());
    await expect(page.locator('#toast')).toBeVisible();
    expect(await page.evaluate(() => window.before)).toBe(true);        // nothing reloaded by itself
    await page.click('#toastReload');
    await expect.poll(() => page.evaluate(() => window.before === undefined).catch(() => false)).toBe(true);
    await ready(page);
    await expect(page.locator('#toast')).toBeHidden();
  } finally { server.closeAllConnections(); server.close(); }
});
