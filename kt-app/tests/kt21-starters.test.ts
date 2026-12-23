// "Fill my team" and the "X of X" counts of Kill Team 2021, against the old roster pages (../js/fill-team.js) for all 55 kill teams.
// Where the old page counts wrong, the composition texts decide: see the ninth test.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { load } from './fixtures/browser.ts';
import { convertKtdash21, parseKt21Data } from '../src/data/ktdash21.ts';
import { kt21 } from '../src/rulesets/kt21/index.ts';
import { kt21Counts, usualWeaponIds } from '../src/rulesets/kt21/fill.ts';
import { KT21_ALSO, KT21_SELECTIONS, KT21_SIZES, KT21_STARTERS } from '../src/rulesets/kt21/starters.ts';
import { startingWeaponIds } from '../src/core/roster.ts';
import { SAMPLE_KT21 } from '../src/data/samples.ts';
import type { AnyKillTeam, Kt21Operative, Kt21Team, Roster, RosterOperative } from '../src/core/types.ts';

const { applyOverrides } = await load<{ applyOverrides: (team: AnyKillTeam, packId: string, overrides: object[]) => AnyKillTeam }>('data/packs.ts');
interface OldWep { wepid: string; wepname: string; weptype: string; isdefault: string | number }
interface OldOp { factionid: string; killteamid: string; fireteamid: string; opid: string; opname: string; keywords: string; weapons: OldWep[] }
interface OldTeam { factionid: string; killteamid: string; killteamname: string; fireteams: { fireteamid: string; operatives: OldOp[] }[] }
interface OldRow { id: string; name: string; n: number; size: number }
interface OldAdd { op: OldOp; weapons: OldWep[] }
interface Fill { STARTERS: Record<string, string>; starter(f: string, k: string): { parts: { ops: OldAdd[] }[] }; counts(r: object): OldRow[]; rest(r: object): OldAdd[] }
const source = readFileSync(new URL('../../data/kt21.js', import.meta.url), 'utf8');
const page: { window?: object; KT21DATA?: { killteams: OldTeam[] }; KTFill?: Fill } = {};
page.window = page;
vm.createContext(page);
vm.runInContext(source, page);
vm.runInContext(readFileSync(new URL('../../js/fill-team.js', import.meta.url), 'utf8'), page);
const fill = page.KTFill!;
const old = page.KT21DATA!.killteams;
const pack = convertKtdash21(parseKt21Data(source));
const teams = pack.teams as Kt21Team[];
const team = (id: string) => teams.find((t) => t.id === id)!;
const oldTeam = (id: string) => old.find((k) => `${k.factionid}-${k.killteamid}` === id)!;
// Arrays of the old page have the vm context's own Array, which deepEqual calls unequal to ours: copy them first
const copy = <T>(x: T): T => JSON.parse(JSON.stringify(x)) as T;
const typeId = (o: OldOp) => `${o.fireteamid}-${o.opid}`;
const roster = (ids: string[]): Pick<Roster, 'operatives' | 'equipmentIds' | 'settings'> => ({ settings: {}, equipmentIds: [], operatives: ids.map((id, i) => ({ uid: `u${i}`, typeId: id, weaponIds: [], equipmentIds: [] })) });
const oldRoster = (k: OldTeam, ops: OldOp[]) => ({ rosterid: 'r', factionid: k.factionid, killteamid: k.killteamid, operatives: ops.map((o) => ({ ...o, optype: o.opname })) });
const ready = (k: OldTeam) => fill.starter(k.factionid, k.killteamid).parts.flatMap((p) => p.ops);
const added = (list: RosterOperative[]) => list.map((o) => [o.typeId, [...o.weaponIds].sort()]);
const oldAdded = (list: OldAdd[]) => copy(list.map((o) => [typeId(o.op), o.weapons.map((w) => String(w.wepid)).sort()]));
const times = (n: number, id: string) => Array.from({ length: n }, () => id);
const lines = (t: Kt21Team, ids: string[]) => kt21.costs(roster(ids), t).filter((c) => c.key !== 'ep').map((c) => `${c.key}: ${c.value}${c.limit ? ` of ${c.limit}` : ''} ${c.label}`);
const count = (t: Kt21Team, ids: string[]) => kt21Counts(roster(ids), t).map((c) => `${c.id} ${c.value}${c.limit ? ` of ${c.limit}` : ''}`).join(', ');
const allOps = (k: OldTeam) => k.fireteams.flatMap((f) => f.operatives);
const oldOps = (id: string, ids: string[]) => ids.map((x) => allOps(oldTeam(id)).find((o) => typeId(o) === x)!);
const oldCount = (id: string, ids: string[]) => {
  const k = oldTeam(id);
  return fill.counts(oldRoster(k, oldOps(id, ids))).map((r) => `${r.id} ${r.n}${r.size ? ` of ${k.fireteams.length > 1 ? r.size * Math.max(1, Math.ceil(r.n / r.size)) : r.size}` : ''}`).join(', ');
};
const fillIds = (t: Kt21Team, ids: string[]) => kt21.fillTeam(roster(ids), t).map((o) => o.typeId);
const readyIds = (id: string) => copy(ready(oldTeam(id)).map((o) => typeId(o.op)));


test("kt21 starters: the 55 texts are the old page's, under the app's team ids", () => {
  assert.equal(teams.length, 55);
  assert.deepEqual(Object.keys(KT21_STARTERS), teams.map((t) => t.id));
  for (const k of old) assert.equal(KT21_STARTERS[`${k.factionid}-${k.killteamid}`], fill.STARTERS[`${k.factionid}/${k.killteamid}`] ?? fill.STARTERS[k.killteamname]);
  assert.equal(Object.values(KT21_STARTERS).filter((x) => / = all\b/.test(x)).length, 11);
});

test('kt21 starters: Fill my team gives the operatives and weapons of the old page, for all 55', () => {
  let n = 0;
  for (const k of old) {
    const t = team(`${k.factionid}-${k.killteamid}`);
    const got = kt21.fillTeam({ settings: {}, operatives: [] }, t);
    assert.deepEqual(added(got), oldAdded(ready(k)), t.id);
    assert.equal(new Set(got.map((o) => o.uid)).size, got.length);
    for (const o of got) {
      assert.equal(o.name, undefined); assert.deepEqual(o.equipmentIds, []);
      const type = t.operatives.find((x) => x.id === o.typeId)!;
      assert.ok(o.weaponIds.every((w) => type.weapons.some((x) => x.id === w)));
    }
    n += got.length;
  }
  assert.equal(n, 529);
  const ess = team('IMP-ESS');
  const first = kt21.fillTeam({ settings: {}, operatives: [] }, ess)[0];
  assert.equal(first.typeId, 'ESS-EV');
  assert.deepEqual(first.weaponIds, ess.operatives.find((o) => o.id === 'ESS-EV')!.weapons.map((w) => w.id));
});

test("kt21 starters: a new operative starts with the old page's usual weapons, for all 553", () => {
  let n = 0; const differ: string[] = [];
  const names = (type: Kt21Operative) => kt21.newRosterOperative(type).weaponIds.map((id) => type.weapons.find((w) => w.id === id)!.name);
  for (const k of old) for (const op of allOps(k)) {
    const type = team(`${k.factionid}-${k.killteamid}`).operatives.find((o) => o.id === typeId(op))!;
    const want = op.weapons.filter((w) => Number(w.isdefault));
    for (const x of ['R', 'M']) if (!want.some((w) => w.weptype === x)) { const f = op.weapons.find((w) => w.weptype === x); if (f) want.push(f); }
    const got = kt21.newRosterOperative(type).weaponIds;
    assert.deepEqual([...got].sort(), copy(want.map((w) => String(w.wepid)).sort()), type.id);
    assert.deepEqual(got, usualWeaponIds(type));
    if (JSON.stringify([...got].sort()) !== JSON.stringify([...startingWeaponIds(type)].sort())) differ.push(type.id);
    n++;
  }
  assert.equal(n, 553);
  assert.deepEqual(differ, ['AES-GNR', 'ANC-TS-TSGUN', 'ANC-AES-GNR', 'HOTA-KGNR', 'HOTA-KHGNR', 'GPI-GM', 'NC-GNR', 'NC-HGNR', 'BBRO-GNR', 'HKS-GNR', 'HKS-KL', 'HKS-KOG', 'HKS-LOK', 'HKS-LUG', 'HKS-WAR', 'WDR-WDT', 'WDR-WDB', 'WDR-WDS']);
  assert.deepEqual(names(team('IMP-AES').operatives.find((o) => o.id === 'AES-GNR')!), ['Repression Baton', 'Grenade Launcher']);
  assert.deepEqual(names(team('CHAOS-GPI').operatives.find((o) => o.id === 'GPI-GM')!), ['Heavy Axe']);
  assert.deepEqual(kt21.newRosterOperative(SAMPLE_KT21.operatives[0]).weaponIds, startingWeaponIds(SAMPLE_KT21.operatives[0]));
});

test('kt21 starters: Fill the Rest adds what the old page adds, for a team that was started', () => {
  let n = 0;
  for (const k of old) {
    const t = team(`${k.factionid}-${k.killteamid}`);
    const all = ready(k).map((o) => o.op);
    const check = (ops: OldOp[]) => {
      n++;
      const got = kt21.fillTeam(roster(ops.map(typeId)), t);
      assert.deepEqual(added(got), oldAdded(fill.rest(oldRoster(k, ops))), `${t.id} ${ops.map(typeId)}`);
      return got.length;
    };
    check([]);
    assert.equal(check(all), 0);
    assert.equal(check(all.slice(0, 2)), all.length - 2);
    all.forEach((_, i) => { check(all.filter((_x, j) => j !== i)); check(all.slice(0, i + 1)); });
  }
  assert.equal(n, 1223);
});

test('kt21 starters: a second Leader is not added, and a fire team is added only while there is room for one', () => {
  assert.deepEqual(fillIds(team('IMP-HC'), ['HC-SIRP']), readyIds('IMP-HC').filter((x) => x !== 'HC-SKRA'));
  assert.deepEqual(fillIds(team('IMP-ECC'), [...times(5, 'REP-REP'), ...times(5, 'AF-AF')]), []);
  const ecc = fillIds(team('IMP-ECC'), ['AF-AF']);
  assert.equal(ecc.length, 5); assert.ok(ecc.every((x) => x.startsWith('BS-')));
  assert.deepEqual(fillIds(team('IMP-IG'), times(14, 'GM-TRP')), []);
  assert.deepEqual(fillIds(team('IMP-KAS'), times(9, 'KAS-TRP')), ['KAS-SGT']);
  assert.deepEqual(fillIds(team('IMP-KAS'), times(10, 'KAS-TRP')), []);
});

test('kt21 starters: every fire team has the size its text gives', () => {
  assert.deepEqual(Object.keys(KT21_SIZES), teams.map((t) => t.id));
  let n = 0;
  for (const t of teams) for (const id of Object.keys(KT21_SIZES[t.id])) { n++; assert.ok(t.fireteams!.some((f) => f.id === id), id); }
  assert.equal(n, 97);
  const WORDS = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
  let read = 0; const unread: string[] = [];
  for (const t of teams) {
    if (t.fireteams!.length < 2) continue;
    for (const f of t.fireteams!) {
      const text = (f.composition ?? '').replace(/\s+/g, ' ');
      const word = (m: RegExpExecArray | null) => (m ? Math.max(0, WORDS.indexOf(m[1].toLowerCase())) : 0);
      const size = (word(/fire team includes (\w+)/i.exec(text)) || Number(/Team is composed of (\d+)/i.exec(text)?.[1] ?? 0)) + word(/It also includes (\w+)/.exec(text));
      if (size) { read++; assert.equal(KT21_SIZES[t.id][f.id], size, `${t.id}/${f.id}`); } else unread.push(`${t.id}/${f.id}: ${KT21_SIZES[t.id][f.id]}`);
    }
  }
  assert.equal(read, 59);
  assert.deepEqual(unread, ['TAU-HC/DRN: undefined', 'CHAOS-GPI/GPI: 11', 'CHAOS-GPI/MV: undefined']);
  assert.deepEqual(KT21_SIZES['IMP-SM'], { INT: 6, AINT: 6, INC: 6, INF: 6, RVR: 6, HINT: 5, TAC: 6, SCT: 10, DW: 6 });
  assert.deepEqual(KT21_SIZES['IMP-INQ'], { INQ: 12, 'ANC-SOS': 5, 'ANC-TS': 5, 'ANC-AES': 5, 'ANC-INB': 6, 'ANC-KAS': 5, 'ANC-VG': 6 });
  for (const [id, x] of Object.entries(KT21_SELECTIONS)) for (const o of Object.keys(x)) assert.ok(team(id).operatives.some((y) => y.id === o), o);
  for (const [id, x] of Object.entries(KT21_ALSO)) for (const o of x) assert.ok(team(id).operatives.some((y) => y.id === o), o);
});

test('kt21 starters: each of the 55 ready-made teams is complete, and counts as on the old page', () => {
  let n = 0;
  for (const k of old) {
    const t = team(`${k.factionid}-${k.killteamid}`);
    const got = kt21Counts(roster(readyIds(t.id)), t);
    assert.ok(got.length);
    for (const r of got) { n++; assert.ok(r.limit); assert.equal(r.value, r.limit, t.id); }
    assert.deepEqual(got.map((r) => [r.id, r.name, r.value, r.limit]), copy(fill.counts(oldRoster(k, ready(k).map((o) => o.op))).map((r) => [r.id, r.name, r.n, r.size])), t.id);
  }
  assert.equal(n, 70);
});

test('kt21 starters: the lines of the roster pages, "X of X"', () => {
  const kas = team('IMP-KAS'), ig = team('IMP-IG'), wc = team('CHAOS-WC');
  assert.deepEqual(lines(kas, readyIds('IMP-KAS').slice(1)), ['ops: 9 of 10 Operatives']);
  assert.deepEqual(lines(kas, []), ['ops: 0 of 10 Operatives']);
  assert.deepEqual(lines(kas, times(11, 'KAS-TRP')), ['ops: 11 of 10 Operatives']);
  assert.deepEqual(lines(wc, readyIds('CHAOS-WC')), ['models: 7 Operatives', 'ops: 12 of 12 Selections']);
  assert.deepEqual(lines(wc, []), ['models: 0 Operatives', 'ops: 0 of 12 Selections']);
  assert.deepEqual(lines(team('TAU-CM'), readyIds('TAU-CM')), ['models: 12 Operatives', 'ops: 13 of 13 Selections']);
  assert.deepEqual(lines(ig, readyIds('IMP-IG')), ['ft-GM: 7 of 7 Guardsman', 'ft-TS: 5 of 5 Tempestus Scions']);
  assert.deepEqual(lines(ig, readyIds('IMP-IG').slice(1)), ['ft-GM: 6 of 7 Guardsman', 'ft-TS: 5 of 5 Tempestus Scions']);
  assert.deepEqual(lines(ig, ['TS-TRP']), ['ft-TS: 1 of 5 Tempestus Scions']);
  assert.deepEqual(lines(ig, times(8, 'GM-TRP')), ['ft-GM: 8 of 14 Guardsman']);
  assert.deepEqual(lines(ig, times(14, 'GM-TRP')), ['ft-GM: 14 of 14 Guardsman']);
  assert.deepEqual(lines(ig, []), ['ops: 0 Operatives']);
  for (const t of teams) assert.equal(kt21.costs(roster([]), t)[0].key, 'ep');
  assert.deepEqual(kt21.costs(roster(['boss', 'hand']), SAMPLE_KT21).map((c) => [c.key, c.value, c.limit]), [['ep', 0, 10], ['ops', 2, undefined]]);
  assert.deepEqual(lines(kas, ['KAS-TRP', 'GONE']), ['ops: 2 of 10 Operatives']);
  assert.deepEqual(lines(ig, ['TS-TRP', 'GONE']), ['ft-GM: 1 of 7 Guardsman', 'ft-TS: 1 of 5 Tempestus Scions']);
});

test('kt21 starters: where the old page counts wrong, the app follows the text', () => {
  const both = (id: string, ids: string[], o: string, n: string) => { assert.equal(oldCount(id, ids), o); assert.equal(count(team(id), ids), n); };
  const is = (id: string, ids: string[], n: string) => assert.equal(count(team(id), ids), n);
  both('IMP-SM', ['SCT-SGT', 'SCT-WAR'], 'INT 0 of 6, SCT 2 of 2', 'INT 0 of 6, SCT 2 of 10');
  is('IMP-SM', ['HINT-SGT'], 'INT 0 of 6, HINT 1 of 5');
  both('IMP-INQ', ['ANC-KAS-TRP'], 'INQ 0 of 12, ANC-KAS 1', 'INQ 0 of 12, ANC-KAS 1 of 5');
  both('TYR-BBRO', ['BBRO-PAT', 'BBRO-MAG', 'BBRO-PRIM'], 'BBRO 3 of 13', 'BBRO 7 of 13');
  is('TYR-BBRO', times(2, 'BBRO-PF'), 'BBRO 1 of 13'); is('TYR-BBRO', ['BBRO-PF'], 'BBRO 1 of 13'); is('TYR-BBRO', times(3, 'BBRO-PF'), 'BBRO 2 of 13');
  const bb = readyIds('TYR-BBRO');
  assert.deepEqual(lines(team('TYR-BBRO'), bb), ['models: 13 Operatives', 'ops: 13 of 13 Selections']);
  assert.equal(bb.filter((x) => x === 'BBRO-TRP').length, 3);
  const pat = [...bb.filter((x) => x !== 'BBRO-TRP'), 'BBRO-PAT'];
  is('TYR-BBRO', pat, 'BBRO 13 of 13'); assert.deepEqual(fillIds(team('TYR-BBRO'), pat), []);
  const f5 = times(5, 'SKR-TRP'), v5 = times(5, 'SKV-TRP');
  both('IMP-FW', f5, 'SKR 5 of 6, SKV 0 of 5', 'SKR 5 of 5, SKV 0 of 5');
  is('IMP-FW', [...f5, 'SKR-ALP'], 'SKR 6 of 6, SKV 0 of 5');
  is('IMP-FW', ['SKR-ALP', ...f5, ...f5], 'SKR 11 of 11, SKV 0 of 5');
  is('IMP-FW', ['SKR-ALP', 'SKR-ALP', ...f5], 'SKR 7 of 6, SKV 0 of 5');
  is('IMP-FW', ['SKV-ALP', ...v5], 'SKR 0 of 5, SKV 6 of 6');
  assert.deepEqual(fillIds(team('IMP-FW'), [...f5, ...v5]), ['SKR-ALP']);
  const b = (n: number) => times(n, 'BOY-FTR');
  is('ORK-GSK', b(5), 'BOY 5 of 5, CK 0 of 5'); is('ORK-GSK', [...b(5), 'BOY-BN'], 'BOY 6 of 6, CK 0 of 5'); is('ORK-GSK', [...b(4), 'BOY-GRE', 'BOY-GRE'], 'BOY 5 of 5, CK 0 of 5');
  is('CHAOS-TS', ['RUB-WAR', 'RUB-GNR'], 'RUB 2 of 2, TZA 0 of 6'); is('CHAOS-TS', ['RUB-WAR', 'RUB-GNR', 'RUB-SOR'], 'RUB 3 of 3, TZA 0 of 6');
  is('TAU-HC', ['PF-SU', ...times(6, 'PF-SL')], 'FW 0 of 6, PF 7 of 7');
  both('TAU-HC', ['DRN-MV1', 'DRN-MV4'], 'FW 0 of 6, PF 0 of 6, DRN 2', 'FW 0 of 6, PF 0 of 6, DRN 2');
  both('CHAOS-GPI', ['MV-CM'], 'GPI 0 of 11, MV 1', 'GPI 0 of 11, MV 1');
});

test("kt21 starters: in the other 48 teams the counts and Fill the Rest are the old page's, whatever is taken", () => {
  let n = 0;
  for (const k of old) {
    const t = team(`${k.factionid}-${k.killteamid}`);
    if (['IMP-FW', 'IMP-INQ', 'IMP-SM', 'ORK-GSK', 'TAU-HC', 'CHAOS-TS', 'TYR-BBRO'].includes(t.id)) continue;
    const all = allOps(k);
    for (const f of k.fireteams) for (let i = 1; i <= 16; i++) {
      const own = Array.from({ length: i }, (_, j) => f.operatives[j % f.operatives.length]);
      for (const ops of [own, [...own, all[i % all.length]]]) {
        n++;
        const ids = ops.map(typeId);
        assert.equal(count(t, ids), oldCount(t.id, ids), `${t.id} ${ids}`);
        assert.deepEqual(added(kt21.fillTeam(roster(ids), t)), oldAdded(fill.rest(oldRoster(k, ops))), `${t.id} ${ids}`);
      }
    }
  }
  assert.equal(n, 2240);
});

test("kt21 starters: no ready-made team, and no error, when the cards don't fit its text", () => {
  const taken = (t: Kt21Team) => kt21.fillTeam({ settings: {}, operatives: [] }, t).map(({ uid: _, ...o }) => o);
  const kas = team('IMP-KAS');
  const renamed = (o: Kt21Operative): Kt21Operative => ({ ...structuredClone(o), name: 'Corrected', weapons: o.weapons.map((w) => ({ ...w, name: `${w.id} corrected` })) });
  const edited = applyOverrides(kas, 'p', kas.operatives.map((o) => ({ id: o.id, packId: 'p', teamId: kas.id, operative: renamed(o), updatedAt: '' }))) as Kt21Team;
  assert.equal(edited.operatives[0].name, 'Corrected');
  assert.equal(taken(kas).length, 10);
  assert.deepEqual(taken(edited), taken(kas));
  const bare = { ...kas, operatives: kas.operatives.map(renamed) };
  assert.deepEqual(taken(bare), []);
  assert.deepEqual(taken({ ...kas, operatives: [] }), []);
  assert.deepEqual(kt21.costs(roster(['KAS-TRP']), bare).map((c) => [c.key, c.value, c.limit]), [['ep', 0, 10], ['ops', 1, undefined]]);
  assert.deepEqual(taken(SAMPLE_KT21), []);
  assert.deepEqual(taken({ ...kas, id: 'NOPE' }), []);
  assert.deepEqual(taken({ ...kas, fireteams: undefined }), []);
});
