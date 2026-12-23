// Kill Team 2021 against the books (WP-36): keyword lines, Leaders, the weapons of the ready-made teams, one composition text,
// and what a saved roster keeps. The book pages are named in Planning/handoffs/WP-36-kt21-data-by-the-book.md.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { convertKtdash21, parseKt21Data } from '../src/data/ktdash21.ts';
import { isLeader, kt21 } from '../src/rulesets/kt21/index.ts';
import { BEFORE_WP36, browser, frozen, visit } from './fixtures/old-pages.ts';
import type { Kt21Operative, Kt21Team, Roster } from '../src/core/types.ts';

interface OldWep { wepid: string; wepname: string; weptype: string; isdefault: string | number; isselected: boolean }
interface OldOp { fireteamid: string; opid: string; opname: string; keywords: string; weapons: OldWep[] }
interface OldTeam { factionid: string; killteamid: string; killteamname: string; killteamcomp: string; fireteams: { fireteamid: string; fireteamcomp: string; operatives: OldOp[] }[] }
interface Fill { starter(f: string, k: string): { parts: { ops: { op: OldOp; weapons: OldWep[] }[] }[] }; rest(r: object): { op: OldOp }[] }
const source = readFileSync(new URL('../../data/kt21.js', import.meta.url), 'utf8');
const page: { window?: object; KT21DATA?: { killteams: OldTeam[] }; KTFill?: Fill } = {};
page.window = page;
vm.createContext(page);
vm.runInContext(source, page);
vm.runInContext(readFileSync(new URL('../../js/fill-team.js', import.meta.url), 'utf8'), page);
const fill = page.KTFill!;
// The old page's arrays are of another realm, which deepEqual calls unequal to ours: every list below is made anew
const old = [...page.KT21DATA!.killteams];
const teams = convertKtdash21(parseKt21Data(source)).teams as Kt21Team[];
const team = (id: string) => teams.find((t) => t.id === id)!;
const oldTeam = (id: string) => old.find((k) => `${k.factionid}-${k.killteamid}` === id)!;
const cards = old.flatMap((k) => [...k.fireteams].flatMap((f) => [...f.operatives].map((o) => ({ team: `${k.factionid}-${k.killteamid}`, id: `${f.fireteamid}-${o.opid}`, old: o }))));
const caps = (s: string) => s.toUpperCase().replace(/\u2019/g, "'").replace(/\s+/g, ' ').trim();
const list = (o: OldOp) => o.keywords.split(',').map((k) => caps(k));
const opsOf = (k: OldTeam) => [...k.fireteams].flatMap((f) => [...f.operatives]);
const ready = (id: string) => { const k = oldTeam(id); return [...fill.starter(k.factionid, k.killteamid).parts].flatMap((p) => [...p.ops]); };
const roster = (ids: string[]): Roster => ({
  id: 'r', edition: 'kt21', schemaVersion: 1, name: 'r', packId: 'p', teamId: 't', equipmentIds: [], settings: {}, createdAt: '', updatedAt: '',
  operatives: ids.map((id, i) => ({ uid: `u${i}`, typeId: id, weaponIds: [], equipmentIds: [] })),
});

/** The keyword line of fifteen datacards, read on the page: [kill team, card, the line, whether it is a Leader] */
const BOOK: [string, string, string, boolean][] = [
  ['CHAOS-CSM', 'CSM-AC', 'TRAITOR SPACE MARINE, CHAOS, HERETIC ASTARTES, <LEGION>, LEADER, CHAOS SPACE MARINE, ASPIRING CHAMPION', true],
  ['IMP-HC', 'HC-SKVA', 'HUNTER CLADE, IMPERIUM, ADEPTUS MECHANICUS, <FORGE WORLD>, LEADER, SKITARII, VANGUARD, ALPHA', true],
  ['IMP-FW', 'SIC-INFPRI', 'FORGE WORLD, IMPERIUM, ADEPTUS MECHANICUS, <FORGE WORLD>, SKITARII, LEADER, SICARIAN, INFILTRATOR, PRINCEPS', true],
  ['IMP-SM', 'INC-SGT', 'SPACE MARINE, IMPERIUM, ADEPTUS ASTARTES, <CHAPTER>, PRIMARIS, LEADER, INCURSOR, SERGEANT', true],
  ['IMP-SM', 'HINT-WAR', 'SPACE MARINE, IMPERIUM, ADEPTUS ASTARTES, <CHAPTER>, PRIMARIS, HEAVY INTERCESSOR, WARRIOR', false],
  ['IMP-SM', 'HINT-HGNR', 'SPACE MARINE, IMPERIUM, ADEPTUS ASTARTES, <CHAPTER>, PRIMARIS, HEAVY INTERCESSOR, HEAVY GUNNER', false],
  ['ORK-GSK', 'CK-NOB', 'GREENSKIN, ORK, <CLAN>, LEADER, CLAN KOMMANDO, KOMMANDO NOB', true],
  ['IMP-IG', 'GM-SGT', 'IMPERIAL GUARD, IMPERIUM, ASTRA MILITARUM, <REGIMENT>, LEADER, GUARDSMAN, SERGEANT', true],
  ['IMP-IG', 'TS-COMMS', 'IMPERIAL GUARD, IMPERIUM, ASTRA MILITARUM, <TEMPESTUS REGIMENT>, TEMPESTUS SCION, COMMS', false],
  ['IMP-NOV', 'NOV-DIA', 'NOVITIATE, IMPERIUM, ADEPTA SORORITAS, <ORDER>, NOVITIATE DIALOGUS', false],
  ['AEL-CW', 'DA-EXA', 'CRAFTWORLD, AELDARI, ASURYANI, <CRAFTWORLD>, LEADER, DIRE AVENGER, EXARCH', true],
  ['TAU-HC', 'PF-SU', "HUNTER CADRE, T'AU, <SEPT>, LEADER, PATHFINDER, SHAS'UI", true],
  ['TYR-BBRO', 'BBRO-GNR', 'BROOD BROTHER, TYRANID, GENESTEALER CULT, BROODGUARD, GUNNER', false],
  ['TYR-HF', 'TS-HRM', 'HIVE FLEET, TYRANID, <HIVE FLEET>, TYRANID SWARM, HORMAGAUNT', false],
  ['VOT-HKY', 'HKY-BOMB', 'HERNKYN YAEGIR, VOTANN, BOMBAST', false],
];

test("kt21 book: fifteen keyword lines are the datacards', on the old pages and in the app", () => {
  const wrong: string[] = [];
  for (const [teamId, id, line, leader] of BOOK) {
    const card = cards.find((c) => c.team === teamId && c.id === id)!;
    const type = team(teamId).operatives.find((o) => o.id === id)!;
    assert.ok(card && type, id);
    const is = [card.old.keywords, type.keywords.join(', '), isLeader(type), type.isLeader];
    try { assert.deepEqual(is, [line, line, leader, leader]); } catch { wrong.push(`${id}: ${card.old.keywords}`); }
  }
  assert.deepEqual(wrong, []);
  assert.equal(cards.length, 553);
});

// A card with one of these words in its name leads a kill team, unless it is on the list below
const LEADS = /\b(LEADER|SERGEANT|SERGEANT-AT-ARMS|CHAMPION|ALPHA|SUPERIOR|EXARCH|NOB|PRINCEPS|JUSTICAR|THEYN|CHIEFTAIN|ARCHSYBARITE|SYBARITE|HEKATRIX|FELARCH|SHAS'UI|SHAS'VRE|KILL-BROKER|CAPTAIN|PROCTOR-EXACTANT|DEMAGOGUE|IRONHORN|NIGHTFIEND|VISIONARY|INTERROGATOR|SORCERER|PATRIARCH|MAGUS|PRIMUS|COMMANDER|CHRONOMANCER|PSYCHOMANCER|TECHNOMANCER|LEAD PLAYER|BLOODREAPER|PLAGUERIDDEN|ALLURESS|ELUCIA VHANE|VULGRAR)\b/;
// Named like a Leader and not one: Strike Force Justian and Warp Coven choose theirs before the battle (their texts say so),
// a Stealth Battlesuit team is led by its Shas'vre, and the Tzaangor Champion of a Warp Coven leads nobody
const NAMED_NOT_LEADER = ['SFJ-CAP', 'SFJ-SGT', 'SBS-SU', 'WC-SOR', 'WC-TZC'];
// A Leader whose name does not say so
const LEADER_NOT_NAMED = ['TS-SGT', 'SPE-SPN', 'PH-IR', 'LEG-CHO', 'TZA-TB', 'ATP-PRI', 'WDR-WDV'];

test('kt21 book: a card named Sergeant, Champion, Alpha and the like has LEADER, and no other card has', () => {
  const leads = (o: OldOp) => list(o).includes('LEADER');
  assert.deepEqual(cards.filter((c) => LEADS.test(caps(c.old.opname)) && !leads(c.old)).map((c) => c.id), NAMED_NOT_LEADER);
  assert.deepEqual(cards.filter((c) => !LEADS.test(caps(c.old.opname)) && leads(c.old)).map((c) => c.id), LEADER_NOT_NAMED);
  assert.equal(cards.filter((c) => leads(c.old)).length, 99);
  // The app and the old page agree on who leads
  for (const c of cards) assert.equal(isLeader(team(c.team).operatives.find((o) => o.id === c.id)), /\bLEADER\b/.test(c.old.keywords), c.id);
});

test("kt21 book: the last keyword of a card is never another card's name", () => {
  const found: string[] = [];
  for (const k of old) {
    const all = opsOf(k);
    for (const o of all) {
      const last = list(o).at(-1)!;
      const me = caps(o.opname);
      const words = (s: string) => s.split(/[ -]/);
      const mine = me === last || me.endsWith(` ${last}`) || words(last).every((w) => words(me).includes(w));
      const whose = all.filter((x) => caps(x.opname) !== me && (caps(x.opname) === last || caps(x.opname).endsWith(` ${last}`)));
      if (whose.length && !mine) found.push(`${o.fireteamid}-${o.opid} ${last}`);
    }
  }
  assert.deepEqual(found, []);
});

test('kt21 book: three kill teams have no Leader card, and every other ready-made team has one Leader', () => {
  assert.deepEqual(teams.filter((t) => !t.operatives.some(isLeader)).map((t) => t.id), ['IMP-SFJ', 'CHAOS-WC', 'HBR-AEF']);
  const count: Record<string, number> = {};
  for (const t of teams) { const n = ready(t.id).filter((o) => /\bLEADER\b/.test(o.op.keywords)).length; if (n !== 1) count[t.id] = n; }
  // Warpdivers is a home-made team whose two Veterans both lead
  assert.deepEqual(count, { 'IMP-SFJ': 0, 'CHAOS-WC': 0, 'HBR-AEF': 0, 'HBR-WDR': 2 });
  // Traitor Space Marines: the ready-made team has its Leader, no warning, and a Cultist Champion is not given a second one
  const csm = team('CHAOS-CSM');
  const full = kt21.fillTeam(roster([]), csm).map((o) => o.typeId);
  assert.equal(full.filter((id) => id === 'CSM-AC').length, 1);
  assert.deepEqual(kt21.validate(roster(full), csm).filter((i) => i.code === 'leader'), []);
  assert.ok(!kt21.fillTeam(roster(['CC-CHA']), csm).some((o) => o.typeId === 'CSM-AC'));
  const k = oldTeam('CHAOS-CSM');
  const champion = opsOf(k).find((o) => o.opid === 'CHA')!;
  assert.ok(![...fill.rest({ rosterid: 'r', factionid: k.factionid, killteamid: k.killteamid, operatives: [{ ...champion, optype: champion.opname }] })].some((o) => o.op.opid === 'AC'));
});

/** The lines of the list under "<NAME> ... equipped with one of the following options:", as "a; b" in small letters */
function options(text: string, name: string): string[] {
  const at = text.indexOf(name);
  assert.ok(at >= 0, name);
  const after = text.slice(at);
  assert.match(after.slice(0, 200).replace(/\s+/g, ' '), /equipped with one of the following options:/);
  const ul = after.slice(after.indexOf('<ul>') + 4, after.indexOf('</ul>'));
  return [...ul.matchAll(/<li>([^<]*)<\/li>/g)].map((m) => m[1].trim().toLowerCase().replace(/ and /g, '; '));
}
// [kill team, card, its name in the composition text, the weapons of the ready-made team, how many of that card the team has]
const CARRIES: [string, string, string, string, number][] = [
  ['IMP-KAS', 'KAS-SGT', 'KASRKIN SERGEANT', 'plasma pistol; chainsword', 1],
  ['CHAOS-BLD', 'BLD-CHIEF', 'TRAITOR CHIEFTAIN', 'plasma pistol; improvised blade', 1],
  ['CHAOS-NC', 'NC-VIS', 'NIGHT LORD VISIONARY', 'plasma pistol; nostraman chainblade', 1],
  ['VOT-HKY', 'HKY-WAR', 'YAEGIR WARRIOR', 'bolt revolver; plasma knife', 3],
];

test('kt21 book: three ready-made Leaders and the Yaegir Warrior carry one of the options their book gives', () => {
  for (const [teamId, id, name, weapons, n] of CARRIES) {
    const allowed = options(oldTeam(teamId).killteamcomp, name);
    assert.ok(allowed.length >= 2, id);
    const onOldPage = ready(teamId).filter((o) => `${o.op.fireteamid}-${o.op.opid}` === id).map((o) => [...o.weapons].map((w) => w.wepname.toLowerCase()).join('; '));
    assert.deepEqual(onOldPage, Array.from({ length: n }, () => weapons), id);
    assert.ok(allowed.includes(weapons), `${id}: ${weapons} is not one of ${allowed.join(' | ')}`);
    const type = team(teamId).operatives.find((o) => o.id === id)!;
    const inApp = kt21.fillTeam(roster([]), team(teamId)).filter((o) => o.typeId === id).map((o) => o.weaponIds.map((w) => type.weapons.find((x) => x.id === w)!.name.toLowerCase()).join('; '));
    assert.deepEqual(inApp, onOldPage, id);
  }
  // The Yaegir Warrior: one option is marked as carried from the start, on the old page and in the app, and a new Warrior has it
  const warrior = cards.find((c) => c.id === 'HKY-WAR')!.old;
  assert.deepEqual([...warrior.weapons].map((w) => [w.wepid, Number(w.isdefault), w.isselected]), [['BR', 1, true], ['BSG', 0, false], ['F', 0, false], ['PK', 1, true]]);
  const type = team('VOT-HKY').operatives.find((o) => o.id === 'HKY-WAR') as Kt21Operative;
  assert.deepEqual(kt21.newRosterOperative(type).weaponIds, ['BR', 'PK']);
  // In the whole file a mark for the old page and a mark for the app go together
  for (const c of cards) for (const w of c.old.weapons) assert.equal(Number(w.isdefault) === 1, w.isselected === true, `${c.id} ${w.wepid}`);
});

test('kt21 book: the Sergeant-at-Arms has the shotgun and hatchet, or one pistol and one blade', () => {
  const k = oldTeam('IMP-INB');
  assert.equal(k.fireteams.length, 1);
  assert.equal(k.fireteams[0].fireteamcomp, k.killteamcomp);
  const plain = (s: string) => s.replace(/<[^>]*>|[•*]/g, ' ').replace(/\s+/g, ' ');
  for (const text of [plain(k.killteamcomp), plain(team('IMP-INB').composition ?? '')]) {
    assert.match(text, /equipped with the following: Navis shotgun; Navis hatchet Or one option from each of the following: Bolt pistol or heirloom autopistol Chainsword or power weapon 11 IMPERIAL NAVY BREACHER operatives selected from the following list: NAVIS ARMSMAN NAVIS AXEJACK NAVIS C\.A\.T\. UNIT /);
    assert.match(text, /include a NAVIS GHEISTSKULL operative if it also includes a NAVIS VOID-JAMMER operative, and it can only include a NAVIS C\.A\.T\. UNIT operative/);
    assert.doesNotMatch(text, /NAVY GHEISTSKULL|fromthe|CAT\. UNIT|VOID JAMMER/);
  }
  // No list item is left open and empty
  assert.doesNotMatch(k.killteamcomp, /<li>\s*<\/ul>/);
});

test('kt21 book: a saved roster keeps the weapons it holds, and gets the corrected keyword line', () => {
  const store = frozen();
  const local = visit(browser(store)).KTLocal;
  const names: Record<string, string> = { 'PP,PW': 'Plasma Pistol, Power Weapon', 'BP,NCB': 'Bolt Pistol, Nostraman Chainblade', 'BR,BSG,F,PK': 'Bolt Revolver, Bolt Shotgun, Fists, Plasma Knife' };
  let n = 0;
  for (const [factionid, killteamid, opid, today, then] of BEFORE_WP36) {
    const saved = store.rosters.find((r) => r.factionid === factionid && r.killteamid === killteamid)!;
    const shown = [...local.getRoster(saved.rosterid)!.operatives].filter((o) => o.opid === opid);
    assert.ok(shown.length > 0, opid);
    for (const o of shown) {
      n++;
      // What is stored is what was saved before the correction, and the old page shows exactly those weapons
      assert.equal(store.operatives.find((x) => x.rosteropid === o.rosteropid)!.wepids, then);
      assert.equal([...o.weapons].map((w) => w.wepname).join(', '), names[then]);
    }
    // "Fill my team" gives the corrected weapons today
    const made = ready(`${factionid}-${killteamid}`).filter((o) => o.op.opid === opid).map((o) => [...o.weapons].map((w) => w.wepid).join(','));
    assert.deepEqual(made, shown.map(() => today));
  }
  assert.equal(n, 6);
  // Keywords are not stored: the saved Aspiring Champion is the same record, and its card now says LEADER
  assert.ok(store.operatives.every((o) => !('keywords' in o)));
  const csm = store.rosters.find((r) => r.factionid === 'CHAOS' && r.killteamid === 'CSM')!;
  const champion = [...local.getRoster(csm.rosterid)!.operatives].find((o) => o.opid === 'AC')!;
  assert.match(String(champion.keywords), /, LEADER, CHAOS SPACE MARINE, ASPIRING CHAMPION$/);
  assert.equal(champion.wepids, store.operatives.find((x) => x.rosteropid === champion.rosteropid)!.wepids);
});
