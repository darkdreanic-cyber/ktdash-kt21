// How each paint lies on Stahly's plate of raised tiles: src/data/paints/surface.ts and the numbers beside it, which
// scripts/import/paint-surface.ts writes. A paint added, renamed or corrected does not need them; a wrong or missing line does harm.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lab } from '../src/core/colour.ts';
import type { Paint } from '../src/core/paint.ts';
import { PAINTS, RANGES, paintById } from '../src/data/paints/index.ts';
import { SURFACE_NUMBERS } from '../src/data/paints/surface-numbers.ts';
import { readSurfaces, surfaceOf } from '../src/data/paints/surface.ts';

const AGAIN = 'the numbers are written by scripts/import/paint-surface.ts, never by hand';
const measured = (list: Paint[]) => list.filter((p) => surfaceOf(p.id));

test('S1 every line is a paint of today, once, in the order of the paints', () => {
  const ids = SURFACE_NUMBERS.trim().split('\n').map((l) => l.split(' ')[0]);
  assert.deepEqual(ids.filter((id) => !paintById(id)), [], `no such paint; ${AGAIN}`);
  assert.deepEqual(ids.filter((id, i) => ids.indexOf(id) !== i), [], `there twice; ${AGAIN}`);
  assert.deepEqual(ids, measured(PAINTS).map((p) => p.id));
});

test('S2 how many paints are measured, by range', () => {
  const by = Object.fromEntries(RANGES.map((r) => [r.id, measured(r.paints).length]));
  assert.deepEqual(by, {
    citadel: 372, ak: 327, 'vallejo-model': 203, 'vallejo-game': 187, 'vallejo-air': 0, 'army-painter': 333, 'tone-pro': 0, 'pro-acryl': 144, scalecolor: 63,
    'metal-alchemy': 23, 'instant-colours': 48, 'fantasy-games': 47, 'green-stuff-world': 44, 'two-thin-coats': 186, p3: 114, ionic: 180, ttcombat: 12, 'inks-oils': 0,
  });
  assert.equal(measured(PAINTS).filter((p) => p.metallic).length, 197);
  assert.deepEqual(PAINTS.filter((p) => p.tones && !surfaceOf(p.id)).map((p) => p.id), [], 'every shade and one-coat paint with tones is on a chart');
});

test('S3 each number in its range, sheen exactly on metallics and cover exactly on paints with tones', () => {
  const within = (n: number, max: number, what: string) => assert.ok(n >= 0 && n <= max, `${what} is ${n}`);
  for (const p of measured(PAINTS)) {
    const s = surfaceOf(p.id)!;
    within(s.groove, 0.99, `${p.id} groove`);
    within(s.grain, 30, `${p.id} grain`);
    assert.equal(s.cover !== undefined, !!p.tones, `${p.id}: cover goes with tones`);
    within(s.cover ?? 0, 0.99, `${p.id} cover`);
    assert.equal(!!s.sheen, !!p.metallic, `${p.id}: sheen goes with the metallic mark`);
    if (!s.sheen) continue;
    within(s.sheen.sweep, 20, `${p.id} sweep`);
    within(s.sheen.edge, 255, `${p.id} edge`);
    assert.ok(lab(s.sheen.bright)[0] > lab(p.hex)[0], `${p.id}: the bright colour is lighter than the paint; was its colour changed? ${AGAIN}`);
    assert.notEqual(s.sheen.bright, '#ffffff', p.id);
  }
});

test('S4 single paints, one for each way a swatch is joined', () => {
  assert.deepEqual(surfaceOf('citadel:macragge-blue'), { groove: 0.3, grain: 3.3 });
  assert.deepEqual(surfaceOf('citadel:leadbelcher'), { groove: 0.27, grain: 12.2, sheen: { sweep: 5.3, edge: 62, bright: '#9a9a99' } }); // a tile as dark as the page
  assert.deepEqual(surfaceOf('citadel:agrax-earthshade'), { groove: 0.02, cover: 0.17, grain: 18.1 });
  assert.deepEqual(surfaceOf('citadel:blood-angels-red'), { groove: 0.1, cover: 0.38, grain: 10.2 }); // on two charts: the one-coat chart
  assert.deepEqual(surfaceOf('two-thin-coats:dwarven-iron'), { groove: 0.2, grain: 6.9, sheen: { sweep: 2, edge: 72, bright: '#656563' } }); // by name
  assert.deepEqual(surfaceOf('ak:aluminium'), { groove: 0.77, grain: 1.8, sheen: { sweep: 1.9, edge: 29, bright: '#efe9e3' } }); // as measured, no least value
  assert.deepEqual(surfaceOf('army-painter:broadsword-silver-speedpaint'), { groove: 0.07, cover: 0.7, grain: 19.9, sheen: { sweep: 17.9, edge: 148, bright: '#bfc8d3' } });
  assert.deepEqual(surfaceOf('vallejo-game:dead-white'), { groove: 0.86, grain: 1 }); // by hand
});

test('S5 a paint he did not paint has none, also where it has the colour of one he did', () => {
  for (const id of ['citadel:spray-leadbelcher', 'vallejo-game:dwarf-skin']) assert.ok(paintById(id) && !surfaceOf(id), id);
  assert.deepEqual(measured(PAINTS.filter((p) => p.type === 'Spray' || p.range === 'vallejo-air')), []);
  assert.equal(surfaceOf('citadel:gone'), undefined);
});

test('S6 a line that cannot be read, or a paint twice, is an error', () => {
  const good = 'a:b 0.3 - 3.3';
  assert.deepEqual([...readSurfaces(`\n${good}\na:c 0 0.17 18 5.3 62 #9a9a99\n`)], [['a:b', { groove: 0.3, grain: 3.3 }], ['a:c', { groove: 0, cover: 0.17, grain: 18, sheen: { sweep: 5.3, edge: 62, bright: '#9a9a99' } }]]);
  for (const bad of ['a:b', 'b 0.3 - 3.3', 'a:b 1.3 - 3.3', 'a:b 0.3 3.3', 'a:b 0.3  - 3.3', 'a:b 0.3 - 3.3 5.3', 'a:b 0.3 - 3.3 5.3 62', 'a:b 0.3 - 3.3 5.3 62 #9a9', 'a:b -0.3 - 3.3', '']) {
    assert.throws(() => readSurfaces(`${good}\n${bad}\n${good.replace('b', 'z')}`), /Can't read/, bad);
  }
  assert.throws(() => readSurfaces(`${good}\n${good}`), /twice/);
});

test('S7 grain and sheen are apart, and metallics have the coarser grain', () => {
  assert.equal(surfaceOf('vallejo-game:thick-blood-effect')!.grain, 23);
  assert.equal(surfaceOf('vallejo-game:thick-blood-effect')!.sheen, undefined);
  const middle = (list: Paint[]) => list.map((p) => surfaceOf(p.id)!.grain).sort((a, b) => a - b)[Math.floor(list.length / 2)];
  let compared = 0;
  for (const r of RANGES) {
    const metals = measured(r.paints).filter((p) => p.metallic);
    const plain = measured(r.paints).filter((p) => !p.metallic && !p.tones);
    if (metals.length < 8 || plain.length === 0) continue;
    compared++;
    assert.ok(middle(metals) > 2 * middle(plain), r.id);
  }
  assert.equal(compared, 9);
});
