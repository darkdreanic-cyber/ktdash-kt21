// A paint's swatch as nine raised tiles (src/data/paints/plate.ts, .kt-plate in src/index.css), and the switch that turns it off.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import { all, draw, has, parse } from './fixtures/draw.ts';
import { load } from './fixtures/browser.ts';
import { lab } from '../src/core/colour.ts';
import type { Paint, PaintType } from '../src/core/paint.ts';
import { PAINTS, paintById } from '../src/data/paints/index.ts';
import { plateOf } from '../src/data/paints/plate.ts';
import { surfaceOf } from '../src/data/paints/surface.ts';
import { noisePicture } from '../scripts/plate-noise.ts';

// A browser's storage, and its news from another tab
const kept = new Map<string, string>();
let full = false;
const heard: ((e: { key: string | null }) => void)[] = [];
Object.assign(globalThis, {
  localStorage: { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => { if (full) throw new Error('full'); kept.set(k, v); } },
  addEventListener: (type: string, on: (e: { key: string | null }) => void) => { if (type === 'storage') heard.push(on); },
});
const KEY = 'kt-app.paint.tiles';
const { showTiles, exportSettings } = await load<{ showTiles(on: boolean): void; exportSettings(): object }>('store/settings.ts');
type Drawn = Record<'PaintSwatch' | 'StepSwatch' | 'PaintHead' | 'Guide' | 'PaletteBar' | 'PaletteStrip' | 'PaintPicker' | 'SimilarPaints', unknown>;
const ui = await load<Drawn>('ui/components/Paint.tsx');
const { SchemeView } = await load<{ SchemeView: unknown }>('ui/screens/Scheme.tsx');

const swatch = (paints: (Paint | undefined)[], more = {}) => draw(ui.PaintSwatch, { paints, tiles: true, ...more });
const both = <T>(what: () => T): [on: T, off: T] => { showTiles(true); const on = what(); showTiles(false); const off = what(); showTiles(true); return [on, off]; };
const plates = (html: string) => all(parse(html), (e) => has(e, 'kt-plate')).length;
const L = (hex: unknown) => lab(hex as string)[0];

test('tiles: with nothing stored a paint is drawn as tiles; the choice is kept under its own key and is not in the backup', () => {
  const p = [paintById('citadel:macragge-blue')];
  assert.match(swatch(p), /kt-plate/); // before anything is stored
  assert.equal(kept.size, 0);
  const news = (value: string | undefined, key: string | null = KEY) => { if (value === undefined) kept.delete(KEY); else kept.set(KEY, value); for (const f of heard) f({ key }); };
  showTiles(false);
  assert.deepEqual([...kept], [[KEY, '0']]);
  assert.doesNotMatch(swatch(p), /kt-plate/);
  assert.ok(!JSON.stringify(exportSettings()).includes('tiles'));
  showTiles(true);
  assert.equal(kept.get(KEY), '1');
  news('0'); // another tab
  assert.doesNotMatch(swatch(p), /kt-plate/);
  for (const wrong of ['', '2', 'false']) { news(wrong); assert.match(swatch(p), /kt-plate/, `"${wrong}" is read as on`); }
  news('0');
  news(undefined, null); // everything cleared
  assert.match(swatch(p), /kt-plate/);
  full = true; // a browser that stores nothing: until the page is left
  showTiles(false);
  assert.doesNotMatch(swatch(p), /kt-plate/);
  full = false;
  showTiles(true);
  // One file knows the key, so no backup or export can hold it, and SCHEMA.md names it
  const src = new URL('../src/', import.meta.url);
  const know = readdirSync(src, { recursive: true, encoding: 'utf8' }).filter((f) => /\.tsx?$/.test(f) && readFileSync(new URL(f.replaceAll('\\', '/'), src), 'utf8').includes(KEY));
  assert.deepEqual(know.map((f) => f.replaceAll('\\', '/')), ['store/settings.ts']);
  assert.ok(readFileSync(new URL('../SCHEMA.md', import.meta.url), 'utf8').includes(`| localStorage | \`${KEY}\` |`));
});

test('tiles: the page starts with what this device kept, also where the browser refuses its storage', async () => {
  const own = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')!;
  const start = async (name: string, storage: PropertyDescriptor) => {
    Object.defineProperty(globalThis, 'localStorage', { configurable: true, ...storage });
    const { useTiles } = await load<{ useTiles(): boolean }>(`store/settings.ts?start=${name}`); // a fresh copy, as after a reload
    return draw(() => (useTiles() ? 'on' : 'off'), {});
  };
  try {
    for (const [value, drawn] of [['0', 'off'], ['1', 'on'], [null, 'on'], ['', 'on'], ['2', 'on']] as const) {
      assert.equal(await start(String(value) || 'empty', { value: { getItem: (k: string) => (k === KEY ? value : null), setItem() {} } }), drawn, `${value}`);
    }
    assert.equal(await start('refused', { get() { throw new Error('refused'); } }), 'on');
  } finally {
    Object.defineProperty(globalThis, 'localStorage', own);
  }
});

test('tiles: switched off, the swatch of every paint is the one of before there were tiles', () => {
  // As main drew it on 24 December 2026: never change these two lines to make this pass
  const fill = (p: Paint) => (p.tones ? `linear-gradient(135deg, ${p.tones[0]} 10%, ${p.hex}, ${p.tones[1]} 90%)` : p.hex);
  const before = (p: Paint, more = '') => `<span class="kt-swatch${more}" style="background:${fill(p)}" aria-hidden="true"></span>`;
  showTiles(false);
  for (const p of PAINTS) {
    assert.equal(swatch([p]), before(p), p.id);
    assert.equal(swatch([p], { className: 'kt-large' }), before(p, ' kt-large'), p.id);
  }
  showTiles(true);
});

test('tiles: only a box that is large enough, and one known paint', () => {
  const zones = [{ name: 'a', notes: '', steps: [{ id: '1', paintId: 'citadel:leadbelcher', techniques: [], note: '' }] }];
  const flat = [
    () => draw(ui.PaletteBar, { zones, others: true }), () => draw(ui.PaletteStrip, { zones }), () => draw(ui.SimilarPaints, { paint: paintById('citadel:leadbelcher') }),
    () => swatch([paintById('citadel:leadbelcher')], { tiles: undefined, className: 'kt-small' }), () => swatch([undefined]), () => swatch([paintById('citadel:leadbelcher'), paintById('citadel:nuln-oil')]),
  ];
  for (const [i, what] of flat.entries()) { const [on, off] = both(what); assert.equal(on, off, `drawing ${i}`); }
  assert.equal(plates(draw(ui.PaintHead, { paint: paintById('citadel:leadbelcher') })), 1);
  // In a guide the plate also holds the flat box's colours, for print
  assert.deepEqual(both(() => plates(draw(ui.Guide, { zones }))), [1, 0]);
  // The flat box of a mix grows with the plates, so that the names of one list start at one place; switched off, a guide is as it was
  assert.deepEqual(both(() => all(parse(draw(ui.Guide, { zones })), (e) => has(e, 'kt-guide')).map((e) => has(e, 'kt-tiled'))), [[true], [false]]);
  assert.equal(plates(draw(ui.Guide, { zones: [{ ...zones[0], steps: [{ ...zones[0].steps[0], mix: ['citadel:nuln-oil'] }] }] })), 0);
  assert.match(draw(ui.Guide, { zones: [{ ...zones[0], steps: [{ ...zones[0].steps[0], paintId: 'citadel:nuln-oil' }] }] }), /--flat:linear-gradient\(/);
  assert.doesNotMatch(draw(ui.PaintHead, { paint: paintById('citadel:nuln-oil') }), /--flat/);
  const scheme = { id: 's', schemaVersion: 2, name: 's', zones: [{ id: 'z', ...zones[0] }], createdAt: '', updatedAt: '' };
  assert.equal(plates(draw(SchemeView, { scheme, edition: 'kt24', guide: false })), 1);
  assert.equal(plates(draw(SchemeView, { scheme, edition: 'kt24', guide: true })), 1);
  const picker = draw(ui.PaintPicker, { title: 't', onPick() {}, onClose() {}, added: ['citadel:abaddon-black'] });
  assert.equal(plates(picker), 150);
  assert.ok(all(parse(picker), (e) => has(e, 'kt-small')).every((e) => !has(e, 'kt-plate')));
  // One element for each swatch, tiles or not
  const elements = both(() => all(parse(draw(ui.PaintPicker, { title: 't', onPick() {}, onClose() {} })), () => true).length);
  assert.equal(elements[0], elements[1]);
});

test('tiles: sheen for a paint marked metallic and no other, grain from the number and never on a shade or one-coat paint', () => {
  const none: PaintType[] = ['Shade', 'Contrast', 'Glaze', 'Instant', 'Transparent'];
  const count = { paint: 0, metal: 0, wash: 0, grain: 0 };
  for (const p of PAINTS) {
    const { kind, grain, style } = plateOf(p);
    count[kind]++;
    if (grain) count.grain++;
    assert.equal(kind, p.metallic ? 'metal' : p.tones ? 'wash' : 'paint', p.id);
    assert.equal('--s' in style && '--e' in style, !!p.metallic, `${p.id}: sheen`);
    assert.ok(!(grain && (p.tones || none.includes(p.type))), `${p.id}: grain on a shade or one-coat paint`);
    const s = surfaceOf(p.id);
    if (s && !p.tones && !none.includes(p.type)) assert.equal(grain, s.grain >= 3, `${p.id}: grain ${s.grain}`);
    for (const [k, v] of Object.entries(style)) assert.match(String(v), k === '--hi' || k === '--lo' ? /^0(\.\d\d?)?$/ : k === '--m' ? /^(55|70)%$/ : /^#[0-9a-f]{6}$/, `${p.id} ${k}`);
  }
  assert.equal(count.metal, 248);
  assert.equal(count.wash, 550);
  assert.ok(count.grain > 470 && count.grain < 560, `${count.grain} with grain`);
});

test('tiles: the face is the paint\'s own colour, and the grooves are darker, on white and black paints too', () => {
  const faint: string[] = [];
  for (const p of PAINTS) {
    const { style } = plateOf(p);
    assert.equal(style['--f'], p.hex, p.id);
    if (L(p.hex) - L(style['--g']) < 5.5) faint.push(p.id);
    if (p.metallic) assert.ok(L(style['--s']) > L(p.hex) && L(style['--e']) > L(p.hex), `${p.id}: the sheen is lighter`);
  }
  // Nothing is darker than black: only paints that are nearly black themselves show their grooves less
  assert.deepEqual(faint.filter((id) => L(paintById(id)!.hex) >= 5.5), []);
  assert.ok(faint.length <= 12, faint.join(', '));
});

test('tiles: single paints, one of each kind', () => {
  const style = (id: string) => plateOf(paintById(id)!).style;
  assert.deepEqual(style('citadel:abaddon-black'), { '--f': '#1a1919', '--g': '#060606' });
  assert.deepEqual(style('citadel:white-scar'), { '--f': '#f5f6f7', '--g': '#e4e5e6' }); // measured 3 L* apart, drawn 6
  assert.deepEqual(style('citadel:macragge-blue'), { '--f': '#31437b', '--g': '#182345', '--b': '#394d8d', '--hi': 0.11, '--lo': 0.08 });
  assert.deepEqual(style('citadel:leadbelcher'), { '--f': '#787776', '--g': '#403f3e', '--s': '#8c8c8b', '--e': '#868584', '--b': '#9a9a99', '--hi': 0.41, '--lo': 0.29 });
  assert.deepEqual(style('ak:aluminium'), { '--f': '#e4ddd7', '--g': '#cbc5bf', '--s': '#e7e0da', '--e': '#e7e1db' }); // smooth: sheen without grain
  assert.deepEqual(style('citadel:agrax-earthshade'), { '--f': '#48342b', '--g': '#241917', '--a': '#bd9a82', '--m': '70%', '--c': '#3b2b24' });
  assert.deepEqual(style('ak:sooty-black-ink'), { '--f': '#414040', '--g': '#171617', '--a': '#414040', '--m': '55%', '--c': '#676564' });
});

test('tiles: a paint that is not on the charts gets the middle of its brand and type', () => {
  const spray = paintById('citadel:spray-leadbelcher')!;
  assert.equal(surfaceOf(spray.id), undefined);
  const { kind, grain, style } = plateOf(spray);
  assert.deepEqual([kind, grain], ['metal', true]);
  assert.deepEqual(style, { '--f': '#787776', '--g': '#50504f', '--s': '#817f7e', '--e': '#828180', '--b': '#9a9897', '--hi': 0.31, '--lo': 0.22 });
  // Not only a metallic takes the grain of its middle: here that of all measured paints of the type Technical
  const rust = paintById('inks-oils:dirty-down-rust')!;
  assert.equal(surfaceOf(rust.id), undefined);
  assert.deepEqual(plateOf(rust), { kind: 'paint', grain: true, style: { '--f': '#8a4a1f', '--g': '#47230b', '--b': '#ab5d29', '--hi': 0.22, '--lo': 0.16 } });
  // But a nearly white one, such as a medium or a varnish, not the grooves and specks of the rusts of its type (decision M65)
  for (const p of [paintById('citadel:lahmian-medium')!, ...PAINTS.filter((q) => !q.metallic && !surfaceOf(q.id) && L(q.hex) > 90)]) assert.ok(!surfaceOf(p.id) && L(p.hex) - L(plateOf(p).style['--g']) <= 10 && !plateOf(p).grain, p.id);
});

test('tiles: the styles fit the numbers here, hold the picture of noise as its script writes it, and use nothing new', () => {
  const css = readFileSync(new URL('../src/index.css', import.meta.url), 'utf8');
  const block = css.slice(css.indexOf('.kt-swatch.kt-plate {'), css.indexOf('\n.kt-strip {'));
  assert.ok(block.length > 1000);
  // The points, not the packed bytes: another version of Node may pack the same picture differently
  const points = (address = '') => {
    const png = Buffer.from(address.split(',')[1] ?? '', 'base64');
    const out: string[] = [];
    for (let at = 8; at < png.length;) {
      const size = png.readUInt32BE(at);
      const [name, data] = [png.toString('latin1', at + 4, at + 8), png.subarray(at + 8, at + 8 + size)];
      out.push(`${name} ${(name === 'IDAT' ? inflateSync(data) : data).toString('hex')}`);
      at += size + 12;
    }
    return out;
  };
  assert.ok(points(noisePicture()).length === 5);
  assert.deepEqual(points(/--kt-noise: url\("([^"]+)"\)/.exec(block)?.[1]), points(noisePicture()));
  const plate = (rule: string) => { const r = block.slice(block.indexOf(rule)); return ['t', 'p', 'o', 'i'].map((v) => +new RegExp(`--${v}: (-?\\d+)px`).exec(r)![1]).concat(+/width: (\d+)px/.exec(r)![1]); };
  for (const [t, p, o, i, width] of [plate('.kt-swatch.kt-plate {'), plate('.kt-swatch.kt-plate.kt-large {'), plate('.kt-guide .kt-swatch.kt-plate {')]) {
    assert.equal(p, t + 2);
    assert.equal(i, o + 2);
    assert.equal(width - 2, 3 * p + (o ? 0 : 2), 'nine whole tiles, with the same groove on both sides');
  }
  // In a guide the box of a mix takes the room of a plate, on a screen only, and stands after the size it replaces
  const mix = css.indexOf('@media screen {\n\t.kt-tiled .kt-swatch {\n\t\twidth: 2.4rem;\n\t\theight: 2.4rem;\n\t}\n}');
  assert.ok(mix > css.indexOf('\n.kt-guide .kt-swatch {') && css.includes('\n.kt-guide .kt-swatch {'));
  assert.deepEqual(plate('.kt-guide .kt-swatch.kt-plate {'), plate('.kt-swatch.kt-plate {'), 'the plate of the paint list');
  // Print stays flat
  const print = css.slice(css.indexOf('@media print {\n\t.kt-hex, .kt-strip {'));
  assert.match(print.slice(0, print.indexOf('\n}\n')), /\.kt-guide \.kt-swatch\.kt-plate \{[^}]*background: var\(--flat\);/);
  const used = new Set([...block.replace(/url\("[^"]*"\)/g, '').matchAll(/([\w-]+)\(/g)].map((m) => m[1]));
  assert.deepEqual([...used].sort(), ['calc', 'linear-gradient', 'radial-gradient', 'var'], 'what Safari 15.4 has for certain');
  // The line that hides a tenth tile at the right and lower rim when the page stands at 110 or 150%
  assert.match(block, /box-shadow: inset 0 0 0 1px var\(--g\);/);
  // Without the mask the two layers would be boxes of plain colour over the swatch
  const [before, after] = block.split('@supports (mask-image: none) or (-webkit-mask-image: none) {');
  assert.ok(after && !/kt-grain/.test(before.replace(/\/\*[\s\S]*?\*\//g, '')), 'the grain stands behind the check');
  assert.match(block, /-webkit-mask-image: var\(--kt-noise\);\n\t+mask-image/);
});
