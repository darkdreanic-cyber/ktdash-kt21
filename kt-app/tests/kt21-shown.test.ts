// What a Kill Team 2021 card shows with its items worked in (src/rulesets/kt21/shown.ts), against what the old roster page
// works out (KTStats in js/app.js, with "apply equipment" on and no game running), for every operative and every item of its team.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { convertKtdash21, parseKt21Data } from '../src/data/ktdash21.ts';
import { formatMove, glyphify } from '../src/rulesets/kt21/gauges.ts';
import { splitRules } from '../src/rulesets/kt21/weapons.ts';
import { changedProfile, closeQuarters, CQ_RULE, isNamed, kt21Card } from '../src/rulesets/kt21/shown.ts';
import type { Kt21Card, Kt21Item, Kt21Weapon } from '../src/rulesets/kt21/shown.ts';
import type { Kt21Operative, Kt21Team, Kt21WeaponProfile } from '../src/core/types.ts';

type Raw = Record<string, any>;
const read = (p: string) => readFileSync(new URL(`../../${p}`, import.meta.url), 'utf8');

/** Nothing in here may be changed by the code under test: a write to a frozen object throws. */
function frozen<T>(x: T): T {
  if (x && typeof x === 'object' && !Object.isFrozen(x)) {
    Object.freeze(x);
    Object.values(x).forEach(frozen);
  }
  return x;
}

const data = parseKt21Data(read('data/kt21.js'));
const pack = frozen(convertKtdash21(data));
const teams = pack.teams as Kt21Team[];
const shared = [...(pack.campaign ?? []), ...(pack.unlisted ?? [])] as Kt21Item[];

/** The old page's script, with AngularJS replaced by nothing (as in kt21-injured.test.ts). */
const old = (() => {
  const chain: unknown = new Proxy(function () { /* any call */ }, { get: () => chain, apply: () => chain });
  const page: Raw = { angular: chain };
  page.window = page;
  vm.createContext(page);
  vm.runInContext(read('js/app.js'), page);
  return page.KTStats as { deriveOp(op: Raw, roster: Raw, options: Raw): void };
})();
const copy = <T,>(x: T): T => JSON.parse(JSON.stringify(x)) as T;

/** One operative of the file with the items it could be given, the old way and the new. */
interface Entry { raw: Raw; item: Kt21Item; key: string }
interface Card { kt: Raw; ft: Raw; base: Raw; type: Kt21Operative; name: string; list: Entry[] }
const cards: Card[] = [];
for (const kt of data.killteams as Raw[]) {
  const team = teams.find((t) => t.id === `${kt.factionid}-${kt.killteamid}`)!;
  const own = [...team.equipment, ...(team.campaign ?? [])];
  const list: Entry[] = (kt.equipments as Raw[]).map((e) => {
    const raw: Raw = e.u ? data.universaleq[e.u] : e;
    const item = (e.u ? shared : own).find((x) => x.id === raw.eqid)!;
    assert.ok(item, `${team.id} ${raw.eqid}`);
    return { raw, item, key: `${e.u ? 'shared' : team.id} ${raw.eqid}` };
  });
  for (const ft of kt.fireteams as Raw[]) {
    for (const base of ft.operatives as Raw[]) {
      const type = team.operatives.find((o) => o.id === `${ft.fireteamid}-${base.opid}`)!;
      cards.push({ kt, ft, base, type, name: `${team.id} ${type.id}`, list });
    }
  }
}
const isMod = (e: Entry) => /wepmod|opmod/i.test(e.raw.eqtype);
/** The old page applies an item's change unless the item names another operative (applyEqToOp). */
const namesAnother = (e: Entry, c: Card) => e.raw.opid !== '' && e.raw.opid !== c.base.opid;

/** The old page's card: every weapon chosen, "apply equipment" on, not in a game. */
function oldCard(c: Card, items: Entry[], cq = false): Raw {
  const equipments = (c.kt.equipments as Raw[]).map((e) => (e.u ? data.universaleq[e.u] : e));
  const op: Raw = {
    ...copy(c.base), baseoperative: copy(c.base), factionid: c.kt.factionid, killteamid: c.kt.killteamid, fireteamid: c.ft.fireteamid, edition: 'kt21',
    rosterid: 'R1', rosteropid: 'O1', optype: c.base.opname, wepids: c.base.weapons.map((w: Raw) => w.wepid).join(','),
    eqids: items.map((e) => e.raw.eqid).join(','), equipments: copy(items.map((e) => e.raw)), curW: parseInt(c.base.W, 10), isinjured: 0,
  };
  old.deriveOp(op, { rosterid: 'R1', edition: 'kt21', operatives: [op], killteam: { equipments } }, { mods: true, dashboard: false, closeQuarters: cq, circle: '[CIRCLE]' });
  return op;
}

// Both cards as lines of text: the stats, one line for each weapon, one with "+" for each weapon that comes with an item
const oldWeapon = (w: Raw) => `${w.wepname}: ${(w.profiles as Raw[]).map((p) => `${p.A} ${p.BS} ${p.D} [${splitRules(String(p.SR)).join(', ')}]`).join(' / ')}`;
const oldLines = (op: Raw): string[] => [
  `M ${glyphify(op.M)} SV ${op.SV} W ${op.W}`, ...(op.weapons as Raw[]).map(oldWeapon),
  ...(op.equipments as Raw[]).filter((e) => e.weapon).map((e) => `+ ${oldWeapon(e.weapon)}`),
];
function newProfile(p: Kt21WeaponProfile): string {
  const dash = (k: 'A' | 'hit' | 'D') => p.blank?.includes(k);
  return `${dash('A') ? '-' : p.A} ${dash('hit') ? '-' : p.hitText ?? `${p.hit}+`} ${dash('D') ? '-' : `${p.D}/${p.DC}`} [${p.SR.join(', ')}]`;
}
const newWeapon = (w: Kt21Weapon) => `${w.name}: ${w.profiles.map(newProfile).join(' / ')}`;
function newLines(c: Kt21Card): string[] {
  const s = c.type.stats;
  const stat = (k: 'M' | 'SV' | 'W', text: string) => (s.blank?.includes(k) ? '-' : text);
  return [
    `M ${c.move ?? stat('M', formatMove(s.mCount, s.mShape))} SV ${stat('SV', `${s.SV}+`)} W ${stat('W', String(s.W))}`,
    ...c.type.weapons.map(newWeapon), ...c.itemWeapons.map((w) => `+ ${newWeapon(w)}`),
  ];
}
const oldText = (c: Card, items: Entry[], cq = false) => oldLines(oldCard(c, items, cq)).join('\n');
const newText = (c: Card, items: Entry[], cq = false) => newLines(kt21Card(c.type, items.map((e) => e.item), cq)).join('\n');

/**
 * Where the app differs from the old page on purpose: the old page does sums with a dash or a "*".
 * [operative, item, the old page's line, the app's line]
 */
const NAMED: [string, string, string, string][] = [
  ['IMP-ESS ESS-PSA', 'CA', 'M - SV 4+ W -', 'M - SV - W -'],
  ['IMP-ESS ESS-PSA', 'BH-STA-RES', 'M - SV - W NaN', 'M - SV - W -'],
  ['IMP-ESS ESS-PSA', 'BS-LA', 'M --● SV - W -', 'M - SV - W -'],
  ['IMP-VG VG-TACASS', 'BH-STA-RES', 'M - SV - W NaN', 'M - SV - W -'],
  ['IMP-VG VG-TACASS', 'BS-LA', 'M --● SV - W -', 'M - SV - W -'],
  ['AEL-HOTA HOTA-KDOY', 'BS-SC', 'Stinger Pistol: 5 NaN+ 0/0 [Rng [PENT], *Stinger]', 'Stinger Pistol: 5 * 0/0 [Rng [PENT], *Stinger]'],
  ['TAU-HC DRN-DS8', 'BS-LA', 'M --● SV 4+ W 9', 'M - SV 4+ W 9'],
  ['TYR-BBRO BBRO-TAC', 'BH-STA-RES', 'M - SV - W NaN', 'M - SV - W -'],
  ['TYR-BBRO BBRO-TAC', 'BS-LA', 'M --● SV - W -', 'M - SV - W -'],
];
const isNamedCase = (c: Card, e: Entry) => NAMED.some(([card, item]) => card === c.name && item === e.raw.eqid);

/** The items whose change the old page never shows on any card. Same as the old page until a book page is read. */
const NO_EFFECT = [
  'shared RE-SS: Seeker Spirit', 'IMP-ESS RE-RVGG: Relic Voltagheist Generator', 'IMP-HC RE-TR: Thorium Rounds', 'IMP-INTS RE-BFG: Bastion Field Generator',
  'IMP-SCT EXB: Extra Blade', 'IMP-SCT HWBP: Heavy Weapon Bipod', 'IMP-SCT TOC: Targeting Ocular*', 'IMP-SCT RE-HEWH: High Explosive Warhead',
  'ORK-GSK BP: Bosspole*', "ORK-GSK TF: Targetin' Fing", 'AEL-VDT SG: Support Grip*', 'CHAOS-BLD IS: Incendiary Shells', 'CHAOS-BLD RE-AB: Alchemyk Bomb*',
  'CHAOS-CULT TW: Trophy Weapon*', 'CHAOS-DAEM TOF: Trinket Of Flux', 'CHAOS-CSM MR: Malefic Rounds', 'CHAOS-WC [BOT]-AET-EW: [BOT] Aetheric - Empyric Ward',
  'TYR-BC HWB: Heavy Weapon Bipod', 'NEC-TW SC: Starfire Core', 'VOT-HKS ACAL: Auto-Calibrator', 'VOT-HKY RE-DSW: Darkstar Weapon',
];

/** Items that name one operative and change the card of another that holds them: the old page leaves that card alone, the app applies them. */
const FOR_ANOTHER: Record<string, number> = {
  'IMP-AES [AP]-AGG': 11, 'IMP-AES [AP]-SWIFT': 11, 'IMP-AES [AP]-DEF': 11, 'CHAOS-BLD RE-AB': 1, 'CHAOS-BLD RE-CR': 1,
  'CHAOS-CULT AG-FLEET-MUT': 6, 'CHAOS-CULT AG-FLEET-TOR': 6, 'CHAOS-CULT AG-CHIT-MUT': 6, 'CHAOS-CULT AG-CHIT-TOR': 6,
  'CHAOS-CULT AG-SINEW-TOR': 6, 'CHAOS-CULT AG-SINEW-MUT': 6, 'CHAOS-CULT AG-BARBED-MUT': 6, 'CHAOS-CULT AG-BARBED-TOR': 6, 'TYR-WB RE-SBI': 8,
};

/** The four profiles whose only rule is "Storm Shield": the old page reads "tor" in it and adds Lethal 5+. */
const STORM = ['IMP-SM DW-SGT', 'IMP-SM DW-FTR', 'IMP-TOE CG-LDR', 'IMP-TOE CG-WAR'];

test('kt21 shown: with no item and Close Quarters off, each of the 553 cards is its datacard', () => {
  assert.equal(cards.length, 553);
  for (const c of cards) {
    const card = kt21Card(c.type, []);
    assert.deepEqual(card, { type: c.type, move: undefined, itemWeapons: [] }, c.name);
    assert.notEqual(card.type, c.type, `${c.name}: a new object`);
    assert.equal(newLines(card).join('\n'), oldText(c, []), c.name);
    assert.equal(new Set(c.base.weapons.map((w: Raw) => w.wepid)).size, c.type.weapons.length, `${c.name}: no weapon id twice, so "wepid:" finds the weapon by the pack's id`);
  }
});

test('kt21 shown: one item on one card gives what the old page gives, for every operative and every item with a change in its team', () => {
  let pairs = 0;
  let changedOld = 0;
  let changedNew = 0;
  let worseSave = 0;
  const differ: [string, string, string, string][] = [];
  const everShown = new Set<string>();
  const items = new Map<string, string>();
  const another: Record<string, number> = {};
  for (const c of cards) {
    const bare = oldText(c, []);
    for (const e of c.list.filter(isMod)) {
      pairs++;
      items.set(e.key, `${e.key}: ${e.raw.eqname}`);
      const was = oldText(c, [e]);
      const now = newText(c, [e]);
      if (was !== bare) { changedOld++; everShown.add(e.key); }
      if (now !== bare) changedNew++;
      if (kt21Card(c.type, [e.item]).type.stats.SV > c.type.stats.SV) worseSave++;
      if (namesAnother(e, c)) {
        assert.equal(was, bare, `${c.name} ${e.raw.eqid}: the old page leaves the card alone`);
        if (now !== bare) another[e.key] = (another[e.key] ?? 0) + 1;
      } else if (was !== now) {
        const [o, n] = [was.split('\n'), now.split('\n')];
        const lines = o.flatMap((line, i) => (line === n[i] ? [] : [i]));
        assert.equal(lines.length, 1, `${c.name} ${e.raw.eqid}\n${was}\n--\n${now}`);
        differ.push([c.name, e.raw.eqid, o[lines[0]], n[lines[0]]]);
        assert.deepEqual(kt21Card(c.type, [e.item]), kt21Card(c.type, []), `${c.name} ${e.raw.eqid}: the card stays as it is, also its numbers`);
      }
    }
  }
  assert.deepEqual(differ, NAMED);
  assert.deepEqual([...items].filter(([key]) => !everShown.has(key)).map(([, name]) => name), NO_EFFECT);
  assert.deepEqual(another, FOR_ANOTHER);
  assert.deepEqual({ pairs, items: items.size, changedOld, changedNew }, { pairs: 11072, items: 185, changedOld: 9005, changedNew: 9087 });
  assert.equal(worseSave, 0, 'no item in the file sets a Save worse than the card\'s');
});

test('kt21 shown: all the items of a card at once give what the old page gives, in the list\'s order and backwards, with and without Close Quarters', () => {
  let runs = 0;
  for (const c of cards) {
    const mine = c.list.filter((e) => isMod(e) && !namesAnother(e, c) && !isNamedCase(c, e));
    for (const order of [mine, mine.toReversed()]) {
      for (const cq of [false, true]) {
        if (cq && STORM.includes(c.name)) continue;
        assert.equal(newText(c, order, cq), oldText(c, order, cq), `${c.name}, ${order.length} items, Close Quarters ${cq}`);
        runs++;
      }
    }
  }
  assert.equal(runs, 4 * 553 - 2 * STORM.length);
});

test('kt21 shown: two items that change the same line give what the old page gives, in both orders', () => {
  let pairs = 0;
  let orderCounts = 0;
  for (const c of cards) {
    const bare = newText(c, []).split('\n');
    const mine = c.list.filter((e) => isMod(e) && !namesAnother(e, c) && !isNamedCase(c, e))
      .map((e) => ({ e, lines: newText(c, [e]).split('\n').flatMap((line, i) => (line === bare[i] ? [] : [i])) }));
    for (const a of mine) {
      for (const b of mine) {
        if (a === b || !a.lines.some((i) => b.lines.includes(i))) continue;
        const now = newText(c, [a.e, b.e]);
        assert.equal(now, oldText(c, [a.e, b.e]), `${c.name}: ${a.e.raw.eqid} then ${b.e.raw.eqid}`);
        pairs++;
        if (now !== newText(c, [b.e, a.e])) orderCounts++;
      }
    }
  }
  assert.deepEqual({ pairs, orderCounts }, { pairs: 54498, orderCounts: 19154 });
});

test('kt21 shown: the order of the items decides when one sets a hit roll and another changes it', () => {
  const c = cards.find((x) => x.name === 'IMP-PHO PHO-INFSGT')!;
  const optics = c.list.find((e) => e.raw.eqid === 'RE-EO')!;
  const concussion = c.list.find((e) => e.raw.eqid === 'BS-SC')!;
  assert.deepEqual([optics.item.effect, concussion.item.effect], [{ type: 'WepMod', target: 'weptype:R', change: 'BS:2+' }, { type: 'WepMod', target: 'weptype:R', change: 'BS:+1' }]);
  const hits = (items: Entry[]) => kt21Card(c.type, items.map((e) => e.item)).type.weapons.filter((w) => w.type === 'ranged').map((w) => w.profiles[0].hit);
  assert.ok(hits([optics, concussion]).every((hit) => hit === 3));
  assert.ok(hits([concussion, optics]).every((hit) => hit === 2));
});

test('kt21 shown: a weapon that comes with an item is listed with the card, unchanged by the other items', () => {
  let pairs = 0;
  for (const c of cards) {
    const mods = c.list.filter((e) => isMod(e) && !namesAnother(e, c) && !isNamedCase(c, e));
    for (const e of c.list.filter((x) => x.raw.weapon)) {
      const card = kt21Card(c.type, [...mods, e].map((x) => x.item));
      assert.deepEqual(card.itemWeapons, [e.item.weapon], `${c.name} ${e.raw.eqid}`);
      for (const cq of [false, true]) {
        if (cq && STORM.includes(c.name)) continue;
        assert.equal(newText(c, [...mods, e], cq), oldText(c, [...mods, e], cq), `${c.name} ${e.raw.eqid}, Close Quarters ${cq}`);
      }
      pairs++;
    }
  }
  assert.equal(pairs, 1591);
});

test('kt21 shown: Close Quarters adds Lethal 5+ to Blast, Splash and Torrent, and not to a Storm Shield', () => {
  assert.deepEqual(closeQuarters(['Rng [PENT]', 'Blast [CIRCLE]']), ['Rng [PENT]', 'Blast [CIRCLE]', CQ_RULE]);
  assert.deepEqual(closeQuarters(['Tor [CIRCLE]']), ['Tor [CIRCLE]', CQ_RULE]);
  assert.deepEqual(closeQuarters(['Torrent [CIRCLE]']), ['Torrent [CIRCLE]', CQ_RULE]);
  assert.deepEqual(closeQuarters(['AP1', 'Splash 1']), ['AP1', 'Splash 1', CQ_RULE]);
  for (const same of [['Blast [CIRCLE]', 'Lethal 4+'], ['Splash 1', 'Lethal5+'], ['Torrent [CIRCLE]', '*Lethal 5+'], ['Storm Shield'], ['Rng [PENT]', 'AP1'], []]) assert.equal(closeQuarters(same), same);
  assert.equal(CQ_RULE, 'Lethal 5+ (CQ)');

  let added = 0;
  const storm: string[] = [];
  for (const c of cards) {
    const was = oldText(c, [], true);
    const card = kt21Card(c.type, [], true);
    added += card.type.weapons.flatMap((w) => w.profiles).filter((p) => p.SR.includes(CQ_RULE)).length;
    if (newLines(card).join('\n') === was) continue;
    storm.push(c.name);
    const shield = c.type.weapons.find((w) => w.name === 'Storm Shield')!;
    assert.deepEqual(shield.profiles.map((p) => p.SR), [['Storm Shield']]);
    assert.equal(was.replace('[Storm Shield, Lethal 5+ (CQ)]', '[Storm Shield]'), newLines(card).join('\n'), c.name);
  }
  assert.deepEqual(storm, STORM);
  assert.equal(added, 137);

  const withWeapon = [...new Set(cards.flatMap((c) => c.list.filter((e) => e.raw.weapon).map((e) => e.item)))];
  const profiles = kt21Card(cards[0].type, withWeapon, true).itemWeapons.flatMap((w) => w.profiles);
  assert.deepEqual([profiles.length, profiles.filter((p) => p.SR.includes(CQ_RULE)).length], [125, 46]);
});

test('kt21 shown: a rule that an item adds counts for Close Quarters, and Close Quarters comes last', () => {
  const c = cards.find((x) => x.name === 'IMP-SCT SCT-SGT')!;
  const shells = c.list.find((e) => e.raw.eqid === 'RE-ISGS')!;
  assert.deepEqual(shells.item.effect, { type: 'WepMod', target: 'wepid:ASG', change: 'SR:Blast [TRI]' });
  const shotgun = (cq: boolean) => kt21Card(c.type, [shells.item], cq).type.weapons.find((w) => w.id === 'ASG')!.profiles[0].SR;
  assert.deepEqual(shotgun(true), [...shotgun(false), CQ_RULE]);
  assert.equal(shotgun(false).at(-1), 'Blast [TRI]');
});

test('kt21 shown: which weapons an item names', () => {
  const w = (id: string, name: string, type: 'ranged' | 'melee', kind?: 'equipment' | 'psychic'): Kt21Weapon => ({ id, name, type, kind, profiles: [] });
  const [gun, pistol, blade, grenade, smite] = [w('LG', 'Hot-Shot Lasgun', 'ranged'), w('TBP', 'Tainted Bolt Pistol', 'ranged'), w('CB', 'Chainblade', 'melee'), w('FG', 'Frag Grenade', 'ranged', 'equipment'), w('SM', 'Smite', 'ranged', 'psychic')];
  const all = [gun, pistol, blade, grenade, smite];
  const named = (target?: string) => all.filter((x) => isNamed(target, x)).map((x) => x.id);
  assert.deepEqual(named('weptype:R'), ['LG', 'TBP'], 'not a grenade, not a psychic attack');
  assert.deepEqual(named('weptype:M'), ['CB']);
  assert.deepEqual(named('wepid:LG,BP'), ['LG'], 'whole ids: BP is not TBP');
  assert.deepEqual(named('wepid:BP,TBP,CB'), ['TBP', 'CB']);
  assert.deepEqual(named('wepid:XLG,TBPX'), [], 'and LG is not XLG');
  assert.deepEqual(named('wepid:'), []);
  assert.deepEqual(named('wepname:hot-shot lasgun'), ['LG']);
  assert.deepEqual(named('wepname:BOLT'), ['TBP'], 'part of the name, in any case');
  assert.deepEqual(named('wepname:blade'), ['CB']);
  for (const none of [undefined, '', 'S', 'M', 'wepname']) assert.deepEqual(named(none), [], String(none));
});

test('kt21 shown: what an item does to a profile, and a dash or "*" stays', () => {
  const p: Kt21WeaponProfile = { A: 4, hit: 3, D: 3, DC: 4, SR: ['Rng [PENT]'] };
  assert.deepEqual(changedProfile(p, 'A:+1'), { ...p, A: 5 });
  assert.deepEqual(changedProfile(p, 'A:1'), { ...p, A: 5 });
  assert.deepEqual(changedProfile(p, 'D:1/0'), { ...p, D: 4 });
  assert.deepEqual(changedProfile(p, 'D:0/-1'), { ...p, DC: 3 });
  assert.deepEqual(changedProfile(p, 'BS:-1'), { ...p, hit: 2 });
  assert.deepEqual(changedProfile(p, 'BS:+1'), { ...p, hit: 4 });
  assert.deepEqual(changedProfile(p, 'BS:2+'), { ...p, hit: 2 });
  assert.deepEqual(changedProfile(p, 'SR:Rending, Brutal'), { ...p, SR: ['Rng [PENT]', 'Rending', 'Brutal'] });
  assert.deepEqual(changedProfile(p, 'SR:Reap 1,Lethal 5+'), { ...p, SR: ['Rng [PENT]', 'Reap 1', 'Lethal 5+'] });
  assert.deepEqual(changedProfile(p, 'BS:-1|D:0/1'), { ...p, hit: 2, DC: 5 });
  assert.deepEqual(changedProfile(p, 'SR:MW1|D:0/-1'), { ...p, DC: 3, SR: ['Rng [PENT]', 'MW1'] });
  for (const nothing of [undefined, '', 'X:1', 'SR', 'APL:3']) assert.deepEqual(changedProfile(p, nothing), p, String(nothing));

  const dash: Kt21WeaponProfile = { A: 0, hit: 0, D: 0, DC: 0, SR: [], blank: ['A', 'hit', 'D'] };
  assert.deepEqual(changedProfile(dash, 'A:+1|BS:+1|D:1/1'), dash);
  assert.deepEqual(changedProfile(dash, 'BS:2+'), dash, 'a hit roll that an item sets does not replace a dash');
  const star: Kt21WeaponProfile = { A: 5, hit: 0, D: 0, DC: 0, SR: ['*Stinger'], hitText: '*' };
  assert.deepEqual(changedProfile(star, 'BS:-1'), star);
  assert.deepEqual(changedProfile(star, 'BS:3+'), star, 'nor a "*"');
  assert.deepEqual(changedProfile(star, 'SR:Silent|A:+1'), { ...star, A: 6, SR: ['*Stinger', 'Silent'] }, 'the numbers it has still change');
});

test('kt21 shown: Move, Save and Wounds, each with a card that has one and a card with a dash', () => {
  const card = (name: string, ...ids: string[]) => {
    const c = cards.find((x) => x.name === name)!;
    const got = kt21Card(c.type, ids.map((id) => c.list.find((e) => e.raw.eqid === id)!.item));
    return { M: got.move, SV: got.type.stats.SV, W: got.type.stats.W, blank: got.type.stats.blank, mCount: got.type.stats.mCount };
  };
  // An Intercessor Sergeant: 3●, Save 3+, 15 Wounds
  assert.deepEqual(card('IMP-INTS INTS-ISGT'), { M: undefined, SV: 3, W: 15, blank: undefined, mCount: 3 });
  assert.deepEqual(card('IMP-INTS INTS-ISGT', 'CT-GR-UY'), { M: undefined, SV: 3, W: 16, blank: undefined, mCount: 3 });
  assert.deepEqual(card('IMP-INTS INTS-ISGT', 'CT-GR-UY', 'BH-STA-RES'), { M: undefined, SV: 3, W: 18, blank: undefined, mCount: 3 });
  assert.deepEqual(card('IMP-INTS INTS-ISGT', 'CT-MZ-RAP'), { M: '3●+▲', SV: 3, W: 15, blank: undefined, mCount: 3 }, 'the Move is text; its number stays the datacard\'s');
  assert.deepEqual(card('IMP-INTS INTS-ISGT', 'CT-MZ-RAP', 'BS-LA'), { M: '3●+▲-●', SV: 3, W: 15, blank: undefined, mCount: 3 }, 'as the old page prints it');
  assert.deepEqual(card('IMP-INTS INTS-ISGT', 'RE-AA'), { M: undefined, SV: 2, W: 15, blank: undefined, mCount: 3 });
  // An Arbites cyber-mastiff's three upgrades, on the mastiff
  assert.deepEqual(card('IMP-AES AES-RVR', '[AP]-SWIFT', '[AP]-DEF'), { M: '3●+●', SV: 3, W: 8, blank: undefined, mCount: 3 });
  // A Tactical Asset has a dash for all three
  assert.deepEqual(card('IMP-VG VG-TACASS', 'BH-STA-RES', 'BS-LA'), { M: undefined, SV: 0, W: 0, blank: ['M', 'APL', 'GA', 'DF', 'SV', 'W'], mCount: 0 });

  // Made-up items, for what the file could say and does not today
  const asset = cards.find((x) => x.name === 'IMP-VG VG-TACASS')!.type;
  const sergeant = cards.find((x) => x.name === 'IMP-INTS INTS-ISGT')!.type;
  const item = (type: string, target?: string, change?: string): Kt21Item => ({ id: 'X', name: 'Made up', text: '', effect: { type, target, change } });
  for (const change of ['4+', '-1']) assert.deepEqual(kt21Card(asset, [item('OpMod', 'SV', change)]), kt21Card(asset, []), `a Save of "-" stays, also for ${change}`);
  assert.equal(kt21Card(sergeant, [item('OpMod', 'SV', '4+')]).type.stats.SV, 4, 'a Save that an item sets replaces the card\'s, better or worse, as on the old page');
  assert.deepEqual(kt21Card(sergeant, [item('OpMod', 'W,SV', '+1,-1')]).type.stats, { ...sergeant.stats, W: 16, SV: 2 }, 'two changes in one item');
  for (const nothing of [item('OpMod', 'APL', '3'), item('OpMod', 'W', '2'), item('OpMod', 'W', '-1'), item('OpMod', 'M', '[TRI]'), item('OpMod', 'SV'), item('OpMod'), item('Ability', 'W', '+1'), item('Weapon')]) {
    assert.deepEqual(kt21Card(sergeant, [nothing]), kt21Card(sergeant, []), JSON.stringify(nothing.effect));
  }
  assert.deepEqual(kt21Card(sergeant, [{ id: 'Y', name: 'No effect at all', text: '' }]), kt21Card(sergeant, []));
});

test('kt21 shown: an item is applied to whoever holds it, also when it names another operative', () => {
  const c = cards.find((x) => x.name === 'IMP-AES AES-PE')!;
  const swift = c.list.find((e) => e.raw.eqid === '[AP]-SWIFT')!;
  assert.equal(swift.raw.opid, 'RVR');
  assert.equal(c.type.equipmentIds?.includes('[AP]-SWIFT'), false, 'the Proctor-Exactant may not take it');
  assert.equal(kt21Card(c.type, [swift.item]).move, '3●+●');
  assert.equal(oldLines(oldCard(c, [swift]))[0], 'M 3● SV 4+ W 9', 'the old page shows the datacard');
});

/**
 * WP-34: ten items whose change in data/kt21.js was corrected against the item's own text and the book.
 * [item, its effect in the pack as "type / target / change", the cards of its team it changes, one card, the lines of that card it changes]
 */
const CORRECTED: [string, string, string[], string, string[]][] = [
  ['IMP-AES BH-OBS', 'Ability /  / ', [], 'AES-PE', []],
  ['AEL-BOK RE-KA', 'WepMod / wepid:SC / SR:Lethal 5+', ['BOK-DAX', 'BOK-DAW'], 'BOK-DAX', ['Shuriken Catapult: 4 2+ 3/4 [Rending, Lethal 5+]']],
  ['CHAOS-LEG BH-DA', 'WepMod / weptype:M / SR:Brutal', ['LEG-CHO', 'LEG-AC', 'LEG-WAR', 'LEG-GNR', 'LEG-HGNR', 'LEG-IB', 'LEG-ANO', 'LEG-BUT', 'LEG-BA', 'LEG-STL'],
    'LEG-WAR', ['Chainsword: 5 3+ 4/5 [Brutal]', 'Fists: 4 3+ 3/4 [Brutal]']],
  ['CHAOS-WC [BOT]-MUT-WS', 'WepMod / weptype:M / D:1/0', ['WC-SOR', 'WC-GNR', 'WC-IB', 'WC-WAR', 'WC-TZC', 'WC-TZFTR', 'WC-TZHB', 'WC-TZIB'],
    'WC-TZFTR', ['Chainsword: 4 4+ 5/5 []', 'Tzaangor Blades: 4 4+ 5/5 [Relentless]']],
  ['VOT-HKS RE-IEX', 'WepMod / wepid:IB,IP / D:1/1', ['HKS-TH', 'HKS-KL', 'HKS-KOG', 'HKS-LOK', 'HKS-LUG', 'HKS-WAR'],
    'HKS-TH', ['Ion Blaster: 4 3+ 4/5 [P1]', 'Ion Pistol: 4 3+ 4/5 [Rng [PENT], P1]']],
  ['AEL-HOTA TC2', 'WepMod / wepid:AG,PW,VB,RF,PS / SR:Lethal 5+', ['HOTA-KAS', 'HOTA-KCD', 'HOTA-KFLAY'], 'HOTA-KCD', ['Razorflail: 4 2+ 4/5 [Brutal, *Flail, Lethal 5+]']],
  ['ORK-KOM RE-SHSL', 'WepMod / wepid:SLB,SLG,DS,SBS / SR:AP1', ['KOM-NOB', 'KOM-BOY', 'KOM-BRE', 'KOM-SNP', 'KOM-DAK'], 'KOM-DAK', ['Dakka Shoota: 5 4+ 3/4 [Unload Slugs, AP1]']],
  ['ORK-KOM RE-MEB', 'WepMod / wepid:SLB,SLG,DS,SBS,RKL / BS:-1', ['KOM-NOB', 'KOM-BOY', 'KOM-BRE', 'KOM-SNP', 'KOM-DAK', 'KOM-RKT'], 'KOM-RKT', ['Rokkit Launcha: 5 3+ 4/5 [AP1, Splash 1]']],
  ['ORK-KOM RE-SC', 'WepMod / wepid:CHP,BC,TCH / SR:Lethal 5+', ['KOM-NOB', 'KOM-BOY', 'KOM-SLA'], 'KOM-NOB', ['Big Choppa: 4 2+ 5/6 [Lethal 5+]']],
  ['CHAOS-WC BH-SAV', 'WepMod / wepid:IBP,WFP,FS,PK,SRC,WFL,F,IBG,TZGA,TZGB,AP,CS,TZB,DAG / SR:Rending', ['WC-SOR', 'WC-GNR', 'WC-IB', 'WC-WAR', 'WC-TZC', 'WC-TZFTR', 'WC-TZHB', 'WC-TZIB'],
    'WC-TZFTR', ['Autopistol: 4 4+ 2/3 [Rng [PENT], Rending]', 'Chainsword: 4 4+ 4/5 [Rending]', 'Tzaangor Blades: 4 4+ 4/5 [Relentless, Rending]']],
];

test('kt21 shown: the ten corrected items change the weapons their text names, on the old page and in the app', () => {
  const wrong: string[] = [];
  for (const [key, effect, changes, one, lines] of CORRECTED) {
    const team = key.split(' ')[0];
    const mine = cards.filter((c) => c.name.startsWith(`${team} `));
    const item = mine[0].list.find((e) => e.key === key)!;
    assert.ok(item, key);
    assert.equal(item.raw.opid, '', `${key}: the old page applies it to whoever holds it`);
    const changed: string[] = [];
    let seen: string[] | undefined;
    for (const c of mine) {
      const [bare, was, now] = [oldText(c, []), oldText(c, [item]), newText(c, [item])];
      assert.equal(now, was, `${c.name} ${key}: the app and the old page agree`);
      if (was !== bare) changed.push(c.type.id);
      const b = bare.split('\n');
      if (c.type.id === one) seen = was.split('\n').filter((line, i) => line !== b[i]);
    }
    const e = item.item.effect;
    const is = { effect: `${e?.type} / ${e?.target ?? ''} / ${e?.change ?? ''}`, changes: changed, lines: seen };
    try { assert.deepEqual(is, { effect, changes, lines }); } catch { wrong.push(`${key}: ${JSON.stringify(is)}`); }
  }
  assert.deepEqual(wrong, []);
  // Every weapon of every Warp Coven operative is in Savage's list: its text says "Weapons this operative is equipped with"
  const coven = cards.filter((c) => c.name.startsWith('CHAOS-WC '));
  const savage = coven[0].list.find((e) => e.key === 'CHAOS-WC BH-SAV')!;
  for (const c of coven) {
    const profiles = kt21Card(c.type, [savage.item]).type.weapons.flatMap((w) => w.profiles);
    assert.ok(profiles.length > 0 && profiles.every((p) => p.SR.at(-1) === 'Rending'), c.name);
  }
});
