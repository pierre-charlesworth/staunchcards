/* npm run creatures: bakes every creature's sprite sheet into public/pet/forms (needs Chromium and Pillow).
   CHROME_PATH=/path/to/chrome to use an installed browser. */
import { build } from 'vite';
import { chromium } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const here = fileURLToPath(new URL('.', import.meta.url)), out = here + '../../public/pet/forms/';
const IDS = ['ar', 'it'].flatMap(l => [0, 1, 2, 3, 4].flatMap(s => [0, 1, 2].map(f => l + '-' + s + '-' + f)));

const built = await build({ configFile: false, root: here, logLevel: 'warn', publicDir: false,
  build: { write: false, modulePreload: false, lib: { entry: here + 'sheet.js', formats: ['iife'], name: 'bake' } },
  define: { 'process.env.NODE_ENV': '"production"' } });
const code = (Array.isArray(built) ? built[0] : built).output[0].code;

const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage();
page.on('pageerror', e => { throw e; });
page.on('console', m => m.type() === 'error' && console.error(m.text()));
await page.setContent('<!DOCTYPE html><body><script>' + code.replace(/<\/script/gi, '<\\/script') + '</script>');
mkdirSync(out, { recursive: true });
for (const id of IDS){
  const png = out + id + '.png';
  writeFileSync(png, Buffer.from((await page.evaluate(i => window.bake(i), id)).split(',')[1], 'base64'));
  execFileSync('python3', [here + 'palette.py', png], { stdio: 'inherit' });   // few colours, so a palette PNG holds it exactly
}
await browser.close();
const sizes = IDS.map(id => statSync(out + id + '.png').size);
console.log(IDS.length, 'sheets,', sizes.reduce((a, b) => a + b), 'B in all, largest', Math.max(...sizes));
