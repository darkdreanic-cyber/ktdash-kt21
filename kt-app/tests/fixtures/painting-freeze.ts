// Writes the two files that say what saved colour schemes depend on. tests/saved-schemes.test.ts reads them.
//   painting-ids.json    every paint id, faction id, subfaction key, recipe id, technique word and kind of source. An id is only ever
//                        added here: one that is on the list and no longer in the code fails the test.
//   saved-schemes.json   colour schemes as a published version wrote them, made by its own functions. `saved` is written once and
//                        never again; `read` is what today's check makes of it, where that is not the same text.
//
// node tests/fixtures/painting-freeze.ts                              adds what is new to painting-ids.json. It takes off only an id that the code no
//                                                                     longer has and that the list on `main` never had: no visitor ever got it
// node tests/fixtures/painting-freeze.ts --first <commit> --v1 <dir>  the first run. Refuses unless the Painting source is that commit's, then writes
//                                                                     both files. <dir> holds kt-app of 3a06e48, whose code wrote version 1.
// node tests/fixtures/painting-freeze.ts --read                       writes `read` again for every scheme, and says which have one
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { mock } from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { migrateScheme } from '../../src/core/migrations.ts';
import { CUSTOM, SCHEME_SCHEMA_VERSION, SOURCE_KINDS, TECHNIQUES, newScheme, newStep, selectorKey, suggestTechnique, withPaint, type ColourScheme, type Preset } from '../../src/core/paint.ts';
import { PAINTS, paintById } from '../../src/data/paints/index.ts';
import { PRESETS } from '../../src/data/presets/index.ts';
import { GUIDES } from '../../src/data/presets/models.ts';
import { FACTIONS, placeFor } from '../../src/data/schemes.ts';

const IDS = new URL('./painting-ids.json', import.meta.url);
const SCHEMES = new URL('./saved-schemes.json', import.meta.url);
const arg = (name: string) => { const at = process.argv.indexOf(name); return at < 0 ? undefined : process.argv[at + 1]; };
const write = (to: URL, x: unknown) => writeFileSync(to, `${JSON.stringify(x, null, 1)}\n`);
/** As a backup file or a scheme file holds it: JSON has no `undefined`. */
const file = <T>(x: T): T => JSON.parse(JSON.stringify(x)) as T;

export const LISTS = ['paints', 'factions', 'subfactions', 'recipes', 'kinds'] as const;
export interface Frozen extends Record<(typeof LISTS)[number], string[]> {
  /** The commit the list was first written from. */
  from: string;
  /** The technique words, by the version of the scheme that can hold them. */
  techniques: Record<string, string[]>;
}
export interface SavedScheme { about: string; saved: ColourScheme; read?: ColourScheme }
export interface SavedSchemes { from: string; schemes: Record<string, SavedScheme> }

/** What the code has today. */
export function idsNow(): Omit<Frozen, 'from'> {
  return {
    paints: PAINTS.map((p) => p.id), factions: FACTIONS.map((f) => f.id), subfactions: FACTIONS.flatMap((f) => f.subfactions.map((s) => selectorKey(f.id, s.id))),
    recipes: PRESETS.map((p) => p.id), kinds: Object.keys(SOURCE_KINDS), techniques: { [SCHEME_SCHEMA_VERSION]: [...TECHNIQUES] },
  };
}

/** `read` for each scheme whose check gives another text than was saved; `saved` is not touched. */
function withRead(all: SavedSchemes): string[] {
  const differ: string[] = [];
  for (const [name, s] of Object.entries(all.schemes)) {
    const read = file(migrateScheme(file(s.saved)));
    delete s.read;
    if (JSON.stringify(read) !== JSON.stringify(s.saved)) { s.read = read; differ.push(name); }
  }
  return differ;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const first = arg('--first');
  const now = idsNow();
  if (first) {
    if (existsSync(IDS) || existsSync(SCHEMES)) throw new Error('The two files are there already: they are written once.');
    // Everything the ids and a saved scheme are made from
    const from = ['core', 'data/paints', 'data/presets', 'data/factions.ts', 'data/schemes.ts', 'store/schemes.ts'].map((p) => fileURLToPath(new URL(`../../src/${p}`, import.meta.url)));
    const git = (...args: string[]) => execFileSync('git', args, { encoding: 'utf8' });
    if (git('status', '--porcelain', '--', ...from).trim()) throw new Error(`The Painting source has changes that are not committed: the two files must be written from ${first} as it is.`);
    git('diff', '--quiet', first, 'HEAD', '--', ...from); // throws when the Painting source is not that commit's
    write(IDS, { from: first, ...now });
    write(SCHEMES, { from: first, schemes: await savedSchemes(arg('--v1')) });
    console.log(`Written from ${first}: ${LISTS.map((k) => `${now[k].length} ${k}`).join(', ')}, ${TECHNIQUES.length} techniques`);
  } else if (process.argv.includes('--read')) {
    const all = JSON.parse(readFileSync(SCHEMES, 'utf8')) as SavedSchemes;
    const differ = withRead(all);
    write(SCHEMES, all);
    console.log(`${differ.length} of ${Object.keys(all.schemes).length} are not read as the text that was saved: ${differ.join(', ') || 'none'}`);
  } else {
    const then = JSON.parse(readFileSync(IDS, 'utf8')) as Frozen;
    const added: string[] = [];
    // An id that no published version had may still change its spelling: only what `main` lists can never go
    let main: Frozen | undefined;
    try { main = JSON.parse(execFileSync('git', ['show', 'main:./painting-ids.json'], { cwd: import.meta.dirname, encoding: 'utf8', stdio: 'pipe' })) as Frozen; } catch { /* not on main yet: nothing is taken off */ }
    const dropped: string[] = [];
    if (main) for (const k of LISTS) { const [has, kept] = [new Set(now[k]), new Set(main[k])]; dropped.push(...then[k].filter((x) => !has.has(x) && !kept.has(x))); then[k] = then[k].filter((x) => has.has(x) || kept.has(x)); }
    for (const k of LISTS) { const more = now[k].filter((x) => !then[k].includes(x)); then[k].push(...more); added.push(...more.map((x) => `${k}: ${x}`)); }
    for (const [v, words] of Object.entries(now.techniques)) {
      const more = words.filter((w) => !(then.techniques[v] ?? []).includes(w));
      then.techniques[v] = [...(then.techniques[v] ?? []), ...more];
      added.push(...more.map((x) => `techniques of version ${v}: ${x}`));
    }
    if (added.length || dropped.length) write(IDS, then);
    if (dropped.length) console.log(`Taken off, no published version had them: ${dropped.join(', ')}`);
    console.log(added.length ? `${added.join('\n')}\n${added.length} added` : 'Nothing new');
  }
}

/** The schemes, each made the way the screen named makes it. Ids count up and the clock stands still, so a second run writes the same file. */
async function savedSchemes(v1?: string): Promise<Record<string, SavedScheme>> {
  let n = 0;
  const next = () => `fix-${String(++n).padStart(4, '0')}`;
  Object.defineProperty(globalThis, 'crypto', { configurable: true, value: { randomUUID: next } });
  mock.timers.enable({ apis: ['Date'], now: Date.parse('2026-12-24T10:00:00.000Z') });
  const recipe = (id: string): Preset => { const p = PRESETS.find((x) => x.id === id); if (!p) throw new Error(`No recipe ${id}`); return p; };
  const paint = (id: string) => { const p = paintById(id); if (!p) throw new Error(`No paint ${id}`); return p; };
  const out: Record<string, SavedScheme> = {};
  const add = (name: string, about: string, s: unknown) => { out[name] = { about, saved: file(s) as ColourScheme }; };
  // Painting.tsx, Factions: load = open(newScheme(placeFor(p, faction, subfaction, customName), customName ?? p.name, p))
  const loaded = (p: Preset, factionId?: string, subfactionId?: string, customName?: string) => newScheme(placeFor(p, factionId, subfactionId, customName), customName ?? p.name, p);
  const size = (p: Preset) => JSON.stringify(p).length;

  const goffs = recipe('goffs-white-dwarf-454-may-2020-pp-30-31');
  add('recipe-loaded', 'Load Scheme on a recipe with Orks and Goffs chosen. The recipe has a photo', loaded(goffs, 'orks', 'goffs'));
  const mixed = PRESETS.find((p) => p.zones.length <= 6 && p.zones.some((z) => z.steps.some((s) => (s.mix?.length ?? 0) > 1)));
  if (!mixed) throw new Error('No small recipe with a mix of three paints');
  add('recipe-with-mixes', `Load Scheme on a recipe that has a step of three paints, with its faction chosen and no subfaction (${mixed.id})`, loaded(mixed, mixed.for[0].split('.')[0]));
  const outOfOrder = (t: readonly string[]) => TECHNIQUES.filter((x) => t.includes(x)).join() !== t.join();
  const odd = PRESETS.filter((p) => p.zones.some((z) => z.steps.some((s) => outOfOrder(s.techniques)))).sort((a, b) => size(a) - size(b))[0];
  add('techniques-in-saved-order', `Load Scheme on a recipe with a step whose two techniques are not in the order of the list (${odd.id})`, loaded(odd, odd.for[0].split('.')[0]));
  add('home-made-subfaction', 'Load Scheme with Orks and Custom / Homebrew chosen and a name typed', loaded(goffs, 'orks', CUSTOM, 'Da Rusty Gitz'));
  // Painting.tsx, SchemeDetails: newScheme(at, name.trim() || fallback) with nothing chosen. In the browser the record also has three keys that are undefined; a file has not
  add('empty', 'New Scheme on My Schemes with nothing chosen and no name typed', newScheme({ factionId: undefined, subfactionId: undefined, customName: undefined }, 'New Scheme'));
  // Scheme.tsx: Add Paint is newStep(p.id, [suggestTechnique(p, first)]); Mix In a Paint is withPaint; then a note, a tap on a technique chip, recipe notes
  const own = newScheme({ factionId: 'orks' }, 'Orks');
  const retired = PAINTS.find((p) => p.retired && p.range === 'citadel');
  if (!retired) throw new Error('No Citadel paint that is no longer sold');
  const steps = [paint('citadel:spray-chaos-black'), paint('citadel:waaagh-flesh'), retired, paint('citadel:agrax-earthshade')].map((p, i) => newStep(p.id, [suggestTechnique(p, i === 0)]));
  steps[1] = { ...withPaint(steps[1], 1, 'citadel:warboss-green'), note: '2:1' };
  steps[3] = { ...steps[3], techniques: TECHNIQUES.filter((y) => y === 'Glaze' || steps[3].techniques.includes(y)) };
  own.zones[0] = { ...own.zones[0], steps, notes: 'Two thin coats.\nLet the wash dry.' };
  add('built-in-the-editor', `Build From Scratch for Orks, then in the editor: four paints added (one no longer sold: ${retired.id}), a paint mixed in, a note, a second technique, recipe notes`, own);
  const gone = newScheme({ factionId: 'orks', subfactionId: 'goffs' }, 'Old Goffs');
  gone.zones[0].steps = [newStep('citadel:no-such-paint', ['Basecoat'], 'a paint that was taken out of the library'), newStep('citadel:abaddon-black', ['Layer'], '', ['vallejo-game:no-such-paint'])];
  add('paint-that-is-gone', 'Two paint ids that the library does not have. No screen can make this: it is what is left of a scheme when a paint is removed', gone);
  // Painting.tsx, Guides: newScheme(placeFor(p, faction, part), p.name, p) with no faction chosen, which gives it no place at all
  const guide = GUIDES.find((p) => p.source.kind === 'nrm' && p.zones.length <= 8);
  if (!guide) throw new Error('No small NRM Paint guide');
  add('guide-loaded', `Load Scheme on a painting guide with no faction chosen (${guide.id})`, newScheme(placeFor(guide), guide.name, guide));
  // store/schemes.ts, copyScheme, without the write
  const first = out['recipe-loaded'].saved;
  add('duplicate', 'Duplicate Scheme on the first of these', { ...first, id: `scheme_${next()}`, name: `${first.name} (copy)` });
  if (!v1) throw new Error('--v1 <dir>: the folder with kt-app of 3a06e48 (git archive 3a06e48 kt-app/src | tar -x -C <a folder outside the repository>)');
  const root = pathToFileURL(`${v1}/`).href;
  const old = await import(new URL('src/core/paint.ts', root).href) as { newScheme: (at: object, name: string, p?: unknown) => unknown };
  const then = await import(new URL('src/data/presets/index.ts', root).href) as { PRESETS: { id: string; name: string }[] };
  const bile = then.PRESETS.find((p) => p.id === 'creations-of-bile-fabius-bile-nrm-painting-guides-fabius-bile');
  if (!bile) throw new Error('--v1: that folder does not have the recipe of 3a06e48');
  add('version-1-recipe-that-is-gone', 'A scheme of version 1, made by the code of 3a06e48 (22 Dec 2026) from a recipe whose id was lost the same day. It has `system`, and its recipe is not found',
    old.newScheme({ system: '40k', factionId: 'chaos-space-marines', subfactionId: 'creations-of-bile' }, bile.name, bile));
  mock.timers.reset();
  return out;
}
