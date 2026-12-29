// The printed cards of Kill Team 2021 (WP-111 part c): which rules leave a back that is too full, and the paper's size.
// Whether a back is too full is measured in a browser only (KTBacks.tooHigh in js/app.js).
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const read = (p: string) => readFileSync(new URL(`../../${p}`, import.meta.url), 'utf8');
interface Rule { title: string; description: string; $$hashKey?: string }
const rule = (title: string, letters: number): Rule => ({ title, description: title[0].repeat(letters), $$hashKey: `object:${title}` });
const SEE = '<em>(See Below)</em>';
function backs() {
  const chain: unknown = new Proxy(function () { /* any call */ }, { get: () => chain, apply: () => chain });
  const page: Record<string, any> = { angular: { module: () => chain }, $: chain, navigator: {}, document: { addEventListener: () => {} } };
  page.window = page;
  vm.createContext(page);
  new vm.Script(read('js/app.js')).runInContext(page);
  return page.KTBacks;
}
const roster = () => ({ longabilities: [] as Rule[], longuniqueactions: [] as Rule[] });
/** Too high while more than this many letters stand on the back. */
const room = (op: { abilities: Rule[]; uniqueactions: Rule[] }, letters: number) => () => [...op.abilities, ...op.uniqueactions].reduce((n, r) => n + r.description.length, 0) > letters;

test('a back that fits is left alone', () => {
  const op = { abilities: [rule('A', 300)], uniqueactions: [rule('B', 200)] };
  const before = structuredClone(op);
  const list = roster();
  assert.equal(backs().trim(op, list, room(op, 500)), 0);
  assert.deepEqual(op, before);
  assert.deepEqual(list, roster());
});

test('a back that is too full gives up its longest rule first, to the list of its kind, and no more than it must', () => {
  const op = { abilities: [rule('A', 300), rule('B', 100)], uniqueactions: [rule('C', 400)] };
  const list = roster();
  assert.equal(backs().trim(op, list, room(op, 450)), 1);
  assert.equal(op.uniqueactions[0].description, SEE);
  assert.equal(op.abilities[0].description.length, 300);
  assert.equal(JSON.stringify(list), JSON.stringify({ longabilities: [], longuniqueactions: [{ title: 'C', description: 'C'.repeat(400) }] }));
});

test('a rule two operatives share stands in the list once', () => {
  const list = roster();
  for (let i = 0; i < 2; i++) { const op = { abilities: [rule('A', 300)], uniqueactions: [] }; backs().trim(op, list, room(op, 100)); }
  assert.equal(list.longabilities.length, 1);
});

test('it ends when nothing is left that would make room, and a rule as short as the words "See Below" stays', () => {
  const op = { abilities: [rule('A', 300), rule('B', 2 * SEE.length)], uniqueactions: [] };
  assert.equal(backs().trim(op, roster(), () => true), 1);
  assert.equal(op.abilities[1].description.length, 2 * SEE.length);
});

test('the story text that stays off paper does not count', () => {
  const story = (letters: number) => `<i class="noprint">${'s'.repeat(letters)}</i>`;
  const op = { abilities: [{ ...rule('A', 200), description: story(300) + 'A'.repeat(200) }, rule('B', 250)], uniqueactions: [{ ...rule('C', 0), description: story(300) + 'C'.repeat(40) }] };
  const list = roster();
  assert.equal(backs().trim(op, list, () => true), 2);
  assert.deepEqual([...list.longabilities].map((r) => r.title), ['B', 'A']); // the longest on paper goes first
  assert.equal(list.longabilities[1].description, story(300) + 'A'.repeat(200)); // and goes whole
  assert.equal(list.longuniqueactions.length, 0); // 40 letters: hardly longer than "See Below"
  // The data marks story text in this one way, and the measured copy leaves it out
  const data = read('data/kt21.js');
  assert.equal(data.split('noprint').length - 1, [...data.matchAll(/<(i|em) class=\\"noprint\\">/g)].length);
  assert.ok(data.includes('noprint'));
  assert.ok(read('js/app.js').includes("card.querySelectorAll('.noprint').forEach(function(e) { e.remove(); });"));
});

test('the page measures before it prints, and each back can be found', () => {
  assert.equal(read('printcards.html').split('opcard" data-back="{{ operative.rosteropid }}"').length, 2);
  const boot = read('js/offline-boot.js');
  assert.ok(boot.indexOf('window.KTBacks.fit(scope)') > 0 && boot.indexOf('window.KTBacks.fit(scope)') < boot.lastIndexOf('autoPrint();'));
  assert.ok(boot.includes("(waiting || window.KTBacks && window.KTBacks.busy)"));
});

test('no style sheet orders a size of paper; the terrain templates choose their own', () => {
  const sheets = readdirSync(new URL('../../css/', import.meta.url)).filter((f) => f.endsWith('.css'));
  assert.ok(sheets.includes('styles.css'));
  for (const f of sheets) for (const [page] of read(`css/${f}`).replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/@page[^{]*\{[^}]*\}/g)) assert.doesNotMatch(page, /\bsize\s*:/, f);
  assert.match(read('css/styles.css').replace(/\/\*[\s\S]*?\*\//g, ''), /@page \{\s*margin: \.5in;\s*\}/);
  assert.ok(read('js/templates.js').includes("'@page { size: ' + paper.page"));
});

test('a rule with a drawing keeps its name, its words and its drawing together in the list behind the cards', () => {
  assert.match(read('printcards.html'), /<div ng-repeat="ab in myRoster\.longabilities" class="[^"]*" ng-class="\{nopagebreak: drawingOf\(ab\)\}">/);
  assert.match(read('css/styles.css'), /\.nopagebreak \{\s*page-break-inside: avoid;/);
});

test('no row of a table is cut between two columns of the long rules behind the cards, and in a list with a drawing its headings stay with the row under them', () => {
  const rule = read('js/local-api.js').match(/if \(kind === 'cards'\) \{([\s\S]*?)\} else \{/)![1];
  assert.match(rule, /addStyle\('@media print \{[^;]*\.opcard [\s\S]*'\.twocols\.nopagebreak tr \{ page-break-inside: avoid; break-inside: avoid; \} '[\s\S]*'\.twocols\.nopagebreak:has\(\.kt-drawing\) tr:has\(> th\) \{ page-break-after: avoid; break-after: avoid; \} \}'\);/);
  assert.match(read('printcards.html'), /<div class="twocols nopagebreak">\s*<!-- Long Abilities -->/);
  assert.match(read('printcards.html'), /<div class="kt-drawing" ng-if="drawingOf\(ab\)"/);
});

test('the app does not load js/local-api.js, whose print rules use a class name of the app (kt-list)', () => {
  const code = readdirSync(new URL('../src/', import.meta.url), { recursive: true }).map(String).filter((f) => /\.(tsx?|css)$/.test(f));
  assert.ok(code.length > 50);
  for (const f of code) assert.doesNotMatch(read(`kt-app/src/${f.replaceAll('\\', '/')}`), /(import|src=)[^\n]*local-api/, f);
});

test('the gap that saves an empty sheet on A4 stays off US Letter, whatever the margins, and off paper printed sideways', () => {
  const page = read('printcards.html');
  const [, media, css] = page.match(/<style media="([^"]+)">([\s\S]*?)<\/style>/)!;
  assert.equal(page.split('<style').length, 2);
  assert.match(css.replace(/\s+/g, ' '), /body > div > br \{ display: none !important; \} body > div > br ~ \.twocols \{ margin-top: 3em; \}/);
  const [, width, w, h] = media.match(/^print and \(max-width: (\d+)px\) and \(max-aspect-ratio: (\d+)\/(\d+)\)$/)!.map(Number);
  // Edge compares the sheet less its margins (10 mm unless others are chosen); measured 28 December 2026
  const holds = ([x, y]: number[], margin: number) => Math.round((x - 2 * margin) * 96) <= width && (x - 2 * margin) * h <= (y - 2 * margin) * w;
  const LETTER = [8.5, 11], A4 = [8.27, 11.69];
  assert.equal(width, 720); // at 719 Edge does not take A4
  assert.ok(holds(A4, 10 / 25.4));
  for (const margin of [0, 0.25, 10 / 25.4, 0.5, 0.75, 1]) for (const paper of [LETTER, [...LETTER].reverse(), [...A4].reverse()]) assert.ok(!holds(paper, margin), `${paper} with ${margin} in`);
});
