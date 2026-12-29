// The models of Kill Team 2018 against their datasheets (decision M139): every row of kt18-models.json stands in the pack, an import
// keeps it, and a saved roster opens with every choice it had.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { readModelFixes, withRightModels, type ModelFix } from '../scripts/import/kt18-models.ts';
import { invulnerableSave } from '../src/rulesets/kt18/combat.ts';
import { kt18, kt18ModelCost } from '../src/rulesets/kt18/index.ts';
import type { DataPack, Kt18Operative, Kt18Team, Roster } from '../src/core/types.ts';

const pack = JSON.parse(readFileSync(new URL('../../data/kt18-battlescribe.json', import.meta.url), 'utf8')) as DataPack;
const model = (team: string, name: string): { team: Kt18Team; op: Kt18Operative } => {
  const t = pack.teams.find((x) => x.id === team) as Kt18Team;
  const op = t?.operatives.find((o) => o.name === name);
  assert.ok(op, `${team}: ${name}`);
  return { team: t, op };
};
const names = (team: string, name: string) => model(team, name).op.abilities.map((a) => a.name);
const roster = (typeId: string, weaponIds: string[], equipmentIds: string[]) => ({ uid: 'x', typeId, weaponIds, equipmentIds });

test('KT18 models: every row stands in the pack, and an import finds nothing more to do', () => {
  assert.deepEqual(withRightModels(pack), pack);
  assert.ok(readModelFixes().every((f) => f.seen && f.what && !/\/id$/.test(f.at)));
});

test('KT18 models: a row that fits neither the old nor the right value stops the import, and no row changes an id', () => {
  const archon = model('drukhari', 'Archon').op;
  const row = (r: Partial<ModelFix>): ModelFix[] => [{ at: `teams/drukhari/operatives/${archon.id}/name`, what: 'Archon', from: 'x', to: 'y', seen: 'p', ...r }];
  assert.throws(() => withRightModels(pack, row({})), /neither the old nor the right value/);
  assert.throws(() => withRightModels(pack, row({ at: 'teams/drukhari/operatives/nobody/name' })), /is not there/);
  assert.throws(() => withRightModels(pack, row({ at: `teams/drukhari/operatives/${archon.id}/id` })), /never changed/);
  const other = { ...pack, id: 'mine' };
  assert.equal(withRightModels(other), other);
});

test('KT18 models, saves: the number of the calculator is the one the rule gives, with its conditions', () => {
  for (const t of pack.teams as Kt18Team[]) for (const o of t.operatives) assert.equal(o.stats.inv, invulnerableSave(o.abilities.map((a) => a.text))?.save, `${t.name}, ${o.name}`);
  const inv = (team: string, name: string) => model(team, name).op.stats.inv;
  assert.deepEqual([inv('astra-militarum', 'Lord Commissar'), inv('astra-militarum', 'Commissar'), inv('astra-militarum', 'Feodor Lasko')], [5, undefined, 5]);
  assert.deepEqual([inv('asuryani', 'Farseer'), inv('servants-of-the-abyss', 'Negavolt Cultist'), inv('grey-knights', 'Paladin')], [4, 5, 5]);
  assert.deepEqual([inv('asuryani', 'Wraithblade'), inv('necrons', 'Lychguard')], [undefined, undefined], 'only with the shield');
  const archon = model('drukhari', 'Archon').op;
  assert.deepEqual(invulnerableSave(archon.abilities.map((a) => a.text)), { save: 2, fightOnly: false, once: true });
});

test('KT18 models, always carried: a new model and a saved one, with or without the old tick, cost the same', () => {
  const { team, op } = model('adeptus-astartes', 'Bladeguard Veteran');
  const guns = op.weapons.filter((w) => w.isDefault).map((w) => w.id);
  const shield = team.equipment.find((e) => e.name === 'Storm shield')!.id;
  assert.ok(!op.equipmentIds!.includes(shield) && names('adeptus-astartes', 'Bladeguard Veteran').includes('Storm shield'));
  assert.deepEqual([kt18ModelCost(team, roster(op.id, guns, [])), kt18ModelCost(team, roster(op.id, guns, [shield]))], [29, 29]);
});
