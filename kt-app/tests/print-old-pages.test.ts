// What css/ and the old pages say about paper (WP-111 part a). How a sheet looks is shown by real PDFs only, never here.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { STYLES } from './fixtures/styles.ts';

const read = (p: string) => readFileSync(new URL(`../../${p}`, import.meta.url), 'utf8');
const count = (text: string, part: string) => text.split(part).length - 1;
/** Every rule inside `@media print` of a style sheet, selector and declarations with single spaces; and the sheet without those blocks. */
function paper(p: string) {
  const css = read(p).replace(/\/\*[\s\S]*?\*\//g, '');
  const block = /@media print \{((?:[^{}]|\{[^{}]*\})*)\}/g;
  const rules = [...css.matchAll(block)].flatMap((m) => [...m[1].matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((r) => [r[1], r[2]].map((s) => s.trim().replace(/\s+/g, ' ')).join(' { ') + ' }'));
  return { rules, rest: css.replace(block, '') };
}
/** The rule is there once, on paper only. */
function only(sheet: string, ...wanted: string[]) {
  const { rules, rest } = paper(sheet);
  for (const w of wanted) {
    assert.equal(rules.filter((r) => r === w).length, 1, `${sheet}, on paper: ${w}`);
    assert.ok(!rest.replace(/\s+/g, ' ').includes(w), `${sheet}, not on a screen: ${w}`);
  }
}

test('paper, Rules pages: a heading stays with its rules; the check, the ITD sign and an open box only on the old page', () => {
  only('css/rules.css',
    '.rsection[open] > .rsection-head { page-break-after: avoid; break-after: avoid; }',
    '.oswald.rules-page .rflow, .oswald.rules-page .rflow-result { background: none; }',
    '.oswald.rules-page .rflow-help, .oswald.rules-page .rflow-path { color: #000; }',
    '.oswald.rules-page .rflow .btn { background: none !important; color: #000 !important; }',
    '.oswald.rules-page .rbadge-itd { -webkit-print-color-adjust: exact; print-color-adjust: exact; }',
    'body > .rpop:not(.kt-rpop) { display: none; }');
  assert.ok(read('rules.html').includes('<div class="container oswald rules-page">'), 'the old page has both classes');
  assert.ok(read('kt-app/src/ui/screens/Rules.tsx').includes('className="container rules-page"'), 'the app has one of them');
  assert.ok(read('kt-app/src/ui/components/RuleBook.tsx').includes("className={cx('rpop kt-rpop'"), 'and a name of its own for its box');
});

test('paper: the white weapon signs turn black, and the black ones of the print cards stay', () => {
  only('css/offline.css', 'img[src*="img/icons/weptype"]:not([src*="_Black"]) { filter: invert(1); }', '.kt-drawing { page-break-before: avoid; break-before: avoid; }');
  assert.equal(count(read('printcards.html'), "_Black.png'"), 4);
  assert.ok(read('kt-app/src/ui/components/Datacard.tsx').includes('img/icons/weptype$'), 'the address the rule looks for');
});

test('paper: the linked words of About & Help and Settings are as dark as their sentence', () => {
  only('css/offline.css', '.kt-links a[href] { color: inherit; }');
  for (const [page, tag] of [['about.html', '<div class="container oswald kt-read kt-links">'], ['settings.html', '<div class="container kt-links">']]) {
    const [before, after] = read(page).split(tag);
    assert.ok(after, page);
    assert.ok(!/<p[ >][^]*<a [^]*<\/p>/.test(before.slice(before.lastIndexOf('<h1'))), `${page}: no sentence before it`);
    assert.ok(!/<a [^>]*class="[^"]*\bbtn/.test(after), `${page}: no button would lose its colour`);
  }
});

test('paper: the buttons of the old roster stay off it', () => {
  const page = read('roster.html');
  const words = ["'Choose Operatives' }}", 'fill.run(myRoster);"><i class="fas fa-magic fa-fw"></i> {{ myRoster.operatives.length ? \'Fill the Rest (', 'deploy(myRoster);"><i class="fas fa-dice', 'fill.showAll(operative);'];
  for (const w of words) {
    const tags = page.split('\n').filter((l) => l.includes(w));
    assert.equal(tags.length, 1, w);
    assert.match(tags[0], /class="[^"]*\bnoprint\b/, w);
  }
});

test('"Plain Text (big)": its parts may run on, a ploy or an item stays whole, no empty line makes a sheet, a table is parted between two rows only and never under a heading, and plain text and cards are as they were', () => {
  const page = read('printroster.html');
  assert.equal(count(page, 'kt-part"'), 4);
  assert.equal(count(page, 'kt-half"'), 2);
  assert.equal(count(page, 'class="kt-one"'), 3); // both kinds of ploys and the equipment
  assert.ok(page.includes('<div class="kt-run" style="page-break-inside: avoid; page-break-before:auto;" ng-repeat="ua in'), 'a unique action may be longer than a column');
  assert.ok(page.includes('<div class="mx-1 p-0 kt-op" style="page-break-inside: avoid;'), 'the box of an operative');
  assert.match(page, /kt-list">\s*<!-- Roster Summary -->\s*<div [^>]*ng-repeat="op in/, 'the list of operatives');
  const lines = read('js/local-api.js').split('\n');
  const from = lines.findIndex((l) => l.includes('if (cols === 1) {'));
  const big = lines.slice(from, lines.findIndex((l, i) => i > from && l.trim() === '}')).join('\n');
  // Read as rules, not as a text: another order, spacing or line break of the same rules is no fault
  const css = [...big.matchAll(/'([^'\n]*)'/g)].map((m) => m[1]).join('');
  assert.match(css, /^@media print \{.*\}$/, 'on paper only');
  const says = new Map<string, string>();
  for (const [, selectors, body] of css.slice(css.indexOf('{') + 1, -1).matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    for (const s of selectors.split(',')) for (const d of body.split(';')) {
      const [property, value] = d.split(':').map((x) => x.trim());
      if (value) says.set(`${s.trim()} | ${property}`, value);
    }
  }
  const expect = (property: string, value: string, ...selectors: string[]) => { for (const s of selectors) assert.equal(says.get(`${s} | ${property}`), value, `${s}: ${property}`); };
  expect('zoom', '100% !important', 'body');
  expect('display', 'none', '.kt-part > br', '.kt-op > br', '.kt-list > :last-child > br:last-child');
  // Both spellings: an older browser knows only the first
  for (const inside of ['page-break-inside', 'break-inside']) {
    expect(inside, 'auto !important', '.kt-part', '.kt-part .twocols', '.kt-half', '.kt-run');
    expect(inside, 'avoid', '.kt-one', '.kt-part tr', '.kt-op tr');
  }
  for (const after of ['page-break-after', 'break-after']) {
    expect(after, 'avoid', '.kt-part h2', '.kt-part h3', '.kt-part h4', '.kt-part h5', '.kt-op h6', '.kt-part tr:has(> th)', '.kt-op tr:has(> th)');
  }
  assert.equal(says.size, 32, 'no other rule for this print');
  for (const f of ['css/styles.css', 'css/offline.css', 'css/rules.css', 'printroster.html']) assert.ok(!/\.kt-(part|half|one|run|op|list)\b/.test(read(f)), `${f}: only the big print has these rules`);
  // The app's menus are called kt-list too: the two never meet, as this page has no sheet of the app and the app has no local-api.js
  assert.ok(!/\.kt-(part|half|one|run|op)\b/.test(STYLES), 'the app has none of the other names');
  assert.ok(!page.includes('app/assets') && !read('kt-app/index.html').includes('local-api') && !read('kt-app/vite.config.ts').includes('local-api'), 'the two lists never meet');
});
