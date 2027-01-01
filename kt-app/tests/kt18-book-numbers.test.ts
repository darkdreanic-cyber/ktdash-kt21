// Values, names and limits of Kill Team 2018 typed from the printed pages after the whole-book check (decision M386), and what a saved
// roster, a game, an edited card, "Fill my team" and the dice calculator make of them. Weapons share ids between models and kill teams,
// so each test also names who keeps his old value.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { kt18, kt18Points } from '../src/rulesets/kt18/index.ts';
import { invulnerableSave, kt18Attacker } from '../src/rulesets/kt18/combat.ts';
import { notReady, takeable } from '../src/rulesets/loadout.ts';
import { migrateRoster } from '../src/core/migrations.ts';
import { load } from './fixtures/browser.ts';
import type { AnyKillTeam, DataPack, Kt18Operative, Kt18Team, Kt18WeaponProfile, Roster } from '../src/core/types.ts';

const { applyOverrides, overrideId } = await load<{ applyOverrides: (team: AnyKillTeam, packId: string, overrides: unknown[]) => AnyKillTeam; overrideId: (packId: string, teamId: string, opId: string) => string }>('data/packs.ts');

const pack = JSON.parse(readFileSync(new URL('../../data/kt18-battlescribe.json', import.meta.url), 'utf8')) as DataPack;
const teams = pack.teams as Kt18Team[];
const team = (id: string): Kt18Team => teams.find((t) => t.id === id)!;
const model = (t: string, name: string): Kt18Operative => {
  const op = team(t).operatives.find((o) => o.name === name);
  assert.ok(op, `${t}: ${name}`);
  return op;
};
const line = (p: Kt18WeaponProfile) => [p.range, p.type, p.S, p.AP, p.D].join(' ');
/** "kill team: model: setting: numbers" for every weapon line of that name. */
const lines = (name: RegExp, only: (t: string) => boolean = () => true) => teams.filter((t) => only(t.id)).flatMap((t) => t.operatives.flatMap((o) => o.weapons
  .flatMap((w) => (w.profiles as Kt18WeaponProfile[]).filter((p) => name.test(p.name ?? w.name)).map((p) => `${t.id}: ${o.name}: ${p.name}: ${line(p)}`)))).sort();
const SISTERS = 'adepta-sororitas', MARINES = ['adeptus-astartes', 'deathwatch'];

test('KT18 book numbers: the Sisters have the weapon lines of their own table, the Space Marines keep theirs', () => {
  assert.deepEqual(lines(/^(flamer|heavy flamer|hand flamer|heavy bolter|power sword)$/i, (t) => t === SISTERS), [
    'adepta-sororitas: Battle Sister Gunner: Flamer: 8 Assault D6 4 0 1',
    'adepta-sororitas: Battle Sister Gunner: Heavy bolter: 36 Heavy 3 5 -1 1',
    'adepta-sororitas: Battle Sister Gunner: Heavy flamer: 8 Heavy D6 5 -1 1',
    'adepta-sororitas: Canoness: Hand flamer: 6 Pistol D3 3 0 1',
    'adepta-sororitas: Canoness: Power sword:  Melee User -3 1',
    'adepta-sororitas: Gotfret de Montbard: Power Sword:  Melee User -3 1',
    'adepta-sororitas: Sister Superior: Flamer: 8 Assault D6 4 0 1',
    'adepta-sororitas: Sister Superior: Power sword:  Melee User -3 1',
  ]);
  const of = (name: RegExp) => [...new Set(lines(name, (t) => MARINES.includes(t)).map((l) => l.split(': ').at(-1)))];
  assert.deepEqual([of(/^flamer$/i), of(/^heavy flamer$/i), of(/^hand flamer$/i), of(/^heavy bolter$/i), of(/^power sword$/i)],
    [['12 Assault D6 4 0 1'], ['12 Heavy D6 5 -1 1'], ['12 Pistol D6 3 0 1'], ['36 Heavy 3 5 -1 2'], [' Melee +1 -3 1']]);
});

test('KT18 book numbers: the Sisters roll two D6 with the Meltagun near the target and keep either, the Space Marines add 2', () => {
  const rules = (only: (t: string) => boolean) => [...new Set(teams.filter((t) => only(t.id)).flatMap((t) => t.operatives.flatMap((o) => o.weapons.flatMap((w) => (w.profiles as Kt18WeaponProfile[])
    .filter((p) => p.name === 'Meltagun').map((p) => p.abilities)))))];
  assert.deepEqual(rules((t) => t === SISTERS), ["Against a target within half of this weapon's range, roll two D6 for its damage instead of one, and keep either result."]);
  assert.equal(lines(/^Meltagun$/, (t) => t === SISTERS).length, 2, 'alone and in the Combi-melta');
  const marines = rules((t) => MARINES.includes(t));
  assert.equal(marines.length, 1);
  assert.match(marines[0]!, /D6\+2\.$/);
});

test('KT18 book numbers: Gotfret de Montbard always has his Storm Shield, with or without the old tick', () => {
  const SHIELD = '84ee-514b-7e08-6cbd';
  for (const t of [SISTERS, 'astra-militarum']) {
    const op = model(t, 'Gotfret de Montbard');
    assert.equal(op.stats.inv, 3);
    assert.deepEqual(invulnerableSave(op.abilities.map((a) => a.text)), { save: 3, fightOnly: false });
    assert.equal(op.abilities.filter((a) => a.name === 'Storm Shield').length, 1);
    assert.ok(!op.equipmentIds!.includes(SHIELD) && team(t).equipment.some((e) => e.id === SHIELD), 'no choice any more; the item stays for saved rosters');
    for (const gear of [[], [SHIELD]]) assert.equal(kt18Points(saved(t, [[op, gear]]), team(t)), 20);
  }
});

test('KT18 book numbers: kustom shoota 18" for the Meganobz and 24" for the Warboss, Locus WS 2+', () => {
  assert.deepEqual(lines(/^kustom shoota$/i), ['orks: Boss Meganob: Kustom Shoota: 18 Assault 4 4 0 1', 'orks: Meganob: Kustom Shoota: 18 Assault 4 4 0 1', 'orks: Warboss: Kustom Shoota: 24 Assault 4 4 0 1']);
  const locus = model('genestealer-cults', 'Locus');
  assert.deepEqual([locus.stats.WS, locus.stats.BS], [2, 3]);
  assert.equal(kt18Attacker(locus.stats, locus.weapons[0].profiles[0] as Kt18WeaponProfile).skill, 2);
});

test('KT18 book numbers: the names of five weapons, on the weapon and on its lines', () => {
  assert.doesNotMatch(JSON.stringify(pack), /vindicator|agonizer|Mork's Tooth|instigator bolt rifle/i);
  const having = (name: string) => teams.flatMap((t) => t.operatives.filter((o) => o.weapons.some((w) => w.name === name && w.profiles.every((p) => (p as Kt18WeaponProfile).name!.startsWith(name)))).map((o) => `${t.id}: ${o.name}`));
  assert.deepEqual(having('Vindictor'), ['adepta-sororitas: Pious Vorne', 'astra-militarum: Pious Vorne']);
  assert.deepEqual(having('Master-crafted instigator bolt carbine'), ['adeptus-astartes: Captain in Phobos Armour', 'deathwatch: Captain in Phobos Armour']);
  assert.deepEqual(having("Mork's Teeth"), ['orks: Boss Snikrot']);
  assert.deepEqual(having('Agoniser').sort(), ['Acothyst', 'Archon', 'Hekatrix', 'Succubus', 'Sybarite', 'Vysa Kharavyxis'].map((n) => `drukhari: ${n}`));
  for (const n of ["Fire Warrior Breacher Shas'la", "Fire Warrior Breacher Shas'ui"]) {
    const blaster = model('tau-empire', n).weapons.find((w) => w.name === 'Pulse blaster')!;
    assert.deepEqual((blaster.profiles as Kt18WeaponProfile[]).map((p) => `${p.name}: ${line(p)}`),
      ['Pulse blaster - Close range: 5 Assault 2 6 -2 1', 'Pulse blaster - Medium range: 10 Assault 2 5 -1 1', 'Pulse blaster - Long range: 15 Assault 2 4 0 1']);
  }
});

/** The sixteen limits of M386, each from its datasheet. */
const LIMITS: [string[], string, number][] = [
  [[SISTERS], 'Sister Superior', 1], [[SISTERS], 'Endurant', 1], [MARINES, 'Eliminator Sergeant', 1], [MARINES, 'Terminator Gunner', 2], [MARINES, 'Terminator Sergeant', 1],
  [MARINES, 'Bladeguard Veteran Sergeant', 1], [['asuryani'], 'Striking Scorpion Exarch', 1], [['grey-knights'], 'Grey Knight Gunner', 2], [['grey-knights'], 'Justicar', 1],
  [['death-guard'], 'Deathshroud Champion', 1], [['heretic-astartes'], 'Terminator Champion', 1], [['servants-of-the-abyss'], 'Chaos Beastman', 4], [['servants-of-the-abyss'], 'Negavolt Cultist', 4],
  [['servants-of-the-abyss'], 'Rogue Psyker', 2], [['servants-of-the-abyss'], 'Black Legionnaire', 2], [['thousand-sons'], 'Scarab Occult Gunner', 2],
];

/** A roster as the app stored it before the limits: those models, the first one the Leader. */
function saved(teamId: string, took: [Kt18Operative, string[]?][]): Roster {
  return {
    id: 'r1', edition: 'kt18', schemaVersion: 1, name: 'Old', packId: pack.id, teamId, equipmentIds: [], settings: { pointsLimit: 200 }, createdAt: '', updatedAt: '',
    operatives: took.map(([op, equipmentIds = []], i) => ({ uid: `u${i}`, typeId: op.id, weaponIds: op.weapons.filter((w) => w.isDefault).map((w) => w.id), equipmentIds, ...(i === 0 && { specialism: 'Leader' }) })),
  } as Roster;
}

test('KT18 limits, saved: a roster with more than the new limit opens as it is, says so in red, and a game starts with all of them', () => {
  assert.equal(LIMITS.length, 16);
  for (const [ids, name, most] of LIMITS) for (const id of ids) {
    const op = model(id, name), t = team(id);
    assert.equal(op.max, most, `${id}: ${name}`);
    const many = (n: number) => saved(id, Array.from({ length: n }, () => [op]));
    const red = (r: Roster) => kt18.validate(r, t).filter((i) => i.code === 'max').map((i) => `${i.level}: ${i.message}`);
    const over = many(most + 1), stored = JSON.stringify(over);
    const opened = migrateRoster(structuredClone(over));
    assert.equal(JSON.stringify(opened), stored, 'nothing is taken out');
    assert.deepEqual(red(opened), [`error: ${name}: ${most + 1} taken, max ${most}.`]);
    assert.deepEqual(red(many(most)), []);
    assert.ok(notReady(opened, t).includes(`${name}: ${most + 1} taken, max ${most}.`), 'the page before a game says it too');
    assert.equal(kt18.matchOperatives(opened, t, 0).length, most + 1);
    assert.ok(takeable('kt18', t).some((o) => o.id === op.id), 'still in the list to add from');
    // "Fill the Rest" adds none of them and takes none out
    assert.ok(!kt18.fillTeam(opened, t).some((o) => o.typeId === op.id));
    assert.equal(JSON.stringify(opened), stored);
  }
});

test('KT18 limits: no ready-made team has more of a model than its limit, at 100, 125 and 200 points', () => {
  let ready = 0;
  for (const t of teams) for (const pointsLimit of [100, 125, 200]) {
    const r = { ...saved(t.id, []), settings: { pointsLimit } } as Roster;
    r.operatives = kt18.fillTeam(r, t);
    if (!r.operatives.length) continue;
    ready++;
    assert.deepEqual(kt18.validate(r, t).filter((i) => i.level === 'error'), [], `${t.name}, ${pointsLimit}`);
  }
  assert.equal(ready, 72);
});

test('KT18 book numbers, saved: a datacard edited before keeps its own numbers, names and no limit, until Revert', () => {
  const t = team(SISTERS), now = model(SISTERS, 'Sister Superior');
  const old = structuredClone(now);
  delete old.max;
  old.name = 'My Superior';
  Object.assign(old.weapons.find((w) => w.name === 'Power sword')!.profiles[0], { S: '+1' });
  const mine = applyOverrides(t, pack.id, [{ id: overrideId(pack.id, t.id, now.id), packId: pack.id, teamId: t.id, operative: old, updatedAt: '' }]) as Kt18Team;
  const shown = mine.operatives.find((o) => o.id === now.id)!;
  assert.deepEqual([shown.name, shown.max, (shown.weapons.find((w) => w.name === 'Power sword')!.profiles[0] as Kt18WeaponProfile).S], ['My Superior', undefined, '+1']);
  assert.ok(!kt18.validate(saved(SISTERS, [[now], [now]]), mine).some((i) => i.code === 'max'), 'an edited card has no limit');
  assert.ok(kt18.validate(saved(SISTERS, [[now], [now]]), t).some((i) => i.code === 'max'), 'the card of the pack has');
});
