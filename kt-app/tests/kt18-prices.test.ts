// What Kill Team 2018 charges for wargear: some models have a price of their own in the points tables of the books.
// The pages: Kill Team Annual 2019, PDF pages 64 to 84 (not 61 to 63, an older Space Marine table), and Pariah Nexus, pages 62, 92 and 93.
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { load } from './fixtures/browser.ts';
import { importKt18Catalogs } from '../scripts/import/battlescribe18.ts';
import { readPriceFixes, withPricesOf, withRightPrices } from '../scripts/import/kt18-prices.ts';
import { migrateRoster } from '../src/core/migrations.ts';
import type { AnyKillTeam, DataPack, Kt18Operative, Kt18Team, Roster } from '../src/core/types.ts';
import { kt18, kt18GearCost, kt18OwnPrices, kt18Points } from '../src/rulesets/kt18/index.ts';

const { applyOverrides } = await load<{ applyOverrides: (team: AnyKillTeam, packId: string, overrides: unknown[]) => AnyKillTeam }>('data/packs.ts');
const pack = JSON.parse(readFileSync(new URL('../../data/kt18-battlescribe.json', import.meta.url), 'utf8')) as DataPack;
const teams = pack.teams as Kt18Team[];

function model(team: string, name: string): { team: Kt18Team; op: Kt18Operative } {
  const t = teams.find((x) => x.name === team);
  const ops = t?.operatives.filter((o) => o.name === name) ?? [];
  assert.equal(ops.length, 1, `${team}, ${name}: one model of that name`);
  return { team: t!, op: ops[0] };
}
/** What this model pays for each thing of that name, weapon or wargear. */
function price(team: string, name: string, item: string): number[] {
  const { team: t, op } = model(team, name);
  const is = (x: { name: string }) => x.name.toLowerCase() === item.toLowerCase();
  return [...op.weapons.filter(is).map((w) => w.cost ?? 0), ...t.equipment.filter((e) => is(e) && op.equipmentIds?.includes(e.id)).map((e) => kt18GearCost(op, e))];
}

/** team, model, item, points. One model with a price of its own beside one that pays the usual price, where a page has both. */
const PINS: [string, string, string, number][] = [
  ['Adepta Sororitas', 'Battle Sister Gunner', 'Meltagun', 3], ['Adepta Sororitas', 'Canoness', 'Plasma pistol', 4], ['Adepta Sororitas', 'Sister Superior', 'Plasma pistol', 1],
  ['Adeptus Astartes', 'Tactical Marine Gunner', 'Meltagun', 3], ['Adeptus Astartes', 'Sternguard Gunner', 'Meltagun', 7], ['Adeptus Astartes', 'Captain in Terminator Armour', 'Thunder hammer', 18],
  ['Adeptus Astartes', 'Vanguard Veteran', 'Thunder hammer', 8], ['Adeptus Astartes', 'Terminator', 'Storm bolter', 2], ['Adeptus Astartes', 'Captain in Terminator Armour', 'Storm bolter', 0],
  ['Adeptus Astartes', 'Captain in Terminator Armour', 'Storm shield', 15], ['Adeptus Astartes', 'Terminator', 'Storm shield', 5], ['Adeptus Astartes', 'Primaris Lieutenant', 'Plasma pistol', 1],
  ['Adeptus Astartes', 'Intercessor', 'Bolt pistol', 0],
  ['Adeptus Custodes', 'Shield-Captain', 'Storm shield', 15], ['Adeptus Custodes', 'Custodian Guard', 'Storm shield', 0],
  ['Astra Militarum', 'Tempestor Prime', 'Power Fist', 8], ['Astra Militarum', 'Company Commander', 'Power Fist', 6], ['Astra Militarum', 'Sergeant', 'Power Sword', 1], ['Astra Militarum', 'Rein', 'Sniper Rifle', 0],
  ['Asuryani', 'Farseer', 'Singing spear', 5], ['Asuryani', 'Warlock', 'Singing spear', 3],
  ['Chaos Daemons', 'Plaguebearer Icon Bearer', 'Icon of Nurgle', 1], ['Chaos Daemons', 'Bloodletter Icon Bearer', 'Icon of Khorne', 3],
  ['Death Guard', 'Blightlord Terminator', 'Flail of corruption', 0], ['Death Guard', 'Plague Marine Fighter', 'Flail of corruption', 4], ['Death Guard', 'Tallyman', 'Plasma pistol', 0],
  // A model of the Space Marines in a Deathwatch team pays for its special issue ammunition as well; a Deathwatch Veteran does not
  ['Deathwatch', 'Intercessor', 'Bolt pistol', 2], ['Deathwatch', 'Terminator', 'Storm bolter', 6], ['Deathwatch', 'Deathwatch Veteran', 'Storm bolter', 2], ['Deathwatch', 'Deathwatch Veteran', 'Combi-melta', 3],
  ['Drukhari', 'Archon', 'Blast pistol', 10], ['Drukhari', 'Succubus', 'Agonizer', 0], ['Drukhari', 'Vysa Kharavyxis', 'Agonizer', 0],
  ['Genestealer Cults', 'Primus', 'Bonesword', 0],
  ['Grey Knights', 'Brother-Captain', 'Psilencer', 16], ['Grey Knights', 'Terminator Gunner', 'Psilencer', 8], ['Grey Knights', 'Grey Knight Gunner', 'Psilencer', 3], ['Grey Knights', 'Librarian', 'Nemesis Daemon Hammer', 8],
  ['Harlequins', 'Troupe Master', 'Fusion pistol', 10], ['Harlequins', 'Player', 'Fusion pistol', 3],
  ['Heretic Astartes', 'Exalted Champion', 'Power fist', 12], ['Heretic Astartes', 'Terminator', 'Combi-melta', 9], ['Heretic Astartes', 'Dark Apostle', 'Plasma pistol', 4], ['Heretic Astartes', 'Sorcerer in Terminator Armour', 'Power fist', 0],
  ['Orks', 'Warboss', 'Power Klaw', 13], ['Orks', 'Meganob', 'Power Klaw', 4], ['Orks', 'Painboy', 'Power Klaw', 0], ['Orks', 'Boss Nob (Boyz)', 'Power Klaw', 5], ['Orks', 'Gitzog Wurldkilla', 'Power Klaw', 0],
  ["T'au Empire", 'Commander in XV85 Enforcer Battlesuit', 'Fusion blaster', 20], ["T'au Empire", "XV8 Crisis Battlesuit Shas'ui", 'Fusion blaster', 8],
  ["T'au Empire", 'Commander in XV85 Enforcer Battlesuit', 'Shield generator (battlesuits)', 20], ["T'au Empire", "XV8 Crisis Battlesuit Shas'ui", 'Shield generator (battlesuits)', 10],
  ['Thousand Sons', 'Exalted Sorcerer', 'Warpflame pistol', 7], ['Thousand Sons', 'Scarab Occult Gunner', 'Soulreaper Cannon', 3],
  ['Tyranids', 'Tyranid Prime', 'Toxin Sacs', 8], ['Tyranids', 'Termagant', 'Toxin Sacs', 1], ['Tyranids', 'Ravener', 'Rending claws', 1], ['Tyranids', 'Tyrant Guard', 'Rending claws', 0],
];

test('KT18: a model pays its own price for wargear, as the points tables have it', () => {
  const now = PINS.map(([t, m, i]) => [t, m, i, ...price(t, m, i)]);
  assert.deepEqual(now, PINS);
});

test('KT18: a model whose card or datasheet has one price costs that with what it always carries', () => {
  const start = (t: string, m: string) => {
    const { team, op } = model(t, m);
    return kt18Points({ operatives: [kt18.newRosterOperative(op, team)] }, team);
  };
  assert.deepEqual(
    [start('Orks', 'Gitzog Wurldkilla'), start('Drukhari', 'Vysa Kharavyxis'), start('Astra Militarum', 'Rein'), model('Thousand Sons', 'Exalted Sorcerer on Disc of Tzeentch').op.cost],
    [86, 48, 8, 101],
  );
});

test('KT18: only a price that differs from the usual one is kept with the model', () => {
  let n = 0;
  for (const t of teams) for (const o of t.operatives) for (const [id, cost] of Object.entries(o.equipmentCosts ?? {})) {
    const item = t.equipment.find((e) => e.id === id);
    assert.ok(item && (cost === 0 || o.equipmentIds?.includes(id)), `${t.name}, ${o.name}: ${id} is wargear it may take`);
    assert.notEqual(item.cost, cost, `${t.name}, ${o.name}, ${item.name}`);
    n++;
  }
  assert.equal(n, 23);
  const { team } = model("T'au Empire", 'Commander in XV85 Enforcer Battlesuit');
  assert.deepEqual(kt18OwnPrices(team, team.equipment.find((e) => e.name === 'Shield generator (battlesuits)')!), [{ name: 'Commander in XV85 Enforcer Battlesuit', cost: 20 }]);
});

test('KT18: the Wargear tab names no price of a model that always carries the thing', async () => {
  const { draw } = await import('./fixtures/draw.ts');
  const { EquipmentTab } = await load<{ EquipmentTab: unknown }>('ui/screens/Factions.tsx');
  const { team } = model('Adeptus Astartes', 'Eliminator');
  const own = (name: string) => kt18OwnPrices(team, team.equipment.find((e) => e.name.toLowerCase() === name)!).map((o) => o.name);
  assert.deepEqual(own('camo cloak'), []);
  assert.ok(own('storm shield').includes('Captain in Terminator Armour') && !own('storm shield').some((n) => /Bladeguard/.test(n)));
  const drawn = draw(EquipmentTab, { edition: 'kt18', team, items: team.equipment, pack });
  assert.match(drawn, />Captain in Terminator Armour: 15 pts</);
  assert.doesNotMatch(drawn, /Bladeguard Veteran[^<]*: 0 pts|Eliminator[^<]*: 0 pts/);
});

test('KT18: a roster saved with the old prices opens as it was, shows the new points, and says when it is over its limit', () => {
  const { team, op } = model("T'au Empire", 'Commander in XV85 Enforcer Battlesuit');
  const id = (name: string) => [...op.weapons, ...team.equipment].find((x) => x.name === name)!.id;
  // As a roster was stored before the prices were put right: what was chosen, and no price
  const stored = {
    id: 'r1', edition: 'kt18', schemaVersion: 1, name: 'Hunters', packId: 'kt18-battlescribe', teamId: team.id, equipmentIds: [], settings: { pointsLimit: 100 },
    createdAt: '2026-12-20T10:00:00.000Z', updatedAt: '2026-12-20T10:00:00.000Z',
    operatives: [{ uid: 'op1', typeId: op.id, name: 'Shas', weaponIds: [id('Burst cannon'), id('Missile pod')], equipmentIds: [id('Shield generator (battlesuits)')] }],
  } as unknown as Roster;
  const before = structuredClone(stored);
  const opened = migrateRoster(stored);
  assert.deepEqual(opened, before, 'nothing is changed or lost');
  assert.equal(kt18Points(opened, team), 62 + 7 + 17 + 20); // 79 with the old prices
  const points = kt18.validate(opened, team).filter((i) => i.code === 'points');
  assert.deepEqual(points.map((i) => i.message), ['106 points is over the 100 point limit.']);
  assert.deepEqual(kt18.matchOperatives(opened, team, 0).map((o) => o.weaponIds), [before.operatives[0].weaponIds], 'a game can still be started with it');
});

test('KT18: a datacard edited before the prices were put right keeps the edit and charges the new price', () => {
  const { team, op } = model("T'au Empire", 'Commander in XV85 Enforcer Battlesuit');
  const { equipmentCosts: _, ...old } = structuredClone(op);
  old.stats.W = 9;
  old.weapons = old.weapons.map((w) => ({ ...w, cost: 1 }));
  const shown = applyOverrides(team, pack.id, [{ id: `${pack.id}/${team.id}/${op.id}`, packId: pack.id, teamId: team.id, operative: old, updatedAt: '' }]) as Kt18Team;
  const card = shown.operatives.find((o) => o.id === op.id)!;
  assert.equal(card.stats.W, 9);
  assert.deepEqual(card.weapons.map((w) => w.cost), op.weapons.map((w) => w.cost));
  assert.deepEqual(card.equipmentCosts, op.equipmentCosts);
});

/** One weapon and one piece of wargear, offered to a trooper, a scout and two Commanders, with every kind of price the catalogues use. */
function smallCatalogue(price = ''): DataPack {
  const PTS = '5291-dc2c-cfa5-a77f';
  const chars = (o: Record<string, string>) => `<characteristics>${Object.entries(o).map(([k, v]) => `<characteristic name="${k}">${v}</characteristic>`).join('')}</characteristics>`;
  const pts = (n: number) => `<costs><cost name="pts" typeId="${PTS}" value="${n}.0"/></costs>`;
  const when = (type: string, n: number, cond = '') => `<modifier type="${type}" field="${PTS}" value="${n}">${cond}</modifier>`;
  const is = (scope: string, child: string, type = 'instanceOf') => `<condition field="selections" scope="${scope}" value="0.0" childId="${child}" type="${type}"/>`;
  const man = (id: string, category: string, link: string) => `<selectionEntry id="${id}" name="${id}" type="model">
    <profiles><profile id="p-${id}" name="${id}" typeName="Model">${chars({ M: '6"', WS: '3+', BS: '3+', S: '4', T: '4', W: '1', A: '1', Ld: '7', Sv: '3+' })}</profile></profiles>
    <categoryLinks><categoryLink id="c-${id}" name="${category}" targetId="${category}"/></categoryLinks>
    <selectionEntryGroups><selectionEntryGroup id="g-${id}" name="Weapons"><entryLinks>${link}<entryLink id="s-${id}" name="Shield" targetId="shield"/></entryLinks></selectionEntryGroup></selectionEntryGroups>${pts(10)}</selectionEntry>`;
  const dir = mkdtempSync(join(tmpdir(), 'kt18-prices-'));
  try {
    writeFileSync(join(dir, 'Team.cat'), `<catalogue id="cat1" name="Team"><selectionEntries>
      ${man('trooper', 'Troops', '<entryLink id="l1" name="Pistol" targetId="pistol"/>')}
      ${man('lord', 'Commander', '<entryLink id="l2" name="Pistol" targetId="pistol"/>')}
      ${man('captain', 'Commander', `<entryLink id="l3" name="Pistol" targetId="pistol">${pts(12)}</entryLink>`)}
      ${man('scout', 'Scouts', `<entryLink id="l4" name="Pistol" targetId="pistol"><modifiers>${when('decrement', 1)}</modifiers></entryLink>`)}
      </selectionEntries><sharedSelectionEntries>
      <selectionEntry id="pistol" name="Pistol" type="upgrade"><modifiers>
        ${when('increment', 3, `<conditions>${is('ancestor', 'Commander')}</conditions>`)}
        ${when('increment', 50, `<conditions>${is('primary-catalogue', 'cat2')}</conditions>`)}
        ${when('increment', 20, `<conditionGroups><conditionGroup type="or"><conditions>${is('parent', 'captain')}${is('parent', 'nobody')}</conditions></conditionGroup></conditionGroups>`)}
        ${when('increment', 100, `<conditionGroups><conditionGroup type="and"><conditions>${is('primary-catalogue', 'cat1')}${is('ancestor', 'Commander', 'notInstanceOf')}${is('ancestor', 'Troops', 'notInstanceOf')}</conditions></conditionGroup></conditionGroups>`)}
        ${when('set', 99, '<conditions><condition field="selections" scope="parent" value="2.0" childId="pistol" type="atLeast"/></conditions>')}
        ${price}</modifiers>
        <profiles><profile id="p-pistol" name="Pistol" typeName="Weapon">${chars({ Range: '12"', Type: 'Pistol 1', S: '4', AP: '0', D: '1' })}</profile></profiles>${pts(5)}</selectionEntry>
      <selectionEntry id="shield" name="Shield" type="upgrade"><modifiers>${when('set', 15, `<conditions>${is('ancestor', 'Commander')}</conditions>`)}</modifiers>
        <profiles><profile id="p-shield" name="Shield" typeName="Wargear">${chars({ Ability: 'A shield.' })}</profile></profiles>${pts(4)}</selectionEntry>
      </sharedSelectionEntries></catalogue>`);
    return importKt18Catalogs(dir);
  } finally {
    rmSync(dir, { recursive: true });
  }
}

test('BattleScribe: a price is the link\'s or the entry\'s, then the special cases that hold for the model', () => {
  const [team] = smallCatalogue().teams as Kt18Team[];
  const of = (id: string) => { const o = team.operatives.find((x) => x.id === id)!; return [o.weapons[0].cost, kt18GearCost(o, team.equipment[0])]; };
  assert.deepEqual({ trooper: of('trooper'), lord: of('lord'), captain: of('captain'), scout: of('scout') }, { trooper: [5, 4], lord: [8, 15], captain: [35, 15], scout: [104, 4] });
  assert.equal(team.equipment[0].cost, 4, 'the usual price stays with the item');
  assert.throws(() => smallCatalogue('<modifier type="multiply" field="5291-dc2c-cfa5-a77f" value="2"/>'), /multiply/);
  assert.throws(() => smallCatalogue('<modifier type="set" field="5291-dc2c-cfa5-a77f" value="2"><conditions><condition scope="roster" childId="x" type="instanceOf"/></conditions></modifier>'), /roster/);
});

test('the prices that the catalogues have wrong: each says where it was seen, is in the pack, and stops the import when it no longer fits', () => {
  const fixes = readPriceFixes();
  assert.equal(fixes.length, 7);
  for (const f of fixes) assert.match(f.seen, /PDF page \d+/, f.what);
  assert.deepEqual(withRightPrices(pack), pack, 'the published pack has them all');
  assert.throws(() => withRightPrices(pack, [{ ...fixes[0], from: 5, to: 6 }]), /neither 5 nor 6/);
  assert.throws(() => withRightPrices(pack, [{ ...fixes[0], item: 'gone' }]), /is not in/);
});

test('taking over prices changes nothing but prices', () => {
  const had = smallCatalogue();
  const fresh = structuredClone(had);
  const [old, now] = [had.teams[0] as Kt18Team, fresh.teams[0] as Kt18Team];
  now.operatives[0].keywords = ['CHANGED'];
  now.operatives[0].name = 'Changed';
  now.operatives[0].weapons[0].cost = 6;
  delete now.operatives[1].equipmentCosts;
  const want = structuredClone(old);
  want.operatives[0].weapons[0].cost = 6;
  delete want.operatives[1].equipmentCosts;
  assert.deepEqual(withPricesOf(had, fresh).teams, [want]);
  now.operatives.pop();
  assert.throws(() => withPricesOf(had, fresh), /4 in the pack, 3 in the catalogues/);
});

test('KT18: the kill team page hands its team to the Wargear tab, and the tab shows who pays another price', async () => {
  const { draw } = await import('./fixtures/draw.ts');
  const { EquipmentTab } = await load<{ EquipmentTab: unknown }>('ui/screens/Factions.tsx');
  const { team } = model("T'au Empire", 'Commander in XV85 Enforcer Battlesuit');
  assert.match(draw(EquipmentTab, { edition: 'kt18', team, items: team.equipment, pack }), />Commander in XV85 Enforcer Battlesuit: 20 pts</);
  // TeamScreen reads the database, so it cannot be drawn here: its line is read instead
  const source = readFileSync(new URL('../src/ui/screens/Factions.tsx', import.meta.url), 'utf8');
  assert.match(source, /\{tab === 'equipment' && <EquipmentTab edition=\{edition\} team=\{team\} items=\{equipment\} pack=\{pack\} \/>\}/);
});

test('KT18: the roster editor lists wargear with the price this model pays', () => {
  // EditOperative keeps state and is not exported, so its line is read
  const source = readFileSync(new URL('../src/ui/screens/Rosters.tsx', import.meta.url), 'utf8');
  assert.match(source, /\.map\(\(e\) => \(\{ \.\.\.e, cost: kt18GearCost\(type as Kt18Operative, e\) \}\)\)/);
});
