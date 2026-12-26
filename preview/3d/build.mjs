/* npm run build: bakes the sprite sheets (needs Chromium and Pillow), then writes dist/preview.html, one self-contained file.
   CHROME_PATH=/path/to/chrome to use an installed browser. */
import { build } from 'vite';
import { chromium } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync, statSync, rmSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';

const here = fileURLToPath(new URL('.', import.meta.url));
const bundle = async entry => {
  const out = await build({ configFile: false, root: here, logLevel: 'warn', publicDir: false,
    build: { write: false, modulePreload: false, lib: { entry: here + entry, formats: ['iife'], name: 'preview' }, minify: true },
    define: { 'process.env.NODE_ENV': '"production"' } });
  return (Array.isArray(out) ? out[0] : out).output[0].code;
};
const script = code => '<script>' + code.replace(/<\/script/gi, '<\\/script') + '</script>';
const uri = file => 'data:image/png;base64,' + readFileSync(file).toString('base64');
const IDS = ['ar', 'it'].flatMap(l => [0, 1, 2, 3, 4].flatMap(s => [0, 1, 2].map(f => l + '-' + s + '-' + f)));

rmSync(here + 'sheets', { recursive: true, force: true });
mkdirSync(here + 'sheets', { recursive: true });
mkdirSync(here + 'dist', { recursive: true });

const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage();
page.on('pageerror', e => { throw e; });
page.on('console', m => m.type() === 'error' && console.error(m.text()));
await page.setContent('<!DOCTYPE html><body>' + script(await bundle('sheet.js')));
for (const id of IDS){
  const png = here + 'sheets/' + id + '.png';
  writeFileSync(png, Buffer.from((await page.evaluate(i => window.bake(i), id)).split(',')[1], 'base64'));
  // few colours, so a palette PNG holds it exactly
  execFileSync('python3', [here + 'palette.py', png], { stdio: 'inherit' });
}
await browser.close();

const main = await bundle('main.js');
const assets = { sprites: uri(here + '../../public/pet/sprites.png'), sheets: Object.fromEntries(IDS.map(id => [id, uri(here + 'sheets/' + id + '.png')])) };
const html = readFileSync(here + 'page.html', 'utf8').replace('<!--SCRIPT-->', () => script('window.ASSETS=' + JSON.stringify(assets)) + script(main));
writeFileSync(here + 'dist/preview.html', html);

const sizes = IDS.map(id => statSync(here + 'sheets/' + id + '.png').size);
console.log(IDS.length, 'sheets,', sizes.reduce((a, b) => a + b), 'B in all, largest', Math.max(...sizes));
console.log('page', html.length, 'B,', gzipSync(html).length, 'B gzipped');
