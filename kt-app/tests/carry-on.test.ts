// The row "Carry on" at the top of Painting: what is kept about the guide read last (src/store/reading.ts), and what the row says.
// Going to the part needs a browser: it is not tested here.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { all, draw, has, parse, words } from './fixtures/draw.ts';
import { load } from './fixtures/browser.ts';
import { PRESETS } from '../src/data/presets/index.ts';

const kept = new Map<string, string>();
let blocked = false;
const guard = () => { if (blocked) throw new Error('blocked'); };
Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { getItem: (k: string) => { guard(); return kept.get(k) ?? null; }, setItem: (k: string, v: string) => { guard(); kept.set(k, v); } } });

interface Reading { kind: 'recipe' | 'scheme'; id: string; part: number; name: string }
type Parts = { name: string }[];
interface Way { place: number; up: boolean; turned: number }
const { lastRead, keepReading, partNow, partAt, askPlace, placeAsked, placeDone, wayOn } = await load<{
  lastRead(): Reading | undefined; keepReading(r: Reading): void; partNow(r: { part: number; name: string }, parts: Parts): number; partAt(parts: { left: number; bottom: number }[], line: number): number | undefined;
  askPlace(r: Reading): void; placeAsked(r: Pick<Reading, 'kind' | 'id'>): Reading | undefined; placeDone(): void;
  wayOn(way: Way, next: number, turn: number): Way;
}>('store/reading.ts');
const { exportSettings } = await load<{ exportSettings(): object }>('store/settings.ts');
const { PaintingScreen } = await load<{ PaintingScreen: unknown }>('ui/screens/Painting.tsx');

const KEY = 'kt-app.paint.last';
const GRIFFONS = 'howling-griffons-apothecary-how-to-paint-citadel-miniatures-space-marines-p-610';
const READ: Reading = { kind: 'recipe', id: GRIFFONS, part: 1, name: 'Secondary / Trim (red quarters of pad and knee)' };
const page = (id?: string, edition = 'kt24') => draw(PaintingScreen, { edition, id });
const rows = (html: string) => all(parse(html), (e) => has(e, 'kt-carry'));

test('carry on: what is kept is read back, and anything damaged or unknown counts as nothing', () => {
  assert.equal(lastRead(), undefined);
  keepReading(READ);
  assert.deepEqual([...kept], [[KEY, JSON.stringify(READ)]]);
  assert.deepEqual(lastRead(), READ);
  const bad: unknown[] = [null, 5, 'x', [], {}, { ...READ, kind: 'army' }, { ...READ, id: '' }, { ...READ, id: 7 }, { ...READ, part: -1 }, { ...READ, part: 1.5 }, { ...READ, part: '1' }, { ...READ, name: undefined }];
  for (const x of bad) { kept.set(KEY, JSON.stringify(x)); assert.equal(lastRead(), undefined, JSON.stringify(x)); }
  kept.set(KEY, '{"kind":"rec');
  assert.equal(lastRead(), undefined);
  blocked = true;
  assert.equal(lastRead(), undefined);
  assert.doesNotThrow(() => keepReading(READ));
  blocked = false;
  kept.clear();
});

test('carry on: a part that was moved is found by its name; one that was renamed or removed opens the guide at its top', () => {
  const parts = ['Skin', 'Cloth', 'Skin', 'Base'].map((name) => ({ name }));
  assert.equal(partNow({ part: 2, name: 'Skin' }, parts), 2); // two of one name: the place decides
  assert.equal(partNow({ part: 0, name: 'Base' }, parts), 3);
  assert.equal(partNow({ part: 9, name: 'Cloth' }, parts), 1);
  assert.equal(partNow({ part: 1, name: 'Leather' }, parts), -1);
});

test('carry on: the part being read is the first that reaches below the line', () => {
  const below = (...bottoms: number[]) => bottoms.map((bottom) => ({ left: 8, bottom }));
  assert.equal(partAt(below(300, 500, 900), 100), 0);
  assert.equal(partAt(below(-40, 100, 480), 100), 2); // an edge on the line is above it
  assert.equal(partAt(below(-300, -200, 20), 100), 2);
  assert.equal(partAt([...below(-300, 700), { left: 370, bottom: 900 }], 100), undefined); // in columns nobody can say
});

test('carry on: up a page counts as up until it has clearly turned, so that a trembling finger keeps no part it only passes', () => {
  const along = (...places: number[]) => {
    let way: Way = { place: 1000, up: false, turned: 1000 };
    return places.map((next) => (way = wayOn(way, next, 32)).up);
  };
  assert.deepEqual(along(1001, 1400), [false, false], 'down is down at once');
  assert.deepEqual(along(999, 700, 700), [true, true, true]);
  assert.deepEqual(along(700, 710, 732, 733, 734), [true, true, true, false, false], 'down by more than 32 from where it turned');
  assert.deepEqual(along(700, 720, 690, 715, 722, 723), [true, true, true, true, true, false], 'up again: counted anew from there');
  assert.deepEqual(along(700, 900, 899), [true, false, true]);
});

test('carry on: only the guide whose row was tapped goes to its part, and only once', () => {
  askPlace(READ);
  keepReading({ kind: 'recipe', id: 'goffs', part: 0, name: 'Skin' }); // opened after the row was drawn: the row still leads to its own part
  assert.deepEqual(placeAsked(READ), READ);
  assert.ok(!placeAsked({ kind: 'scheme', id: GRIFFONS }) && !placeAsked({ kind: 'recipe', id: 'goffs' }));
  placeDone();
  assert.ok(!placeAsked(READ));
  kept.clear();
});

test('carry on: the row stands under the title on every tab of Painting, in every edition, and not on Painting Words', () => {
  kept.clear();
  for (const id of [undefined, 'orks.goffs', 'saved']) assert.equal(rows(page(id)).length, 0, 'nothing read yet');
  keepReading(READ);
  for (const edition of ['kt18', 'kt21', 'kt24']) {
    for (const id of [undefined, 'orks', 'orks.goffs', 'guides', 'saved', 'paints']) {
      const html = page(id, edition);
      const [row, ...more] = rows(html);
      assert.ok(row && !more.length, `${edition} ${id}`);
      assert.equal(row.tag, 'button');
      assert.equal(words(row), 'Carry on: Howling Griffons ApothecarySecondary / Trim (red quarters of pad and knee)');
      assert.ok(html.indexOf('kt-carry') < html.indexOf('Paint Library'), 'above the tabs');
    }
  }
  assert.equal(rows(page('words')).length, 0);
  keepReading({ ...READ, part: 0, name: PRESETS.find((p) => p.id === GRIFFONS)!.zones[0].name });
  assert.equal(words(rows(page())[0]), 'Carry on: Howling Griffons Apothecary', 'the first part is not named: nobody has reached anything yet');
  keepReading({ ...READ, name: 'A part that is gone' });
  assert.equal(words(rows(page())[0]), 'Carry on: Howling Griffons Apothecary');
  keepReading({ ...READ, id: 'no-such-recipe' });
  assert.equal(rows(page()).length, 0);
  // A scheme of your own is looked up first: its room is kept, its name is not guessed
  keepReading({ kind: 'scheme', id: 'scheme_1', part: 0, name: 'Skin' });
  const [row] = rows(page());
  assert.ok(row.tag === 'a' && row.attrs.href === '#kt24/scheme/scheme_1/guide' && has(row, 'invisible'));
  kept.clear();
});

test('carry on: every recipe has a name for each part, no name twice, so the part is always found again', () => {
  assert.ok(PRESETS.length >= 862);
  for (const p of PRESETS) assert.ok(p.zones.every((z, i) => z.name.trim() && partNow({ part: i, name: z.name }, p.zones) === i && partNow({ part: 99, name: z.name }, p.zones) === i), p.id);
});

test('carry on: one file knows the key, the backup does not hold it, and SCHEMA.md names it', () => {
  keepReading(READ);
  assert.ok(!JSON.stringify(exportSettings()).includes('howling'));
  const src = new URL('../src/', import.meta.url);
  const know = readdirSync(src, { recursive: true, encoding: 'utf8' }).filter((f) => /\.tsx?$/.test(f) && readFileSync(new URL(f.replaceAll('\\', '/'), src), 'utf8').includes(KEY));
  assert.deepEqual(know.map((f) => f.replaceAll('\\', '/')), ['store/reading.ts']);
  assert.ok(readFileSync(new URL('../SCHEMA.md', import.meta.url), 'utf8').includes(`| localStorage | \`${KEY}\` |`));
  kept.clear();
});
