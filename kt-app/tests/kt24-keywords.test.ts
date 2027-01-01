// WP-155, Kill Team 2024: the keyword lines, Attacks and bases as the publisher's cards print them, who is a leader, and what a saved roster and a
// game of the two kill teams make of a leader they did not have before. The borrowed copies are held by kt24-borrowed.test.ts.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { load } from './fixtures/browser.ts';
import { migrateRoster } from '../src/core/migrations.ts';
import { isLeader, kt24 } from '../src/rulesets/kt24/index.ts';
import { notReady, readyToPlay } from '../src/rulesets/loadout.ts';
import type { DataPack, Kt24Operative, Kt24Team, Roster, RosterOperative } from '../src/core/types.ts';

const { applyOverrides } = await load<{ applyOverrides(team: Kt24Team, packId: string, edits: object[]): Kt24Team }>('data/packs.ts');
const pack = JSON.parse(readFileSync(new URL('../../data/kt24-ktdash.json', import.meta.url), 'utf8')) as DataPack;
const teams = pack.teams as Kt24Team[];
const team = (id: string) => teams.find((t) => t.id === id)!;
const op = (id: string) => teams.flatMap((t) => t.operatives).find((o) => o.id === id)!;

/** What all cards of a kill team begin with, and the rest of each card's line. One card alone: no beginning. */
const LINES: Record<string, [string, Record<string, string>]> = {
  'IMP-HC': ['HUNTER CLADE, IMPERIUM, ADEPTUS MECHANICUS, ', {
    SRSP: 'LEADER, SICARIAN, RUSTSTALKER, PRINCEPS', SIP: 'LEADER, SICARIAN, INFILTRATOR, PRINCEPS', SRGA: 'LEADER, SKITARII, RANGER, ALPHA', SVA: 'LEADER, SKITARII, VANGUARD, ALPHA',
    SIW: 'SICARIAN, INFILTRATOR, WARRIOR', SRSW: 'SICARIAN, RUSTSTALKER, WARRIOR', SRGD: 'SKITARII, RANGER, DIKTAT', SRGG: 'SKITARII, RANGER, GUNNER', SRGS: 'SKITARII, RANGER, SURVEYOR',
    SRGW: 'SKITARII, RANGER, WARRIOR', SVD: 'SKITARII, VANGUARD, DIKTAT', SVG: 'SKITARII, VANGUARD, GUNNER', SVS: 'SKITARII, VANGUARD, SURVEYOR', SVW: 'SKITARII, VANGUARD, WARRIOR',
  }],
  'TYR-BBRO': ['BROOD BROTHER, TYRANID, GENESTEALER CULT, ', {
    CMDR: 'BROODGUARD, LEADER, COMMANDER', AGIT: 'BROODGUARD, AGITATOR', GNR: 'BROODGUARD, GUNNER', IW: 'BROODGUARD, ICONWARD', KF: 'BROODGUARD, KNIFE FIGHTER', MED: 'BROODGUARD, MEDIC',
    SAP: 'BROODGUARD, SAPPER', SNP: 'BROODGUARD, SNIPER', VET: 'BROODGUARD, VETERAN', VOX: 'BROODGUARD, VOX-OPERATOR', TRP: 'BROODGUARD, TROOPER',
    MAG: 'BROODCOVEN, PSYKER, LEADER, MAGUS', FAM: 'PSYCHIC FAMILIAR', PAT: 'BROODCOVEN, PSYKER, LEADER, PATRIARCH', PRIM: 'BROODCOVEN, LEADER, PRIMUS',
  }],
  'VOT-HKS': ['HEARTHKYN SALVAGER, LEAGUES OF VOTANN, ', {
    TH: 'LEADER, THEYN', DO: 'DÔZR', MDC: 'MEDIC, FIELD MEDIC', GRN: 'GRENADIER', GNR: 'GUNNER', JMP: 'JUMP PACK WARRIOR', KL: 'KINLYNK', KOG: 'KOGNITÂAR', LOK: 'LOKÂTR', LUG: 'LUGGER', WAR: 'WARRIOR',
  }],
  'VOT-HKY': ['HERNKYN YAEGIR, LEAGUES OF VOTANN, ', {
    THEYN: 'LEADER, THEYN', BLD: 'BLADEKYN', BOMB: 'BOMBAST', GNR: 'GUNNER', IRN: 'IRONBRAEK', RFL: 'RIFLEKYN', TRK: 'TRACKER', WAR: 'WARRIOR',
  }],
  'TYR-WB': ['WYRMBLADE, TYRANID, GENESTEALER CULT, ', {
    LDR: 'NEOPHYTE, LEADER', KLM: 'CULT AGENT, KELERMORPH', LOC: 'CULT AGENT, LOCUS', GNR: 'NEOPHYTE, GUNNER', HGNR: 'NEOPHYTE, HEAVY GUNNER', IB: 'NEOPHYTE, ICON BEARER',
    SNP: 'CULT AGENT, SANCTUS, SNIPER', TAL: 'CULT AGENT, SANCTUS, TALON', WAR: 'NEOPHYTE, WARRIOR',
  }],
  'AEL-VDT': ['VOID-DANCER TROUPE, AELDARI, HARLEQUIN, ', { LPL: 'LEADER, LEAD PLAYER', DJS: 'DEATH JESTER', PLAY: 'PLAYER', SDS: 'PSYKER, SHADOWSEER' }],
  'IMP-AES': ['EXACTION SQUAD, IMPERIUM, ADEPTUS ARBITES, ', {
    PE: 'LEADER, PROCTOR-EXACTANT', CAST: 'CASTIGATOR', CHI: 'MEDIC, CHIRURGANT', GNR: 'GUNNER', LSH: 'LEASHMASTER', RVR: 'R-VR CYBER-MASTIFF', MAL: 'MALOCATOR', MRK: 'MARKSMAN', REV: 'REVELATUM',
    SUB: 'SUBDUCTOR', VIG: 'VIGILANT', VOX: 'VOX-SIGNIFIER',
  }],
  'IMP-INB': ['IMPERIAL NAVY BREACHER, IMPERIUM, ', {
    SGT: 'LEADER, SERGEANT-AT-ARMS', ARM: 'ARMSMAN', AXE: 'AXEJACK', CAT: 'C.A.T. UNIT', END: 'ENDURANT', GS: 'GHEISTSKULL', GRN: 'GRENADIER', GNR: 'GUNNER', HC: 'HATCHCUTTER', SRV: 'SURVEYOR', VJ: 'VOID-JAMMER',
  }],
  'CHAOS-GPI': ['GELLERPOX INFECTED, CHAOS, ', {
    VTC: 'NIGHTMARE HULK, LEADER, VULGRAR THRICE-CURSED', BS: 'NIGHTMARE HULK, BLOATSPAWN', FS: 'NIGHTMARE HULK, FLESHSCREAMER', LG: 'NIGHTMARE HULK, LUMBERGHAST', GM: 'MUTANT', GL: 'GLITCHLING',
    CM: 'MUTOID VERMIN, CURSEMITE', ESS: 'MUTOID VERMIN, EYESTINGER SWARM', SG: 'MUTOID VERMIN, SLUDGE-GRUB',
  }],
};
const SINGLE: Record<string, string> = {
  'ORK-KOM-NOB': 'KOMMANDO, ORK, LEADER, BOSS NOB',
  'NEC-CAN-GEO': 'CANOPTEK CIRCLE, NECRON, LEADER, CRYPTEK, GEOMANCER',
  'CHAOS-CULT-ICON': 'CHAOS CULT, CHAOS, DARK COMMUNE, PSYKER, ICONARCH',
  'CHAOS-FELL-SHA': 'FELLGOR RAVAGER, CHAOS, PSYKER, SHAMAN',
  'IMP-INQ-INQ24-MYS': 'INQUISITORIAL AGENT, IMPERIUM, INQUISITION, PSYKER, MYSTIC',
  'AEL-COR-SW': 'CORSAIR VOIDSCARRED, AELDARI, ANHRATHE, PSYKER, MEDIC, SOUL WEAVER',
  'IMP-NOV-HOS': 'NOVITIATE, IMPERIUM, ADEPTA SORORITAS, MEDIC, HOSPITALLER',
  'IMP-SANC-SAL': 'SANCTIFIER, IMPERIUM, ADEPTUS MINISTORUM, MEDIC, SALVATIONIST',
  'IMP-NOV-DIA': 'NOVITIATE, IMPERIUM, ADEPTA SORORITAS, DIALOGUS',
  'IMP-INQ-TS24-TSVOX': 'INQUISITORIAL AGENT, IMPERIUM, ASTRA MILITARUM, TEMPESTUS SCION, VOX-OPERATOR',
};

test('kt24 keywords: each line as its card prints it', () => {
  for (const [id, [head, rest]] of Object.entries(LINES)) {
    assert.deepEqual(Object.fromEntries(team(id).operatives.map((o) => [o.id.slice(id.length + 1), o.keywords.join(', ')])), Object.fromEntries(Object.entries(rest).map(([k, s]) => [k, head + s])), id);
  }
  for (const [id, line] of Object.entries(SINGLE)) assert.equal(op(id).keywords.join(', '), line, id);
});

test('kt24 keywords: no two cards of a kill team have the same line, and the mark for a leader says what the line says', () => {
  const same = teams.filter((t) => t.factionId !== 'SPEC').flatMap((t) => { // the operatives of missions share their lines
    const lines = t.operatives.map((o) => o.keywords.join(', '));
    return lines.filter((l, i) => lines.indexOf(l) !== i).map((l) => `${t.id}: ${l}`);
  });
  // Two Gunners and two Troopers, borrowed from the Death Korps and from Kasrkin
  assert.deepEqual(same, ['GUNNER', 'TROOPER'].map((x) => `IMP-INQ: INQUISITORIAL AGENT, IMPERIUM, ASTRA MILITARUM, ${x}`));
  assert.deepEqual(teams.flatMap((t) => t.operatives).filter((o) => !!o.isLeader !== o.keywords.includes('LEADER')).map((o) => o.id), []);
});

/** Kill teams without a LEADER on any card. By their cards: the Dragon Masters, and the Warp Coven, whose rule that one Sorcerer is the leader the publisher struck out (Warpcoven, PDF page 12). */
const NO_LEADER = ['AEL-EXO', 'CHAOS-WC'];
/** Nobody has held these against a page yet: one without a file, and the operatives of missions. */
const NOT_READ = ['IMP-SFV', 'SPEC-NPO', 'SPEC-NEM', 'SPEC-AMB', 'SPEC-ARCH', 'SPEC-TITUS'];

test('kt24 keywords: every kill team whose cards print LEADER has one', () => {
  assert.deepEqual(teams.filter((t) => !t.operatives.some(isLeader)).map((t) => t.id).sort(), [...NO_LEADER, ...NOT_READ].sort());
  assert.deepEqual(['ORK-KOM', 'NEC-CAN'].map((id) => team(id).operatives.filter(isLeader).map((o) => o.name)), [['Kommando Boss Nob'], ['Geomancer']]);
});

test('kt24 keywords: three Attacks and seven bases, as the cards print them; the neighbours keep theirs', () => {
  const atk = (id: string, name: string) => op(id).weapons.filter((w) => w.name === name).map((w) => w.profiles.map((p) => p.atk));
  assert.deepEqual(atk('CHAOS-GPI-BS', 'Mutant Tentacles'), [[5]]);
  assert.deepEqual(atk('IMP-SANC-MIR', 'Fists'), [[2]]);
  assert.deepEqual(team('IMP-SCT').operatives.flatMap((o) => o.weapons.filter((w) => w.name === 'Fists').map((w) => [o.name, w.profiles[0].atk])),
    [['Scout Sergeant', 4], ['Scout Heavy Gunner', 3], ['Scout Sniper', 3], ['Scout Tracker', 3], ['Scout Warrior', 3]]);
  assert.deepEqual(team('AEL-MND').operatives.map((o) => o.baseSize), [28, 28, 28, 28, 28, 28]);
  // Both Gunners print 25, and 60x35 with the transuranic arquebus: the app holds one number
  assert.deepEqual(['SRGG', 'SVG'].map((x) => op(`IMP-HC-${x}`).baseSize), [25, 25]);
});

// ---------- What is saved ----------

const KILL_TEAMS: [string, string, string][] = [['ORK-KOM', 'ORK-KOM-NOB', 'ORK-KOM-BOY'], ['NEC-CAN', 'NEC-CAN-GEO', 'NEC-CAN-WAR']];
/** The kill team as it was before WP-155: no LEADER on its card. */
const without = (t: Kt24Team, id: string): Kt24Team => ({ ...t, operatives: t.operatives.map((o) => (o.id === id ? { ...o, isLeader: false, keywords: o.keywords.filter((k) => k !== 'LEADER') } : o)) });
const numbered = (ops: RosterOperative[]) => ops.map((o, i) => ({ ...o, uid: `o${i}` }));
const roster = (t: Kt24Team, operatives: RosterOperative[]): Roster => ({
  id: 'r', schemaVersion: 1, edition: 'kt24', packId: pack.id, teamId: t.id, name: 'Saved', operatives: numbered(operatives), equipmentIds: [], settings: {}, createdAt: '2026-12-01T00:00:00.000Z', updatedAt: '2026-12-01T00:00:00.000Z',
});
const NONE = 'No LEADER operative selected.';

test('kt24 keywords: a saved roster with its leader says what it said, one without him is told so, one with two is told that one is allowed; each can be played', () => {
  for (const [id, leader, other] of KILL_TEAMS) {
    const now = team(id);
    const was = without(now, leader);
    const ready = kt24.fillTeam({ settings: {}, operatives: [] }, was);
    const plain = (ops: RosterOperative[]) => ops.map(({ uid: _, ...o }) => o);
    assert.deepEqual(plain(ready), plain(kt24.fillTeam({ settings: {}, operatives: [] }, now)), 'the ready-made team is the same');
    const full = roster(was, ready);
    const at = full.operatives.findIndex((o) => o.typeId === leader);
    const swap = (i: number, to: string) => roster(was, full.operatives.map((o, n) => (n === i ? kt24.newRosterOperative(op(to), now) : o)));
    const none = swap(at, other);
    const two = swap(full.operatives.findIndex((o) => o.typeId === other), leader);
    for (const r of [full, none, two]) {
      const stored = JSON.stringify(r);
      assert.equal(JSON.stringify(migrateRoster(JSON.parse(stored) as Roster)), stored, 'nothing in the record changes');
      assert.deepEqual(kt24.matchOperatives(r, now, 0), kt24.matchOperatives(r, was, 0), 'a game begins with the same operatives');
      assert.deepEqual(kt24.costs(r, now), kt24.costs(r, was));
      assert.equal(JSON.stringify(r), stored);
    }
    const said = (r: Roster, t: Kt24Team) => kt24.validate(r, t).map((i) => `${i.level}: ${i.message}`);
    const added = (r: Roster) => said(r, now).filter((m) => !said(r, was).includes(m));
    assert.deepEqual([said(full, was), said(full, now), readyToPlay(full, was), readyToPlay(full, now)], [[], [], true, true]);
    assert.deepEqual(added(none), [`warn: ${NONE}`]);
    assert.ok(notReady(none, now).includes(NONE), 'also before a game');
    assert.deepEqual(added(two), ['error: Only one LEADER operative is allowed.']);
    assert.ok(said(two, was).includes(`warn: ${op(leader).name}: 2 taken, max 1.`), 'two of him were too many before');
    // "Fill the Rest" adds the leader to a roster without one, and no second one
    const rest = (ops: RosterOperative[], t: Kt24Team) => kt24.fillTeam({ settings: {}, operatives: ops }, t).map((o) => o.typeId);
    const some = full.operatives.filter((_, i) => i !== at).slice(0, 3);
    assert.deepEqual([rest(some, now), rest(full.operatives, now)], [rest(some, was), []]);
    assert.equal(rest(some, now).filter((x) => x === leader).length, 1);
  }
});

test('kt24 keywords: a leader\'s card a player edited before keeps its old line until Revert, and his rosters say nothing new', () => {
  for (const [id, leader, other] of KILL_TEAMS) {
    const now = team(id);
    const card = { ...without(now, leader).operatives.find((o) => o.id === leader)!, name: 'My own' } as Kt24Operative;
    const mine = applyOverrides(now, pack.id, [{ id: `${pack.id}/${id}/${leader}`, packId: pack.id, teamId: id, operative: card, updatedAt: '' }]);
    assert.equal(mine.operatives.some(isLeader), false);
    for (const who of [leader, other]) {
      assert.deepEqual(kt24.validate(roster(mine, [kt24.newRosterOperative(op(who), now)]), mine).filter((i) => i.code === 'leader'), []);
    }
  }
});
