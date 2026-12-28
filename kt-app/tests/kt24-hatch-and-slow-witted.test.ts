// WP-123 (decision M239, point 4), Kill Team 2024: "excluding Breach and Operate Hatch" in nine kill teams, and the Traitor Ogryn's Slow-witted.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { readOwnRules, withOwnRules, type OwnRule } from '../scripts/import/kt24-rules.ts';
import { load } from './fixtures/browser.ts';
import { kt24 } from '../src/rulesets/kt24/index.ts';
import type { AnyKillTeam, AnyOperative, DataPack, Kt24Team, Roster } from '../src/core/types.ts';

const { applyOverrides } = await load<{ applyOverrides: (team: AnyKillTeam, packId: string, overrides: object[]) => AnyKillTeam }>('data/packs.ts');
const DATA = join(import.meta.dirname, '../../data');
const pack = JSON.parse(readFileSync(join(DATA, 'kt24-ktdash.json'), 'utf8')) as DataPack;
const SHORT = '(excluding Operate Hatch)';
const LONG = '(excluding Breach and Operate Hatch)';
const OGRYN = 'CHAOS-BLD-OGR';
const SLOW = 'CHAOS-BLD-OGR-A-SW';

/** Places of a team that hold the words, by the name of the rule. */
function holding(words: string): Record<string, number> {
  const n: Record<string, number> = {};
  const walk = (x: unknown, team: string, name: string): void => {
    if (typeof x === 'string') { if (x.includes(words)) n[`${team}: ${name}`] = (n[`${team}: ${name}`] ?? 0) + 1; return; }
    if (!x || typeof x !== 'object') return;
    const own = (x as { name?: unknown }).name;
    for (const y of Object.values(x)) walk(y, team, typeof own === 'string' ? own : name);
  };
  for (const t of pack.teams) walk(t, t.id, t.name);
  return n;
}
const ogryn = (p: DataPack) => p.teams.flatMap((t) => t.operatives as AnyOperative[]).find((o) => o.id === OGRYN)!;

test('KT24 Operate Hatch: every text says "excluding Breach and Operate Hatch" that says so on the card', () => {
  assert.deepEqual(holding(LONG), {
    'CHAOS-BLD: Slow-witted': 1,
    'CHAOS-CULT: Accursed Mutant': 1, 'CHAOS-CULT: Accursed Torment': 1,
    'CHAOS-FELL: Frenzy': 12, 'CHAOS-FELL: Berserker': 1,
    'CHAOS-GPI: Nightmare Hulk': 5,
    'CHAOS-LEG: Unleash Daemon': 1,
    'IMP-AES: Execution Order': 1,
    'IMP-HC: Scrap Code Overload': 1,
    'IMP-INQ: Intimidating Presence': 1,
    'IMP-RAT: Slow-Witted': 2,
    'TAU-VESP: Communion': 8,
  });
});

test('KT24 Operate Hatch: only the Ambull mission has the short words, as its own page does', () => {
  assert.deepEqual(holding(SHORT), { 'SPEC-AMB: Ambull Mission Pack': 1 });
});

test('KT24 Slow-witted: the Traitor Ogryn has it, behind his own rules and before the faction rule', () => {
  assert.deepEqual(ogryn(pack).abilities.map((a) => a.name), ['Avalanche of Muscle', 'Brute', 'Chem Enhanced', 'Slow-witted', 'Blooded']);
  assert.deepEqual(ogryn(pack).abilities[3], {
    id: SLOW, name: 'Slow-witted', kind: 'ability',
    text: 'You must spend 1 additional AP for this operative to perform the Pick Up Marker and mission actions (excluding Breach and Operate Hatch).',
  });
});

/** The pack as it comes from the source: without the rule. */
function without(): DataPack {
  const p = structuredClone(pack);
  ogryn(p).abilities = ogryn(p).abilities.filter((a) => a.id !== SLOW);
  return p;
}

test('KT24 Slow-witted: run.ts --texts kt24 puts it into a pack that lacks it, with a newer date, and finds nothing the second time', () => {
  const dir = mkdtempSync(join(tmpdir(), 'rules-'));
  try {
    const run = () => execFileSync(process.execPath, ['scripts/import/run.ts', '--texts', 'kt24', '--out', dir], { cwd: join(import.meta.dirname, '..'), encoding: 'utf8', stdio: 'pipe' });
    copyFileSync(join(DATA, 'index.json'), join(dir, 'index.json'));
    writeFileSync(join(dir, 'kt24-ktdash.json'), JSON.stringify(without()));
    run();
    const made = JSON.parse(readFileSync(join(dir, 'kt24-ktdash.json'), 'utf8')) as DataPack;
    assert.deepEqual({ ...made, source: { ...made.source, importedAt: '' } }, { ...pack, source: { ...pack.source, importedAt: '' } });
    assert.ok(made.source.importedAt > pack.source.importedAt, 'devices only fetch a pack with a newer date');
    assert.match(run(), /nothing to put right/);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('KT24 Slow-witted: an import puts it in, a second run changes nothing, another pack stays', () => {
  const source = without();
  assert.deepEqual(withOwnRules(source), pack);
  assert.equal(ogryn(source).abilities.length, 4, 'the pack it is given stays as it is');
  assert.equal(JSON.stringify(withOwnRules(pack)), JSON.stringify(pack));
  const other = { ...pack, id: 'kt24-ocr' };
  assert.equal(withOwnRules(other), other);
  for (const r of readOwnRules()) assert.ok(r.seen && !/TO SEE/.test(r.seen), `${r.name}: nobody has seen its page yet`);
});

test('KT24 Slow-witted: no operative, no place and a rule of that name in the source stop the import', () => {
  const [row] = readOwnRules();
  const bad = (x: Partial<OwnRule>) => () => withOwnRules(pack, [{ ...row, ...x }]);
  assert.throws(bad({ operative: 'CHAOS-BLD-GONE' }), /Slow-witted has no operative in kt24-ktdash/);
  assert.throws(bad({ after: 'CHAOS-BLD-OGR-A-GONE' }), /Slow-witted has no place in kt24-ktdash/);
  const his = structuredClone(pack);
  Object.assign(ogryn(his).abilities[3], { id: 'CHAOS-BLD-OGR-A-HIS', name: 'Slow-Witted' });
  assert.throws(() => withOwnRules(his), /has "Slow-Witted" already, as CHAOS-BLD-OGR-A-HIS/);
});

test('KT24 Slow-witted: a saved roster and a new game keep all they had, an edited datacard keeps its own rules', () => {
  const team = pack.teams.find((t) => t.id === 'CHAOS-BLD') as Kt24Team;
  const old = structuredClone(team);
  const card = old.operatives.find((o) => o.id === OGRYN)!;
  card.abilities = card.abilities.filter((a) => a.id !== SLOW);
  const roster = { edition: 'kt24', operatives: [{ uid: 'a', typeId: OGRYN, weaponIds: ['CHAOS-BLD-OGR-PMAMC'], equipmentIds: [] }], equipmentIds: [], settings: {} } as unknown as Roster;
  const stored = JSON.stringify(roster);
  const strip = (t: Kt24Team) => kt24.matchOperatives(roster, t, 0).map((o) => ({ ...o, uid: '' }));
  assert.deepEqual(strip(team), strip(old));
  assert.deepEqual(kt24.validate(roster, team), kt24.validate(roster, old));
  assert.equal(JSON.stringify(roster), stored);
  const edit = { id: `${pack.id}/CHAOS-BLD/${OGRYN}`, packId: pack.id, teamId: 'CHAOS-BLD', operative: card, updatedAt: '' };
  const shown = (applyOverrides(team, pack.id, [edit]).operatives as AnyOperative[]).find((o) => o.id === OGRYN)!;
  assert.deepEqual(shown.abilities.map((a) => a.id), card.abilities.map((a) => a.id), 'the edit is a whole card of the player\'s own; Revert brings the new rule');
});

test('KT24 Frenzy: normal damage from two or more attack dice incapacitates too', () => {
  assert.deepEqual(holding('is shooting it and Normal Dmg from two or more attack dice is inflicted on it.'), { 'CHAOS-FELL: Frenzy': 12 });
});
