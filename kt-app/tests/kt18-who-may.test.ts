// Who can be a Leader, a specialist or a Commander in Kill Team 2018, as the datasheets have it (decision M139, WP-118 part c).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { isCommander, kt18, kt18Choices, kt18Offered } from '../src/rulesets/kt18/index.ts';
import type { DataPack, Kt18Operative, Kt18Team, Roster } from '../src/core/types.ts';

const pack = JSON.parse(readFileSync(new URL('../../data/kt18-battlescribe.json', import.meta.url), 'utf8')) as DataPack;
const teams = pack.teams as Kt18Team[];
const op = (team: string, name: string): Kt18Operative => {
  const o = teams.find((t) => t.id === team)?.operatives.find((x) => x.name === name);
  assert.ok(o, `${team}: ${name}`);
  return o;
};
const issues = (team: string, took: [string, string?][], pointsLimit = 200) => {
  const operatives = took.map(([name, specialism], i) => ({ uid: String(i), typeId: op(team, name).id, weaponIds: [], equipmentIds: [], ...(specialism && { specialism }) }));
  return kt18.validate({ operatives, settings: { pointsLimit } } as unknown as Roster, teams.find((t) => t.id === team)!).map((i) => `${i.level}: ${i.message}`);
};

test('KT18: a roster offers each model what its datasheet does', () => {
  assert.deepEqual(kt18Choices(op('orks', 'Ork Boy')), ['Combat', 'Demolitions', 'Veteran']);
  assert.equal(kt18Choices(op('orks', 'Boss Nob (Boyz)'))[0], 'Leader');
  assert.deepEqual(kt18Choices(op('orks', 'Ammo Runt')), []);
  assert.deepEqual(kt18Choices(op('orks', 'Gretchin')), ['Leader', 'Scout']);
  assert.deepEqual(kt18Choices(op('orks', 'Gitzog Wurldkilla')), []);
  assert.deepEqual(kt18Choices(op('astra-militarum', 'Janus Draik')), ['Logistics']);
  assert.ok(kt18Choices(op('asuryani', 'Ranger')).includes('Scout') && !kt18Choices(op('asuryani', 'Ranger')).includes('Combat'));
  assert.deepEqual([kt18Choices(op('thousand-sons', 'Tzaangor')).includes('Demolitions'), kt18Choices(op('thousand-sons', 'Twistbray'))], [false, ['Leader', 'Combat', 'Veteran', 'Medic', 'Zealot']]);
  const { isLeader: _, specialisms: __, ...bare } = op('orks', 'Ork Boy');
  assert.equal(kt18Choices(bare as Kt18Operative).length, 10, 'a card of an older pack or a hand-made one is offered all, as before');
});

test('KT18: 136 models are Commanders, and none of them is offered Leader', () => {
  const all = teams.flatMap((t) => t.operatives).filter(isCommander);
  assert.equal(all.length, 136);
  assert.ok(all.every((o) => o.keywords.includes('COMMANDER') && !kt18Choices(o).includes('Leader')));
});

test('KT18: a saved roster with a Leader or a specialism its model cannot have opens with a warning, never an error', () => {
  assert.deepEqual(issues('orks', [['Ork Boy', 'Leader'], ['Ammo Runt', 'Medic']]), ["warn: Ork Boy can't normally be the Leader.", "warn: Ammo Runt can't normally take Medic."]);
});

test('KT18: a model with Specialist Retainer takes none of the four specialist places', () => {
  const four: [string, string?][] = [['Sergeant', 'Leader'], ['Guardsman', 'Comms'], ['Guardsman', 'Medic'], ['Guardsman', 'Scout']];
  assert.deepEqual(issues('astra-militarum', [...four, ['Rein', 'Sniper']]), []);
  const count = (took: [string, string?][]) => kt18.costs({ operatives: took.map(([name, specialism], i) => ({ uid: String(i), typeId: op('astra-militarum', name).id, weaponIds: [], equipmentIds: [], specialism })), settings: {} } as unknown as Roster, teams.find((t) => t.id === 'astra-militarum')!).find((c) => c.key === 'specialists')!.value;
  assert.deepEqual([count([...four, ['Rein', 'Sniper']]), count([...four, ['Guardsman', 'Sniper']])], [4, 5], 'the count above the roster');
  assert.deepEqual(issues('astra-militarum', [...four, ['Guardsman', 'Sniper']]), ['error: At most a Leader and three other specialists.']);
});

test('KT18: a Commander counts for "each specialism once"', () => {
  assert.ok(issues('elucidian-starstriders', [['Elucia Vhane', 'Combat'], ['Knosso Prond', 'Combat']]).includes('error: Combat is taken 2 times; each specialism once.'));
});

test('KT18: a model with Specialist Retainer counts for "each specialism once"', () => {
  assert.ok(issues('astra-militarum', [['Rein', 'Sniper'], ['Guardsman', 'Sniper']]).includes('error: Sniper is taken 2 times; each specialism once.'));
});

test('KT18: the Specialism box also shows what a saved roster holds and the datasheet does not have, so that it can be taken away', () => {
  assert.deepEqual(kt18Offered(op('orks', 'Ammo Runt')), [{ value: '', label: 'None' }]);
  assert.deepEqual(kt18Offered(op('orks', 'Ammo Runt'), 'Medic'), [{ value: '', label: 'None' }, { value: 'Medic', label: 'Medic (not on its datasheet)' }]);
  assert.deepEqual(kt18Offered(op('orks', 'Ork Boy'), 'Veteran').map((o) => o.label), ['None', 'Combat', 'Demolitions', 'Veteran']);
});

test('KT18: "Fill my team" gives the three retainers of the Starstriders their specialisms, beside a Leader and three others', () => {
  const team = teams.find((t) => t.id === 'elucidian-starstriders')!;
  for (const [limit, models, points] of [[100, 9, 100], [200, 10, 145]]) {
    const roster = { operatives: [], settings: { pointsLimit: limit } } as unknown as Roster;
    roster.operatives = kt18.fillTeam!(roster, team);
    assert.equal(roster.operatives.length, models);
    assert.deepEqual(roster.operatives.flatMap((o) => o.specialism ?? []).sort(), ['Combat', 'Comms', 'Demolitions', 'Heavy', 'Leader', 'Medic', 'Scout']);
    assert.equal(kt18.costs(roster, team)[0].value, points);
    assert.deepEqual(kt18.validate(roster, team).filter((i) => i.level === 'error'), []);
  }
});

test('KT18: two Commanders count for "each specialism once" too', () => {
  assert.ok(issues('drukhari', [['Archon', 'Ferocity'], ['Succubus', 'Ferocity']]).includes('error: Ferocity is taken 2 times; each specialism once.'));
});
