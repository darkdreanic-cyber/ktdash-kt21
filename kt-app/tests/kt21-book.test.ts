// Kill Team 2021 against the books (WP-36, WP-39): keyword lines, Leaders, medics, the weapons of the ready-made teams, weapon profiles,
// composition texts, and what a saved roster keeps. The book pages are named in Planning/handoffs/WP-36-kt21-data-by-the-book.md
// and Planning/handoffs/WP-39-kt21-data-by-the-book-2.md.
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
  // No two cards of one kill team print the same line. (A Heavy Gunner whose line ended in GUNNER passed the check above: WP-39)
  const shared: string[] = [];
  for (const k of old) {
    const seen = new Map<string, string>();
    for (const o of opsOf(k)) {
      const line = list(o).join(', ');
      const id = `${o.fireteamid}-${o.opid}`;
      if (seen.has(line)) shared.push(`${seen.get(line)} and ${id}: ${line}`); else seen.set(line, id);
    }
  }
  assert.deepEqual(shared, []);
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

// ---- WP-39: the second set of corrections. The book pages are named in Planning/handoffs/WP-39-kt21-data-by-the-book-2.md

/** The keyword line of 21 more datacards, read on the page: [kill team, card, the line, whether it is a Leader] */
const BOOK2: [string, string, string, boolean][] = [
  ['IMP-NOV', 'NOV-HOS', 'NOVITIATE, IMPERIUM, ADEPTA SORORITAS, <ORDER>, MEDIC, NOVITIATE HOSPITALLER', false],
  ['NEC-HIER', 'HIER-PR', 'HIEROTEK CIRCLE, NECRON, <DYNASTY>, FLY, MEDIC, PLASMACYTE, REANIMATOR', false],
  ['IMP-ECC', 'BS-HGNR', 'ECCLESIARCHY, IMPERIUM, ADEPTUS MINISTORUM, ADEPTA SORORITAS, <ORDER>, BATTLE SISTER, HEAVY GUNNER', false],
  ['IMP-ECC', 'BS-SUP', 'ECCLESIARCHY, IMPERIUM, ADEPTUS MINISTORUM, ADEPTA SORORITAS, <ORDER>, LEADER, BATTLE SISTER, SUPERIOR', true],
  ['TYR-WB', 'WB-LOC', 'WYRMBLADE, TYRANIDS, GENESTEALER CULTS, <CULT>, CULT AGENT, LOCUS', false],
  ['TYR-BBRO', 'BBRO-PRIM', 'BROOD BROTHER, TYRANID, GENESTEALER CULT, BROODCOVEN, LEADER, PRIMUS', true],
  ['CHAOS-FELL', 'FELL-SHA', 'FELLGOR RAVAGER, CHAOS, PSYKER, SHAMAN', false],
  ['AEL-BOK', 'BOK-DAX', 'BLADES OF KHAINE, AELDARI, ASURYANI, LEADER, DIRE AVENGER, EXARCH', true],
  ['AEL-BOK', 'BOK-DAW', 'BLADES OF KHAINE, AELDARI, ASURYANI, DIRE AVENGER, WARRIOR', false],
  ['AEL-BOK', 'BOK-HBX', 'BLADES OF KHAINE, AELDARI, ASURYANI, LEADER, HOWLING BANSHEE, EXARCH', true],
  ['AEL-BOK', 'BOK-HBW', 'BLADES OF KHAINE, AELDARI, ASURYANI, HOWLING BANSHEE, WARRIOR', false],
  ['AEL-BOK', 'BOK-SSX', 'BLADES OF KHAINE, AELDARI, ASURYANI, LEADER, STRIKING SCORPION, EXARCH', true],
  ['AEL-BOK', 'BOK-SSW', 'BLADES OF KHAINE, AELDARI, ASURYANI, STRIKING SCORPION, WARRIOR', false],
  ['IMP-AES', 'AES-RVR', 'EXACTION SQUAD, IMPERIUM, ADEPTUS ARBITES, R-VR CYBER-MASTIFF', false],
  ['IMP-INQ', 'ANC-AES-RVR', 'INQUISITORIAL AGENT, IMPERIUM, ADEPTUS ARBITES, R-VR CYBER-MASTIFF', false],
  ['TYR-HF', 'TS-TRM', 'HIVE FLEET, TYRANID, <HIVE FLEET>, TYRANID SWARM, TERMAGANT', false],
  ['TYR-HF', 'TW-LDR', 'HIVE FLEET, TYRANID, <HIVE FLEET>, SYNAPSE, TYRANID WARRIOR, LEADER', true],
  ['TYR-HF', 'TW-FTR', 'HIVE FLEET, TYRANID, <HIVE FLEET>, SYNAPSE, TYRANID WARRIOR, FIGHTER', false],
  ['TYR-HF', 'TW-HGNR', 'HIVE FLEET, TYRANID, <HIVE FLEET>, SYNAPSE, TYRANID WARRIOR, HEAVY GUNNER', false],
  ['TYR-HF', 'GS-LDR', 'HIVE FLEET, TYRANID, <HIVE FLEET>, GENESTEALER, LEADER', true],
  ['TYR-HF', 'GS-FTR', 'HIVE FLEET, TYRANID, <HIVE FLEET>, GENESTEALER, FIGHTER', false],
];

test("kt21 book: 21 more keyword lines are the datacards', on the old pages and in the app", () => {
  const wrong: string[] = [];
  for (const [teamId, id, line, leader] of BOOK2) {
    const card = cards.find((c) => c.team === teamId && c.id === id)!;
    const type = team(teamId).operatives.find((o) => o.id === id)!;
    assert.ok(card && type, id);
    const is = [card.old.keywords, type.keywords.join(', '), isLeader(type), type.isLeader];
    try { assert.deepEqual(is, [line, line, leader, leader]); } catch { wrong.push(`${id}: ${card.old.keywords}`); }
  }
  assert.deepEqual(wrong, []);
  // In the whole file a comma in a keyword line is followed by a space, and the two misspelt keywords are gone
  assert.deepEqual(cards.filter((c) => /,(?! )|ALEDARI|TERMAGAUNT/.test(c.old.keywords)).map((c) => c.id), []);
  // Who is a Leader did not move: the Battle Sister Superior and the Primus had LEADER before
  assert.equal(cards.filter((c) => list(c.old).includes('LEADER')).length, 99);
});

// The seventeen cards with MEDIC. Spec Ops (js/specops.js, isMedic) gives one re-roll of a Casualty test for each that was deployed and not incapacitated
const MEDICS = ['ESS-REJAD', 'AES-CHI', 'ANC-TS-TSMED', 'ANC-AES-CHI', 'ANC-KAS-MED', 'ANC-VG-MDC', 'KAS-MED', 'NOV-HOS', 'PHO-INFHEL', 'VG-MDC', 'COR-SW', 'PF-MDC', 'BLD-CORPSE', 'BBRO-MDC', 'HIER-TECH', 'HIER-PR', 'HKS-MDC'];

test('kt21 book: seventeen cards have MEDIC, and a saved Hospitaller and a saved Reanimator give their re-roll after a battle', () => {
  assert.deepEqual(cards.filter((c) => /\bMEDIC\b/.test(c.old.keywords)).map((c) => c.id), MEDICS);
  for (const c of cards) assert.equal(team(c.team).operatives.find((o) => o.id === c.id)!.keywords.includes('MEDIC'), MEDICS.includes(c.id), c.id);
  // A campaign saved before the correction: the frozen store, opened by the old pages with Spec Ops
  interface SpecOps { deb: { rows: { op: { opid: string }; deployed: boolean; incap: boolean }[] } | null; openDebrief(roster: object): void; medicRerolls(): number }
  const store = frozen();
  const b = browser(store);
  const before = b.store.get('ktdash21.db');
  const page = visit(b, ['js/specops.js']);
  const scope: { specops?: SpecOps; $applyAsync(): void } = { $applyAsync: () => { /* no digest */ } };
  (page.KTSpecOps as { attach(scope: object): void }).attach(scope);
  const so = scope.specops!;
  // [faction, kill team, the MEDIC operatives of the saved roster, those of them that were deployed]. The frozen Technomancer, a MEDIC before
  // this package too, is marked as not deployed, so before the correction neither roster had a re-roll
  for (const [factionid, killteamid, held, medics] of [['IMP', 'NOV', ['HOS'], ['HOS']], ['NEC', 'HIER', ['PR', 'TECH'], ['PR']]] as const) {
    const saved = store.rosters.find((r) => r.factionid === factionid && r.killteamid === killteamid)!;
    const roster = page.KTLocal.getRoster(saved.rosterid)!;
    for (const opid of held) {
      const o = [...roster.operatives].find((x) => x.opid === opid)!;
      assert.match(String(o.keywords), /, MEDIC, /, opid);
      // The player's own word for <ORDER> or <DYNASTY> still stands in the corrected line
      if (saved.keyword) assert.ok(String(o.keywords).includes(`<${String(saved.keyword)}>`), `${opid}: the player's own keyword`);
      assert.ok(!('keywords' in store.operatives.find((x) => x.rosteropid === o.rosteropid)!), opid);
    }
    so.openDebrief(roster);
    assert.deepEqual([...so.deb!.rows].filter((r) => r.deployed && !r.incap && (held as readonly string[]).includes(r.op.opid)).map((r) => r.op.opid), [...medics], killteamid);
    assert.equal(so.medicRerolls(), medics.length, killteamid);
  }
  // Nothing was written, and the stored text is the same
  assert.deepEqual(b.written, []);
  assert.equal(b.store.get('ktdash21.db'), before);
});

test('kt21 book: four weapon profiles are the datacards\', on the old pages and in the app', () => {
  interface OldProfile { profileid: string | number; A: string; BS: string; D: string; SR: string }
  const oldWeapon = (teamId: string, id: string, wep: string) => (cards.find((c) => c.team === teamId && c.id === id)!.old.weapons.find((w) => w.wepid === wep)! as OldWep & { profiles: OldProfile[] });
  const appWeapon = (teamId: string, id: string, wep: string) => (team(teamId).operatives.find((o) => o.id === id) as Kt21Operative).weapons.find((w) => w.id === wep)!;
  const line = (teamId: string, id: string, wep: string) => { const w = oldWeapon(teamId, id, wep); assert.equal(w.profiles.length, 1); const p = w.profiles[0]; return `${p.A} ${p.BS} ${p.D} ${p.SR}`; };
  // Compendium 15: the Incursor Sergeant's carbine is the Warrior's with a better hit roll
  assert.equal(line('IMP-SM', 'INC-SGT', 'OBC'), '4 2+ 3/4 No Cover');
  assert.equal(line('IMP-SM', 'INC-WAR', 'OBC'), '4 3+ 3/4 No Cover');
  // Compendium 17: the Heavy Intercessor's Heavy Bolter has P1, as the Tactical Marine's has in this file
  assert.equal(line('IMP-SM', 'HINT-HGNR', 'HB'), '5 3+ 4/5 Hvy, Fus, P1');
  assert.equal(line('IMP-SM', 'HINT-HGNR', 'HB'), line('IMP-SM', 'TAC-HGNR', 'HB'));
  // Compendium 47: the Ranger Alpha's Galvanic Rifle is the Ranger Trooper's with a better hit roll
  assert.equal(line('IMP-FW', 'SKR-ALP', 'GR'), '4 2+ 3/4 Hvy, P1');
  assert.equal(line('IMP-FW', 'SKR-TRP', 'GR'), '4 3+ 3/4 Hvy, P1');
  // Compendium 48: the Vanguard Alpha's Radium Carbine is the Vanguard Trooper's with a better hit roll
  assert.equal(line('IMP-FW', 'SKV-ALP', 'RC'), '4 2+ 2/3 Rending');
  assert.equal(line('IMP-FW', 'SKV-TRP', 'RC'), '4 3+ 2/3 Rending');
  // The app reads the same numbers and rules: what its card and its dice calculator use
  const app = (teamId: string, id: string, wep: string) => { const p = appWeapon(teamId, id, wep).profiles[0]; return [p.A, p.hit, p.D, p.DC, [...p.SR, ...(p.crit ?? [])].join(', ')]; };
  assert.deepEqual(app('IMP-SM', 'INC-SGT', 'OBC'), [4, 2, 3, 4, 'No Cover']);
  assert.deepEqual(app('IMP-SM', 'HINT-HGNR', 'HB'), app('IMP-SM', 'TAC-HGNR', 'HB'));
  assert.ok(String(app('IMP-SM', 'HINT-HGNR', 'HB')[4]).split(', ').includes('P1'));
  assert.deepEqual(app('IMP-FW', 'SKR-ALP', 'GR').slice(2), app('IMP-FW', 'SKR-TRP', 'GR').slice(2));
  assert.ok(String(app('IMP-FW', 'SKR-ALP', 'GR')[4]).split(', ').includes('P1'));
  assert.deepEqual(app('IMP-FW', 'SKV-ALP', 'RC'), [4, 2, 2, 3, 'Rending']);
  // Left as it is on purpose: the Compendium update 1.4 changes the Tempestus Scion Comms' gun butt from the printed 4+ to 3+
  assert.equal(line('IMP-IG', 'TS-COMMS', 'GB'), '3 3+ 2/3 ');
});

test('kt21 book: one weapon name and the misprints of three composition texts are corrected', () => {
  // Into the Dark 58: the Kroot Heavy Gunner's second gun, on the card as in the team's text
  const gunner = cards.find((c) => c.team === 'TAU-FSKB' && c.id === 'FSKB-HGNR')!.old;
  assert.deepEqual([...gunner.weapons].map((w) => [w.wepid, w.wepname]), [['DV', 'Dvorgite Skinner'], ['LT', 'Londaxi Tribalest'], ['BL', 'Blade']]);
  assert.match(oldTeam('TAU-FSKB').killteamcomp, /<li>Londaxi Tribalest; Blade<\/li>/);
  assert.equal((team('TAU-FSKB').operatives.find((o) => o.id === 'FSKB-HGNR') as Kt21Operative).weapons.find((w) => w.id === 'LT')!.name, 'Londaxi Tribalest');
  // Space Hulk Veterans (home-made): the two texts now say the same, and name the weapon as the Gunner's card does
  const shv = oldTeam('HBR-SHV');
  assert.equal(shv.fireteams.length, 1);
  assert.equal(shv.fireteams[0].fireteamcomp, shv.killteamcomp);
  assert.match(shv.killteamcomp, /<li>Storm Bolter and Cyclone Missile Launcher<\/li>/);
  assert.match(shv.killteamcomp, /Your kill team can only include up to one SPACE HULK VETERAN GUNNER/);
  assert.ok(opsOf(shv).find((o) => o.opid === 'GNR')!.weapons.some((w) => w.wepname === 'Cyclone Missile Launcher'));
  // Warpdivers (home-made): the text names the Trooper's shotgun as his card does
  const wdr = oldTeam('HBR-WDR');
  assert.match(wdr.killteamcomp, /<ul>Crusher shotgun<\/ul>/);
  assert.ok(opsOf(wdr).find((o) => o.opid === 'WDT')!.weapons.some((w) => w.wepname === 'Crusher shotgun'));
  // Hive Fleet, Compendium 153: the Tyranid Swarm text names the Termagant as his card does
  const swarm = oldTeam('TYR-HF').fireteams.find((f) => f.fireteamid === 'TS')!;
  assert.match(swarm.fireteamcomp, /TERMAGANT each separately equipped with Claws/);
  assert.match(swarm.fireteamcomp, /Each TERMAGANT operative equipped with a Devourer counts as two selections\./);
  assert.equal(caps(opsOf(oldTeam('TYR-HF')).find((o) => o.opid === 'TRM')!.opname), 'TERMAGANT');
  // None of the old spellings is left anywhere in the file, nor in what the app reads from it
  const gone = /Trabalest|Laumcher|onluce|Chrusher|TERMAGAUNT|ALEDARI|HIVE FLEET,TYRANID/;
  assert.doesNotMatch(source, gone);
  assert.doesNotMatch(JSON.stringify(teams), gone);
});

test('kt21 book: a saved roster keeps every id it holds, and shows the corrected profile and name', () => {
  const store = frozen();
  const b = browser(store);
  const local = visit(b).KTLocal;
  type Shown = { opid: string; fireteamid: string; rosteropid: string; wepids: unknown; weapons: { wepid: string; wepname: string; profiles: { BS: string; D: string; SR: string }[] }[] };
  const saved = (factionid: string, killteamid: string, fireteamid: string, opid: string) => {
    const r = store.rosters.find((x) => x.factionid === factionid && x.killteamid === killteamid)!;
    const o = ([...local.getRoster(r.rosterid)!.operatives] as unknown as Shown[]).find((x) => x.fireteamid === fireteamid && x.opid === opid)!;
    // The record is the one that was stored: the same weapon ids, and no weapon name or number in it
    const record = store.operatives.find((x) => x.rosteropid === o.rosteropid)!;
    assert.equal(o.wepids, record.wepids);
    assert.deepEqual(Object.keys(record).filter((key) => /wepname|profiles|keywords|^D$|^SR$/.test(key)), []);
    return { o, record };
  };
  const sgt = saved('IMP', 'SM', 'INC', 'SGT');
  assert.equal(sgt.record.wepids, 'OBC,CB');
  assert.equal(sgt.o.weapons.find((w) => w.wepid === 'OBC')!.profiles[0].D, '3/4');
  const gunner = saved('IMP', 'SM', 'HINT', 'HGNR');
  assert.equal(gunner.record.wepids, 'EHB,HB,HHB,F');
  assert.equal(gunner.o.weapons.find((w) => w.wepid === 'HB')!.profiles[0].SR, 'Hvy, Fus, P1');
  const alpha = saved('IMP', 'FW', 'SKV', 'ALP');
  assert.equal(alpha.record.wepids, 'AP,PBP,RC,RP,AM,GB,PW,TG');
  assert.equal(alpha.o.weapons.find((w) => w.wepid === 'RC')!.profiles[0].BS, '2+');
  const kroot = saved('TAU', 'FSKB', 'FSKB', 'HGNR');
  assert.equal(kroot.record.wepids, 'DV,BL');
  // The frozen Ranger Alpha carries no Galvanic Rifle, and the frozen Kroot Heavy Gunner no Tribalest: both keep exactly what they hold
  assert.equal(saved('IMP', 'FW', 'SKR', 'ALP').record.wepids, 'AP,AM');
  assert.ok(!kroot.o.weapons.some((w) => w.wepid === 'LT'));
  assert.deepEqual(b.written, []);
});
