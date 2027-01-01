// Kill Team 2018: the values a page prints as something other than a number (WP-165). Read from the pages as pictures: Kill Team: Elites,
// PDF pages 74 and 95; Rogue Trader 40; Pariah Nexus 90; Commanders 73 and 85; Kill Team Core Manual 174; and
// Twinflame's own card, Named Commanders/Tau1.jpg.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { all, draw, has, parse, words, type El } from './fixtures/draw.ts';
import { load } from './fixtures/browser.ts';
import { newMatch } from '../src/core/match.ts';
import { migrateOverride } from '../src/core/migrations.ts';
import { kt18Attacker } from '../src/rulesets/kt18/combat.ts';
import { kt18 } from '../src/rulesets/kt18/index.ts';
import { asPrinted } from '../src/rulesets/kt18/shown.ts';
import type { AnyKillTeam, AnyOperative, DataPack, Kt18Operative, Kt18Team, Kt18WeaponProfile, MatchOperative } from '../src/core/types.ts';

const { OpCard } = await load<{ OpCard: unknown }>('ui/components/Datacard.tsx');
const { TrackedOp } = await load<{ TrackedOp: unknown }>('ui/screens/Dashboard.tsx');
const { OperativeEditor } = await load<{ OperativeEditor: (props: object) => { props: { children: unknown } } }>('ui/components/OperativeEditor.tsx');
const { applyOverrides } = await load<{ applyOverrides: (team: AnyKillTeam, packId: string, overrides: unknown[]) => AnyKillTeam }>('data/packs.ts');

const pack = JSON.parse(readFileSync(new URL('../../data/kt18-battlescribe.json', import.meta.url), 'utf8')) as DataPack;
const teams = pack.teams as Kt18Team[];

/** Kill team, operative, line of its card: the number the program counts with, and what the page prints. */
const LIQUIFIER = ['Liquifier gun', 3, '-D3'], SHOCK = ['Shock grenade', 0, '*'], MARKER = ['Markerlight', 0, '-'], PHOTON = ['Photon grenade', 0, '-'];
const PRINTED: [string, string, ...(string | number)[][]][] = [
  ['adeptus-astartes', 'Reiver', SHOCK], ['adeptus-astartes', 'Reiver Sergeant', SHOCK], ['deathwatch', 'Reiver', SHOCK], ['deathwatch', 'Reiver Sergeant', SHOCK],
  ['drukhari', 'Wrack Gunner', LIQUIFIER], ['drukhari', 'Acothyst', LIQUIFIER], ['drukhari', 'Grotesque', LIQUIFIER],
  ['gellerpox-infected', 'Eyestinger Swarm', ['A', 3, 'D3']], ['heretic-astartes', 'Possessed', ['A', 0, '*']],
  ['harlequins', 'Shadowseer', ['Hallucinogen grenade launcher', 0, '*']],
  ['tau-empire', "XV25 Stealth Battlesuit Shas'vre", MARKER], ['tau-empire', "Fire Warrior Shas'la", PHOTON], ['tau-empire', "Fire Warrior Shas'ui", PHOTON, MARKER],
  ['tau-empire', "Pathfinder Shas'ui", PHOTON, MARKER], ['tau-empire', "Fire Warrior Breacher Shas'la", PHOTON], ['tau-empire', 'Pathfinder', PHOTON, MARKER],
  ['tau-empire', 'Pathfinder Gunner', PHOTON, MARKER], ['tau-empire', "Fire Warrior Breacher Shas'ui", PHOTON, MARKER], ['tau-empire', 'MV7 Marker Drone', MARKER],
  ['tau-empire', 'Cadre Fireblade', MARKER, PHOTON], ['tau-empire', 'Darkstrider', MARKER, PHOTON],
  ['tau-empire', "Shas'nel Vior'la Atsumo Twinflame", MARKER, PHOTON],
];
const flat = PRINTED.flatMap(([team, op, ...lines]) => lines.map((l) => [team, op, ...l].join(' | '))).sort();
const model = (team: string, name: string) => {
  const t = teams.find((x) => x.id === team)!;
  return { team: t, op: t.operatives.find((o) => o.name === name)! };
};
const isTag = (tag: string) => (e: El) => e.tag === tag;

test('KT18 printed values: a text shows while the number is the one it stands for, and a typed number shows in its place', () => {
  assert.deepEqual([asPrinted(3, '-D3'), asPrinted(3, 'D3'), asPrinted(0, '*'), asPrinted(0, '-'), asPrinted(6, '-D6')], ['-D3', 'D3', '*', '-', '-D6']);
  assert.deepEqual([asPrinted(-2, '-D3'), asPrinted(0, '-D3'), asPrinted(4, 'D3'), asPrinted(2, '*'), asPrinted(-1, '-')], ['-2', '0', '4', '2', '-1']);
  assert.deepEqual([asPrinted(0), asPrinted(-3), asPrinted(3), asPrinted(0, '')], ['0', '-3', '3', '0']);
});

test('KT18 printed values: these 30 lines and no other carry one, and each keeps its number', () => {
  const found = teams.flatMap((t) => t.operatives.flatMap((o) => [
    ...Object.entries(o.statText ?? {}).map(([k, text]) => [t.id, o.name, k, o.stats[k as 'A'], text].join(' | ')),
    ...o.weapons.flatMap((w) => w.profiles.flatMap((p) => (p.APText === undefined ? [] : [[t.id, o.name, p.name ?? w.name, p.AP, p.APText].join(' | ')]))),
  ])).sort();
  assert.equal(flat.length, 30);
  assert.deepEqual(found, flat);
  for (const t of teams) for (const e of t.equipment) assert.ok(!e.weapon?.profiles.some((p) => 'APText' in p), e.name);
  // A mark stands in the same line as the same mark for S and D
  for (const t of teams) for (const o of t.operatives) for (const w of o.weapons) for (const p of w.profiles) if (p.APText && p.APText !== '-D3') assert.deepEqual([p.S, p.D], [p.APText, p.APText], `${o.name}, ${w.name}`);
  assert.ok(model('heretic-astartes', 'Possessed').op.abilities.some((a) => a.name === 'Writhing Tentacles' && /\bD3\b/.test(a.text)), 'the star is explained on the same card');
});

test('KT18 printed values: every card of a kill team page, a roster and a game draws them, and every other AP and A as its number', () => {
  const special = new Map(PRINTED.flatMap(([team, op, ...lines]) => lines.map(([line, , text]) => [`${team} | ${op} | ${line}`, text])));
  const met = new Set<string>();
  let n = 0;
  const check = (html: string, t: Kt18Team, o: Kt18Operative, where: string) => {
    const root = parse(html);
    const want = (line: string, number: number) => {
      const key = `${t.id} | ${o.name} | ${line}`;
      if (special.has(key)) met.add(key);
      return special.get(key) ?? String(number);
    };
    const band = all(root, (e) => has(e, 'kt-band'))[0];
    assert.equal(words(all(band, isTag('td'))[6]), want('A', o.stats.A), `${where}: ${o.name}, A`);
    const rows = all(root, (e) => has(e, 'kt-weapons')).flatMap((x) => all(x, isTag('tr'))).filter((r) => all(r, isTag('td')).length === 5);
    const profiles = o.weapons.flatMap((w) => w.profiles.map((p) => ({ name: p.name ?? w.name, p })));
    assert.equal(rows.length, profiles.length, `${where}: ${o.name}`);
    profiles.forEach(({ name, p }, i) => {
      assert.deepEqual(all(rows[i], isTag('td')).slice(1).map(words), [p.range === null ? '-' : `${p.range}"`, p.S, want(name, p.AP), p.D], `${where}: ${o.name}, ${name}`);
      n++;
    });
  };
  for (const team of teams) for (const op of team.operatives) {
    check(draw(OpCard, { edition: 'kt18', op, team, pack }), team, op, 'kill team page');
    check(draw(OpCard, { edition: 'kt18', op, team, pack, selectedWeapons: op.weapons.map((w) => w.id), selectedOptions: [] }), team, op, 'roster');
  }
  for (const [id, name] of PRINTED) {
    const { team, op } = model(id, name);
    const mine: MatchOperative = { uid: 'a', side: 0, typeId: op.id, name, maxWounds: op.stats.W, wounds: op.stats.W, incapacitated: false, activated: false };
    check(draw(TrackedOp, { index: 0, match: { ...newMatch('kt18', 't', ['Fight']), operatives: [mine] }, op: mine, taken: { weaponIds: op.weapons.map((w) => w.id), equipmentIds: [] }, team, pack, folded: false, onFold: () => {} }), team, op, 'game');
  }
  assert.deepEqual([...met].sort(), [...special.keys()].sort(), 'every line of the list was drawn');
  assert.ok(n > 3000, `only ${n} lines looked at`);
});

test('KT18 printed values: the dice calculator counts as it did, with or without them', () => {
  const bare = (p: Kt18WeaponProfile) => { const { APText: _, ...rest } = p; return rest; };
  for (const t of teams) for (const o of t.operatives) for (const w of o.weapons) for (const p of w.profiles) assert.deepEqual(kt18Attacker(o.stats, p), kt18Attacker(o.stats, bare(p)), `${o.name}, ${w.name}`);
  const first = (team: string, name: string, weapon: string) => { const { op } = model(team, name); return kt18Attacker(op.stats, op.weapons.find((w) => w.name === weapon)!.profiles[0]); };
  const gun = first('drukhari', 'Grotesque', 'Liquifier gun');
  assert.deepEqual([gun.AP, gun.rolledAP], [-2, true]);
  assert.equal(first('heretic-astartes', 'Possessed', 'Horrifying mutations').attacks, undefined);
  // Not by the page, which says D3: a change of the calculator, left for a package of its own
  assert.equal(first('gellerpox-infected', 'Eyestinger Swarm', 'Spawning barb').attacks, '3');
});

test('KT18 printed values: a card a player edited, from before and from now', () => {
  const shown = (team: Kt18Team, o: Kt18Operative) => {
    const edit = JSON.parse(JSON.stringify({ id: 'x', packId: pack.id, teamId: team.id, operative: o, updatedAt: '' }));
    const mine = applyOverrides(team, pack.id, [migrateOverride(edit)]) as Kt18Team;
    const op = mine.operatives.find((x) => x.id === o.id)!;
    assert.equal(op.notes, 'mine', 'the edit is shown, and not called damaged');
    return [kt18.formatStat(op, 'A'), ...op.weapons.flatMap((w) => w.profiles.map((p) => asPrinted(p.AP, p.APText)))];
  };
  const own = (team: string, name: string, change: (o: Kt18Operative) => void = () => {}) => {
    const { team: t, op } = model(team, name);
    const o = { ...structuredClone(op), notes: 'mine' };
    change(o);
    return shown(t, o);
  };
  const old = (o: Kt18Operative) => { delete o.statText; for (const w of o.weapons) for (const p of w.profiles) delete p.APText; };
  assert.deepEqual([own('gellerpox-infected', 'Eyestinger Swarm')[0], own('heretic-astartes', 'Possessed')[0]], ['D3', '*']);
  assert.deepEqual([own('gellerpox-infected', 'Eyestinger Swarm', old)[0], own('heretic-astartes', 'Possessed', old)[0]], ['3', '0'], 'an edit from before shows what it showed');
  assert.deepEqual([own('gellerpox-infected', 'Eyestinger Swarm', (o) => { o.stats.A = 4; })[0], own('heretic-astartes', 'Possessed', (o) => { o.stats.A = 2; })[0]], ['4', '2'], 'a typed number shows');
  const gun = (o: Kt18Operative) => o.weapons.findIndex((w) => w.name === 'Liquifier gun');
  const at = 1 + gun(model('drukhari', 'Grotesque').op);
  assert.ok(at > 0 && model('drukhari', 'Grotesque').op.weapons.every((w) => w.profiles.length === 1));
  assert.deepEqual([own('drukhari', 'Grotesque')[at], own('drukhari', 'Grotesque', old)[at], own('drukhari', 'Grotesque', (o) => { o.weapons[gun(o)].profiles[0].AP = -1; })[at]], ['-D3', '3', '-1']);
  // A text that is none is damage, like every other field the card prints
  const { team, op } = model('drukhari', 'Grotesque');
  const broken = (o: object) => () => migrateOverride({ id: 'x', packId: pack.id, teamId: team.id, operative: o as AnyOperative, updatedAt: '' });
  const hurt = structuredClone(op); Object.assign(hurt.weapons[gun(hurt)].profiles[0], { APText: 3 });
  assert.throws(broken(hurt), /damaged/);
  for (const statText of [{ A: 3 }, 'D3', ['D3'], null]) assert.throws(broken({ ...op, statText }), /damaged/, JSON.stringify(statText));
});

test('KT18 printed values: the window Edit datacard has the same boxes as before', () => {
  for (const [id, name] of [['drukhari', 'Grotesque'], ['gellerpox-infected', 'Eyestinger Swarm'], ['tau-empire', 'Pathfinder']]) {
    const { team, op } = model(id, name);
    // A box is drawn outside the page, which the tests cannot do: what stands in it is drawn instead
    const html = draw(() => OperativeEditor({ edition: 'kt18', packId: pack.id, teamId: team.id, op, onClose: () => {} }).props.children, {});
    const boxes = all(parse(html), (e) => has(e, 'text-uppercase')).map(words);
    assert.deepEqual(boxes, [...Object.keys(op.stats), ...op.weapons.flatMap((w) => w.profiles.flatMap((p) => Object.keys(p).filter((k) => k !== 'APText')))], name);
    assert.ok(boxes.includes('AP') && !/APText|statText/.test(html), name);
  }
});
