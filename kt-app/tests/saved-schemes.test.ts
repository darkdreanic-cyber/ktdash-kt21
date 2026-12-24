// What a saved colour scheme depends on, pinned as the published version has it: the ids it points at (fixtures/painting-ids.json)
// and schemes as that version writes them (fixtures/saved-schemes.json). Both files are made by fixtures/painting-freeze.ts.
// An id on the list may never disappear. A new one is added with `node tests/fixtures/painting-freeze.ts`, in the commit that adds it.
// For a reviewer: `git diff main...HEAD -- tests/fixtures/painting-ids.json` shows added lines only,
// but that the last line of a list may show as removed and added again with a comma. Any other removed line is an id that was published.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { load } from './fixtures/browser.ts';
import { LISTS, idsNow, type Frozen, type SavedSchemes } from './fixtures/painting-freeze.ts';
import { migrateScheme } from '../src/core/migrations.ts';
import { SCHEME_SCHEMA_VERSION, TECHNIQUES, newScheme, type ColourScheme } from '../src/core/paint.ts';
import { paintById } from '../src/data/paints/index.ts';
import { preset } from '../src/data/presets/define.ts';
import { PRESETS } from '../src/data/presets/index.ts';
import { isGuide } from '../src/data/presets/models.ts';
import { photoOf } from '../src/data/presets/photos.ts';
import { placeName } from '../src/data/schemes.ts';

type Rec = Record<string, unknown>;
interface Table { bulkPut: (rows: Rec[]) => Promise<void>; toArray: () => Promise<Rec[]>; put: (row: Rec) => Promise<void> }
interface Db { transaction: (...args: unknown[]) => Promise<void>; rosters: Table; matches: Table; overrides: Table; schemes: Table }
const { db } = await load<{ db: Db }>('core/db.ts');
const { exportBackup, restoreBackup } = await load<{ exportBackup: () => Promise<unknown>; restoreBackup: (file: File) => Promise<string> }>('data/packs.ts');
const { importScheme } = await load<{ importScheme: (file: File) => Promise<ColourScheme> }>('store/schemes.ts');
const local = new Map<string, string>();
Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { getItem: (k: string) => local.get(k) ?? null, setItem: (k: string, v: string) => { local.set(k, v); } } });

// Node has no IndexedDB: `device` is what the table of schemes holds
let device: Rec[] = [];
db.transaction = async (...args) => { await (args.at(-1) as () => Promise<void>)(); };
for (const name of ['rosters', 'matches', 'overrides', 'schemes'] as const) {
  db[name].toArray = async () => (name === 'schemes' ? device : []);
  db[name].bulkPut = async (rows) => { if (name === 'schemes') device = rows; };
}
db.schemes.put = async (row) => { device = [row]; };

const json = <T>(name: string) => JSON.parse(readFileSync(new URL(`./fixtures/${name}`, import.meta.url), 'utf8')) as T;
const FROZEN = json<Frozen>('painting-ids.json');
const SAVED = json<SavedSchemes>('saved-schemes.json').schemes;
/** As a file holds it, and as the app writes a file (ui/files.ts). */
const fromFile = <T>(x: T): T => JSON.parse(JSON.stringify(x)) as T;
const asFile = (x: unknown, name = 'x.json') => new File([JSON.stringify(x, null, 2)], name);
const sameText = (after: unknown, before: unknown, where: string) => assert.equal(JSON.stringify(after), JSON.stringify(before), where);

const KEEP = 'A saved colour scheme points at this id, so it must stay. A paint that was renamed keeps its id with the old id in square brackets at the end of its line '
  + '("#7e8246 Zucchini Skin [zucchini-green]", see defineRange in src/data/paints/define.ts); one that is no longer sold gets `retired`, it is not removed. A recipe whose name '
  + 'or source text changed keeps its id as the last argument of preset() (src/data/presets/define.ts). A subfaction that is renamed is written { id: \'old-id\', name: \'New Name\' }, a kill team in '
  + 'the first list as { id: \'old-id\', name: \'New Name\', killTeam: true, like: [...] } (without the last two it loses its Kill Team mark and its links), and a '
  + 'faction keeps the id that is its second argument (src/data/factions.ts). A new id is free: run `node tests/fixtures/painting-freeze.ts` and commit the list with it.';

const mark = (x: unknown) => createHash('sha256').update(JSON.stringify(x)).digest('hex').slice(0, 16);
/** How many of each the published version of 24 Dec 2026 (05f4e51) had, and the mark of those. */
const FIRST: Record<(typeof LISTS)[number], [number, string]> = {
  paints: [3125, '978333d5173ffe71'], factions: [25, 'f06cb603b1075671'], subfactions: [387, '33c3f2ce259cd903'], recipes: [862, 'f8d215485a60b7d0'], kinds: [6, '90b029700f752fb9'],
};

test('saved schemes: no paint, faction, subfaction, recipe or kind of source that a published version had is gone', () => {
  const now = idsNow();
  // The list only grows at its end: what 05f4e51 had stays at the front, as it was written
  const front = Object.fromEntries(LISTS.map((k) => [k, [FIRST[k][0], mark(FROZEN[k].slice(0, FIRST[k][0]))]]));
  if (process.argv.includes('--marks')) console.log(JSON.stringify(front));
  assert.deepEqual(front, FIRST, 'an id that 05f4e51 had was taken off tests/fixtures/painting-ids.json, renamed in it or moved. The list is never edited by hand: put it back as it was.');
  for (const k of LISTS) {
    const has = new Set(now[k]);
    const gone = FROZEN[k].filter((id) => !has.has(id));
    assert.deepEqual(gone, [], `${k}: gone: ${gone.join(', ')}. ${KEEP}`);
  }
});

test('saved schemes: the list of ids holds every new paint, faction, subfaction, recipe and kind of source', () => {
  const now = idsNow();
  const isNew = LISTS.flatMap((k) => { const listed = new Set(FROZEN[k]); return now[k].filter((id) => !listed.has(id)); });
  assert.deepEqual(isNew, [], `Nothing is broken: ${isNew.length} new, not on the list yet (${isNew.slice(0, 5).join(', ')}${isNew.length > 5 ? ', ...' : ''}). Run \`node tests/fixtures/painting-freeze.ts\` and commit tests/fixtures/painting-ids.json with this change.`);
});

const step = (techniques: unknown, schemaVersion: number) => migrateScheme({
  id: 's', schemaVersion, name: 'x', createdAt: 'a', updatedAt: 'b', zones: [{ id: 'z', name: 'Z', notes: '', steps: [{ id: 'p', paintId: 'citadel:abaddon-black', techniques, note: '' }] }],
} as unknown as ColourScheme).zones[0].steps[0].techniques;

/** The technique words of the published version of 24 Dec 2026, whose schemes are of version 2. Version 1 had the same fourteen. */
const VERSION_2_WORDS = [
  'Undercoat', 'Basecoat', 'Wash / Recess Shade', 'Layer', 'Edge Highlight', 'Drybrush', 'Glaze', 'Contrast / Slapchop', 'Airbrush', 'Wet Blend', 'Stipple',
  'Texture', 'Effect', 'Varnish',
];

test('saved schemes: every technique word a saved scheme can hold is still read as a technique', () => {
  const today: readonly string[] = TECHNIQUES;
  assert.deepEqual(FROZEN.techniques['2'].slice(0, 14), VERSION_2_WORDS, 'the words a scheme of version 2 can hold are never taken off the list');
  for (const [version, words] of Object.entries(FROZEN.techniques)) {
    for (const word of words) {
      const read = step([word], Number(version));
      assert.ok(read.length > 0 && read.every((t) => today.includes(t)), `"${word}", saved by a scheme of version ${version}, is read as ${JSON.stringify(read)}. A word that is renamed or split is still read, as its new word, where migrateScheme reads a step (src/core/migrations.ts), never dropped.`);
    }
  }
  assert.deepEqual(TECHNIQUES.filter((t) => !FROZEN.techniques[String(SCHEME_SCHEMA_VERSION)]?.includes(t)), [], 'a new word is not on the list yet: raise SCHEME_SCHEMA_VERSION first, or an older version of the app drops the word on restore without saying so; then run `node tests/fixtures/painting-freeze.ts`');
});

test('saved schemes: a step keeps its techniques in the order they were saved, without doubles and without what is no technique', () => {
  assert.deepEqual(step(['Glaze', 'Basecoat'], 2), ['Glaze', 'Basecoat']);
  assert.deepEqual(step(['Varnish', 'Glaze', 'Varnish', 'Magic', 7, null, 'Undercoat'], 2), ['Varnish', 'Glaze', 'Undercoat']);
  for (const none of [undefined, null, 'Glaze', {}, 7]) assert.deepEqual(step(none, 2), []);
});

/** sha256 of each scheme as it was saved: a scheme of an older version is never edited, a newer version adds its own. */
const AS_SAVED: Record<string, string> = {
  'recipe-loaded': '2008e1711ce96135', 'recipe-with-mixes': '7cb812c61aeef6a9', 'techniques-in-saved-order': '6114bdb3ac649a20', 'home-made-subfaction': 'f05b604fd0efc18c',
  empty: '9e64ea51eb930b4a', 'built-in-the-editor': '81f5ea5983274eb4', 'paint-that-is-gone': '4732050944d96306', 'guide-loaded': 'e38c46d5827171a7',
  duplicate: '17fd8ef3fff04787', 'version-1-recipe-that-is-gone': '0c464affaed376bd',
};

test('saved schemes: the schemes of the published version are the ones that were written from it', () => {
  const marks = Object.fromEntries(Object.entries(SAVED).map(([name, s]) => [name, mark(s.saved)]));
  if (process.argv.includes('--marks')) console.log(JSON.stringify(marks, null, 2));
  assert.deepEqual(marks, AS_SAVED);
});

test('saved schemes: each comes back key for key from a file, from the check, from a backup and from a scheme file', async () => {
  for (const [name, { saved, read }] of Object.entries(SAVED)) {
    const expected = read ?? saved;
    sameText(fromFile(saved), saved, `${name}: JSON`);
    sameText(migrateScheme(fromFile(saved)), expected, `${name}: migrateScheme`);
    sameText(migrateScheme(migrateScheme(fromFile(saved))), expected, `${name}: twice is once`);
    // Backup, then Restore Backup, on a device that holds this scheme alone
    device = [fromFile(saved) as unknown as Rec];
    const backup = await exportBackup();
    device = [];
    assert.equal(await restoreBackup(asFile(backup)), 'Restored 0 rosters, 0 games, 0 datacard edits and 1 colour schemes', name);
    sameText(device, [expected], `${name}: restore`);
    // Save Scheme File, then Import Scheme File: a new id and a new date, and nothing else
    const back = await importScheme(asFile(saved, `${saved.name}.ktscheme.json`));
    assert.ok(back.id !== saved.id && back.id.startsWith('scheme_') && back.updatedAt !== saved.updatedAt, name);
    sameText({ ...back, id: expected.id, updatedAt: expected.updatedAt }, expected, `${name}: import`);
  }
});

test('saved schemes: what differs after reading is only the version, the two joined words, the order of keys, or what version 1 had', () => {
  // Version 3 split two words on 24 Dec 2026. Written out here, not taken from the code
  const words: Record<string, string> = { 'Wash / Recess Shade': 'Wash', 'Contrast / Slapchop': 'Contrast' };
  for (const [name, s] of Object.entries(SAVED)) {
    const { system: _, ...rest } = s.saved as ColourScheme & { system?: string };
    const expected = { ...rest, schemaVersion: 3, zones: rest.zones.map((z) => ({ ...z, steps: z.steps.map((p) => ({ ...p, techniques: p.techniques.map((t) => words[t] ?? t) })) })) };
    assert.deepEqual(s.read, expected, name);
    // Of two the keys move, as they did before: `mix` in a step of the one, `subfactionId` in the one of version 1
    if (!['built-in-the-editor', 'version-1-recipe-that-is-gone'].includes(name)) sameText(s.read, expected, name);
  }
  const { saved, read } = SAVED['version-1-recipe-that-is-gone'] as { saved: ColourScheme & { system?: string }; read: ColourScheme & { system?: string } };
  assert.deepEqual([saved.schemaVersion, saved.system, read.schemaVersion, 'system' in read], [1, '40k', 3, false]);
  assert.equal(placeName(read), 'Chaos Space Marines: Creations of Bile');
  assert.equal(photoOf(read.presetId), undefined, 'its recipe is gone, and so is its photo');
});

test('saved schemes: the paints, the place and the photo of each are found, or shown as unknown', () => {
  const s = SAVED['recipe-loaded'].saved;
  assert.equal(placeName(s), 'Orks: Goffs');
  assert.ok(photoOf(s.presetId), 'a copy of a recipe shows the photo of its recipe');
  assert.equal(placeName(SAVED['home-made-subfaction'].saved), 'Orks: Da Rusty Gitz');
  assert.equal(placeName(SAVED.empty.saved), 'No faction');
  const paints = (name: string) => SAVED[name].saved.zones.flatMap((z) => z.steps.flatMap((p) => [p.paintId, ...(p.mix ?? [])]));
  assert.ok(paints('built-in-the-editor').some((id) => paintById(id)?.retired), 'a paint that is no longer sold is still in the library');
  assert.deepEqual(paints('paint-that-is-gone').filter((id) => !paintById(id)), ['citadel:no-such-paint', 'vallejo-game:no-such-paint']);
  for (const [name, { saved }] of Object.entries(SAVED)) {
    if (name === 'paint-that-is-gone') continue;
    for (const id of saved.zones.flatMap((z) => z.steps.flatMap((p) => [p.paintId, ...(p.mix ?? [])]))) assert.ok(paintById(id), `${name}: ${id}`);
  }
});

test('saved schemes: a copy of each of the recipes, saved and restored, is the copy that was saved', async () => {
  const copies = PRESETS.map((p) => newScheme({}, p.name, p));
  assert.ok(copies.length >= 862);
  device = fromFile(copies) as unknown as Rec[];
  const backup = fromFile(await exportBackup());
  device = [];
  await restoreBackup(asFile(backup));
  const differ = copies.filter((c, i) => JSON.stringify(device[i]) !== JSON.stringify(c)).map((c) => c.presetId);
  assert.deepEqual(differ, [], `${differ.length} of ${copies.length} copies came back changed`);
});

test('recipes: one with a kept id keeps its id, its photo and the copies made from it, whatever its name or source says now', () => {
  const was = 'goffs-white-dwarf-454-may-2020-pp-30-31';
  const goffs = PRESETS.find((p) => p.id === was)!;
  const zones: [string, string[]][] = [['primary', ['Abaddon Black | Basecoat']]];
  const renamed = preset('Goffs', goffs.for, { kind: 'white-dwarf', title: 'White Dwarf 454 (May 2020), pp. 30-32' }, zones);
  assert.equal(renamed.id, 'goffs-white-dwarf-454-may-2020-pp-30-32', 'without it, the id follows the text');
  assert.equal(photoOf(renamed.id), undefined);
  const kept = preset('Goffs', goffs.for, { kind: 'white-dwarf', title: 'White Dwarf 454 (May 2020), pp. 30-32' }, zones, was);
  assert.equal(kept.id, was);
  assert.deepEqual(photoOf(kept.id), { file: was, credit: '' });
  assert.equal(newScheme({}, kept.name, kept).presetId, SAVED['recipe-loaded'].saved.presetId);
  assert.equal(kept.source.title, 'White Dwarf 454 (May 2020), pp. 30-32');
  // A guide of one model is listed by its id (MODEL_GUIDES): with its id kept it stays under Painting Guides
  const captain = 'captain-white-dwarf-419-june-2017-pp-142-143';
  const source = { kind: 'white-dwarf', title: 'White Dwarf 419 (June 2017), pp. 140-143' } as const;
  assert.deepEqual([isGuide(preset('Captain', ['space-marines'], source, zones)), isGuide(preset('Captain', ['space-marines'], source, zones, captain))], [false, true]);
});
