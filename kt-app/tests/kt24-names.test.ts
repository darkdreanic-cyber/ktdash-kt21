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
import { notReady } from '../src/rulesets/loadout.ts';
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
  assert.deepEqual(fixes.map((f) => [f.id, f.to]), [['VOT-HKY-THEYN', 'Yaegir Theyn'], ['VOT-HKY-RFL', 'Yaegir Riflekyn'], ['TAU-XV26-MV75', 'MV75 Marker Drone'], ['VOT-HKY', 'Ironbraek']]);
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
  assert.ok(pack.source.importedAt > '2026-12-27T07:29:33.357Z', 'syncBundledPacks only takes a pack that is newer than the stored one');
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
    const fixes = readNameFixes().filter((f) => !f.in);
    put('ktdash-v4-public/prisma/seed-data.json', {
      factions: [{ factionId: 'VOT', factionName: 'Leagues' }],
      killteams: [{ killteamId: 'VOT-HKY', factionId: 'VOT', killteamName: 'Hernkyn Yaegirs', composition: 'from the following list:\n- Gunner\n- Ironbreak\n- Riflekyn', archetypes: 'Recon' }],
      optypes: fixes.map((f) => ({ opTypeId: f.id, killteamId: 'VOT-HKY', opTypeName: f.from, MOVE: '5"', APL: 2, SAVE: '4+', WOUNDS: 8, keywords: 'HERNKYN YAEGIR', basesize: 28 })),
      weapons: [], weaponprofiles: [], abilities: [], options: [], equipments: [], ploys: [], weaponrules: [],
    });
    put('killteamjson/kt24_v4.json', [{ equipments: [] }]);
    execFileSync(process.execPath, ['scripts/import/run.ts', '--ktdash24', dir, '--no-texts', '--out', join(dir, 'out')], { cwd: join(import.meta.dirname, '..'), stdio: 'pipe' });
    const made = JSON.parse(readFileSync(join(dir, 'out', 'kt24-ktdash.json'), 'utf8')) as DataPack;
    assert.deepEqual(made.teams[0].operatives.map((o) => o.name), fixes.map((f) => f.to));
    assert.match(made.teams[0].composition ?? '', /Gunner\n\W*Ironbraek\n\W*Riflekyn/);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('kt24 names: the Hernkyn Yaegirs\' list of operatives says Ironbraek, as the card and the printed list do', () => {
  const listed = (team('VOT-HKY').composition ?? '').split('\n').map((l) => /^\s+•\s*(\w+)$/.exec(l)?.[1]).filter(Boolean);
  assert.deepEqual(listed, ['Bladekyn', 'Bombast', 'Gunner', 'Ironbraek', 'Riflekyn', 'Tracker']);
  assert.deepEqual(source.match(/\biron ?-?br[a-z]*/gi)?.map((w) => w.toLowerCase()).filter((w) => w !== 'ironbraek'), []);
});

test('kt24 names: an import puts a word of a kill team\'s list right, and stops at a list nobody has looked at', () => {
  const said = (from: string, to: string) => {
    const p = structuredClone(pack);
    const t = p.teams.find((x) => x.id === 'VOT-HKY') as Kt24Team;
    t.composition = (t.composition ?? '').replace(from, () => to);
    return p;
  };
  const old = said('Ironbraek', 'Ironbreak');
  assert.notDeepEqual(old, pack);
  assert.deepEqual(withRightNames(old), pack, 'one word is put right and nothing else is touched');
  for (const odd of [said('Ironbraek', 'Ironbrake'), said('Ironbraek', 'Ironbraek or Ironbreak'), said('Ironbraek', 'Ironbreakers')]) {
    assert.throws(() => withRightNames(odd), /VOT-HKY says neither "Ironbreak" nor "Ironbraek" exactly once/);
  }
});

test('kt24 names: two Yaegir Ironbraek in a roster are warned about, one is not', () => {
  const t = team('VOT-HKY');
  const roster = (ids: string[]) => ({ edition: 'kt24', operatives: ids.map((id) => kt24.newRosterOperative(t.operatives.find((o) => o.id === `VOT-HKY-${id}`)!, t)), equipmentIds: [], settings: {} }) as unknown as Roster;
  const ready = ['THEYN', 'BLD', 'BOMB', 'GNR', 'IRN', 'RFL', 'TRK', 'WAR', 'WAR', 'WAR'];
  assert.deepEqual(kt24.validate(roster(ready), t), []);
  const two = roster(ready.with(-1, 'IRN'));
  assert.deepEqual(kt24.validate(two, t), [{ level: 'warn', code: 'max', message: 'Yaegir Ironbraek: 2 taken, max 1.' }]);
  assert.deepEqual(notReady(two, t), ['Yaegir Ironbraek: 2 taken, max 1.']);
  assert.equal(kt24.matchOperatives(two, t, 0).length, 10, 'a warning only: the game starts with all ten');
  assert.deepEqual(t.operatives.map((o) => kt24.typeLimit?.(o, t)), [1, 1, 1, 1, 1, 1, 1, undefined], 'the Warrior alone has no limit');
});

test('kt24 names: the marker drone of the XV26 Stealth Battlesuits is the MV75 everywhere, and its team list is read for it', () => {
  const t = team('TAU-XV26');
  const drones = t.operatives.filter((o) => /Drone$/.test(o.name));
  assert.deepEqual(drones.map((o) => [o.id, o.name]), [['TAU-XV26-MV15', 'MV15 Gun Drone'], ['TAU-XV26-MV75', 'MV75 Marker Drone']]);
  assert.doesNotMatch(source, /MV76/);
  assert.ok(drones[1].keywords.includes('MV75 MARKER') && t.composition?.includes('1 XV26 STEALTH BATTLESUIT MV75 MARKER DRONE'));
  assert.deepEqual(drones.map((o) => kt24.typeLimit?.(o, t)), [1, 1], 'the list has one of each');
  const roster = (n: number) => ({ edition: 'kt24', operatives: Array.from({ length: n }, () => kt24.newRosterOperative(drones[1], t)), equipmentIds: [], settings: {} }) as unknown as Roster;
  const said = (n: number) => kt24.validate(roster(n), t).filter((i) => i.code === 'max').map((i) => [i.level, i.message]);
  assert.deepEqual([said(1), said(2)], [[], [['warn', 'MV75 Marker Drone: 2 taken, max 1.']]]);
});
