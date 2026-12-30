// The Painting screens as they are drawn, as marks in fixtures/paint-drawn.json: the card, the guide and the paint list of every
// recipe, and the pages around them. A package that says it changes nothing on screen leaves the marks alone. One that means to change
// a screen takes them again, in a commit of its own that says so:  node tests/paint-drawn.test.ts --pin
// and gives in its report what --changed printed just before.
// A new or corrected paint, colour, note or recipe also moves these marks, and so does a shared part such as a button: that is normal.
// Read the list, and if it names only what you meant to change, take the marks again.
//   node tests/paint-drawn.test.ts --changed            which drawings differ from the marks in the file
//   node tests/paint-drawn.test.ts --changed <commit>   which differ from the marks of that commit, also after they were taken again
//   node tests/paint-drawn.test.ts --out <folder>       every drawing as a file, a tag to a line (38 MB: only under wt/_scratch). Made on two
//                                                        versions, `git diff --no-index --stat <a> <b>` and `-U0` show the changed words themselves
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { draw } from './fixtures/draw.ts';
import { load } from './fixtures/browser.ts';
import type { SavedSchemes } from './fixtures/painting-freeze.ts';
import type { Preset } from '../src/core/paint.ts';
import { migrateScheme } from '../src/core/migrations.ts';
import { PRESETS } from '../src/data/presets/index.ts';

const { PaintingScreen, PresetCard, SchemeCard } = await load<{ PaintingScreen: unknown; PresetCard: unknown; SchemeCard: unknown }>('ui/screens/Painting.tsx');
const { SchemeView } = await load<{ SchemeView: unknown }>('ui/screens/Scheme.tsx');
const { Guide, PaintBrowser, PaletteBar, PickerFoot } = await load<{ Guide: unknown; PaintBrowser: unknown; PaletteBar: unknown; PickerFoot: unknown }>('ui/components/Paint.tsx');

// The pages sort names the way the machine's language does, and GitHub's check has none (LANG=C.UTF-8): capitals would come first there. Here always as in English
const compare = String.prototype.localeCompare;
String.prototype.localeCompare = function (this: string, that: string, locales?: Intl.LocalesArgument, options?: Intl.CollatorOptions) { return compare.call(this, that, locales ?? 'en', options); } as typeof compare;

const PINS = new URL('./fixtures/paint-drawn.json', import.meta.url);
const SAVED = (JSON.parse(readFileSync(new URL('./fixtures/saved-schemes.json', import.meta.url), 'utf8')) as SavedSchemes).schemes;
const mark = (html: string) => createHash('sha256').update(html).digest('hex').slice(0, 12);
const nothing = () => {};

/** What a recipe draws: its card without the buttons, its guide, and its paints with what to use in their place. */
const recipe = (p: Preset): [card: string, guide: string, paints: string] => [
  draw(PresetCard, { preset: p, actions: null, onPreview: nothing }), draw(Guide, { zones: p.zones }), draw(PaletteBar, { zones: p.zones, others: true }),
];

/** The pages. The list of My Schemes is read from the browser's storage after the first picture, so here it only says that it is loading: its card is drawn by itself. */
function pages(): Record<string, string> {
  const page = (id?: string, edition = 'kt24') => draw(PaintingScreen, { edition, id });
  const out: Record<string, string> = {};
  for (const edition of ['kt18', 'kt21', 'kt24']) out[`#${edition}/paint`] = page(undefined, edition);
  for (const id of ['orks', 'orks.goffs', 'orks.custom', 'orks.kommandos', 'guides', 'guides.orks', 'guides.orks.goffs', 'saved', 'paints']) out[`#kt24/paint/${id}`] = page(id);
  // What the box Add Paints holds. The box itself is drawn only in a browser
  out['paint picker'] = draw(PaintBrowser, { onPick: nothing }) + draw(PickerFoot, { added: ['citadel:abaddon-black'], onDone: nothing });
  for (const name of ['recipe-loaded', 'built-in-the-editor', 'paint-that-is-gone', 'empty']) {
    const s = migrateScheme(structuredClone(SAVED[name].saved)); // as a device holds it: the database upgrade reads it with this
    out[`scheme ${name}, editor`] = draw(SchemeView, { scheme: s, edition: 'kt24', guide: false });
    out[`scheme ${name}, guide`] = draw(SchemeView, { scheme: s, edition: 'kt24', guide: true });
    out[`My Schemes card ${name}`] = draw(SchemeCard, { scheme: s, edition: 'kt24', onDetails: nothing });
  }
  return out;
}

interface Pins { recipes: Record<string, [string, string, string]>; pages: Record<string, string> }
const now = (): Pins => ({
  recipes: Object.fromEntries(PRESETS.map((p) => [p.id, recipe(p).map(mark) as [string, string, string]])),
  pages: Object.fromEntries(Object.entries(pages()).map(([k, html]) => [k, mark(html)])),
});
const PARTS = ['card', 'guide', 'paints'];
function changed(then: Pins, drawn: Pins): string[] {
  const out: string[] = [];
  for (const id of Object.keys({ ...then.recipes, ...drawn.recipes })) {
    const [a, b] = [then.recipes[id], drawn.recipes[id]];
    if (!a || !b) out.push(`${id}: ${a ? 'gone' : 'new'}`);
    else { const parts = PARTS.filter((_, i) => a[i] !== b[i]); if (parts.length) out.push(`${id}: ${parts.join(', ')}`); }
  }
  for (const k of Object.keys({ ...then.pages, ...drawn.pages })) if (then.pages[k] !== drawn.pages[k]) out.push(k);
  return out;
}

const t0 = performance.now();
const drawn = now();
const took = performance.now() - t0;
if (process.argv.includes('--pin')) writeFileSync(PINS, `${JSON.stringify(drawn, null, 1)}\n`);
const after = (name: string) => { const at = process.argv.indexOf(name); const next = at < 0 ? undefined : process.argv[at + 1]; return next?.startsWith('--') ? undefined : next; };
if (process.argv.includes('--changed')) {
  const commit = after('--changed'); // with a commit: against its marks, also when they were taken again since
  let then: string | undefined;
  try { then = commit ? execFileSync('git', ['show', `${commit}:./fixtures/paint-drawn.json`], { cwd: import.meta.dirname, encoding: 'utf8', stdio: 'pipe' }) : readFileSync(PINS, 'utf8'); } catch { console.log(`No marks ${commit ? `in ${commit}` : 'yet: take them with --pin'}`); }
  if (then) {
    const list = changed(JSON.parse(then) as Pins, drawn);
    console.log(list.length ? list.join('\n') : 'Nothing is drawn differently');
    console.log(`${list.length} of ${Object.keys(drawn.recipes).length * 3 + Object.keys(drawn.pages).length} drawings`);
  }
}
const out = after('--out');
if (out) { // every drawing as a file, a tag to a line, to compare two versions with git diff --no-index
  mkdirSync(out, { recursive: true });
  const save = (name: string, html: string) => writeFileSync(`${out}/${name.replace(/[^\w.-]+/g, '_')}.html`, html.replace(/></g, '>\n<'));
  for (const p of PRESETS) { const [card, guide, paints] = recipe(p); save(`${p.id}.card`, card); save(`${p.id}.guide`, guide); save(`${p.id}.paints`, paints); }
  for (const [k, html] of Object.entries(pages())) save(k, html);
}
if (process.argv.includes('--time')) console.log(`drawn in ${Math.round(took)} ms`);

test('painting drawn: the card, the guide and the paints of every recipe, and the pages around them, are drawn as they were', () => {
  const then = JSON.parse(readFileSync(PINS, 'utf8')) as Pins;
  assert.ok(Object.keys(drawn.recipes).length >= 862 && Object.keys(drawn.pages).length === 25);
  const list = changed(then, drawn);
  assert.deepEqual(list, [], `${list.length} drawn differently. A new or corrected paint, colour, note or recipe moves these marks, and so does a shared part such as a button: that is normal. Read the list (node tests/paint-drawn.test.ts --changed). If it names only what this change means to change, take the marks again in a commit of its own that says so: node tests/paint-drawn.test.ts --pin`);
});

test('painting drawn: the drawings hold what they are there to guard', () => {
  const all = pages();
  assert.match(all['#kt24/paint/saved'], /Loading Schemes/);
  assert.ok(all['#kt24/paint/orks.goffs'].includes('>Save and change</button>') && all['#kt24/paint/orks.goffs'].includes('img/painting/goffs-white-dwarf-454-may-2020-pp-30-31.webp'));
  assert.ok(all['scheme recipe-loaded, guide'].includes('img/painting/goffs-white-dwarf-454-may-2020-pp-30-31.webp') && !all['scheme recipe-loaded, editor'].includes('img/painting/'));
  assert.ok(all['scheme paint-that-is-gone, guide'].includes('Unknown paint') && all['My Schemes card recipe-loaded'].includes('Orks: Goffs'));
  assert.ok(all['paint picker'].includes('Added: ') && all['paint picker'].includes('Abaddon Black') && all['paint picker'].includes('Done'));
  // The words of a step are drawn in the order they are saved in
  assert.ok(draw(Guide, { zones: migrateScheme(structuredClone(SAVED['techniques-in-saved-order'].saved)).zones }).replace(/<[^>]+>/g, '').includes('Airbrush + Basecoat: '));
});
