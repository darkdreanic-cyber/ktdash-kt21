// What the app says about paper (WP-111 part b). How a sheet looks is shown by real PDFs only, never here.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { STYLES } from './fixtures/styles.ts';

const read = (p: string) => readFileSync(new URL(`../src/${p}`, import.meta.url), 'utf8');

test('the printed painting guide keeps its colours and its paints whole, and a printed card has no button', () => {
  const css = STYLES.replace(/\/\*[\s\S]*?\*\//g, '');
  const blocks = /@media print \{((?:[^{}]|\{[^{}]*\})*)\}/g;
  const paper = [...css.matchAll(blocks)].map((m) => m[1]).join('\n').replace(/\s+/g, ' ');
  for (const rule of ['.kt-stands .kt-swatch { print-color-adjust: exact; }', '.kt-palette > div { break-inside: avoid; }', '.opcard thead button { display: none; }']) {
    assert.ok(paper.includes(rule), `on paper: ${rule}`);
    assert.ok(!css.replace(blocks, '').replace(/\s+/g, ' ').includes(rule), `not on a screen: ${rule}`);
  }
});

test('the buttons of a roster stay off paper', () => {
  const lineOf = (file: string, part: string) => { const found = read(file).split('\n').filter((l) => l.includes(part)); assert.equal(found.length, 1, part); return found[0]; };
  for (const part of ["'Change Operatives' : 'Add Operatives'", '`Fill the Rest (${rest.length})`', '<Icon name="dice" /> Play with this roster</a>']) assert.match(lineOf('ui/screens/Rosters.tsx', part), /\bnoprint\b/, part);
  const table = read('ui/components/Datacard.tsx').split('<thead>')[1].split('</thead>')[0];
  assert.equal(table.split('<button').length, 2, 'the one button in the head of a weapon table is "Show all"');
});

test('the linked words of Settings are as dark as their sentence (css/offline.css has the rule)', () => {
  assert.equal(read('ui/screens/Settings.tsx').split('className="container kt-links"').length, 2);
  assert.match(readFileSync(new URL('../../css/offline.css', import.meta.url), 'utf8'), /\.kt-links a\[href\] \{\s*color: inherit;/);
});
