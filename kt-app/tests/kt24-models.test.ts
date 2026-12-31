// WP-145, Kill Team 2024: the numbers and weapon rows our own list puts right (kt24-models.json), and what a saved roster and a game do with them.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { readKt24Models, withRightKt24Models } from '../scripts/import/kt24-models.ts';
import type { ModelFix } from '../scripts/import/models.ts';
import { newMatch } from '../src/core/match.ts';
import { migrateMatch, migrateRoster } from '../src/core/migrations.ts';
import { kt24 } from '../src/rulesets/kt24/index.ts';
import type { DataPack, Kt24Operative, Kt24Team, MatchState, Roster } from '../src/core/types.ts';

const DATA = join(import.meta.dirname, '../../data');
const pack = JSON.parse(readFileSync(join(DATA, 'kt24-ktdash.json'), 'utf8')) as DataPack;
const team = (id: string, p = pack) => p.teams.find((t) => t.id === id) as Kt24Team;
const op = (id: string, p = pack) => p.teams.flatMap((t) => t.operatives as Kt24Operative[]).find((o) => o.id === id)!;

test('kt24 models: the numbers, as the four cards print them', () => {
  const wounds = (id: string) => op(`IMP-INQ-INB24-${id}`).stats.wounds;
  assert.deepEqual(['ARM', 'AXE', 'GRN', 'HC', 'SRV', 'VJ', 'GNR', 'END', 'CAT', 'GS'].map(wounds), [8, 8, 8, 8, 8, 8, 9, 11, 5, 5]);
  const arm = (id: string, name: string) => { const p = op(id).weapons.find((w) => w.name === name)!.profiles[0]; return `${p.atk} ${p.hit}+ ${p.dmg}/${p.crit} ${p.wr.join(', ')}`; };
  assert.equal(arm('IMP-INQ-INB24-VJ', 'Gheistskull Detonator'), '4 3+ 3/4 Blast 1", Lethal 4+, Limited 1, Silent, Stun, Detonate*');
  assert.equal(arm('IMP-INQ-AES24-GNR', 'Grenade Launcher'), '5 4+ 4/5 Piercing 1');
  assert.equal(arm('IMP-INQ-AES24-LSH', 'Shotpistol'), '4 4+ 3/3 Range 8"');
  // The Hit is one better than on the universal card, as Grenadier says
  assert.equal(arm('TYR-BBRO-SAP', 'Frag Grenade'), '4 3+ 2/4 Range 6", Blast 2", Saturate');
  assert.equal(arm('TYR-BBRO-SAP', 'Krak Grenade'), '4 3+ 4/5 Range 6", Piercing 1, Saturate');
});

/** The list the other way round. A word of a list is found by the word that stands there. */
const back = (fixes: ModelFix[]): ModelFix[] => fixes.map((f) => ({ ...f, at: f.from === f.at.split('/').at(-1) ? [...f.at.split('/').slice(0, -1), f.to].join('/') : f.at, from: f.to, to: f.from }));
const before = (): DataPack => withRightKt24Models(pack, back(readKt24Models()));

test('kt24 models: every row stands in the pack, an old pack is put right, and run.ts --texts kt24 does it', () => {
  assert.deepEqual(withRightKt24Models(pack), pack);
  assert.ok(readKt24Models().every((f) => f.what && f.seen && !/TO SEE/.test(f.seen)), 'nobody has seen a page yet');
  const old = before();
  assert.equal(op('IMP-INQ-INB24-ARM', old).stats.wounds, 7);
  assert.equal(op('TYR-BBRO-SAP', old).weapons.length, 2);
  assert.deepEqual(withRightKt24Models(old), pack);
  const dir = mkdtempSync(join(tmpdir(), 'kt24-models-'));
  try {
    const run = () => execFileSync(process.execPath, ['scripts/import/run.ts', '--texts', 'kt24', '--out', dir], { cwd: join(import.meta.dirname, '..'), encoding: 'utf8', stdio: 'pipe' });
    copyFileSync(join(DATA, 'index.json'), join(dir, 'index.json'));
    writeFileSync(join(dir, 'kt24-ktdash.json'), JSON.stringify(old));
    run();
    const made = JSON.parse(readFileSync(join(dir, 'kt24-ktdash.json'), 'utf8')) as DataPack;
    assert.deepEqual(made.teams, pack.teams);
    assert.ok(made.source.importedAt > pack.source.importedAt, 'devices only fetch a pack with a newer date');
    assert.match(run(), /nothing to put right/);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('kt24 models: an import that leaves empty fields fits too, any other value stops it, another pack stays', () => {
  const raw = before();
  for (const w of raw.teams.flatMap((t) => (t.operatives as Kt24Operative[]).flatMap((o) => o.weapons))) for (const p of w.profiles) p.name ??= undefined; // as ktdash24.ts makes it
  assert.deepEqual(withRightKt24Models(raw), pack);
  const row: ModelFix = { ...readKt24Models()[0], from: 6 };
  assert.throws(() => withRightKt24Models(before(), [row]), /kt24-models\.json: 1 do not fit[^]*7 is neither the old nor the right value/);
  assert.throws(() => withRightKt24Models(pack, [{ ...row, at: 'teams/IMP-INQ/operatives/IMP-INQ-GONE/stats/wounds' }]), /is not there/);
  assert.throws(() => withRightKt24Models(pack, [{ ...row, at: 'teams/IMP-INQ/id' }]), /never changed/);
  const other = { ...pack, id: 'kt24-ocr' };
  assert.equal(withRightKt24Models(other), other);
});

// ---------- What is saved ----------

const roster = (teamId: string, ops: [string, string[]][]): Roster => ({
  id: 'r', schemaVersion: 1, edition: 'kt24', packId: pack.id, teamId, name: 'Saved', operatives: ops.map(([typeId, weaponIds], i) => ({ uid: `o${i}`, typeId, weaponIds, equipmentIds: [] })),
  equipmentIds: [], settings: {}, createdAt: '2026-12-01T00:00:00.000Z', updatedAt: '2026-12-01T00:00:00.000Z',
}) as unknown as Roster;
const SAVED: [string, [string, string[]][]][] = [
  ['IMP-INQ', [['IMP-INQ-INB24-ARM', op('IMP-INQ-INB24-ARM').weapons.map((w) => w.id)], ['IMP-INQ-AES24-LSH', ['IMP-INQ-INQ-AES24-LSH-CS', 'IMP-INQ-INQ-AES24-LSH-RB']]]],
  ['TYR-BBRO', [['TYR-BBRO-SAP', ['TYR-BBRO-SAP-DC', 'TYR-BBRO-SAP-BAY']]]],
];

test('kt24 models: a saved roster stays as it is stored; a game started now has the new Wounds, one in progress keeps its own', () => {
  for (const [teamId, ops] of SAVED) {
    const r = roster(teamId, ops);
    const stored = JSON.stringify(r);
    assert.equal(JSON.stringify(migrateRoster(JSON.parse(stored) as Roster)), JSON.stringify(migrateRoster(r)));
    const [was, now] = [before(), pack].map((p) => kt24.matchOperatives(r, team(teamId, p), 0));
    assert.deepEqual(now.map((o) => o.weaponIds), ops.map(([, ids]) => ids), 'no weapon is added to what a player has saved');
    if (teamId === 'IMP-INQ') assert.deepEqual([was, now].map((x) => x.map((o) => o.maxWounds)), [[7, 8], [8, 8]]);
    assert.equal(JSON.stringify(r), stored);
    const game = { ...newMatch('kt24', 'Saved', ['A', 'B']), operatives: was } as MatchState;
    game.sides[0].startingOperatives = was.length;
    const opened = migrateMatch(JSON.parse(JSON.stringify({ ...game, meta: { cpTurn: 0 } })) as MatchState);
    assert.deepEqual(opened.operatives.map((o) => [o.wounds, o.maxWounds]), was.map((o) => [o.wounds, o.maxWounds]));
    const hurt = kt24.applyDamage(opened, was[0].uid, 1);
    assert.deepEqual([hurt, kt24.applyDamage(hurt, was[0].uid, -5)].map((m) => m.operatives[0].wounds), [was[0].maxWounds - 1, was[0].maxWounds], 'healing stops at the Wounds it began with');
  }
});

test('kt24 models: a new Leashmaster has the Shotpistol and a new Sapper his grenades, without a tick', () => {
  const taken = (teamId: string, id: string) => kt24.newRosterOperative(op(id), team(teamId)).weaponIds;
  assert.deepEqual(taken('IMP-INQ', 'IMP-INQ-AES24-LSH'), ['CS', 'SP', 'RB'].map((x) => `IMP-INQ-INQ-AES24-LSH-${x}`));
  assert.deepEqual(taken('TYR-BBRO', 'TYR-BBRO-SAP'), ['DC', 'BAY', 'FRAG', 'KRAK'].map((x) => `TYR-BBRO-SAP-${x}`));
});
