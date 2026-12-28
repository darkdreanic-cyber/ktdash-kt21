// Our own drawings under rules of Kill Team 2021 that need a picture: data/kt21-drawings.js for the old
// pages, src/rulesets/kt21/drawings.ts for the app (DECISIONS M163, M164, M168).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import vm from 'node:vm';
import { draw } from './fixtures/draw.ts';
import { load } from './fixtures/browser.ts';
import { convertKtdash21, parseKt21Data } from '../src/data/ktdash21.ts';
import { drawingUnder } from '../src/rulesets/kt21/drawings.ts';

type Raw = Record<string, any>;
const ROOT = new URL('../../', import.meta.url);
const read = (p: string) => readFileSync(new URL(p, ROOT), 'utf8');
const count = (text: string, part: string) => text.split(part).length - 1;

const list = parseKt21Data(read('data/kt21-drawings.js')) as { rules: Record<string, string>; drawings: Record<string, string> };
const data = parseKt21Data(read('data/kt21.js'));
/** Every rule of an operative that is known by three ids */
const rules = (data.killteams as Raw[]).flatMap((k) => (k.fireteams as Raw[]).flatMap((f) => (f.operatives as Raw[]).flatMap((o) =>
  ((o.abilities ?? []) as Raw[]).map((a) => ({ key: `${k.factionid}/${k.killteamid}/${a.abilityid}`, card: `${f.fireteamid}/${o.opid}`, ab: a, text: String(a.description) })))));
/** What asks for a drawing: the disc a line of sight is drawn from. Eight of the fourteen cards also point to a diagram */
const POINTS = /round disc/i;

test('every rule that draws from the disc has a drawing, and no drawing hangs on another', () => {
  assert.deepEqual([...new Set(rules.filter((r) => POINTS.test(r.text)).map((r) => r.key))].sort(), Object.keys(list.rules).sort());
  for (const key of Object.keys(list.rules)) {
    const of = rules.filter((r) => r.key === key);
    assert.ok(of.length > 0, `${key}: no such rule`);
    for (const r of of) assert.match(r.text, POINTS, `${key} on ${r.card}`);
  }
  // Nowhere else in the data: a ploy or an item that says it would need a place for its drawing first
  const all = read('data/kt21.js').toLowerCase();
  assert.equal(count(all, 'round disc'), rules.filter((r) => POINTS.test(r.text)).length);
  assert.equal(count(all, 'diagram below'), 8);
  assert.equal(rules.filter((r) => list.rules[r.key] && /diagram below/i.test(r.text)).length, 8);
  assert.deepEqual(rules.filter((r) => list.rules[r.key]).map((r) => r.card).sort(), ['DRN/DS8', 'DRN/MB3', 'DRN/MV1', 'DRN/MV31', 'DRN/MV33', 'DRN/MV36', 'DRN/MV4', 'DRN/MV7', 'PF/MB3', 'PF/MV1', 'PF/MV31', 'PF/MV33', 'PF/MV4', 'PF/MV7']);
});

test('every drawing is used, and is one SVG that the old pages\' cleaning leaves whole', () => {
  assert.deepEqual([...new Set(Object.values(list.rules))].sort(), Object.keys(list.drawings).sort());
  for (const [name, svg] of Object.entries(list.drawings)) {
    assert.match(svg, /^<svg viewBox='[\d ]+'>.*<\/svg>$/, name);
    // AngularJS drops what it does not know (style, role, aria-label): only what it keeps may be in a drawing
    for (const [, tag] of svg.matchAll(/<([a-zA-Z]+)/g)) assert.ok(['svg', 'g', 'path', 'circle', 'ellipse', 'text'].includes(tag), `${name}: <${tag}>`);
    for (const [, attr] of svg.matchAll(/ ([\w-]+)='/g)) assert.ok(['viewBox', 'class', 'd', 'cx', 'cy', 'r', 'rx', 'ry', 'x', 'y', 'transform', 'pathLength', 'text-anchor'].includes(attr), `${name}: ${attr}`);
  }
  assert.equal(list.drawings['drone-disc'].match(/<text[^>]*>([^<]*)/)?.[1], 'Line of sight is drawn from the disc');
});

test('the app has the same drawings under the same rules, and under no other rule', () => {
  const pack = convertKtdash21(data);
  const drawn: string[] = [];
  for (const team of pack.teams) for (const op of team.operatives) for (const a of op.abilities) {
    const svg = drawingUnder(team.id, a.id);
    if (!svg) continue;
    assert.match(a.text, POINTS, `${team.id} ${op.id} ${a.name}`);
    assert.equal(svg, list.drawings[list.rules[`${team.id.replace('-', '/')}/${a.id}`]]);
    drawn.push(op.id);
  }
  assert.equal(drawn.length, rules.filter((r) => list.rules[r.key]).length);
});

test('the app\'s box: the rule, then the drawing; a rule without one stays the text it was', async () => {
  const { ruleBody } = await load<{ ruleBody(text: string, drawing?: string): unknown }>('ui/components/Datacard.tsx');
  assert.equal(ruleBody('Some words.'), 'Some words.');
  const html = draw(({ body }: { body: unknown }) => body, { body: ruleBody('Some words.', list.drawings['drone-disc']) });
  assert.ok(html.startsWith('<p class="kt-rules p-1 m-0">Some words.</p><div class="kt-drawing"><svg viewBox='), html.slice(0, 120));
});

test('the app\'s card: its abilities, and only they, ask for a drawing, and only in Kill Team 2021', () => {
  // The box is drawn when it is opened, which no test here does: this reads the two lines that lead to it
  const src = read('kt-app/src/ui/components/Datacard.tsx');
  assert.equal(count(src, "<NameGrid title=\"Abilities\" rules={own.filter((a) => a.kind !== 'action')} drawing={edition === 'kt21' ? (id) => drawingUnder(team.id, id) : undefined} />"), 1);
  assert.equal(count(src, 'drawing='), 1);
  assert.equal(count(src, 'body={ruleBody(r.text, drawing?.(r.id))}'), 1);
});

/** KTDrawings.of of js/app.js, in a page of its own that has loaded these files, in this order, and no other */
function drawingsWith(...files: string[]) {
  const chain: unknown = new Proxy(function () { /* any call */ }, { get: () => chain, apply: () => chain });
  const page: Raw = { angular: { module: () => chain }, $: chain, navigator: {}, document: { addEventListener: () => {} } };
  page.window = page;
  vm.createContext(page);
  for (const f of files) new vm.Script(read(f), { filename: f }).runInContext(page);
  return (ab?: Raw) => page.KTDrawings.of(ab) as string;
}

test('the old pages: KTDrawings gives the drawing of a rule, and nothing for anything else', () => {
  const of = drawingsWith('data/kt21-drawings.js', 'js/app.js');
  for (const r of rules) assert.equal(of(r.ab), list.drawings[list.rules[r.key]] ?? '', `${r.key} on ${r.card}`);
  for (const ab of [undefined, {}, { title: '[SP] A ploy', description: '' }]) assert.equal(of(ab), '');
  // The way from the tap to the box, which no test here can run: the third value is kept, the pages can ask for a drawing, and SVG is let through
  assert.equal(count(read('js/app.js'), '$scope.showpopup = function(title, message, drawing) {'), 1);
  assert.equal(count(read('js/app.js'), '"text": message,\n\t\t\t\t\t"drawing": drawing\n'), 1);
  assert.equal(count(read('js/app.js'), '\n\t\t\t$scope.drawingOf = KTDrawings.of;'), 1);
  assert.equal(count(read('js/local-api.js'), '\n\t\t\t$sanitizeProvider.enableSvg(true);'), 1);
  // A page that never had the file. Never `delete page.X` for this: what a page's own script wrote on `window` stays there on Node 22 and 24 (WP-104)
  const drawn = rules.find((r) => list.rules[r.key])!;
  assert.equal(drawingsWith('js/app.js')(drawn.ab), '', 'a page without the file draws nothing');
  assert.equal(drawingsWith('js/app.js', 'data/kt21-drawings.js')(drawn.ab), list.drawings[list.rules[drawn.key]], 'the list is looked up when the rule is shown, not when js/app.js is loaded');
});

test('the old pages: each page that shows a rule loads the file and has a place for the drawing', () => {
  const TAG = '<script src="data/kt21-drawings.js"></script>';
  const pages = readdirSync(ROOT).filter((f) => f.endsWith('.html'));
  // [taps on an ability, taps that hand its drawing over, places in the pop-up, places in the printed list]
  const at = Object.fromEntries(pages.map((f) => [f, read(f)]).filter(([, t]) => /ab\.description/.test(t)).map(([f, t]) => [f, [
    count(t, 'showpopup(ab.title, ab.description'), count(t, 'showpopup(ab.title, ab.description, drawingOf(ab));'),
    count(t, '<div class="kt-drawing" ng-if="popup.drawing" ng-bind-html="popup.drawing"></div>'),
    count(t, '<div class="kt-drawing" ng-if="drawingOf(ab)" ng-bind-html="drawingOf(ab)"></div>'), count(t, TAG),
  ]]));
  assert.deepEqual(at, {
    'dashboard.html': [2, 2, 1, 0, 1], 'killteam.html': [1, 1, 1, 0, 1], 'printcards.html': [1, 0, 0, 1, 1], 'printroster.html': [0, 0, 0, 1, 1], 'roster.html': [1, 1, 1, 0, 1],
  });
  // A printed rule stands on the card itself, without a place for a drawing, unless it is longer than this (initRosterForPrint in js/app.js)
  assert.equal(count(read('js/app.js'), 'if (ab.description.length > 550)'), 1);
  for (const r of rules.filter((x) => list.rules[x.key])) assert.ok(r.text.length > 550, `${r.key} on ${r.card} is now printed on the card: give it a place there`);
});

test('offline: the file is in the list of sw.js, and the GitHub check parses it', () => {
  assert.equal(count(read('sw.js'), '"data/kt21-drawings.js"'), 1);
  assert.ok(read('.github/workflows/check.yml').includes(' ../data/kt21-drawings.js '));
});
