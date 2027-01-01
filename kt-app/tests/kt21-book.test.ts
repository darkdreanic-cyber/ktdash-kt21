// Kill Team 2021 against the books (WP-36, WP-39): keyword lines, Leaders, medics, the weapons of the ready-made teams, weapon profiles,
// composition texts, and what a saved roster keeps. The book pages are named in Planning/handoffs/WP-36-kt21-data-by-the-book.md
// and in WP-39-kt21-data-by-the-book-2.md and WP-61-kt21-data-by-the-book-3.md of the same folder.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { convertKtdash21, parseKt21Data } from '../src/data/ktdash21.ts';
import { isLeader, kt21 } from '../src/rulesets/kt21/index.ts';
import { BEFORE_WP36, BEFORE_WP61, browser, frozen, visit } from './fixtures/old-pages.ts';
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
  assert.equal(cards.length, 540);
});

// A card with one of these words in its name leads a kill team, unless it is on the list below
const LEADS = /\b(LEADER|SERGEANT|SERGEANT-AT-ARMS|CHAMPION|ALPHA|SUPERIOR|EXARCH|NOB|PRINCEPS|JUSTICAR|THEYN|CHIEFTAIN|ARCHSYBARITE|SYBARITE|HEKATRIX|FELARCH|SHAS'UI|SHAS'VRE|KILL-BROKER|CAPTAIN|PROCTOR-EXACTANT|DEMAGOGUE|IRONHORN|NIGHTFIEND|VISIONARY|INTERROGATOR|SORCERER|PATRIARCH|MAGUS|PRIMUS|COMMANDER|CHRONOMANCER|PSYCHOMANCER|TECHNOMANCER|LEAD PLAYER|BLOODREAPER|PLAGUERIDDEN|ALLURESS|ELUCIA VHANE|VULGRAR)\b/;
// Named like a Leader and not one: Strike Force Justian and Warp Coven choose theirs before the battle (their texts say so),
// a Stealth Battlesuit team is led by its Shas'vre, and the Tzaangor Champion of a Warp Coven leads nobody
const NAMED_NOT_LEADER = ['SFJ-CAP', 'SFJ-SGT', 'SBS-SU', 'WC-SOR', 'WC-TZC'];
// A Leader whose name does not say so
const LEADER_NOT_NAMED = ['TS-SGT', 'SPE-SPN', 'PH-IR', 'LEG-CHO', 'TZA-TB', 'ATP-PRI'];

test('kt21 book: a card named Sergeant, Champion, Alpha and the like has LEADER, and no other card has', () => {
  const leads = (o: OldOp) => list(o).includes('LEADER');
  assert.deepEqual(cards.filter((c) => LEADS.test(caps(c.old.opname)) && !leads(c.old)).map((c) => c.id), NAMED_NOT_LEADER);
  assert.deepEqual(cards.filter((c) => !LEADS.test(caps(c.old.opname)) && leads(c.old)).map((c) => c.id), LEADER_NOT_NAMED);
  assert.equal(cards.filter((c) => leads(c.old)).length, 97);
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

test('kt21 book: two kill teams have no Leader card, and every other ready-made team has one Leader', () => {
  assert.deepEqual(teams.filter((t) => !t.operatives.some(isLeader)).map((t) => t.id), ['IMP-SFJ', 'CHAOS-WC']);
  const count: Record<string, number> = {};
  for (const t of teams) { const n = ready(t.id).filter((o) => /\bLEADER\b/.test(o.op.keywords)).length; if (n !== 1) count[t.id] = n; }
  assert.deepEqual(count, { 'IMP-SFJ': 0, 'CHAOS-WC': 0 });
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
  assert.equal(cards.filter((c) => list(c.old).includes('LEADER')).length, 97);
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

test('kt21 book: one weapon name and the misprint of one composition text are corrected', () => {
  // Into the Dark 58: the Kroot Heavy Gunner's second gun, on the card as in the team's text
  const gunner = cards.find((c) => c.team === 'TAU-FSKB' && c.id === 'FSKB-HGNR')!.old;
  assert.deepEqual([...gunner.weapons].map((w) => [w.wepid, w.wepname]), [['DV', 'Dvorgite Skinner'], ['LT', 'Londaxi Tribalest'], ['BL', 'Blade']]);
  assert.match(oldTeam('TAU-FSKB').killteamcomp, /<li>Londaxi Tribalest; Blade<\/li>/);
  assert.equal((team('TAU-FSKB').operatives.find((o) => o.id === 'FSKB-HGNR') as Kt21Operative).weapons.find((w) => w.id === 'LT')!.name, 'Londaxi Tribalest');
  // Hive Fleet, Compendium 153: the Tyranid Swarm text names the Termagant as his card does
  const swarm = oldTeam('TYR-HF').fireteams.find((f) => f.fireteamid === 'TS')!;
  assert.match(swarm.fireteamcomp, /TERMAGANT each separately equipped with Claws/);
  assert.match(swarm.fireteamcomp, /Each TERMAGANT operative equipped with a Devourer counts as two selections\./);
  assert.equal(caps(opsOf(oldTeam('TYR-HF')).find((o) => o.opid === 'TRM')!.opname), 'TERMAGANT');
  // None of the old spellings is left anywhere in the file, nor in what the app reads from it
  const gone = /Trabalest|TERMAGAUNT|ALEDARI|HIVE FLEET,TYRANID/;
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

// ---- WP-61: the third set of corrections. The book pages are named in Planning/handoffs/WP-61-kt21-data-by-the-book-3.md

const byId = (teamId: string, id: string) => {
  const o = cards.find((c) => c.team === teamId && c.id === id)?.old as (OldOp & Record<string, string>) | undefined;
  const app = team(teamId)?.operatives.find((x) => x.id === id) as Kt21Operative | undefined;
  assert.ok(o && app, `${teamId} ${id}`);
  return { o, app };
};
type FullWep = OldWep & { profiles: { profileid: string; name: string; A: string; BS: string; D: string; SR: string }[] };
const wepOf = (teamId: string, id: string, wep: string) => {
  const { o, app } = byId(teamId, id);
  return { old: [...o.weapons].find((w) => w.wepid === wep) as FullWep, app: app.weapons.find((w) => w.id === wep)! };
};

/** One value of a datacard's top line: [kill team, card, field, value] */
const STATS3: [string, string, 'APL' | 'W', number][] = [
  ['ORK-GSK', 'SPE-SPN', 'W', 11], ['CHAOS-TS', 'RUB-SOR', 'APL', 3], ['TYR-BC', 'NH-LDR', 'W', 8],
];
/** A whole weapon line: [kill team, card, weapon, profile, "A BS D SR"] */
const LINES3: [string, string, string, number, string][] = [
  ['AEL-CW', 'RNGR-LDR', 'SP', 0, '4 2+ 3/4 Rng [PENT], Rending'], ['AEL-CW', 'RNGR-LDR', 'F', 0, '3 2+ 2/3 '],
  // "No Overwatch" is not printed: the Core Rules update puts it into Blast itself
  ['CHAOS-CSM', 'CSM-HGNR', 'ML', 0, '4 3+ 3/5 Hvy, Blast [CIRCLE], No Overwatch'], ['CHAOS-CSM', 'CSM-HGNR', 'ML', 1, '4 3+ 5/7 Hvy, AP1'],
  ['CHAOS-CSM', 'CSM-IB', 'F', 0, '4 3+ 3/4 '], ['TYR-BC', 'NH-LDR', 'SG', 0, '4 2+ 3/3 Rng [PENT]'],
  ['TYR-BC', 'HM-LDR', 'MM', 0, '4 2+ 4/6 Bal, Brutal, Rending'], ['IMP-SM', 'TAC-SGT', 'F', 0, '3 2+ 3/4 '],
  ['AEL-TRP', 'TRP-WAR', 'SP', 0, '4 3+ 3/4 Rng [PENT], Rending'], ['IMP-VG', 'VG-SGT', 'BA', 0, '4 3+ 2/3 '],
  ['IMP-VG', 'VG-BRS', 'BA', 0, '3 3+ 2/3 '], ['IMP-INQ', 'ANC-VG-BRS', 'BA', 0, '3 3+ 2/3 '],
  ['IMP-SCT', 'SCT-SNP', 'BP', 0, '4 3+ 3/4 Rng [PENT]'], ['CHAOS-TS', 'RUB-SOR', 'PP', 0, '4 2+ 5/6 Rng [PENT], AP1'],
  ['CHAOS-TS', 'RUB-SOR', 'PP', 1, '4 2+ 5/6 Rng [PENT], AP2, Hot'], ['AEL-COR', 'COR-WS', 'LS', 0, '4 3+ 4/5 AP1, No Overwatch'],
  // Left as they are on purpose: the Veteran Guardsman update makes the printed 4+ of the Plasma Pistol 3+, and the Confidant's printed 3+ 4+
  ['IMP-VG', 'VG-SGT', 'PP', 0, '4 3+ 5/6 Rng [PENT], AP1'], ['IMP-VG', 'VG-CNF', 'BP', 0, '4 4+ 3/4 Rng [PENT]'],
];

test('kt21 book: three stats and sixteen weapon lines of WP-61 are the datacards\', on the old pages and in the app', () => {
  const wrong: string[] = [];
  for (const [teamId, id, field, value] of STATS3) {
    const { o, app } = byId(teamId, id);
    if (o[field] !== String(value) || app.stats[field] !== value) wrong.push(`${id} ${field}: ${o[field]} and ${app.stats[field]}`);
  }
  for (const [teamId, id, wep, n, line] of LINES3) {
    const w = wepOf(teamId, id, wep);
    const p = w.old.profiles[n];
    if (`${p.A} ${p.BS} ${p.D} ${p.SR}` !== line) wrong.push(`${id} ${wep}: ${p.A} ${p.BS} ${p.D} ${p.SR}`);
    const a = w.app.profiles[n];
    const app = `${a.A} ${a.hit}+ ${a.D}/${a.DC} ${[...a.SR, ...(a.crit ?? [])].sort().join(', ')}`;
    const want = line.replace(/^(\S+ \S+ \S+ )(.*)$/, (_all, head: string, rules: string) => head + rules.split(', ').sort().join(', '));
    if (app !== want) wrong.push(`${id} ${wep} in the app: ${app}`);
  }
  assert.deepEqual(wrong, []);
  // No weapon of the file parts two rules with a full stop, and none misspells Rng
  assert.deepEqual(cards.flatMap((c) => ([...c.old.weapons] as FullWep[]).flatMap((w) => [...w.profiles].filter((p) => /\]\.|Rang|Psychic Power/.test(p.SR)).map(() => `${c.id} ${w.wepid}`))), []);
});

/** The keyword line of seventeen more datacards, read on the page: [kill team, card, the line] */
const BOOK3: [string, string, string][] = [
  ['CHAOS-TS', 'RUB-SOR', 'THOUSAND SONS, CHAOS, ARCANA ASTARTES, <GREAT CULT>, PSYKER, LEADER, RUBRIC MARINE, ASPIRING SORCERER'],
  ['IMP-INQ', 'INQ-MYS', 'INQUISITORIAL AGENT, IMPERIUM, INQUISITION, PSYKER, MYSTIC'],
  ...(['WARRIOR', 'FIGHTER', 'GUNNER', 'HEAVY GUNNER'] as const).map((role, i): [string, string, string] =>
    ['IMP-SM', `DW-${['WAR', 'FTR', 'GNR', 'HGNR'][i]}`, `SPACE MARINE, IMPERIUM, ADEPTUS ASTARTES, DEATHWATCH, DEATHWATCH VETERAN, ${role}`]),
  ['IMP-SM', 'DW-SGT', 'SPACE MARINE, IMPERIUM, ADEPTUS ASTARTES, DEATHWATCH, LEADER, DEATHWATCH VETERAN, WATCH SERGEANT'],
  ...(['SLASHA', 'BREACHA', 'SNIPA', 'DAKKA', 'COMMS', 'BURNA', 'ROKKIT'] as const).map((boy, i): [string, string, string] =>
    ['ORK-KOM', `KOM-${['SLA', 'BRE', 'SNP', 'DAK', 'COM', 'BUR', 'RKT'][i]}`, `KOMMANDO, ORK, <CLAN>, ${boy} BOY`]),
  ['CHAOS-DAEM', 'BH-BRIM', 'CHAOS DAEMON, CHAOS, DAEMON, TZEENTCH, BRIMSTONE HORRORS'],
  ['TAU-HC', 'DRN-MV1', "HUNTER CADRE, T'AU, <SEPT>, DRONE, FLY, MV1 GUN DRONE"],
  ['IMP-TOE', 'SOS-SUP', 'TALONS OF THE EMPEROR, IMPERIUM, ANATHEMA PSYKANA, LEADER, SISTER OF SILENCE, SUPERIOR'],
];

test('kt21 book: seventeen keyword lines of WP-61 are the datacards\', and no keyword ends in a full stop', () => {
  assert.equal(BOOK3.length, 17);
  assert.deepEqual(BOOK3.filter(([t, id, line]) => { const { o, app } = byId(t, id); return o.keywords !== line || app.keywords.join(', ') !== line; }).map(([, id]) => id), []);
  assert.deepEqual(cards.filter((c) => list(c.old).some((k) => k.endsWith('.'))).map((c) => c.id), []);
  assert.equal(cards.filter((c) => list(c.old).includes('LEADER')).length, 97);
});

/** The name of a weapon: [kill team, card, weapon, name] */
const NAMES3: [string, string, string, string][] = [
  ['IMP-ECC', 'REP-REP', 'PE', 'Penitent Eviscerator'], ['IMP-FW', 'SKR-ALP', 'TG', 'Taser Goad'], ['IMP-FW', 'SKV-ALP', 'TG', 'Taser Goad'],
  ['IMP-FW', 'SIC-INFPRI', 'TG', 'Taser Goad'], ['IMP-FW', 'SIC-INF', 'TG', 'Taser Goad'], ['IMP-IG', 'TS-SGT', 'HSLP', 'Hot-Shot Laspistol'],
  ['IMP-INQ', 'ANC-SOS-SOSVIG', 'EGB', 'Executioner Greatblade'], ['IMP-INQ', 'INQ-VET', 'K', 'Knife'],
  ['IMP-HC', 'HC-SIRP', 'CCTR', 'Chordclaw and Transonic Blades'], ['IMP-SM', 'SCT-SNP', 'SSR', 'Scout Sniper Rifle'],
  ['IMP-SM', 'SCT-SNPSGT', 'SSR', 'Scout Sniper Rifle'], ['ORK-GSK', 'BOY-BN', 'KS', 'Kombi-Skorcha'], ['CHAOS-DG', 'PM-FTR', 'BA', 'Bubotic Axe'],
  ['CHAOS-GPI', 'GPI-BS', 'MCT', 'Mutant Claw & Tentacles'], ['CHAOS-LEG', 'LEG-CHO', 'DB', 'Daemon Blade'], ['TYR-BC', 'NH-LDR', 'PP', 'Power Pick'],
  ['TYR-WB', 'WB-LDR', 'MCAP', 'Master-Crafted Autopistol'], ['VOT-HKY', 'HKY-TRK', 'TH', 'Throwing Hatchet'],
];

test('kt21 book: eighteen weapon names and three card names of WP-61 are the datacards\'', () => {
  assert.deepEqual(NAMES3.filter(([t, id, wep, name]) => { const w = wepOf(t, id, wep); return w.old?.wepname !== name || w.app?.name !== name; }).map(([, id, wep]) => `${id} ${wep}`), []);
  assert.equal(wepOf('IMP-ECC', 'REP-REP', 'PE').old.profiles[0].name, 'Penitent Eviscerator');
  for (const [t, id, name] of [['VOT-HKY', 'HKY-THEYN', 'Yaegir Theyn'], ['CHAOS-FELL', 'FELL-TOX', 'Fellgor Toxhorn'], ['CHAOS-DAEM', 'BH-BRIM', 'Brimstone Horrors']]) {
    const { o, app } = byId(t, id);
    assert.deepEqual([o.opname, app.name], [name, name]);
  }
  assert.doesNotMatch(source, /Penintent|Goard|Lastpistol|Executor Greatblade|PIck|Throwin Hatchet|Yeagir|Fellgorn/);
});

test('kt21 book: a roster saved before WP-61 keeps its ids and its lost Wounds, and shows the corrected card', () => {
  const store = frozen();
  // js/app.js with AngularJS replaced by nothing, as in kt21-injured.test.ts
  const chain: unknown = new Proxy(function () { /* any call */ }, { get: () => chain, apply: () => chain });
  const app: Record<string, unknown> = { angular: chain };
  app.window = app;
  vm.createContext(app);
  vm.runInContext(readFileSync(new URL('../../js/app.js', import.meta.url), 'utf8'), app);
  const stats = app.KTStats as { deriveOp(op: object, roster: object, options: object): void };
  for (const [factionid, killteamid, fireteamid, opid, today, then] of BEFORE_WP61) {
    const saved = store.rosters.find((r) => r.factionid === factionid && r.killteamid === killteamid)!;
    const record = store.operatives.find((o) => o.rosterid === saved.rosterid && o.fireteamid === fireteamid && o.opid === opid)!;
    assert.deepEqual([record.curW, record.maxW], [then, then], `${opid}: the frozen store holds the Wounds of that day`);
    // [Wounds saved, Wounds shown]: undamaged stays undamaged, two lost stay two lost, out of action stays out
    for (const [had, shows] of [[then, today], [then - 2, today - 2], [0, 0]]) {
      record.curW = had;
      const b = browser(store);
      const roster = visit(b).KTLocal.getRoster(saved.rosterid)!;
      const op = [...roster.operatives].find((o) => o.rosteropid === record.rosteropid)!;
      assert.equal(op.wepids, record.wepids);
      assert.equal(op.eqids, record.eqids);
      stats.deriveOp(op, roster, { mods: false, dashboard: true, circle: '[CIRCLE]' });
      assert.deepEqual([Number(op.W), op.curW, op.maxW], [today, shows, today], `${opid} saved with ${had} of ${then}`);
      assert.deepEqual(b.written, []);
    }
  }
});

// ---- WP-67: the fourth set of corrections. The book pages are named in Planning/handoffs/WP-67-kt21-data-by-the-book-4.md

interface OldItem { eqid: string; eqname: string; eqdescription: string; weapon?: { profiles: { A: string; BS: string; D: string; SR: string }[] } }
interface OldWords { abilityid?: string; uniqueactionid?: string; title: string }
type Whole = OldTeam & { equipments: OldItem[]; ploys: { strat: { ployid: string; ployname: string }[]; tac: { ployid: string; ployname: string }[] } };
const whole = (id: string) => oldTeam(id) as Whole;
const appItem = (id: string, eq: string) => [...team(id).equipment, ...(team(id).campaign ?? [])].find((e) => e.id === eq)!;

/** The weapon of an item: [kill team, item, "A BS D SR"]. All seven stand in the frozen store */
const ITEMS4: [string, string, string][] = [
  ['TYR-WB', 'RE-SWK', '4 3+ 3/5 Rending'], ['TYR-WB', 'FG', '4 3+ 2/3 Rng [PENT], Blast [CIRCLE], Indirect, Limited'],
  ['TYR-BC', 'BC', '4 3+ 2/3 Rng [PENT], Blast [CIRCLE], Indirect, Lim'], ['TYR-BC', 'DC', '4 3+ 5/6 Rng [PENT], Blast [CIRCLE], AP1, Indirect, Unwieldy, Lim'],
  ['IMP-ESS', 'RE-AG', '4 3+ 2/2 Rng [PENT], Indirect, Lethal 4+, Lim, No Overwatch, MW3'], ['IMP-INQ', 'RE-DL', '4 3+ 0/0 Rng [SQUARE], Lethal 3+, Lim, MW2'],
  // The page prints no Limited: the update of the Compendium adds it
  ['AEL-COM', 'HG', '4 3+ 2/3 Rng [PENT], Blast [CIRCLE], Indirect, Lim, *Haywire, No Overwatch'],
];

test('kt21 book: seven weapons of equipment are as the books print them, in the table and in the weapon line', () => {
  const wrong: string[] = [];
  for (const [teamId, eq, line] of ITEMS4) {
    const o = [...whole(teamId).equipments].find((e) => e.eqid === eq)!;
    const p = o.weapon!.profiles[0];
    if (`${p.A} ${p.BS} ${p.D} ${p.SR}` !== line) wrong.push(`${teamId} ${eq}: ${p.A} ${p.BS} ${p.D} ${p.SR}`);
    // The cells of the table above the weapon: name, A, hit, D, and the rules in the last one
    const cells = [...o.eqdescription.matchAll(/<td[^>]*>([^<]*)</g)].map((m) => m[1].trim());
    // Its own rule carries its star before the name in the weapon line and behind it in the table; "No Overwatch" stands only in some tables
    const plain = (s: string) => s.replace(', No Overwatch', '').replace(/\*?Haywire\*?/, 'Haywire');
    if (plain(`${cells.slice(1, 4).join(' ')} ${cells[4]}`) !== plain(line)) wrong.push(`${teamId} ${eq}, table: ${cells.join(' ')}`);
    const a = appItem(teamId, eq).weapon!.profiles[0];
    const rules = (s: string) => s.split(', ').sort().join(', ');
    if (`${a.A} ${a.hit}+ ${a.D}/${a.DC} ${rules([...a.SR, ...(a.crit ?? [])].join(', '))}` !== line.replace(/^(\S+ \S+ \S+ )(.*)$/, (_all, head: string, r: string) => head + rules(r))) wrong.push(`${teamId} ${eq} in the app`);
  }
  assert.deepEqual(wrong, []);
  // No item with rules in its table leaves them out of its weapon line
  assert.deepEqual(old.flatMap((k) => [...(k as Whole).equipments].filter((e) => e.weapon && /Special Rules/.test(e.eqdescription) && [...e.weapon.profiles].some((p) => !p.SR.trim())).map((e) => `${k.killteamid} ${e.eqid}`)), []);
});

test("kt21 book: the Deathwatch Sergeant's Fists keep 3 attacks (DECISIONS M88)", () => {
  // Lawrence's own ruling of 24 December 2026, after he looked at the book. The Compendium lists no Fists on this card (PDF page 28) and
  // sends the reader to pages where they have 4 attacks on one card and 3 on another. The comparing tool may ask for 4: do not "correct" it
  const { old: was, app } = wepOf('IMP-SM', 'DW-SGT', 'F');
  assert.deepEqual([was.profiles[0].A, was.profiles[0].BS, was.profiles[0].D, app.profiles[0].A], ['3', '2+', '3/4', 3]);
});

/** Names printed in the books: [kill team, item, ploy, or "card ability or action", name] */
const NAMES4: [string, 'item' | 'ploy' | 'card', string, string][] = [
  ['IMP-AES', 'card', 'AES-MAL ACF', 'Acute Focus'], ['IMP-INQ', 'card', 'ANC-AES-MAL ACF', 'Acute Focus'], ['IMP-FW', 'item', 'OS', 'Omnispex*'],
  ['IMP-GK', 'item', 'PA', 'Psybolt Ammunition*'], ['IMP-HC', 'ploy', 'AA', 'Accelerant Agents'], ['IMP-HC', 'item', 'BH-CC', 'Consecrated Cybernetics'],
  ['IMP-HC', 'item', 'RE-TDW', 'Technodermic Weave'], ['IMP-INQ', 'item', 'MCAP', 'Master-Crafted Autopistol'], ['IMP-INQ', 'item', 'RE-PR', 'Promethium Rounds'],
  ['IMP-INQ', 'card', 'ANC-TS-TSMED MP', 'Medipack'], ['VOT-HKS', 'card', 'HKS-MDC MED', 'Medipack'], ['IMP-NOV', 'ploy', 'EOTE', 'Eyes Of The Emperor'],
  ['IMP-PHO', 'item', 'RE-EO', 'Enhanced Optic'], ['ORK-KOM', 'item', 'RE-SHSL', 'Shiny Slugz'], ['AEL-COR', 'ploy', 'OF', 'Opportunistic Fighters'],
  ['AEL-HOTA', 'item', 'TC', 'Toxin Coating (Array Of Blades)'], ['AEL-HOTA', 'item', 'TC2', 'Toxin Coating'], ['AEL-TRP', 'item', 'WBT', 'Wraithbone Talisman'],
  ['CHAOS-BLD', 'card', 'BLD-ENF GD', 'Gruelling Disciplinarian'], ['CHAOS-CULT', 'item', 'BH-DB', 'Dark Blessing'], ['CHAOS-CULT', 'card', 'CULT-DEMA IU', 'Incite Urgency'],
  ['CHAOS-DAEM', 'card', 'BH-BLUE DAEM', 'Ephemeral Daemon'], ['CHAOS-DAEM', 'card', 'BH-BRIM DAEM', 'Ephemeral Daemon'],
  ['CHAOS-FELL', 'card', 'FELL-SHA PP-AR', 'Apoplectic Rejuvenation'], ['CHAOS-GPI', 'card', 'GPI-FS HS', 'Horrifying Shrieking'], ['CHAOS-LEG', 'item', 'BH-FBH', 'Fuelled By Hate'],
  ['TYR-HF', 'item', 'TS', 'Toxin Sacs'], ['TYR-WB', 'card', 'WB-KLM HS', 'Hypersense'], ['TYR-WB', 'item', 'RE-NS', 'Neural Shroud'], ['VOT-HKS', 'item', 'BH-RS', 'Rugged Survivalist'],
  ['AEL-VDT', 'card', 'VDT-SDS HG', 'Hallucinogen Grenade'],
  // The printed star: at most one of these in a kill team
  ['IMP-ECC', 'item', 'POR', 'Phial Of Restoration*'], ['IMP-ECC', 'item', 'RS', 'Rosarius*'], ['IMP-FW', 'item', 'DT', 'Data-Tether*'], ['IMP-FW', 'item', 'SS', 'Servo-Skull*'],
  ['IMP-IG', 'item', 'MK', 'Medikit*'], ['IMP-IG', 'item', 'RS', 'Regimental Standard*'],
  ['IMP-SM', 'item', 'AUS', 'Auspex*'], ['IMP-SM', 'item', 'HM', 'Haywire Mine*'], ['IMP-SM', 'item', 'HG', 'Helix Gauntlet*'],
];

test('kt21 book: 40 names of items, ploys, abilities and actions are the books\'', () => {
  const wrong: string[] = [];
  for (const [teamId, kind, where, name] of NAMES4) {
    let was: string | undefined; let app: string | undefined;
    if (kind === 'item') { was = [...whole(teamId).equipments].find((e) => e.eqid === where)?.eqname; app = appItem(teamId, where)?.name; }
    if (kind === 'ploy') {
      was = [...whole(teamId).ploys.strat, ...whole(teamId).ploys.tac].find((p) => p.ployid === where)?.ployname;
      app = team(teamId).ploys.find((p) => p.id.slice(2) === where)?.name;
    }
    if (kind === 'card') {
      const [id, own] = where.split(' ');
      const { o, app: type } = byId(teamId, id);
      const c = o as unknown as { abilities: OldWords[]; uniqueactions: OldWords[] };
      was = [...c.abilities, ...c.uniqueactions].find((a) => (a.abilityid ?? a.uniqueactionid) === own)?.title;
      app = type.abilities.find((a) => a.id === own)?.name;
    }
    if (was !== name || app !== name) wrong.push(`${teamId} ${where}: ${was} and ${app}`);
  }
  assert.deepEqual(wrong, []);
  assert.doesNotMatch(source, /Accute|Omni Spex|Ammnunition|Thermodermic|Master-Crafter|Prometheum|Medipak|Opportunn|Tasliman|Grueling|Apopleptic|Horrifyingly|Fueled By|Toxin Sacks|Hypersence|Neutral Shroud|Suvivalist|Toxic Coating|Hallucinogenic Grenade/);
});

test('kt21 book: the ploy Split names the card as it is printed, and the misprints of other texts are gone', () => {
  const texts = team('CHAOS-DAEM').ploys.find((p) => p.name === 'Split')!.text;
  assert.match(texts, /set up one BRIMSTONE HORRORS operative/);
  // The keyword the ploy names is the one on the card
  assert.ok(byId('CHAOS-DAEM', 'BH-BRIM').app.keywords.includes('BRIMSTONE HORRORS'));
  // M99: the card prints a second ability, which the data had left out
  assert.deepEqual(byId('CHAOS-DAEM', 'BH-BRIM').app.abilities.map((a) => [a.id, a.name]), [['DAEM', 'Ephemeral Daemon'], ['INS', 'Insignificant']]);
  assert.match(byId('CHAOS-DAEM', 'BH-BRIM').app.abilities[1].text, /Mission actions and Pick Up.*1 AP more.*takes no equipment.*no datacard.*leaves your kill team/);
  assert.match(team('CHAOS-BLD').ploys.find((p) => p.name === 'Overcharge Lasguns')!.text, /gains the AP1 and Hot/);
  assert.doesNotMatch(source, /BRIMSTONE HORROR\b|API1|DeathSpitter|orLash|worksen|onepoint|emrge|penintent|finely crafter|shielded frrom|Sslugga|HERNKY\b|FELLGOT|Hearhtkyn/);
  // Brass Hooves carried the heading of the item before it
  assert.match([...whole('CHAOS-FELL').equipments].find((e) => e.eqid === 'RE-BH')!.eqdescription, /<strong>Brass Hooves:<\/strong>/);
  // Hive Fleet: the Bonesword after the semicolon goes with the Lash Whip, in both of the Fighter's lists as in the Heavy Gunner's and the Leader's. It is no choice of its own
  const lists = [...oldTeam('TYR-HF').fireteams.find((f) => f.fireteamid === 'TW')!.fireteamcomp.matchAll(/<li>(Boneswords[^<]*)<\/li>/g)].map((m) => m[1]);
  const two = ['Boneswords, Deathspitter, Devourer, Rending Claws, Scything Talons, Spinefists, or Lash Whip; Bonesword', 'Boneswords, Rending Claws, Scything Talons, or Lash Whip; Bonesword'];
  assert.deepEqual(lists, [...two, two[1], ...two]);
});

test('kt21 book: a roster saved before WP-67 keeps its items, and shows the corrected weapon', () => {
  const store = frozen();
  const b = browser(store);
  const local = visit(b).KTLocal;
  for (const [teamId, eq, line] of ITEMS4) {
    const [factionid, killteamid] = teamId.split('-');
    const r = store.rosters.find((x) => x.factionid === factionid && x.killteamid === killteamid)!;
    const record = store.operatives.find((o) => o.rosterid === r.rosterid && String(o.eqids).split(',').includes(eq))!;
    assert.ok(record, `${teamId} ${eq} is in the frozen store`);
    const op = [...local.getRoster(r.rosterid)!.operatives].find((o) => o.rosteropid === record.rosteropid)! as unknown as { eqids: string; curW: unknown; equipments: OldItem[] };
    assert.equal(op.eqids, record.eqids);
    assert.equal(op.curW, record.curW);
    const p = [...op.equipments].find((e) => e.eqid === eq)!.weapon!.profiles[0];
    assert.equal(`${p.A} ${p.BS} ${p.D} ${p.SR}`, line);
  }
  assert.deepEqual(b.written, []);
});

// ---- WP-70: the fifth set of corrections. The book pages are named in Planning/handoffs/WP-70-kt21-data-by-the-book-5.md

type Texts = OldItem & OldWords & { ployid?: string; ployname?: string; description?: string };
const plain = (s: string) => s.replace(/<[^>]+>|\*\*/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ');

/** A few printed words for each corrected text: [kill team, kind, place, the words]. For an ability or an action the place is its id: every card that has it must say it, or as many as the last number says: two teams use one id for two texts */
const WORDS5: [string, 'comp' | 'team' | 'item' | 'ploy' | 'own', string, string, number?][] = [
  ['IMP-INQ', 'comp', 'ANC-AES', 'ARBITES CHIRURGANT'], ['IMP-INQ', 'comp', 'ANC-AES', 'this Ancillary'], ['IMP-GK', 'comp', 'GK', 'one GREY KNIGHT GUNNER'], ['IMP-GK', 'team', '', 'one GREY KNIGHT GUNNER'],
  ['IMP-IG', 'comp', 'TS', 'Other than'], ['IMP-FW', 'comp', 'SIC', 'or Taser Goad If'], ['IMP-AES', 'comp', 'AES', 'Assault Shield'],
  ['CHAOS-CSM', 'comp', 'CC', 'or Heavy'], ['CHAOS-TS', 'team', '', 'SONS kill'], ['CHAOS-DAEM', 'comp', 'BL', 'A BLOODLETTER'],
  ['ORK-GSK', 'comp', 'CK', 'Choppa or'], ['TAU-HC', 'comp', 'DRN', 'STEALTH BATTLESUIT'], ['TAU-HC', 'team', '', "BATTLESUIT SHAS'UI operative for a STEALTH BATTLESUIT"],
  ['CHAOS-LEG', 'team', '', 'Power Fist'], ['CHAOS-LEG', 'comp', 'LEG', 'Power Fist'], ['AEL-COR', 'team', '', 'or Shredder'], ['AEL-COR', 'comp', 'COR', 'or Shredder'],
  ['IMP-ESS', 'ploy', 'SC', 'friendly ELUCIDIAN'], ['CHAOS-DG', 'ploy', 'CT', 'activated within'], ['CHAOS-DAEM', 'ploy', 'C', 'and within'], ['CHAOS-DAEM', 'ploy', 'UF', 'melee weapons'],
  ['CHAOS-LEG', 'ploy', 'PBF', 'failed saves'], ['TYR-BBRO', 'ploy', 'OCLG', 'time a Las'], ['TYR-BBRO', 'ploy', 'PER', 'it travels'],
  ['IMP-ESS', 'item', 'BH-LOY', 'a shooting attack'], ['IMP-ESS', 'item', 'BH-WP', 'equipment from'], ['IMP-ESS', 'item', 'BH-WP', '0EP'], ['IMP-IG', 'item', 'RS', 'Book). The'], ['IMP-TOE', 'item', 'TFG', 'ADEPTUS CUSTODES'], ['IMP-AES', 'item', 'RE-ER', 'Load Shotgun'], ['IMP-PHO', 'item', 'BH-GH', 'Guerrilla Warfare'],
  ['IMP-SCT', 'item', 'RE-PCC', 'Polycam Cloak:'], ['IMP-SCT', 'item', 'RE-TS-BG', 'weapon gains'], ['IMP-SCT', 'item', 'RE-TS-SNP', 'weapon gains'], ['AEL-HOTA', 'item', 'BH-SH', 'retain one'],
  ['AEL-HOTA', 'item', 'BH-SS', 'it travels'], ['AEL-VDT', 'item', 'BH-WV', 'the VOID-DANCER TROUPE'], ['CHAOS-CULT', 'item', 'RE-MF', 'gains the'], ['CHAOS-CULT', 'item', 'RE-MF', 'Ruinous Invigoration'],
  ['CHAOS-CULT', 'item', 'RE-AS', 'gains the'], ['CHAOS-CULT', 'item', 'RE-AC', 'gains the'], ['CHAOS-GPI', 'item', 'BH-FF', 'a Group'], ['CHAOS-LEG', 'item', 'GT', 'and within'],
  ['CHAOS-LEG', 'item', 'CB-T-EG', 'a successful'], ['CHAOS-WC', 'item', 'GH', 'operative gains'], ['VOT-HKY', 'item', 'CE', 'or descends'], ['VOT-HKY', 'item', 'SS', 'ammunition for'], ['VOT-HKY', 'item', 'SS', 'but add 1'],
  ['VOT-HKY', 'item', 'RE-RVS', 'Void Suit:'],
  ['IMP-ECC', 'own', 'IB', 'Focused Battle'], ['IMP-HC', 'own', 'OSP', 'this action'], ['IMP-INQ', 'own', 'IR', 'APL of'], ['IMP-SCT', 'own', 'GAE', "operative's APL"],
  ['AEL-BOK', 'own', 'DAAT', 'Perform one'], ['AEL-BOK', 'own', 'SSAT', 'moves within'], ['AEL-CW', 'own', 'CP', 'to activated'], ['AEL-HOTA', 'own', 'SP', 'less than'], ['AEL-HOTA', 'own', 'SP', 'no further'],
  ['AEL-HOTA', 'own', 'TG', 'regardless of'], ['AEL-MND', 'own', 'SH', 'Soul Harvest tokens to your'], ['AEL-MND', 'own', 'SP', 'start that action within', 1], ['AEL-MND', 'own', 'WD', 'Darkness token in'], ['AEL-MND', 'own', 'WD', 'visibility line'],
  ['TAU-FSKB', 'own', 'PG', 'from this'], ['TAU-FSKB', 'own', 'PG', 'from that'], ['TAU-FSKB', 'own', 'BT', 'of this'], ['TAU-HC', 'own', 'GW', 'of 0AP'],
  ['CHAOS-CULT', 'own', 'MUT', 'into a MUTANT'], ['CHAOS-CULT', 'own', 'AG', '3. Chitinous'], ['CHAOS-LEG', 'own', 'FOTDG', 'For example,'], ['CHAOS-LEG', 'own', 'FOTDG', 'has the UNDIVIDED'], ['CHAOS-LEG', 'own', 'MPP', 'activations, select one psychic'],
  ['TYR-WB', 'own', 'FSS', 'gains the No', 1], ['TYR-WB', 'own', 'CS', 'in combat'], ['VOT-HKY', 'own', 'DLX', 'zone can perform'], ['VOT-HKY', 'own', 'DLX', 'so cannot make shooting attacks'],
  ['AEL-CW', 'own', 'CP', 'of this'], ['AEL-BOK', 'own', 'SSAT', 'One enemy'], ['AEL-MND', 'own', 'SP', 'from performing', 1], ['CHAOS-LEG', 'own', 'MPP', 'Pages of'],
];

test('kt21 book: the texts corrected with WP-70 say what is printed, on the old pages and in the app', () => {
  const wrong: string[] = [];
  for (const [teamId, kind, where, words, n] of WORDS5) {
    const k = oldTeam(teamId) as Whole; const t = team(teamId);
    let was: string[] = []; let app: string[] = [];
    if (kind === 'team') { was = [k.killteamcomp]; app = [t.composition ?? '']; }
    if (kind === 'comp') { was = [...k.fireteams].filter((f) => f.fireteamid === where).map((f) => f.fireteamcomp); app = [t.fireteams!.find((f) => f.id === where)?.composition || (t.composition ?? '')]; }
    if (kind === 'item') { was = [...k.equipments].filter((e) => e.eqid === where).map((e) => e.eqdescription); app = [appItem(teamId, where).text]; }
    if (kind === 'ploy') { was = [...k.ploys.strat, ...k.ploys.tac].filter((p) => p.ployid === where).map((p) => (p as Texts).description!); app = [t.ploys.find((p) => p.id.slice(2) === where)!.text]; }
    if (kind === 'own') {
      was = opsOf(k).flatMap((o) => { const c = o as unknown as { abilities: Texts[]; uniqueactions: Texts[] }; return [...c.abilities, ...c.uniqueactions]; }).filter((a) => (a.abilityid ?? a.uniqueactionid) === where).map((a) => a.description!);
      app = t.operatives.flatMap((o) => o.abilities).filter((a) => a.id === where).map((a) => a.text);
    }
    // Every card that has the ability says it: eight Yaegir cards carry one text each
    const [a, b] = [was, app].map((l) => l.filter((s) => plain(s).includes(words)).length);
    if (!a || a !== (n ?? was.length) || b !== (n ?? app.length) || a !== b) wrong.push(`${teamId} ${where}: "${words}" ${a} of ${was.length} on the old pages, ${b} of ${app.length} in the app`);
  }
  assert.deepEqual(wrong, []);
  assert.deepEqual([[...whole('TAU-CM').equipments].find((e) => e.eqid === 'B')!.eqname, appItem('VOT-HKY', 'RE-RVS').name, team('TYR-BBRO').tacOps!.find((x) => x.id === 'TYR-BBRO-BBRO-01')!.name], ['Bolas', 'Relic Void Suit', 'Clandestine Elimination']);
});

test('kt21 book: a word in capitals in a rules text or a composition is a word some card carries', () => {
  // A keyword is misspelt when no card has it: "ELUCIDAN STARSTRIDER", "BLOOTLETTER". These words in capitals are no keywords, or the plural of one
  const OTHER = new Set(['APL', 'EMP', 'APM', 'DWBG', 'III', 'BREACHERS', 'VETERANS', 'DRONES', 'RAVAGERS', 'MUTANTS', 'GLITCHLINGS', 'FAMILIA', 'UNDIVIDED', 'MARK', 'WARP', 'RULES', 'OBJECTIVE']);
  const words = (s: string) => s.match(/(?<![A-Za-z])[A-Z][A-Z'\u2019-]{2,}(?![a-z])/g) ?? [];
  const known = new Set(cards.flatMap((c) => words(c.old.keywords).map(caps)));
  const wrong: string[] = [];
  for (const k of old as unknown as Whole[]) {
    const own = opsOf(k).flatMap((o) => { const c = o as unknown as { abilities: Texts[]; uniqueactions: Texts[] }; return [...c.abilities, ...c.uniqueactions].map((a) => a.description ?? ''); });
    const texts = [k.killteamcomp, ...[...k.fireteams].map((f) => f.fireteamcomp), ...[...k.equipments].map((e) => e.eqdescription ?? ''), ...[...k.ploys.strat, ...k.ploys.tac].map((p) => (p as Texts).description ?? ''), ...own];
    for (const w of texts.flatMap((s) => words(s.replace(/<\/?[a-z][^>]*>|&nbsp;|\[[A-Z]+\]/g, ' ')))) if (!w.endsWith('-') && !known.has(caps(w)) && !OTHER.has(w)) wrong.push(`${k.factionid}-${k.killteamid} ${w}`);
  }
  assert.deepEqual([...new Set(wrong)], []);
});

test('kt21 book: a roster saved before WP-70 keeps its items and shows their corrected names and texts, and nothing is written', () => {
  const store = frozen();
  const b = browser(store);
  const local = visit(b).KTLocal;
  let seen = 0;
  for (const [teamId, eq] of [...WORDS5.filter((w) => w[1] === 'item').map((w) => [w[0], w[2]]), ['TAU-CM', 'B']]) {
    const [factionid, killteamid] = teamId.split('-');
    const r = store.rosters.find((x) => x.factionid === factionid && x.killteamid === killteamid)!;
    const record = store.operatives.find((o) => o.rosterid === r.rosterid && String(o.eqids).split(',').includes(eq))!;
    assert.ok(record, `${teamId} ${eq} is in the frozen store`);
    const op = [...local.getRoster(r.rosterid)!.operatives].find((o) => o.rosteropid === record.rosteropid)! as unknown as { eqids: string; equipments: OldItem[] };
    assert.equal(op.eqids, record.eqids);
    const [shown, data] = [[...op.equipments].find((e) => e.eqid === eq)!, [...whole(teamId).equipments].find((e) => e.eqid === eq)!];
    assert.deepEqual([shown.eqname, shown.eqdescription], [data.eqname, data.eqdescription]);
    seen++;
  }
  assert.equal(seen, 26);
  assert.deepEqual(b.written, []);
});

test('kt21 book: a name drawn for a new model reads Brimstone Horrors (M104), and a saved name stays as it is', () => {
  const store = frozen();
  const saved = store.operatives.find((o) => o.fireteamid === 'BH' && o.opid === 'BRIM')!;
  saved.opname = 'Brimstone Horror';
  const b = browser(store);
  const page = visit(b, ['js/names.js']) as ReturnType<typeof visit> & { KTNames: { getName(q: object): string } };
  const drawn = (opid: string) => page.KTNames.getName({ factionid: 'CHAOS', killteamid: 'DAEM', fireteamid: 'BH', opid });
  assert.deepEqual([drawn('BRIM'), drawn('BLUE')], ['Brimstone Horrors', 'Blue Horror']);
  assert.equal([...page.KTLocal.getRoster(saved.rosterid)!.operatives].find((o) => o.rosteropid === saved.rosteropid)!.opname, 'Brimstone Horror');
  assert.deepEqual(b.written, []);
});

// ---- WP-74: the sixth set of corrections. The book pages are named in Planning/handoffs/WP-74-kt21-data-by-the-book-6.md

/** A few words for each corrected text, as in WORDS5. "tacop": the kill team is the start of the Tac Op's id, the place is the rest */
const WORDS6: [string, 'comp' | 'team' | 'item' | 'ploy' | 'own' | 'tacop', string, string, number?][] = [
  ['IMP-AES', 'team', '', 'no more than four ARBITES SUBDUCTOR'], ['IMP-AES', 'comp', 'AES', 'no more than four ARBITES SUBDUCTOR'], ['IMP-INQ', 'own', 'IR', 'If an enemy operative dominates it too'],
  ['IMP-AES', 'own', 'APP', "operative's remaining wounds. If the result is less"], ['IMP-INQ', 'own', 'APP', "operative's remaining wounds. If the result is less"],
  ['CHAOS-BLD', 'own', 'ENF', 'one other friendly'], ['CHAOS-BLD', 'own', 'ENF', 'immediately perform'], ['CHAOS-GPI', 'own', 'MV', 'they are only within'], ['CHAOS-GPI', 'own', 'MV', 'Fall Back action for one less action point (to a minimum of 1 AP) if they'],
  ['CHAOS-CULT', 'ploy', 'AM', 'excluding a DARK'], ['CHAOS-CULT', 'ploy', 'FD', 'one enemy'], ['CHAOS-CULT', 'own', 'AM', 'a mission action'], ['CHAOS-CULT', 'tacop', 'CULT-03', 'place a Blood Offering token'], ['CHAOS-CULT', 'tacop', 'CULT-03', 'an objective marker with'],
  ['IMP-SM', 'ploy', 'TT', 'an objective marker that'], ['AEL-CW', 'item', 'ASB', 'an objective marker'], ['AEL-CW', 'item', 'ASB', ': While a'], ['TAU-FSKB', 'ploy', 'PCH', 'an objective marker or'], ['AEL-COM', 'comp', 'KBL', 'If your kill'],
  ['CHAOS-FELL', 'own', 'IB', 'In narrative play'], ['CHAOS-FELL', 'own', 'FRZ', 'strikes from'], ['CHAOS-FELL', 'own', 'PP-MOD', 'treat it as'], ['CHAOS-FELL', 'item', 'RE-MT', 'when this'], ['CHAOS-FELL', 'item', 'RE-DT', 'different psychic'], ['CHAOS-FELL', 'tacop', 'FELL-02', 'multiplied by'],
  ['CHAOS-NC', 'own', 'TP', 'Mortal Wounds'], ['CHAOS-NC', 'own', 'FTA', 'incapacitates an enemy'], ['CHAOS-NC', 'own', 'DCM', 'operative within'], ['CHAOS-NC', 'own', 'DCM', '(specify the'], ['CHAOS-NC', 'item', 'RE-CW', 'they begin a'],
  ['AEL-MND', 'tacop', 'MND-02', "your opponent's"], ['AEL-MND', 'tacop', 'MND-02', 'control such a'], ['AEL-HOTA', 'own', 'OMEN', ', your opponent'], ['AEL-BOK', 'item', 'RE-SPOE', ', your opponent'],
  ['IMP-INQ', 'own', 'NESC', 'and adding'], ['IMP-INQ', 'own', 'RECON', '(even if'], ['IMP-KAS', 'own', 'RECON', '(even if'], ['IMP-KAS', 'item', 'BH-WH', 'each battle, add'], ['IMP-KAS', 'item', 'BH-RES', 'carrying or'],
  ['IMP-PHO', 'own', 'CA', 'in which it'], ['CHAOS-BLD', 'own', 'ST', 'combat with this', 1], ['IMP-VG', 'item', 'RE-VCR', 'rather than'], ['IMP-VG', 'item', 'RE-RHL', 'the following'], ['IMP-VG', 'item', 'RE-DIAG', 'VETERAN operative'], ['IMP-VG', 'item', 'RE-DIAG', 'the following'],
  ['IMP-SCT', 'own', 'ASCAN', 'perform this action'], ['IMP-SCT', 'own', 'TREN', 'the selected'], ['CHAOS-LEG', 'item', 'BH-FBH', 'remaining'], ['ORK-KOM', 'item', 'BH-SHI', 'this operative is'], ['ORK-KOM', 'item', 'BH-AMB', 'activation, you'], ['IMP-AES', 'tacop', 'AES-02', 'At the end of any Turning Point, if every'],
  ['NEC-HIER', 'ploy', 'UA', 'before you roll'], ['NEC-HIER', 'tacop', 'HIER-01', 'the first Turning'], ['NEC-HIER', 'tacop', 'HIER-02', 'the first Turning'], ['NEC-HIER', 'tacop', 'HIER-02', 'end of any Turning'], ['NEC-HIER', 'tacop', 'HIER-02', 'controls your earthed'],
  ['TYR-WB', 'own', 'CA', 'The first time'], ['TYR-WB', 'own', 'PA', 'before rolling'], ['TYR-WB', 'own', 'PA', 'Critical Save instead'],
];
const ops6 = (k: OldTeam) => opsOf(k).flatMap((o) => { const c = o as unknown as { opid: string; abilities: Texts[]; uniqueactions: Texts[] }; return [...c.abilities, ...c.uniqueactions].map((a) => ({ opid: c.opid, id: a.abilityid ?? a.uniqueactionid, text: a.description! })); });
const tacops = (page.KT21DATA as unknown as { tacops: Record<string, { description: string }> }).tacops;

test('kt21 book: the texts corrected with WP-74 say what is printed, on the old pages and in the app', () => {
  const wrong: string[] = [];
  for (const [teamId, kind, where, words, n] of WORDS6) {
    const k = oldTeam(teamId) as Whole; const t = team(teamId);
    const [was, app] = {
      team: () => [[k.killteamcomp], [t.composition ?? '']],
      comp: () => [[...k.fireteams].filter((f) => f.fireteamid === where).map((f) => f.fireteamcomp), [t.fireteams!.find((f) => f.id === where)?.composition || (t.composition ?? '')]],
      item: () => [[...k.equipments].filter((e) => e.eqid === where).map((e) => e.eqdescription), [appItem(teamId, where).text]],
      ploy: () => [[...k.ploys.strat, ...k.ploys.tac].filter((p) => p.ployid === where).map((p) => (p as Texts).description!), [t.ploys.find((p) => p.id.slice(2) === where)!.text]],
      own: () => [ops6(k).filter((a) => a.id === where).map((a) => a.text), t.operatives.flatMap((o) => o.abilities).filter((a) => a.id === where).map((a) => a.text)],
      tacop: () => [[tacops[`${teamId}-${where}`].description], [t.tacOps!.find((x) => x.id === `${teamId}-${where}`)!.text]],
    }[kind]();
    const [a, b] = [was, app].map((l) => l.filter((s) => plain(s).includes(words)).length);
    if (!a || a !== (n ?? was.length) || b !== (n ?? app.length) || a !== b) wrong.push(`${teamId} ${where}: "${words}" ${a} of ${was.length} on the old pages, ${b} of ${app.length} in the app`);
  }
  assert.deepEqual(wrong, []);
});

test('kt21 book: the Accursed Gifts on the cards of the Mutant and the Torment are the gifts each of them can take', () => {
  // A Mutant's Horned is 1 mortal wound and its Barbed Reap 1; a Torment has 1D3 and Reap 2
  const k = whole('CHAOS-CULT');
  const flat = (s: string) => plain(s).replace(/[•.]/g, '').replace(/\s+/g, ' ').trim();
  for (const [opid, horned, barbed] of [['MUT', '1 Mortal Wound', 'Reap 1'], ['TOR', '1D3 Mortal Wounds', 'Reap 2']]) {
    const texts = [ops6(k).find((a) => a.opid === opid && a.id === 'AG')!.text, team('CHAOS-CULT').operatives.find((o) => o.id === `CULT-${opid}`)!.abilities.find((a) => a.id === 'AG')!.text].map(flat);
    const gifts = [...k.equipments].filter((e) => new RegExp(`^AG-.*-${opid}$`).test(e.eqid));
    assert.equal(gifts.length, 6);
    for (const text of texts) {
      for (const g of gifts) assert.ok(text.includes(flat(g.eqdescription.replace(/<em>Accursed Gift<br\/><\/em>/, ''))), `${opid}: ${g.eqid}`);
      assert.match(text, new RegExp(`suffer ${horned}(?![a-z]).*the ${barbed} critical`));
    }
  }
});

test('kt21 book: a rules text has no tag the pages do not know, and keywords in angle brackets are drawn', () => {
  // <MARK OF CHAOS> in a text is read as the tag "mark": the words vanish and the rest turns yellow. In a text it is written &lt;MARK OF CHAOS&gt;.
  // The keyword lines are drawn as plain text, so they keep their brackets
  const TAG = /<\/?(?:ul|li|br|strong|b|i|em|table|tbody|tr|td|th|hr|div|sup|h[2-5])(?=[\s/>])[^<>]*>/g;
  const wrong: string[] = [];
  const walk = (x: unknown, at: string): void => {
    if (typeof x === 'string') { const m = /.{0,20}[<>].{0,20}/.exec(x.replace(TAG, '')); if (m) wrong.push(`${at}: ${m[0]}`); return; }
    if (x && typeof x === 'object') for (const [key, v] of Object.entries(x)) if (key !== 'keywords' && key !== 'customkeyword') walk(v, `${at} ${(v as OldItem | null)?.eqid ?? key}`);
  };
  walk(page.KT21DATA!.killteams, ''); walk(tacops, 'Tac Op');
  assert.deepEqual(wrong, []);
  const shown = (s: string) => s.replace(TAG, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>');
  const item = (id: string, eq: string) => [[...whole(id).equipments].find((e) => e.eqid === eq)!.eqdescription, appItem(id, eq).text];
  for (const [texts, words] of [
    [[whole('CHAOS-LEG').killteamcomp, team('CHAOS-LEG').composition!], 'all four <MARK OF CHAOS> keywords'], [item('CHAOS-LEG', 'BH-AOC'), 'same <MARK OF CHAOS> selectable'], [item('CHAOS-LEG', 'RE-BOTD'), 'same <MARK OF CHAOS> selectable'],
    [item('IMP-IG', 'RS'), 'same <REGIMENT> or <TEMPESTUS REGIMENT> keyword'],
  ] as [string[], string][]) for (const t of texts) assert.ok(shown(t).includes(words), words);
  // Each choice of the Grey Knights' list is a point of its own
  for (const t of [whole('IMP-GK').killteamcomp, whole('IMP-GK').fireteams[0].fireteamcomp]) assert.equal(t.match(/<li>\s*GREY KNIGHT (WARRIOR|GUNNER) equipped/g)?.length, 2);
  assert.match(team('IMP-GK').composition!, /\n• GREY KNIGHT GUNNER equipped/);
});

test('kt21 book: a roster saved before WP-74 keeps its items and shows their corrected texts, and nothing is written', () => {
  const store = frozen();
  const b = browser(store);
  const local = visit(b).KTLocal;
  const items = new Set([...WORDS6.filter((w) => w[1] === 'item').map((w) => `${w[0]} ${w[2]}`), ...['BH-SK', 'BH-IRR', 'BH-DES', 'BH-THG'].map((e) => `ORK-KOM ${e}`), 'CHAOS-LEG BH-AOC', 'CHAOS-LEG RE-BOTD', 'IMP-IG RS']);
  for (const one of items) {
    const [teamId, eq] = one.split(' ');
    const [factionid, killteamid] = teamId.split('-');
    const r = store.rosters.find((x) => x.factionid === factionid && x.killteamid === killteamid)!;
    const record = store.operatives.find((o) => o.rosterid === r.rosterid && String(o.eqids).split(',').includes(eq))!;
    assert.ok(record, `${one} is in the frozen store`);
    const op = [...local.getRoster(r.rosterid)!.operatives].find((o) => o.rosteropid === record.rosteropid)! as unknown as { eqids: string; equipments: OldItem[] };
    assert.equal(op.eqids, record.eqids);
    assert.equal([...op.equipments].find((e) => e.eqid === eq)!.eqdescription, [...whole(teamId).equipments].find((e) => e.eqid === eq)!.eqdescription);
  }
  assert.equal(items.size, 20);
  assert.deepEqual(b.written, []);
});

// ---- WP-76: kill team texts brought up to the publisher's updates. The pages are named in Planning/handoffs/WP-76-kt21-texts-up-to-the-updates.md

/** Words each corrected text has now, on every copy, and words none has any more. The last number: how many copies */
const WORDS7: [string, 'comp' | 'item' | 'name' | 'ploy' | 'own', string, string, string, number][] = [
  ['CHAOS-LEG', 'own', 'CB', '(Chaos Blessing) equipments.', 'If your roster', 10], ['CHAOS-FELL', 'own', 'VB', 'during this activation, this weapon gains the Ceaseless', 'Relentless', 1],
  ['VOT-HKS', 'own', 'ED', 'cannot move until the Firefight phase of the first Turning Point (although', 'before the battle begins', 1],
  ['IMP-VG', 'item', 'BH-FL', 'Ballistic Skill characteristic of its ranged weapons to 2+', 'Weapon Skill', 1],
  ['IMP-SCT', 'own', 'GRL', 'only needs to be within [TRI] horizontally', 'does not need', 1], ['IMP-SCT', 'own', 'GRL', 'This operative is equipped', 'oeprative', 1],
  ['IMP-SCT', 'ploy', 'BA', 're-roll any or all of your attack dice results of one result', 're-roll one of', 1], ['IMP-SCT', 'own', 'FORSCT', 'On a 4+, that enemy', '4-6', 6],
  ['IMP-SCT', 'name', 'FG', 'Frag Grenade*', '**', 1], ['IMP-SCT', 'name', 'KG', 'Krak Grenade*', '**', 1], ['AEL-BOK', 'name', 'PG', 'Plasma Grenade*', '**', 1], ['AEL-COM', 'name', 'HG', 'Haywire Grenade*', '**', 1],
  ['TYR-BBRO', 'name', 'FG', 'Frag Grenade*', '**', 1], ['TYR-BBRO', 'name', 'KG', 'Krak Grenade*', '**', 1], ['TYR-WB', 'name', 'FG', 'Frag Grenade*', '**', 1], ['VOT-HKY', 'name', 'GCG', 'Gravitic Concussion Grenade*', '**', 1],
  ['IMP-INQ', 'own', 'CHAS', "Until the end of that enemy operative's next activation, it", 'Until the end of the Turning Point', 1],
  ['NEC-HIER', 'own', 'RAP', 'after resolving the Living Metal ability, roll 1D6', 'Turning Point, roll', 9],
  ['IMP-ESS', 'ploy', 'UDE', 'against each friendly', 'against a friendly', 1], ['IMP-AES', 'ploy', 'DJ', 'results of one result (e.g.', 'instead', 1], ['CHAOS-GPI', 'ploy', 'RE', 'Range of a friendly NIGHTMARE HULK', 'friendly a', 1],
  ['NEC-HIER', 'item', 'QR', 'Quantum Reanimytes:', 'Cryptek', 1], ['IMP-SM', 'comp', 'DW', 'WARRIOR each separately equipped with one of the following options: Deathwatch Boltgun; Power Weapon', 'Deathwatch Boltgun, Power', 1],
  ['IMP-INQ', 'own', 'ELITE', 'This ability has no effect in an INQUISITORIAL AGENT kill team.', '**', 1], ['IMP-INQ', 'own', 'RO', 'This ability has no effect in an INQUISITORIAL AGENT kill team.', '**', 1],
  ['IMP-INQ', 'own', 'REFF', 'of another friendly INQUISITORIAL AGENT operative', 'EXACTION SQUAD', 11],
];

test('kt21 book: the texts corrected with WP-76 say what the updates say, on every copy, on the old pages and in the app', () => {
  const wrong: string[] = [];
  const flat = (s: string) => plain(s).replace(/[•*](?=\s)/g, '').replace(/\s+/g, ' ');
  for (const [teamId, kind, where, now, gone, copies] of WORDS7) {
    const k = oldTeam(teamId) as Whole; const t = team(teamId);
    const [was, app] = {
      comp: () => [[...k.fireteams].filter((f) => f.fireteamid === where).map((f) => f.fireteamcomp), [t.fireteams!.find((f) => f.id === where)!.composition!]],
      item: () => [[...k.equipments].filter((e) => e.eqid === where).map((e) => e.eqdescription), [appItem(teamId, where).text]],
      name: () => [[...k.equipments].filter((e) => e.eqid === where).map((e) => e.eqname), [appItem(teamId, where).name]],
      ploy: () => [[...k.ploys.strat, ...k.ploys.tac].filter((p) => p.ployid === where).map((p) => (p as Texts).description!), [t.ploys.find((p) => p.id.slice(2) === where)!.text]],
      own: () => [ops6(k).filter((a) => a.id === where).map((a) => a.text), t.operatives.flatMap((o) => o.abilities).filter((a) => a.id === where).map((a) => a.text)],
    }[kind]();
    for (const [side, texts] of [['old pages', was], ['app', app]] as const) {
      const right = texts.map((s) => (kind === 'name' ? s : flat(s))).filter((s) => (kind === 'name' ? s === now : s.includes(now)) && !s.includes(gone)).length;
      if (texts.length !== copies || right !== copies) wrong.push(`${teamId} ${where}, ${side}: ${right} right of ${texts.length}, ${copies} expected`);
    }
  }
  assert.deepEqual(wrong, []);
});

test("kt21 book: the Scout Hunter's card and the item say the same about Climbing Equipment", () => {
  const points = (s: string) => [...s.matchAll(/<li>([^]*?)<\/li>/g)].map((m) => m[1].trim());
  const [card, item] = [ops6(oldTeam('IMP-SCT')).find((a) => a.id === 'GRL')!.text, [...whole('IMP-SCT').equipments].find((e) => e.eqid === 'CEQ')!.eqdescription].map(points);
  assert.equal(card.length, 4);
  assert.deepEqual(card, item);
});

test('kt21 book: a roster saved before WP-76 keeps its items and shows their corrected names and texts, and nothing is written', () => {
  const store = frozen();
  const b = browser(store);
  const local = visit(b).KTLocal;
  const items = new Set(WORDS7.filter((w) => w[1] === 'item' || w[1] === 'name').map((w) => `${w[0]} ${w[2]}`));
  for (const one of items) {
    const [teamId, eq] = one.split(' ');
    const [factionid, killteamid] = teamId.split('-');
    const r = store.rosters.find((x) => x.factionid === factionid && x.killteamid === killteamid)!;
    const record = store.operatives.find((o) => o.rosterid === r.rosterid && String(o.eqids).split(',').includes(eq))!;
    assert.ok(record, `${one} is in the frozen store`);
    const op = [...local.getRoster(r.rosterid)!.operatives].find((o) => o.rosteropid === record.rosteropid)! as unknown as { eqids: string; equipments: OldItem[] };
    assert.equal(op.eqids, record.eqids);
    const [has, is] = [[...op.equipments], [...whole(teamId).equipments]].map((l) => l.find((e) => e.eqid === eq)!);
    assert.deepEqual([has.eqname, has.eqdescription], [is.eqname, is.eqdescription]);
  }
  assert.equal(items.size, 10);
  assert.deepEqual(b.written, []);
});

// ---- WP-95: slips that change what a rule says. The pages are named in kt-app/scripts/import/kt21-texts.json
test('kt21 book: no distance and no figure of a text is lost or a letter, and a weapon table is headed WS or BS as its weapon asks', () => {
  const lost = /within of\b|within\s*•|within S of|\((?:square|circle|triangle|pentagon)\)|results of l\b|\(l AP|\badd l\b|minimum of O/i;
  const wrong: string[] = [];
  const walk = (x: unknown, at: string): void => {
    if (typeof x === 'string') { const m = lost.exec(x); if (m) wrong.push(`${at}: ${m[0]}`); return; }
    if (x && typeof x === 'object') for (const [key, v] of Object.entries(x)) walk(v, `${at} ${key}`);
  };
  walk(page.KT21DATA!.killteams, 'file'); walk(tacops, 'tac op'); walk(teams, 'app');
  assert.deepEqual(wrong, []);
  // The Warp Coven's own book prints BS over the Gargoyle Bayonet (Kill Team Annual 2022, PDF page 95)
  const heads: string[] = [];
  let tables = 0;
  for (const t of old) for (const e of (t as unknown as { equipments: { eqid: string; eqdescription?: string; weapon?: { weptype: string } }[] }).equipments) {
    for (const [, h] of (e.eqdescription ?? '').matchAll(/<th>(BS|WS)<\/th>/g)) {
      if (!e.weapon) continue;
      tables++;
      if (h !== (e.weapon.weptype === 'M' ? 'WS' : 'BS')) heads.push(`${t.factionid}-${t.killteamid} ${e.eqid}`);
    }
  }
  assert.ok(tables > 100, `only ${tables} weapon tables looked at`);
  assert.deepEqual(heads, ['CHAOS-WC GB']);
});

test('kt21 book: six rules keep the sentence, the step and the word their page prints (WP-119)', () => {
  const file = JSON.parse(source.slice(source.indexOf('{'), source.lastIndexOf('}') + 1)) as { killteams: any };
  const team = (f: string, k: string) => (Object.values(file.killteams) as any[]).find((t) => t.factionid === f && t.killteamid === k);
  // Each operative with Power From Pain says that a spent token goes (Soulshackle, PDF page 43)
  const pain = team('AEL', 'HOTA').fireteams.flatMap((f: any) => f.operatives).flatMap((o: any) => o.abilities.filter((a: any) => a.abilityid === 'PFP').map((a: any) => [o.opid, a.description]));
  assert.equal(pain.length, 9);
  for (const [id, d] of pain) assert.match(d, /you spend, remove it from the operative\./, id);
  // Every point of Forge World's four Imperatives that re-rolls dice says in which step (Compendium, PDF page 51)
  const points = team('IMP', 'FW').ploys.strat.flatMap((p: any) => (p.description.match(/<li>[^]*?<\/li>/g) ?? []).filter((l: string) => l.includes('re-roll')).map((l: string) => [p.ployid, l]));
  assert.equal(points.length, 6);
  for (const [id, l] of points) assert.match(l, /in the Roll (?:Attack|Defence) Dice step of that (?:shooting attack|combat),/, id);
  // Ashes of Faith rulebook 50; Termination 45; Nachmund 51
  assert.match(team('IMP', 'INQ').equipments.find((e: any) => e.eqid === 'SMK').eqdescription, /unlimited upward height/);
  const medic = team('TYR', 'BBRO').fireteams.flatMap((f: any) => f.operatives).find((o: any) => o.opid === 'MDC');
  assert.match(medic.uniqueactions.find((a: any) => a.uniqueactionid === 'MDK').description, /selected for this action if/);
  assert.match(team('CHAOS', 'LEG').equipments.find((e: any) => e.eqid === 'RE-GOV').eqdescription, /Attacks characteristic</);
});

// ---- WP-143: small mends by the book: brackets, line breaks, colons, two grenades, three Tac Ops, one missing rule. The pages are named in kt21-texts.json

test('kt21 book: every weapon of an item has its line, and the two Scout Squad grenades are as Salvation prints them', () => {
  // Kill Team Salvation, PDF page 48
  const LINES: [string, string][] = [['FG', '4 3+ 2/3 Rng [PENT], Blast [CIRCLE], Indirect, Lim'], ['KG', '4 3+ 4/5 Rng [PENT], AP1, Indirect, Lim, No Overwatch']];
  for (const [eq, line] of LINES) {
    const o = [...whole('IMP-SCT').equipments].find((e) => e.eqid === eq)! as OldItem & { weapon: OldWep };
    const [p] = o.weapon!.profiles;
    assert.deepEqual([o.weapon.wepid, o.weapon.weptype, o.weapon.profiles.length, `${p.A} ${p.BS} ${p.D} ${p.SR}`], [eq, 'E', 1, line]);
    // The table in the item's own text, cell by cell
    const cells = [...o.eqdescription.matchAll(/<t[dh][^>]*>([^<]*)</g)].map((m) => m[1].trim());
    assert.deepEqual([cells[2], `${cells.slice(5, 8).join(' ')} ${cells.at(-1)}`], ['BS', line]);
    // The app: a ranged weapon, once: the text no longer repeats the numbers
    const item = appItem('IMP-SCT', eq);
    assert.deepEqual([item.weapon!.type, item.weapon!.kind, item.weapon!.profiles.length], ['ranged', 'equipment', 1]);
    assert.doesNotMatch(item.text, /3\+/);
  }
  // On the old pages a weapon without a line is a name with empty boxes; in the app it is an empty table
  const empty = old.flatMap((k) => [...(k as Whole).equipments].filter((e) => e.weapon && !e.weapon.profiles.length).map((e) => `${k.killteamid} ${e.eqid}`));
  assert.deepEqual(empty, []);
});

test('kt21 book: a Scout Squad roster saved before WP-143 keeps its grenades and its Tac Op and shows their new words, and nothing is written', () => {
  const store = frozen();
  const r = store.rosters.find((x) => x.factionid === 'IMP' && x.killteamid === 'SCT')!;
  // A game in progress: Plant Transponder revealed, with one VP
  store.tacops.push({ userid: 'local', rosterid: r.rosterid, tacopid: 'ZZZ-REC-03PT', revealed: 1, VP1: 1, VP2: 0 });
  const b = browser(store);
  const local = visit(b).KTLocal;
  for (const [eq, D] of [['FG', '2/3'], ['KG', '4/5']]) {
    const record = store.operatives.find((o) => o.rosterid === r.rosterid && String(o.eqids).split(',').includes(eq))!;
    const op = [...local.getRoster(r.rosterid)!.operatives].find((o) => o.rosteropid === record.rosteropid)! as unknown as { eqids: string; equipments: OldItem[] };
    assert.equal(op.eqids, record.eqids);
    assert.equal([...op.equipments].find((e) => e.eqid === eq)!.weapon!.profiles[0].D, D);
  }
  const op = [...local.getRoster(r.rosterid)!.tacops].find((t) => t.tacopid === 'ZZZ-REC-03PT')! as unknown as { active: number; revealed: number; VP1: number; VP2: number; description: string };
  assert.deepEqual([op.active, op.revealed, op.VP1, op.VP2], [1, 1, 1, 0]);
  assert.match(op.description, /<br\/>\s*<strong>Plant/);
  assert.deepEqual(b.written, []);
});

test("kt21 book: Wyrmblade's brackets are closed, and the name of an action or ability starts its own line", () => {
  for (const text of [oldTeam('TYR-WB').killteamcomp, oldTeam('TYR-WB').fireteams[0].fireteamcomp, team('TYR-WB').composition!]) {
    assert.equal(text.match(/\(counts as two selections\)/g)!.length, 4);
    assert.equal(text.split('(').length, text.split(')').length);
  }
  // Read as a browser reads it: a line break of the source is a space
  const runsOn: string[] = [];
  const walk = (x: unknown, at: string): void => {
    if (typeof x === 'string') { if (/[a-z][.:]\s*<strong>[^<]{2,60}(?:\(\d AP\)|:)/i.test(x.replace(/\s+/g, ' '))) runsOn.push(at); return; }
    if (x && typeof x === 'object') for (const [key, v] of Object.entries(x)) walk(v, `${at}/${key}`);
  };
  walk(JSON.parse(source.slice(source.indexOf('{'), source.lastIndexOf('}') + 1)), '');
  assert.deepEqual(runsOn, []);
});

test('kt21 book: five texts have the paragraphs their page has, on the old pages and in the app', () => {
  const file = JSON.parse(source.slice(source.indexOf('{'), source.lastIndexOf('}') + 1)) as { killteams: any[] };
  const kt = (id: string) => file.killteams.find((k) => `${k.factionid}-${k.killteamid}` === id);
  const own = (id: string, ability: string): string[] => kt(id).fireteams[0].operatives.flatMap((o: any) => o.abilities.filter((a: any) => a.abilityid === ability).map((a: any) => a.description));
  const [saedath, reanimation, navy, coven] = [own('AEL-VDT', 'SAE'), own('NEC-HIER', 'RAP'), kt('IMP-INB'), kt('CHAOS-WC')];
  assert.deepEqual([saedath.length, reanimation.length], [4, 9]);
  for (const text of saedath) assert.match(text, /\n<br\/><br\/>\nKeep a/);
  for (const text of reanimation) assert.match(text, /\n<br\/><br\/>\nIn the Ready/);
  assert.match(navy.killteamcomp, /\n <br\/><br\/>\n Your kill/);
  // The old page prints a fire team's text below the kill team's only when the two differ
  assert.equal(navy.fireteams[0].fireteamcomp, navy.killteamcomp);
  assert.match(coven.fireteams[0].fireteamcomp, /\n<br\/><br\/>\nIn the Select[^]*\n<br\/><br\/>\n\*This/);
  const card = (id: string, ability: string) => team(id).operatives.map((o) => o.abilities.find((a) => a.id === ability)?.text).filter((t) => t !== undefined);
  assert.equal(card('AEL-VDT', 'SAE').filter((t) => /\n\nKeep a/.test(t)).length, 4);
  assert.equal(card('NEC-HIER', 'RAP').filter((t) => /\n\nIn the Ready/.test(t)).length, 9);
  assert.match(team('IMP-INB').composition!, /\n\nYour kill team can only include a/);
});

test('kt21 book: Slave Run takes its ● off the Movement, and the sentence before a mission action stands under the two scoring points', () => {
  const file = JSON.parse(source.slice(source.indexOf('{'), source.lastIndexOf('}') + 1)) as { tacops: Record<string, { description: string }> };
  // Kill Team Soulshackle, PDF page 42; Shadowvaults, PDF page 54; Nachmund, PDF page 37
  assert.match(file.tacops['AEL-HOTA-HOTA-02'].description, /Subtract \[CIRCLE\] from their Movement characteristic while they are carrying it\./);
  assert.match(file.tacops['NEC-HIER-HIER-02'].description, /you score 1VP\.<\/li>\n<\/ul>\nFriendly operatives can perform the following mission action:<br\/>\n<strong>Unearth Artifice \(2 AP\)/);
  assert.match(file.tacops['CHAOS-LEG-LEG-01'].description, /you score 1VP\.<\/li>\n<\/ul>\nFriendly operatives can perform the following mission action:<br\/>\n<strong>Defiled for the Dark Gods \(1 AP\)/);
});

test("kt21 book: Veteran Guardsmen say when a tactical asset is used, the Theyn's pistol has its full name, and four abilities have their colon", () => {
  // Kill Team Octarius, PDF page 44: when, in place of what, whose turn is next, one each Turning Point, each once a battle
  for (const text of [oldTeam('IMP-VG').killteamcomp, oldTeam('IMP-VG').fireteams[0].fireteamcomp, team('IMP-VG').composition!]) {
    assert.match(text, /Using a tactical asset:/);
    for (const part of ['In the Firefight phase, when you would activate a ready friendly operative, you can use one', 'instead', 'treat it as a friendly operative', 'Your opponent then activates one', 'no more than one tactical asset in each Turning Point, and each of them only once per battle.']) assert.ok(text.includes(part), part);
  }
  // Gallowfall, PDF page 39, and the operative's own card
  for (const text of [oldTeam('VOT-HKS').killteamcomp, oldTeam('VOT-HKS').fireteams[0].fireteamcomp, team('VOT-HKS').composition!]) assert.match(text, /Bolt Revolver, EtaCarn Plasma Pistol, Ion Blaster/);
  // Nachmund, PDF page 66; Ashes of Faith rulebook, PDF page 64
  for (const [id, eq, name] of [['AEL-COR', 'RE-RWS', 'Relic Witch Staff'], ['CHAOS-CULT', 'CG', 'Covert Guise'], ['CHAOS-CULT', 'CS', 'Chaos Sigil'], ['CHAOS-CULT', 'VB', 'Vile Blessing']]) {
    assert.ok([...whole(id).equipments].find((e) => e.eqid === eq)!.eqdescription.includes(`<strong>${name}:</strong>`), name);
  }
});

// ---- WP-144: a krak grenade cannot be used for Overwatch. Every page says so in a sentence above the weapon's table; the site says it with the two words "No Overwatch"

test('kt21 book: every krak grenade says No Overwatch, on its line and in the table of its text', () => {
  // The equipment pages, and the five cards with a krak grenade of their own, whose printed text leads to the same pages
  const ITEMS = ['CHAOS-BLD', 'CHAOS-CSM', 'CHAOS-CULT', 'CHAOS-DG', 'CHAOS-FELL', 'CHAOS-LEG', 'CHAOS-NC', 'IMP-AES', 'IMP-ECC', 'IMP-ESS', 'IMP-IG', 'IMP-INB', 'IMP-INQ', 'IMP-INTS',
    'IMP-KAS', 'IMP-NOV', 'IMP-PHO', 'IMP-SCT', 'IMP-SM', 'IMP-VG', 'TYR-BBRO'];
  const CARDS = ['CHAOS-BLD BRG', 'IMP-INB GRN', 'IMP-INQ GRN', 'IMP-INTS AIGRN', 'TYR-BBRO SAP'];
  type Line = OldWep & { profiles: { A: string; BS: string; D: string; SR: string }[] };
  const [items, own]: [string[], string[]] = [[], []];
  const says = (w: Line, where: string) => {
    assert.deepEqual([w.weptype, w.profiles.length], ['E', 1], where);
    const { A, BS, D, SR } = w.profiles[0];
    const rules = SR.split(',').map((r) => r.trim().replace(/^Limited$/, 'Lim').replace(/^Ind$/, 'Indirect'));
    assert.equal(`${A} ${BS} ${D}`, '4 3+ 4/5', where);
    assert.deepEqual([rules.at(-1), ...rules.slice(0, -1).sort()], ['No Overwatch', 'AP1', 'Indirect', 'Lim', 'Rng [PENT]'], where);
  };
  for (const k of old) {
    const id = `${k.factionid}-${k.killteamid}`;
    for (const e of (k as Whole).equipments.filter((x) => /^Krak Grenade\*?$/.test(x.eqname ?? ''))) {
      items.push(id);
      says(e.weapon as unknown as Line, `${id} item`);
      assert.match([...e.eqdescription.matchAll(/<td[^>]*>([^<]*)</g)].at(-1)![1].trim(), /^Rng \[PENT\], .*, No Overwatch$/, `${id} text`);
      // The app draws the weapon once: its text and its line say the same
      assert.doesNotMatch(appItem(id, e.eqid).text, /3\+/, `${id} app`);
      assert.equal(appItem(id, e.eqid).weapon!.profiles[0].SR.at(-1), 'No Overwatch');
    }
    for (const o of opsOf(k)) for (const w of [...o.weapons].filter((x) => x.wepname === 'Krak Grenade')) { own.push(`${id} ${o.opid}`); says(w as Line, `${id} ${o.opid}`); }
  }
  assert.deepEqual([items.sort(), own.sort()], [ITEMS, CARDS]);
  // The krak shot of a Grenade Launcher may be used: no such sentence on its card (Compendium, PDF page 39; Shadowvaults, PDF page 43). The Intercessor Gunner's
  // Auxiliary Grenade Launcher may not: his card says so (Intercession Squad Rules, PDF page 4)
  const shots = (name: string) => old.flatMap((k) => opsOf(k).flatMap((o) => [...o.weapons].filter((w) => w.wepname === name).flatMap((w) => [...(w as unknown as { profiles: { name: string; SR: string }[] }).profiles].filter((p) => p.name === 'Krak').map((p) => p.SR))));
  assert.deepEqual(shots('Grenade Launcher'), Array(11).fill('AP1'));
  assert.deepEqual(shots('Auxiliary Grenade Launcher'), ['AP1, No Overwatch']);
});

test('kt21 book: a roster saved before WP-144 keeps its krak grenades, on the card and as an item, and nothing is written', () => {
  const store = frozen();
  const record = store.operatives.find((o) => o.rosterid === '9Vowds69' && o.opid === 'SAP')!;
  assert.deepEqual([record.eqids, record.wepids], ['KG', 'DC,B,FG,KG']);
  const b = browser(store);
  const op = [...visit(b).KTLocal.getRoster('9Vowds69')!.operatives].find((o) => o.rosteropid === record.rosteropid)! as unknown as { eqids: string; wepids: string; weapons: OldItem['weapon'][]; equipments: OldItem[] };
  assert.deepEqual([op.eqids, op.wepids], ['KG', 'DC,B,FG,KG']);
  const card = [...op.weapons].find((w) => (w as unknown as OldWep).wepid === 'KG')!;
  for (const w of [card, op.equipments[0].weapon!]) assert.equal(w!.profiles[0].SR, 'Rng [PENT], AP1, Indirect, Lim, No Overwatch');
  assert.deepEqual(b.written, []);
});

test('kt21 book: all nine cards of the Hierotek Circle let a reanimated operative stand within the square or as close as possible', () => {
  // The Q2 Balance Dataslate (PDF page 8) adds the square as a choice beside the book's rule (Shadowvaults, PDF page 55): never a "must"
  const cards = opsOf(old.find((k) => k.killteamid === 'HIER')!).flatMap((o) => [...(o as unknown as { abilities: { abilityid: string; description: string }[] }).abilities].filter((a) => a.abilityid === 'RAP').map((a) => ({ id: o.opid, text: a.description })));
  assert.deepEqual(cards.map((c) => c.id).sort(), ['APP', 'CHRON', 'DM', 'ID', 'IG', 'PA', 'PR', 'PSYCH', 'TECH']);
  for (const { id, text } of cards) {
    assert.ok(text.includes('It can be placed within [SQUARE] of that Reanimation token, or as close as possible to it, but not within Engagement Range of enemy operatives.'), id);
    assert.doesNotMatch(text, /must be placed/, id);
  }
});

test('kt21 book: the Haywire Mine has its Stun back and the Fusion Grenade says No Overwatch, on the line and in the text', () => {
  // Compendium, PDF page 30, under the sign for critical hit rules; its ban on Overwatch is part of Detonate, in the same text. Chalnath, PDF page 68
  for (const [id, eqid, line, cell] of [['IMP-SM', 'HM', '*Detonate, Silent, Stun', 'Detonate*, Silent, Stun'],
    ['TAU-PF', 'FG', 'Rng [PENT], Indirect, AP2, Lim, MW3, No Overwatch', 'Rng [PENT], Indirect, AP2, Lim, MW3, No Overwatch']] as const) {
    const team = old.find((k) => `${k.factionid}-${k.killteamid}` === id) as Whole;
    const e = team.equipments.find((x) => x.eqid === eqid)!;
    const profiles = [...(e.weapon as unknown as { profiles: { SR: string }[] }).profiles];
    assert.deepEqual(profiles.map((p) => p.SR.trim()), [line], id);
    assert.equal([...e.eqdescription.matchAll(/<td[^>]*>([^<]*)</g)].at(-1)![1].trim(), cell, id);
    assert.match(e.eqdescription, /performing an Overwatch action/, id);
    assert.equal(appItem(id, eqid).weapon!.profiles[0].SR.at(-1), line.split(', ').at(-1), id);
  }
});
