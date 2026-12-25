// Operative names of the Kill Team 2024 pack against the printed cards (decision M87), and that a corrected pack reaches a phone
// that already has the older one.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { readNameFixes, withRightNames } from '../scripts/import/kt24-names.ts';
import { kt24 } from '../src/rulesets/kt24/index.ts';
import type { DataPack, Kt24Team, PackIndexEntry, Roster } from '../src/core/types.ts';

const read = (p: string) => readFileSync(new URL(`../../data/${p}`, import.meta.url), 'utf8');
const source = read('kt24-ktdash.json');
const pack = JSON.parse(source) as DataPack;
const team = (id: string) => pack.teams.find((t) => t.id === id) as Kt24Team;

test('kt24 names: the eight Hernkyn Yaegir cards and the Fellgor Toxhorn are called what their cards print', () => {
  assert.deepEqual(team('VOT-HKY').operatives.map((o) => [o.id, o.name]), [
    ['VOT-HKY-THEYN', 'Yaegir Theyn'], ['VOT-HKY-BLD', 'Yaegir Bladekyn'], ['VOT-HKY-BOMB', 'Yaegir Bombast'], ['VOT-HKY-GNR', 'Yaegir Gunner'],
    ['VOT-HKY-IRN', 'Yaegir Ironbraek'], ['VOT-HKY-RFL', 'Yaegir Riflekyn'], ['VOT-HKY-TRK', 'Yaegir Tracker'], ['VOT-HKY-WAR', 'Yaegir Warrior'],
  ]);
  assert.equal(team('CHAOS-FELL').operatives.find((o) => o.id === 'CHAOS-FELL-TOX')?.name, 'Fellgor Toxhorn');
  // Every word that begins like Yaegir, in any text of the pack: none may be spelt another way
  const words = source.replaceAll('\\n', ' ').match(/\by[aeio]{1,3}[a-z]?g[a-z]{0,3}r[a-z]*/gi) ?? [];
  assert.ok(words.length > 60, `only ${words.length} words looked at`);
  assert.deepEqual([...new Set(words.map((w) => w.toLowerCase()))].filter((w) => !/^yaegirs?$/.test(w)), []);
});

test('kt24 names: an import puts the names right, and stops at a name nobody has looked at', () => {
  const fixes = readNameFixes();
  assert.deepEqual(fixes.map((f) => [f.id, f.to]), [['VOT-HKY-THEYN', 'Yaegir Theyn'], ['VOT-HKY-RFL', 'Yaegir Riflekyn']]);
  const called = (name: (f: { from: string; to: string }) => string) => {
    const p = structuredClone(pack);
    for (const f of fixes) for (const t of p.teams) for (const o of t.operatives) if (o.id === f.id) o.name = name(f);
    return p;
  };
  assert.notDeepEqual(called((f) => f.from), pack);
  assert.deepEqual(withRightNames(called((f) => f.from)), pack, 'the old names are put right and nothing else is touched');
  assert.deepEqual(withRightNames(pack), pack);
  assert.throws(() => withRightNames(called(() => 'Yaegir Chief')), /VOT-HKY-THEYN is called "Yaegir Chief"/);
  assert.throws(() => withRightNames({ ...pack, teams: [] }), /no operative VOT-HKY-THEYN/);
});

test('kt24 names: a phone that has the older pack fetches this one', () => {
  const entry = (JSON.parse(read('index.json')) as PackIndexEntry[]).find((e) => e.id === 'kt24-ktdash');
  assert.equal(entry?.importedAt, pack.source.importedAt, 'data/index.json and the pack say the same date');
  assert.ok(pack.source.importedAt > '2026-12-22T04:40:33.364Z', 'syncBundledPacks only takes a pack that is newer than the stored one');
});

test('kt24 names: a saved operative without a name of its own shows the right one; its own name stays', () => {
  const op = { typeId: 'VOT-HKY-THEYN', weaponIds: [], equipmentIds: [] };
  const roster = { operatives: [{ ...op, uid: 'a' }, { ...op, uid: 'b', name: 'Yeagir Theyn' }], equipmentIds: [], settings: {} } as unknown as Roster;
  assert.deepEqual(kt24.matchOperatives(roster, team('VOT-HKY'), 0).map((o) => o.name), ['Yaegir Theyn', 'Yeagir Theyn']);
});

test('kt24 names: a fresh import (run.ts --ktdash24) gives the right names from a file that has the old ones', () => {
  const dir = mkdtempSync(join(tmpdir(), 'kt24-names-'));
  try {
    const put = (path: string, body: unknown) => {
      mkdirSync(dirname(join(dir, path)), { recursive: true });
      writeFileSync(join(dir, path), JSON.stringify(body));
    };
    const fixes = readNameFixes();
    put('ktdash-v4-public/prisma/seed-data.json', {
      factions: [{ factionId: 'VOT', factionName: 'Leagues' }],
      killteams: [{ killteamId: 'VOT-HKY', factionId: 'VOT', killteamName: 'Hernkyn Yaegirs', composition: '', archetypes: 'Recon' }],
      optypes: fixes.map((f) => ({ opTypeId: f.id, killteamId: 'VOT-HKY', opTypeName: f.from, MOVE: '5"', APL: 2, SAVE: '4+', WOUNDS: 8, keywords: 'HERNKYN YAEGIR', basesize: 28 })),
      weapons: [], weaponprofiles: [], abilities: [], options: [], equipments: [], ploys: [], weaponrules: [],
    });
    put('killteamjson/kt24_v4.json', [{ equipments: [] }]);
    execFileSync(process.execPath, ['scripts/import/run.ts', '--ktdash24', dir, '--out', join(dir, 'out')], { cwd: join(import.meta.dirname, '..'), stdio: 'pipe' });
    const made = JSON.parse(readFileSync(join(dir, 'out', 'kt24-ktdash.json'), 'utf8')) as DataPack;
    assert.deepEqual(made.teams[0].operatives.map((o) => o.name), fixes.map((f) => f.to));
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
