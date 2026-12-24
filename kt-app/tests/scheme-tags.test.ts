// The technique tags of a colour scheme are stored as text. Two joined tags were split on 24 Dec 2026: "Wash / Recess Shade" into Wash
// and Recess Shade, "Contrast / Slapchop" into Contrast and Slapchop. A scheme, a backup and a scheme file from before that come back
// with Wash and Contrast in place of the joined words and with every other character the same.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { load } from './fixtures/browser.ts';
import { migrateScheme, NewerVersionError } from '../src/core/migrations.ts';
import { SCHEME_SCHEMA_VERSION, TECHNIQUES, newScheme, suggestTechnique, type ColourScheme, type Paint, type PaintType } from '../src/core/paint.ts';
import { PRESETS } from '../src/data/presets/index.ts';

type Rec = Record<string, unknown>;
interface Table { bulkPut: (rows: Rec[]) => Promise<void>; put: (row: Rec) => Promise<void> }
interface Version { _cfg: { version: number; contentUpgrade: ((tx: unknown) => Promise<unknown>) | null } }
interface Db { verno: number; _versions: Version[]; transaction: (...args: unknown[]) => Promise<void>; rosters: Table; matches: Table; overrides: Table; schemes: Table }
const { db } = await load<{ db: Db }>('core/db.ts');
const { restoreBackup } = await load<{ restoreBackup: (file: File) => Promise<string> }>('data/packs.ts');
const { importScheme } = await load<{ importScheme: (file: File) => Promise<ColourScheme> }>('store/schemes.ts');
// Node has no IndexedDB: what is written to the table of schemes lands in `stored`
let stored: Rec[] = [];
let writes = 0;
db.transaction = async (...args) => { await (args.at(-1) as () => Promise<void>)(); };
for (const name of ['rosters', 'matches', 'overrides', 'schemes'] as const) db[name].bulkPut = async (rows) => { writes++; if (name === 'schemes') stored = rows; };
db.schemes.put = async (row) => { writes++; stored = [row]; };

const DAY1 = '2026-01-01T10:00:00.000Z';
const DAY2 = '2026-01-02T10:00:00.000Z';
// The keys stand in the order `newZone` and `newStep` write them: the tests below compare text
const step = (id: string, techniques: unknown[], note = '', mix?: string[]) => ({ id, paintId: 'citadel:nuln-oil', ...(mix && { mix }), techniques, note });
const OLD = {
  id: 'scheme_old', schemaVersion: 2, name: 'Blue', factionId: 'orks',
  zones: [{
    id: 'zone_1', name: 'Armour', steps: [
      step('a', ['Wash / Recess Shade']), step('b', ['Contrast / Slapchop']), step('c', ['Contrast / Slapchop', 'Wash / Recess Shade']),
      step('d', ['Airbrush', 'Wash / Recess Shade']), step('e', ['Wash / Recess Shade'], 'recesses only'), step('f', ['Wash / Recess Shade', 'Wash']),
      step('g', ['Glaze', 'Magic', 'constructor'], '', ['citadel:abaddon-black']), step('h', []),
    ], notes: 'Two thin coats.',
  }],
  createdAt: DAY1, updatedAt: DAY2,
};
/** Steps a to h afterwards. Written out, never taken from the code. A note is never read: step e is a Wash like the others. */
const TAGS = [['Wash'], ['Contrast'], ['Contrast', 'Wash'], ['Airbrush', 'Wash'], ['Wash'], ['Wash'], ['Glaze'], []];

const asScheme = (x: unknown) => structuredClone(x) as ColourScheme;
const asFile = (x: unknown) => new File([JSON.stringify(x, null, 2)], 'x.json');
const tags = (s: unknown) => (s as ColourScheme).zones.flatMap((z) => z.steps.map((p) => p.techniques as string[]));
/** The text of a scheme without its version and its tags: what an update may not change. */
const rest = (s: unknown) => JSON.stringify(s, (k, v: unknown) => (k === 'techniques' || k === 'schemaVersion' ? undefined : v));
const backup = (schemes: unknown[]) => ({ kind: 'kt-app-backup', version: 1, exportedAt: DAY2, rosters: [], matches: [], overrides: [], schemes });

test('technique tags: the sixteen words, in their order', () => {
  assert.deepEqual([...TECHNIQUES], [
    'Undercoat', 'Basecoat', 'Wash', 'Recess Shade', 'Layer', 'Edge Highlight', 'Drybrush', 'Glaze', 'Contrast', 'Slapchop', 'Airbrush', 'Wet Blend', 'Stipple', 'Texture', 'Effect', 'Varnish',
  ], 'A tag is text that saved schemes, backups and scheme files hold. To rename or split one, see the comment at OLD_TECHNIQUES in src/core/paint.ts.');
});

test('technique tags: an older scheme is read with Wash and Contrast for the joined words, and nothing else of it changes', () => {
  const read = migrateScheme(asScheme(OLD));
  assert.deepEqual(tags(read), TAGS);
  assert.equal(read.schemaVersion, 3);
  assert.equal(rest(read), rest(OLD));
  assert.equal(JSON.stringify(migrateScheme(structuredClone(read))), JSON.stringify(read), 'a second pass changes nothing');
  // Version 1 had `system`, which goes, and the same words
  const first = migrateScheme(asScheme({ ...OLD, schemaVersion: 1, system: 'killteam' }));
  assert.equal(JSON.stringify(first), JSON.stringify(read));
});

test('technique tags: each of the other twelve words of an older scheme is read as itself', () => {
  for (const word of ['Undercoat', 'Basecoat', 'Layer', 'Edge Highlight', 'Drybrush', 'Glaze', 'Airbrush', 'Wet Blend', 'Stipple', 'Texture', 'Effect', 'Varnish']) {
    for (const schemaVersion of [1, 2]) {
      const read = migrateScheme(asScheme({ ...OLD, schemaVersion, zones: [{ ...OLD.zones[0], steps: [step('a', [word])] }] }));
      assert.deepEqual(tags(read), [[word]], `"${word}" of version ${schemaVersion}`);
    }
  }
});

test('technique tags: a backup from before the split is restored with the new words', async () => {
  stored = [];
  assert.equal(await restoreBackup(asFile(backup([OLD]))), 'Restored 0 rosters, 0 games, 0 datacard edits and 1 colour schemes');
  assert.equal(stored.length, 1);
  assert.deepEqual(tags(stored[0]), TAGS);
  assert.equal(stored[0].schemaVersion, 3);
  assert.equal(rest(stored[0]), rest(OLD));
});

test('technique tags: a scheme file from before the split is imported with the new words', async () => {
  writes = 0;
  const back = await importScheme(asFile(OLD));
  assert.equal(writes, 1);
  assert.equal(JSON.stringify(stored), JSON.stringify([back]), 'what is stored is what is opened');
  assert.deepEqual(tags(back), TAGS);
  assert.equal(back.schemaVersion, 3);
  assert.ok(back.id !== OLD.id && back.id.startsWith('scheme_'));
  assert.equal(rest({ ...back, id: OLD.id, updatedAt: OLD.updatedAt }), rest(OLD));
});

test('technique tags: a scheme of a newer version is refused, and nothing of its file is stored', async () => {
  assert.equal(SCHEME_SCHEMA_VERSION, 3, 'a version that does not know the four new words refuses a scheme that has them, instead of dropping them');
  const newer = { ...OLD, schemaVersion: 4 };
  const message = 'Colour scheme was saved by a newer version of the app (v4).';
  assert.throws(() => migrateScheme(asScheme(newer)), (e: unknown) => e instanceof NewerVersionError && e.message === message);
  writes = 0;
  await assert.rejects(restoreBackup(asFile(backup([OLD, newer]))), { message });
  await assert.rejects(importScheme(asFile(newer)), { message });
  assert.equal(writes, 0);
});

test('technique tags: the schemes on the device are rewritten once, by version 4 of the database', async () => {
  const why = 'The screens read the stored schemes as they are, without migrateScheme: a changed tag needs a database version (src/core/db.ts)';
  assert.equal(db.verno, 4, why);
  // Dexie's own fields, as 4.4.7 has them
  const upgrade = db._versions.find((v) => v._cfg.version === 4)?._cfg.contentUpgrade;
  assert.ok(upgrade, why);
  const run = async (value: unknown) => {
    const ref = { value: structuredClone(value) };
    await upgrade({ table: (name: string) => { assert.equal(name, 'schemes'); return { toCollection: () => ({ modify: async (fn: (x: unknown, ref: unknown) => void) => { fn(ref.value, ref); } }) }; } });
    return ref.value;
  };
  const after = await run(OLD);
  assert.deepEqual(tags(after), TAGS, why);
  assert.equal((after as ColourScheme).schemaVersion, 3);
  assert.equal(rest(after), rest(OLD), 'its dates too');
  const odd = { ...OLD, schemaVersion: 9 };
  assert.deepEqual(await run(odd), odd, 'a scheme that cannot be read stays as it is, and the database opens');
});

test('technique tags: a paint that is added gets the tag it is made for', () => {
  const suggest = (type: PaintType, first = false) => suggestTechnique({ type } as Paint, first);
  assert.equal(suggest('Shade'), 'Wash');
  assert.equal(suggest('Contrast'), 'Contrast');
  assert.equal(suggest('Instant'), 'Contrast');
  assert.deepEqual([suggest('Primer'), suggest('Spray'), suggest('Dry')], ['Undercoat', 'Undercoat', 'Drybrush']);
  assert.deepEqual([suggest('Layer', true), suggest('Layer')], ['Basecoat', 'Layer']);
});

test('technique tags: a recipe step is a Wash or a Recess Shade, and a slapchop has its drybrush and its Contrast paint', () => {
  for (const p of PRESETS) {
    let drybrushed = false;
    for (const z of p.zones) {
      for (const s of z.steps) {
        const where = `${p.id}, ${z.name}: ${s.techniques.join(' + ')}`;
        assert.ok(!(s.techniques.includes('Wash') && s.techniques.includes('Recess Shade')), where);
        if (s.techniques.includes('Slapchop')) assert.ok(s.techniques.includes('Contrast') && drybrushed, `${where}: a slapchop is Contrast paint over a light drybrush over a dark undercoat`);
        if (s.techniques.includes('Drybrush')) drybrushed = true;
      }
    }
  }
  const src = fileURLToPath(new URL('../src/', import.meta.url));
  const files = readdirSync(src, { recursive: true, withFileTypes: true }).filter((f) => f.isFile());
  for (const word of ['Wash / Recess Shade', 'Contrast / Slapchop']) {
    const found = files.flatMap((f) => { const path = `${f.parentPath.replaceAll('\\', '/').replace(/\/?$/, '/')}${f.name}`; return Array<string>(readFileSync(path, 'utf8').split(word).length - 1).fill(path.slice(path.lastIndexOf('/src/') + 1)); });
    assert.deepEqual(found, ['src/core/paint.ts'], `"${word}" is an old word: it stands in OLD_TECHNIQUES and nowhere else`);
  }
});

test('technique tags: a recipe keeps its own order of tags in a saved copy', () => {
  const p = PRESETS.find((x) => x.id === 'ulthwe-display-eavy-metal-recipe-sheet-ulthwe-darren-latham');
  assert.ok(p);
  const lists: string[][] = p.zones.flatMap((z) => z.steps.map((s) => s.techniques));
  assert.ok(lists.some((l) => l.includes('Wash')), 'a wash');
  assert.ok(lists.some((l) => l.includes('Recess Shade')), 'a recess shade');
  assert.ok(lists.some((l) => l.includes('Wash') && l.indexOf('Contrast') === l.indexOf('Wash') - 1), 'Contrast before Wash, against the order of the list');
  const copy = newScheme({ factionId: 'aeldari' }, p.name, p);
  assert.deepEqual(migrateScheme(structuredClone(copy)), copy);
});
