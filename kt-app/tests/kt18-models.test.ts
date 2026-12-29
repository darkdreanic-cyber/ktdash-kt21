// The models of Kill Team 2018 against their datasheets (decision M139): every row of kt18-models.json stands in the pack, an import
// keeps it, and a saved roster opens with every choice it had.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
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

test('KT18 models: every way of writing the pack puts them right, a full import too', () => {
  // A full import writes its pack with the same step as --cards; the catalogues themselves are not in the repository
  const old = structuredClone(pack);
  for (const t of old.teams as Kt18Team[]) for (const o of t.operatives) if (o.name === 'Bladeguard Veteran') o.cost = 24;
  const dir = mkdtempSync(join(tmpdir(), 'kt18-models-'));
  try {
    const file = join(dir, 'kt18-battlescribe.json');
    writeFileSync(file, JSON.stringify(old));
    const run = spawnSync(process.execPath, [join(import.meta.dirname, '../scripts/import/run.ts'), '--cards', '--no-images', '--out', dir], { encoding: 'utf8' });
    assert.equal(run.status, 0, run.stderr);
    assert.deepEqual((JSON.parse(readFileSync(file, 'utf8')) as DataPack).teams, pack.teams);
  } finally {
    rmSync(dir, { recursive: true });
  }
  const source = readFileSync(new URL('../scripts/import/run.ts', import.meta.url), 'utf8');
  assert.match(source, /if \(kt18\) \{\s+const pack = [^\n]+\n\s+savePack\(pack\);/);
  assert.match(source, /function savePack\(p: DataPack\) \{\s+const pack = finished\(p\);/);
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

test('KT18 models, Psychic Hood: every Librarian has it once, in the same words', () => {
  const librarians = (pack.teams as Kt18Team[]).flatMap((t) => t.operatives.filter((o) => /Librarian/.test(o.name) || o.name === 'Torrvald Orksbane').map((o) => `${t.id}: ${o.name}`));
  assert.deepEqual(librarians.sort(), [
    'adeptus-astartes: Librarian in Phobos Armour', 'adeptus-astartes: Librarian in Terminator Armour', 'adeptus-astartes: Primaris Librarian', 'adeptus-astartes: Torrvald Orksbane',
    'deathwatch: Librarian in Phobos Armour', 'deathwatch: Librarian in Terminator Armour', 'deathwatch: Primaris Librarian', 'grey-knights: Librarian',
  ]);
  const text = model('grey-knights', 'Librarian').op.abilities.find((a) => a.name === 'Psychic Hood')!.text;
  for (const l of librarians) {
    const [team, name] = l.split(': ');
    assert.deepEqual(model(team, name).op.abilities.filter((a) => a.name === 'Psychic Hood').map((a) => a.text), [text], l);
  }
});

test('KT18 models, Grav-chute: whoever has the keyword from the start has the rule on the card, once', () => {
  const chutes = (pack.teams as Kt18Team[]).flatMap((t) => t.operatives.filter((o) => o.keywords.includes('GRAV-CHUTE')).map((o) => `${t.id}: ${o.name}`));
  assert.deepEqual(chutes.sort(), [
    'adeptus-astartes: Lieutenant in Phobos Armour', 'adeptus-astartes: Suppressor', 'adeptus-astartes: Suppressor Sergeant',
    'deathwatch: Lieutenant in Phobos Armour', 'deathwatch: Suppressor', 'deathwatch: Suppressor Sergeant',
  ]);
  for (const c of chutes) {
    const [team, name] = c.split(': ');
    const { op } = model(team, name);
    const texts = op.abilities.filter((a) => a.name === 'Grav-chute').map((a) => a.text);
    assert.equal(texts.length, 1, c);
    // no falling damage, not onto another model, where it lands instead, and how near an enemy that may be
    assert.match(texts[0], /never suffers falling damage, and never falls on another model\..* as close as possible to .* landed\..* within 1" of an enemy model\.$/, c);
    assert.deepEqual(op.equipmentIds, [], `${c}: nothing to tick`);
  }
});

test('KT18 models, always carried: a new model and a saved one, with or without the old tick, cost the same', () => {
  const { team, op } = model('adeptus-astartes', 'Bladeguard Veteran');
  const guns = op.weapons.filter((w) => w.isDefault).map((w) => w.id);
  const shield = team.equipment.find((e) => e.name === 'Storm shield')!.id;
  assert.ok(!op.equipmentIds!.includes(shield) && names('adeptus-astartes', 'Bladeguard Veteran').includes('Storm shield'));
  assert.deepEqual([kt18ModelCost(team, roster(op.id, guns, [])), kt18ModelCost(team, roster(op.id, guns, [shield]))], [29, 29]);
});
