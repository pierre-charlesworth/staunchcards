import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

const root = new URL('../../', import.meta.url);
const list = dir => readdirSync(new URL(dir, root), { withFileTypes: true });

test('every source and tool file is in the file map', () => {
  const doc = readFileSync(new URL('docs/ARCHITECTURE.md', root), 'utf8');
  const files = [
    ...['src/', 'src/ui/', 'tools/', 'tools/creatures/'].flatMap(dir => list(dir).filter(e => e.isFile()).map(e => dir + e.name)),
    'src/styles/',
  ];
  assert.deepEqual(files.filter(f => !doc.includes('| `' + f + '` |')), []);
  // and nothing listed has since been removed
  const listed = [...doc.matchAll(/^\| `((?:src|tools)\/[^`]+)` \|/gm)].map(m => m[1]);
  assert.deepEqual(listed.filter(f => !files.includes(f)), []);
});

test('CSS transitions take their times from src/motion.js', () => {
  const dir = new URL('../../src/styles/', import.meta.url);
  for (const file of readdirSync(dir)) for (const [rule] of readFileSync(new URL(file, dir), 'utf8').matchAll(/transition:[^;}]+/g))
    assert.ok(/transition:none/.test(rule) || !/[\d.]m?s\b/.test(rule), file + ': ' + rule);
});
