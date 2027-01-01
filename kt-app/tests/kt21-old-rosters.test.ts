// Old Kill Team 2021 rosters as rosters of the app, and back (src/data/oldRosters.ts, WP-168). The old side is the real old code
// (js/local-api.js), run as a page runs it: what it writes, how it reads, and how it opens what comes back.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { browser, call, frozen, plain, read, STORE, stored, visit, type Page, type Store, type StoredOp, type StoredRoster } from './fixtures/old-pages.ts';
import { migrateRoster } from '../src/core/migrations.ts';
import type { Kt21Team, Roster } from '../src/core/types.ts';
import { convertKtdash21, parseKt21Data } from '../src/data/ktdash21.ts';
import { crossOver, fingerprint, OLD_FIELDS, readEarlyTeams, readOldStore, toOldFile, type OldRoster, type OldStore, type Receipt } from '../src/data/oldRosters.ts';
import { kt21 } from '../src/rulesets/kt21/index.ts';
import { kt21Items } from '../src/rulesets/kt21/items.ts';

type Rec = Record<string, unknown>;
const pack = convertKtdash21(parseKt21Data(read('data/kt21.js')));
const teams = pack.teams as Kt21Team[];
const NOW = '2027-01-10T12:00:00.000Z';
const text = (x: unknown) => JSON.stringify(x);
type Read = Extract<OldStore, { state: 'read' }>;
const readOf = (s: unknown, now = NOW): Read => {
  const out = readOldStore(typeof s === 'string' ? s : text(s), pack, now);
  assert.equal(out.state, 'read');
  return out as Read;
};
const KINDS = ['rosters', 'operatives', 'tacops'] as const;
const fieldsOf = (kind: (typeof KINDS)[number]) => { const f = OLD_FIELDS[kind]; return [...f.comes, ...f.game, ...f.photo, ...Object.keys(f.always)].sort(); };
const ids = (x: unknown) => [...new Set(String(x).split(',').filter(Boolean))];

/** mulberry32, as in old-pages.ts: the same rosters on every run. */
function dice(seed: number) {
  const next = () => { let t = (seed = (seed + 0x6d2b79f5) | 0); t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const upTo = (n: number) => Math.floor(next() * n);
  return { upTo, chance: (p: number) => next() < p, one: <T>(list: T[]): T => list[upTo(list.length)] };
}

/** What the app shows of a roster, and what the old page shows of it, in the same words. */
const shownHere = ({ roster: r }: OldRoster) => {
  const team = teams.find((t) => t.id === r.teamId);
  const items = kt21Items(team, pack);
  return {
    name: r.name, notes: r.notes ?? '', keyword: r.keyword ?? '', campaign: [r.campaign?.requisition ?? 0, r.campaign?.assets ?? '', r.campaign?.equipmentNotes ?? '', r.campaign?.notes ?? ''],
    operatives: r.operatives.map((o) => {
      const type = team?.operatives.find((t) => t.id === o.typeId);
      return {
        name: o.name ?? '', card: type?.name, weapons: (type?.weapons ?? []).filter((w) => o.weaponIds.includes(w.id)).map((w) => w.name).sort(),
        items: items.filter((e) => o.equipmentIds.includes(e.id)).map((e) => e.item.name).sort(),
        rest: [o.notes ?? '', o.specialism ?? '', o.xp ?? 0, o.rested ?? 0, o.sitsOut ? 1 : 0],
      };
    }),
  };
};
const shownThere = (page: Page, rid: string) => {
  const r = plain(page.KTLocal.getRoster(rid)!) as unknown as Rec & { operatives: Rec[] };
  const known = teams.some((t) => t.id === `${r.factionid}-${r.killteamid}`);
  return {
    name: r.rostername, notes: r.notes, keyword: r.keyword, campaign: [r.reqpts, r.stratnotes, r.eqnotes, r.specopnotes],
    operatives: r.operatives.map((o) => ({
      name: o.opname, card: known ? o.optype : undefined, weapons: (o.weapons as Rec[]).map((w) => w.wepname).sort(),
      items: (o.equipments as Rec[]).map((e) => e.eqname).sort(), rest: [o.notes, o.specialism, o.xp, o.rested, o.hidden],
    })),
  };
};

/** The fields that come over, of an old store, in the order of its list. Two named differences: an id written twice stands there once, and `seq` counts from 0. */
function whatComes(s: { rosters: Rec[]; operatives: Rec[] }) {
  const bySeq = (a: Rec, b: Rec) => Number(a.seq) - Number(b.seq);
  const pick = (x: Rec, kind: 'rosters' | 'operatives', seq: number) => ({
    ...Object.fromEntries(OLD_FIELDS[kind].comes.map((k) => [k, x[k]])), seq, ...(kind === 'operatives' && { wepids: ids(x.wepids).join(','), eqids: ids(x.eqids).join(',') }),
  });
  return [...s.rosters].sort(bySeq).map((r, i) => ({ ...pick(r, 'rosters', i), operatives: s.operatives.filter((o) => o.rosterid === r.rosterid).sort(bySeq).map((o, j) => pick(o, 'operatives', j)) }));
}

const WORDS = ['', 'Ada Vale', "O'Hara", '{{7*7}}', '<b>Bold</b> "Sarge"', 'Zoë Ærø', '  spaced  ', 'a,b;c|d', 'line one\nline two\ttab', '100% & more', 'Ω 龍 \u{1F600}', '0', 'null', '-5', '\\back\\', 'kt21-x'];
/** Rosters of one kill team, made by the requests the old pages send, with every field used. */
async function made(page: Page, team: Page['KT21DATA']['killteams'][number], d: ReturnType<typeof dice>): Promise<string> {
  const { factionid, killteamid } = team;
  const r = (await call(page, 'POST', 'roster.php?pushdown=1', { userid: 'local', factionid, killteamid, rostername: d.one(WORDS), CP: 3, VP: 2 })).body as StoredRoster;
  const kinds = team.fireteams.flatMap((ft) => ft.operatives);
  const own = team.equipments.filter((e) => !e.u).map((e) => e.eqid!), shared = Object.keys(page.KT21DATA.universaleq);
  for (let i = d.upTo(9); i >= 0; i--) {
    const op = d.one(kinds);
    const o = (await call(page, 'POST', 'rosteroperative.php', { userid: 'local', rosterid: r.rosterid, factionid, killteamid, fireteamid: op.fireteamid, opid: op.opid, opname: op.opname, wepids: '', eqids: '', notes: '' })).body as StoredOp;
    const items = [...own.filter(() => d.chance(0.15)), ...shared.filter(() => d.chance(0.04))];
    if (items.length && d.chance(0.1)) items.push(items[0]); // the editor writes an id twice where a shared item has the id of the team's own
    await call(page, 'POST', 'rosteroperative.php', {
      ...o, opname: d.one(WORDS), wepids: op.weapons.filter(() => d.chance(0.5)).map((w) => w.wepid).join(','), eqids: items.join(','), notes: d.one(WORDS),
      xp: d.chance(0.5) ? d.upTo(70) : String(d.upTo(70)), rested: d.upTo(4), specialism: d.one(['', 'Combat', 'Staunch', 'Marksman', 'Scout']), hidden: d.upTo(2),
      curW: d.upTo(20), maxW: d.upTo(20), activated: d.upTo(2), oporder: d.one(['engage', 'conceal']), isinjured: d.upTo(2),
    });
    if (d.chance(0.2)) await call(page, 'POST', `rosteroperative.php?swapseq=1&rid=${r.rosterid}&roid1=${o.rosteropid}&seq1=0&roid2=x&seq2=1`);
  }
  await call(page, 'POST', 'roster.php', {
    userid: 'local', rosterid: r.rosterid, rostername: d.one(WORDS), notes: d.one(WORDS), keyword: d.one(WORDS), reqpts: d.chance(0.5) ? d.upTo(20) - 4 : String(d.upTo(20) - 4),
    stratnotes: d.one(WORDS), eqnotes: d.one(WORDS), specopnotes: d.one(WORDS), TP: 1 + d.upTo(4), CP: d.upTo(9), VP: d.upTo(20), RP: d.upTo(9), ployids: d.chance(0.5) ? 'X,Y' : '', portraitcopyok: d.upTo(2),
  });
  for (const t of page.KTLocal.getRoster(r.rosterid)!.tacops.filter(() => d.chance(0.1))) {
    await call(page, 'POST', 'rostertacop.php', { userid: 'local', rosterid: r.rosterid, tacopid: t.tacopid, revealed: d.upTo(2), VP1: d.upTo(2), VP2: d.upTo(2) });
  }
  if (d.chance(0.3)) await call(page, 'POST', `roster.php?rid=${r.rosterid}&clone=1`);
  return r.rosterid;
}

test('old rosters: every field the old code can write has a place or a reason for none', async () => {
  // The old code is asked, not a list: it gets records that have every field one could ask for, and writes those it knows
  const all = new Proxy({} as Rec, { get: (_, k) => (k === 'userid' ? 'local' : typeof k === 'string' ? '1' : undefined) });
  const b = browser();
  const page = visit(b);
  await page.KTLocal.importData({ app: 'ktdash-offline-kt21', rosters: [all], operatives: [all], tacops: [all] }, true);
  const after = stored(b);
  for (const method of ['roster.php', 'rosteroperative.php']) assert.equal((await page.KTLocal.handle('POST', `api/${method}`, new Proxy({} as Rec, { get: (_, k) => (k === 'userid' ? 'local' : k === 'rosterid' ? after.rosters[0].rosterid : k === 'rosteropid' ? after.operatives[0].rosteropid : '2') })) as { status: number }).status, 200);
  await call(page, 'POST', 'rostertacop.php', { rosterid: after.rosters[0].rosterid, tacopid: 'T', revealed: 1, VP1: 1, VP2: 1 });
  // Every other request that writes: a chosen Tac Op scored again, rosters and operatives moved, a copy, a new game
  const [rid, roid] = [after.rosters[0].rosterid, after.operatives[0].rosteropid];
  await call(page, 'POST', 'rostertacop.php', { rosterid: rid, tacopid: 'T', revealed: 0, VP1: 0, VP2: 1 });
  for (const q of [`roster.php?rid=${rid}&clone=1`, `roster.php?swapseq=1&rid1=${rid}&seq1=1&rid2=${rid}&seq2=0`, `roster.php?setseq=1&rid=${rid}&seq=0`, `rosteroperative.php?swapseq=1&rid=${rid}&roid1=${roid}&seq1=1&roid2=${roid}&seq2=0`]) await call(page, 'POST', q);
  const written = (kind: (typeof KINDS)[number]) => [...new Set((stored(b)[kind] as Rec[]).flatMap(Object.keys))].sort();
  for (const kind of KINDS) assert.deepEqual(written(kind), fieldsOf(kind), kind);
  await call(page, 'POST', `rosterreset.php?rid=${rid}&CP=2&VP=2&order=conceal`); // takes the Tac Ops of this roster away
  for (const kind of ['rosters', 'operatives'] as const) assert.deepEqual(written(kind), fieldsOf(kind), `${kind}, a new game`);
  assert.deepEqual(Object.keys(stored(b)).sort(), ['app', 'operatives', 'rosters', 'tacops', 'version'], 'the store has no further list');
  // And no line of it sets a field of a record by another name
  const set = [...read('js/local-api.js').matchAll(/\b(?:r|o|op|rec|cur|copy|row)\.(\w+) = (?!=)/g)].map((m) => m[1]);
  assert.ok(set.length > 20);
  // These four are put on what a page is shown, never on a record: saveDb takes _ord out, the others are set on copies
  const SHOWN = ['_ord', '_printWeapons', 'active', 'faction'];
  assert.deepEqual([...new Set(set)].filter((f) => !KINDS.some((k) => fieldsOf(k).includes(f))).sort(), SHOWN);
});

test('old rosters: each field comes into its own place', () => {
  // By hand, and each value once: a mix-up that goes wrong in both directions alike would pass there and back
  const s = {
    rosters: [{
      userid: 'local', rosterid: 'AbC-_1', seq: 0, rostername: 'N1', factionid: 'IMP', killteamid: 'KAS', notes: 'N2', keyword: 'N3', TP: 2, CP: 3, VP: 4, RP: 5, hascustomportrait: 1, portraitcopyok: 1,
      eqids: '', ployids: 'P', tacopids: '', reqpts: -3, stratnotes: 'N4', eqnotes: 'N5', specopnotes: 'N6', createddate: '2026-05-06T07:08:09.000Z',
    }],
    operatives: [{
      userid: 'local', rosterid: 'AbC-_1', rosteropid: 'op1', seq: 0, opname: 'N7', factionid: 'IMP', killteamid: 'KAS', fireteamid: 'KAS', opid: 'SGT', wepids: 'PP,CS', eqids: 'BS-SL', curW: 1, maxW: 9, notes: 'N8', activated: 1,
      hidden: 1, xp: 17, oporder: 'engage', hascustomportrait: 1, specialism: 'Scout', isinjured: 1, rested: 2,
    }],
    tacops: [{ userid: 'local', rosterid: 'AbC-_1', tacopid: 'T', revealed: 1, VP1: 1, VP2: 0 }],
  };
  for (const kind of KINDS) assert.deepEqual(Object.keys(s[kind][0]).sort(), fieldsOf(kind), kind);
  const got = readOf(s);
  assert.deepEqual(got, {
    state: 'read', leftOut: [], strays: 0,
    rosters: [{
      look: [], photos: 2,
      roster: {
        id: 'kt21-AbC-_1', edition: 'kt21', schemaVersion: 1, name: 'N1', packId: 'kt21-ktdash', teamId: 'IMP-KAS', equipmentIds: [], settings: {}, notes: 'N2', keyword: 'N3',
        campaign: { requisition: -3, assets: 'N4', equipmentNotes: 'N5', notes: 'N6' }, createdAt: '2026-05-06T07:08:09.000Z', updatedAt: NOW,
        operatives: [{ uid: 'kt21-op1', typeId: 'KAS-SGT', name: 'N7', weaponIds: ['PP', 'CS'], equipmentIds: ['BS-SL'], specialism: 'Scout', xp: 17, rested: 2, sitsOut: true, notes: 'N8' }],
      },
    }],
  });
  // An empty field is left out, not written as 0 or ''
  const empty = readOf({ rosters: [{ rosterid: 'a', factionid: 'IMP', killteamid: 'KAS', rostername: '' }], operatives: [{ rosterid: 'a', rosteropid: 'b', factionid: 'IMP', killteamid: 'KAS', fireteamid: 'KAS', opid: 'SGT' }] });
  assert.deepEqual(empty.rosters[0].roster.operatives, [{ uid: 'kt21-b', typeId: 'KAS-SGT', weaponIds: [], equipmentIds: [] }]);
  assert.ok(!('campaign' in empty.rosters[0].roster) && !('notes' in empty.rosters[0].roster));
});

test('old rosters: the frozen store comes over whole, and shows what the old page shows', () => {
  const s = frozen();
  const got = readOf(s);
  assert.deepEqual([got.rosters.length, got.leftOut.length, got.strays, got.rosters.flatMap((r) => r.roster.operatives).length], [56, 0, 0, 723]);
  assert.deepEqual(readOf(s), got); // the same text gives the same rosters
  const page = visit(browser(s));
  assert.deepEqual(got.rosters.map((r) => r.roster.id), [...page.KTLocal.listRosters()].map((r) => `kt21-${r.rosterid}`));
  // The app lists the last changed first: that is the old order
  assert.deepEqual([...got.rosters].sort((a, b) => (a.roster.updatedAt < b.roster.updatedAt ? 1 : -1)).map((r) => r.roster.id), got.rosters.map((r) => r.roster.id));
  for (const r of got.rosters) assert.deepEqual(shownHere(r), shownThere(page, r.roster.id.slice(5)), r.roster.name);
  // Three home-made teams, which were taken off, and one that never was: kept and named. Nothing else needs a look
  assert.deepEqual(got.rosters.flatMap((r) => r.look), ['HBR-AEF', 'HBR-SHV', 'HBR-WDR', 'IMP-NOPE'].map((what) => ({ kind: 'team', what })));
  assert.deepEqual(whatComes(toOldFile(got.rosters.map((r) => r.roster), pack, NOW)), whatComes(s));
});

const ROUNDS = Number(process.env.KT21_ROUNDS ?? 2);
test('old rosters: made by the old code for all 52 kill teams, there and back, and opened again by the old code', async () => {
  const page = visit(browser());
  const again = { b: browser(), page: undefined as Page | undefined };
  again.page = visit(again.b);
  const d = dice(20270101);
  const used = Object.fromEntries(KINDS.map((k) => [k, new Set<string>()]));
  const seen = { rosters: 0, operatives: 0, weapons: 0, items: 0 };
  for (const team of page.KT21DATA.killteams) {
    await page.KTLocal.deleteEverything();
    for (let i = 0; i < ROUNDS; i++) await made(page, team, d);
    const s = plain(await page.KTLocal.exportData(null)) as Store;
    const from = text(s);
    const got = readOf(from);
    assert.deepEqual([got.rosters.length, got.leftOut, got.strays, got.rosters.flatMap((r) => r.look)], [s.rosters.length, [], 0, []], team.killteamid);
    for (const r of got.rosters) {
      assert.equal(text(migrateRoster(JSON.parse(text(r.roster)) as Roster)), text(r.roster)); // the app's own check changes nothing
      assert.deepEqual(shownHere(r), shownThere(page, r.roster.id.slice(5)), `${team.killteamid} ${r.roster.name}`);
      assert.ok(kt21.costs(r.roster, teams.find((t) => t.id === r.roster.teamId)!).every((c) => Number.isFinite(c.value)));
      assert.ok(!kt21.validate(r.roster, teams.find((t) => t.id === r.roster.teamId)!).some((i) => i.code === 'unknown' || i.code === 'eq-dup'), r.roster.name);
    }
    const back = toOldFile(got.rosters.map((r) => r.roster), pack, NOW);
    assert.deepEqual(whatComes(back), whatComes(s), team.killteamid);
    const full = new Map(team.fireteams.flatMap((ft) => ft.operatives).map((o) => [`${o.fireteamid}-${o.opid}`, Number(o.W) || 0])); // three cards print a dash
    for (const o of back.operatives) assert.equal(o.curW, full.get(`${o.fireteamid}-${o.opid}`), `${team.killteamid}: back with all its Wounds`);
    // The real old page restores that file, shows the same, and its own backup of it gives the same rosters once more
    await again.page.KTLocal.importData(back, true);
    for (const r of got.rosters) assert.deepEqual(shownThere(again.page, r.roster.id.slice(5)), shownHere(r));
    const twice = readOf(text(await again.page.KTLocal.exportData(null)));
    assert.deepEqual(twice.rosters.map((r) => r.roster), got.rosters.map((r) => r.roster));
    for (const k of KINDS) for (const x of s[k] as Rec[]) for (const [f, v] of Object.entries(x)) if (v !== '' && v !== 0) used[k].add(f);
    seen.rosters += got.rosters.length;
    for (const o of got.rosters.flatMap((r) => r.roster.operatives)) { seen.operatives++; seen.weapons += o.weaponIds.length; seen.items += o.equipmentIds.length; }
  }
  // The made-up rosters fill every field, but photos (Node has none) and the three that are always empty
  for (const k of KINDS) assert.deepEqual(fieldsOf(k).filter((f) => !used[k].has(f)), k === 'rosters' ? ['eqids', 'hascustomportrait', 'tacopids'] : k === 'operatives' ? ['hascustomportrait'] : [], k);
  if (process.env.KT21_ROUNDS) console.log(text(seen));
  assert.ok(seen.rosters >= 104 && seen.items > 1000, text(seen));
});

test('old rosters: two kill teams have an item with the id of a shared one, and it is two items', () => {
  const clash = teams.flatMap((t) => kt21Items(t, pack).filter((e) => e.id !== e.oldId).map((e) => `${t.id} ${e.id}`));
  assert.deepEqual(clash, ['AEL-MND RE-SS-2', 'NEC-HIER RE-RB-2']);
  for (const t of teams) { const all = kt21Items(t, pack).map((e) => e.id); assert.equal(new Set(all).size, all.length, t.id); }
  const roster = (killteamid: string, factionid: string, fireteamid: string, opid: string, eqids: string) => ({ rosters: [{ rosterid: 'a', rostername: '', factionid, killteamid }], operatives: [{ rosterid: 'a', rosteropid: 'b', factionid, killteamid, fireteamid, opid, eqids }] });
  const of = (eqids: string, teamId: string) => { const t = teams.find((x) => x.id === teamId)!; const [f, k] = teamId.split('-'); const op = t.operatives[0].id; const at = op.lastIndexOf('-'); return readOf(roster(k, f, op.slice(0, at), op.slice(at + 1), eqids)).rosters[0]; };
  // Once or twice in the old text: both are on the old page
  for (const eqids of ['RE-SS', 'RE-SS,RE-SS']) assert.deepEqual([of(eqids, 'AEL-MND').roster.operatives[0].equipmentIds, of(eqids, 'IMP-KAS').roster.operatives[0].equipmentIds], [['RE-SS', 'RE-SS-2'], ['RE-SS']]);
  assert.equal(toOldFile([of('RE-SS', 'AEL-MND').roster], pack, NOW).operatives[0].eqids, 'RE-SS');
  // A roster of another edition has no place in a file of the old Kill Team 2021 pages
  assert.deepEqual(toOldFile([{ ...of('RE-SS', 'AEL-MND').roster, edition: 'kt24' }], pack, NOW).rosters, []);
});

test('old rosters: what is not in the data is kept and named, and ids are never trimmed', () => {
  const op = { rosterid: 'a' };
  const hc = pack.teams.find((t) => t.operatives.some((o) => (o.weapons as { id: string }[]).some((w) => w.id === 'TG ')))!;
  const [f, k] = hc.id.split('-');
  const skra = hc.operatives.find((o) => (o.weapons as { id: string }[]).some((w) => w.id === 'TG '))!;
  const at = skra.id.lastIndexOf('-');
  const s = {
    rosters: [{ rosterid: 'a', rostername: 'R', factionid: f, killteamid: k, eqids: 'FG', colour: 'red' }],
    operatives: [
      { ...op, factionid: f, killteamid: k, rosteropid: '1', fireteamid: skra.id.slice(0, at), opid: skra.id.slice(at + 1), wepids: 'TG ,GONE', eqids: 'LOST,BS-SL' },
      { ...op, factionid: f, killteamid: k, rosteropid: '1', fireteamid: 'X', opid: 'Y', wepids: 'A' },
      { ...op, factionid: 'IMP', killteamid: 'KAS', rosteropid: '3', fireteamid: 'KAS', opid: 'SGT', size: 32 },
    ],
  };
  const got = readOf(s).rosters[0];
  assert.deepEqual(got.look, [
    { kind: 'field', what: 'eqids' }, { kind: 'field', what: 'colour' }, { kind: 'weapon', what: 'GONE', at: 0 }, { kind: 'item', what: 'LOST', at: 0 },
    { kind: 'operative', what: 'X-Y', at: 1 }, { kind: 'field', what: 'size', at: 2 }, { kind: 'operative', what: 'IMP/KAS/KAS/SGT', at: 2 },
  ]);
  assert.deepEqual(got.roster.operatives.map((o) => [o.uid, o.typeId, o.weaponIds, o.equipmentIds]), [
    ['kt21-1', skra.id, ['TG ', 'GONE'], ['LOST', 'BS-SL']], ['kt21-1-2', 'X-Y', ['A'], []], ['kt21-3', 'IMP/KAS/KAS/SGT', [], []],
  ]);
  const back = toOldFile([got.roster], pack, NOW);
  assert.deepEqual(back.operatives.map((o) => [o.factionid, o.killteamid, o.fireteamid, o.opid, o.wepids]), s.operatives.map((o) => [o.factionid, o.killteamid, o.fireteamid, o.opid, 'wepids' in o ? o.wepids : '']));
});

test('old rosters: one damaged roster is left out and named, the others come, and nothing is made up', () => {
  const s = () => structuredClone(frozen()) as unknown as { rosters: Rec[]; operatives: Rec[]; tacops: unknown };
  const first = s().rosters[0].rosterid;
  const at = s().operatives.findIndex((o) => o.rosterid === first);
  const broken: [string, (x: ReturnType<typeof s>) => void][] = [
    ['rostername', (x) => { x.rosters[0].rostername = { a: 1 }; }], ['reqpts', (x) => { x.rosters[0].reqpts = 'many'; }], ['notes', (x) => { x.rosters[0].notes = ['a']; }],
    ['operative 1, xp', (x) => { x.operatives[at].xp = -1; }], ['operative 1, rested', (x) => { x.operatives[at].rested = '-2'; }], ['operative 1, xp', (x) => { x.operatives[at].xp = '3 or 4'; }],
    ['operative 1, wepids', (x) => { x.operatives[at].wepids = ['PP']; }], ['operative 1, hidden', (x) => { x.operatives[at].hidden = 'yes'; }], ['operative 1, opid', (x) => { x.operatives[at].opid = {}; }],
  ];
  for (const [why, spoil] of broken) {
    const x = s();
    spoil(x);
    const got = readOf(x);
    assert.deepEqual([got.rosters.length, got.leftOut, got.strays], [55, [{ name: why === 'rostername' ? '' : s().rosters[0].rostername, why }], 0], why);
  }
  // An entry that is no record, and one without an id
  const x = s();
  x.rosters.push(null as never, { rostername: 'No id' });
  x.operatives.push(null as never, { rosterid: 'nobody', rosteropid: 'z' });
  const got = readOf(x);
  assert.deepEqual([got.rosters.length, got.leftOut, got.strays], [56, [{ name: '', why: 'rosterid' }, { name: 'No id', why: 'rosterid' }], 2]);
  // Numbers saved as text, and fields an early version of the site did not write, are not damage
  const y = s();
  for (const o of y.operatives) { o.xp = String(o.xp); o.rested = ` ${o.rested}`; o.hidden = String(o.hidden); o.seq = String(o.seq); if (!o.notes) delete o.notes; if (!o.specialism) o.specialism = null; }
  for (const r of y.rosters) { r.reqpts = String(r.reqpts); r.seq = String(r.seq); if (!r.keyword) delete r.keyword; }
  assert.deepEqual(readOf(y), readOf(s()));
  // An id saved as a number is an id
  const n = { rosters: [{ rosterid: 5, rostername: 'N', factionid: 'IMP', killteamid: 'KAS' }], operatives: [{ rosterid: 5, rosteropid: 6, factionid: 'IMP', killteamid: 'KAS', fireteamid: 'KAS', opid: 'SGT' }] };
  assert.deepEqual(readOf(n).rosters.map(({ roster: r }) => [r.id, r.operatives.map((o) => o.uid)]), [['kt21-5', ['kt21-6']]]);
  // One id twice: both rosters come, each with an id of its own that no other roster has
  const z = s();
  z.rosters.sort((a, b) => Number(a.seq) - Number(b.seq));
  for (const [i, n] of ['', '', '-2'].entries()) z.rosters[i].rosterid = `twice${n}`;
  assert.deepEqual(readOf(z).rosters.slice(0, 3).map((r) => r.roster.id), ['kt21-twice', 'kt21-twice-3', 'kt21-twice-2']);
});

test('old rosters: "cannot be read" is never "nothing there"', () => {
  for (const none of [null, undefined, '']) assert.deepEqual(readOldStore(none, pack, NOW), { state: 'none' });
  const whole = text(frozen());
  for (const cut of [1, 2, 100, 5000, whole.length - 1]) assert.equal(readOldStore(whole.slice(0, cut), pack, NOW).state, 'unreadable', String(cut));
  for (const s of ['null', '[]', '"x"', '5', '{}', '{"rosters":{}}', '{"rosters":[]}', text({ rosters: frozen().rosters, operatives: {} })]) assert.equal(readOldStore(s, pack, NOW).state, 'unreadable', s.slice(0, 30));
  assert.deepEqual(readOf({ rosters: [], operatives: [] }), { state: 'read', rosters: [], leftOut: [], strays: 0 });
  const b = browser(frozen());
  void visit(b).KTLocal.deleteEverything();
  assert.deepEqual(readOf(b.store.get(STORE)!), { state: 'read', rosters: [], leftOut: [], strays: 0 }); // "Delete All Rosters" leaves an empty store
});

test('fingerprint: the same after everything the old pages do by themselves, another after every edit', async () => {
  const b = browser(frozen());
  const page = visit(b);
  const prints = () => new Map(readOf(b.store.get(STORE)!, '2027-02-02T00:00:00.000Z').rosters.map((r) => [r.roster.id.slice(5), fingerprint(r.roster)]));
  const first = prints();
  const [r, other] = [...page.KTLocal.listRosters()];
  const op = () => stored(b).operatives.filter((o) => o.rosterid === r.rosterid)[1];
  const same = (what: string, ...but: string[]) => { const now = prints(); for (const [id, p] of first) if (!but.includes(id) && now.has(id)) assert.equal(now.get(id), p, what); return now; };
  // Another roster made, moved, copied, deleted: all are numbered anew
  await call(page, 'POST', 'roster.php?pushdown=1', { userid: 'local', factionid: 'IMP', killteamid: 'KAS', rostername: 'New' });
  await call(page, 'POST', `roster.php?swapseq=1&rid1=${r.rosterid}&seq1=5&rid2=${other.rosterid}&seq2=1`);
  await call(page, 'POST', `roster.php?rid=${r.rosterid}&clone=1`);
  await call(page, 'DELETE', `roster.php?rid=${other.rosterid}`);
  same('numbered anew');
  // A game: Wounds, order, Activated, CP, VP, Turn, points, ploys, Tac Ops, who plays tonight, photos, a new game
  await call(page, 'POST', 'rosteroperative.php', { ...op(), curW: 1, maxW: 99, activated: 1, oporder: 'engage', isinjured: 1, hidden: op().hidden ? 0 : 1 });
  await call(page, 'POST', 'roster.php', { rosterid: r.rosterid, CP: 9, VP: 9, TP: 3, RP: 4, ployids: 'X', portraitcopyok: 1 });
  await call(page, 'POST', 'rostertacop.php', { rosterid: r.rosterid, tacopid: 'T', revealed: 1, VP1: 1, VP2: 1 });
  same('a game');
  await call(page, 'POST', `rosterreset.php?rid=${r.rosterid}&CP=2&VP=2&order=conceal`);
  same('a new game');
  // The editor saved without a change: weapons and items in the order of the card, an id twice
  await call(page, 'POST', 'rosteroperative.php', { ...op(), wepids: String(op().wepids).split(',').reverse().join(','), eqids: [...String(op().eqids).split(','), String(op().eqids).split(',')[0]].reverse().join(',') });
  same('another order');
  // A backup and "Replace all", and the same file added as copies with new ids
  const file = plain(await page.KTLocal.exportData(null));
  await page.KTLocal.importData(file, true);
  same('a backup restored');
  await page.KTLocal.importData(file, false);
  const all = [...prints().values()];
  for (const [id, p] of first) assert.equal(all.filter((x) => x === p).length, id === other.rosterid ? 0 : 2, 'added from a file: the same again');
  // Every edit
  const edits: [string, object, string?][] = [
    ['rostername', { rostername: 'Other' }], ['notes', { notes: 'Other' }], ['keyword', { keyword: 'OTHER' }], ['reqpts', { reqpts: 77 }], ['stratnotes', { stratnotes: 'Other' }], ['eqnotes', { eqnotes: 'Other' }], ['specopnotes', { specopnotes: 'Other' }],
    ['opname', { opname: 'Other' }, 'op'], ['wepids', { wepids: '' }, 'op'], ['eqids', { eqids: '' }, 'op'], ['op notes', { notes: 'Other ' }, 'op'], ['xp', { xp: 99 }, 'op'], ['rested', { rested: 9 }, 'op'], ['specialism', { specialism: 'Scout ' }, 'op'],
  ];
  for (const [what, change, kind] of edits) {
    const was = prints().get(r.rosterid);
    await call(page, 'POST', kind ? 'rosteroperative.php' : 'roster.php', { rosterid: r.rosterid, ...(kind && { rosteropid: op().rosteropid }), ...change });
    assert.notEqual(prints().get(r.rosterid), was, what);
  }
  const was = prints().get(r.rosterid);
  const [a, c] = stored(b).operatives.filter((o) => o.rosterid === r.rosterid).sort((x, y) => x.seq - y.seq);
  await call(page, 'POST', `rosteroperative.php?swapseq=1&rid=${r.rosterid}&roid1=${a.rosteropid}&seq1=1&roid2=${c.rosteropid}&seq2=0`);
  const moved = prints().get(r.rosterid);
  assert.notEqual(moved, was, 'an operative moved');
  await call(page, 'DELETE', `rosteroperative.php?roid=${a.rosteropid}`);
  assert.notEqual(prints().get(r.rosterid), moved, 'an operative deleted');
  assert.equal(new Set(first.values()).size, 56);
});

test('fingerprint: it stands in receipts on devices, so its rule never changes', () => {
  // Another value here: every copied roster would look changed on both sides, and come over a second time
  const r = readOf(frozen()).rosters[0].roster;
  assert.equal(fingerprint(r), '1:a03d6d60827c8');
  const more = { notes: '', keyword: '', ...r, operatives: r.operatives.map((o) => ({ xp: 0, rested: 0, notes: '', specialism: '', later: null, ...o })), campaign: { requisition: 0, assets: '', ...r.campaign, settledGames: [] } } as Roster;
  assert.ok(more.operatives.some((o) => o.xp === 0 || o.rested === 0 || o.notes === ''));
  assert.equal(fingerprint(more), fingerprint(r), 'a field that is there and empty is one that is missing');
  assert.notEqual(fingerprint({ ...r, campaign: { ...r.campaign, settledGames: ['match_1'] } }), fingerprint(r), 'what only the app writes counts as a change too');
  // A field of tomorrow counts as it is: also one that holds only an id, a date or a uid, deeper down, and a list that is in another order
  const [one, ...others] = r.operatives;
  const roster = (x: object) => fingerprint({ ...r, ...x } as Roster), operative = (x: object) => roster({ operatives: [{ ...one, ...x }, ...others] });
  for (const x of [{ later: 1 }, { later: { id: 'a' } }, { later: { uid: 'a' } }, { later: [{ createdAt: 'a' }] }, { later: { sitsOut: true } }, { later: ['b', 'a'] }]) {
    assert.ok(roster(x) !== fingerprint(r) && operative(x) !== fingerprint(r), text(x));
  }
  assert.ok(roster({ later: ['b', 'a'] }) !== roster({ later: ['a', 'b'] }) && operative({ later: ['b', 'a'] }) !== operative({ later: ['a', 'b'] }));
  // Empty counts like missing, also in a field of tomorrow
  for (const later of [false, 0, '', null, [], {}]) assert.ok(roster({ later }) === fingerprint(r) && operative({ later }) === fingerprint(r));
  // What is left out is left out in its own place alone
  for (const x of [{ id: 'z' }, { schemaVersion: 9 }, { createdAt: 'z' }, { updatedAt: 'z' }]) assert.equal(roster(x), fingerprint(r), text(x));
  for (const x of [{ uid: 'z' }, { sitsOut: true }]) assert.equal(operative(x), fingerprint(r), text(x));
});

test('crossing: a roster changed on one side, on the other, and on both, three times in a row', async () => {
  const b = browser({ app: 'ktdash-offline-kt21', version: 1, rosters: [], operatives: [], tacops: [] });
  const page = visit(b);
  const team = page.KT21DATA.killteams.find((t) => t.killteamid === 'KAS')!;
  await made(page, team, dice(7));
  const rid = stored(b).rosters[0].rosterid, id = `kt21-${rid}`;
  for (const r of stored(b).rosters.slice(1)) await call(page, 'DELETE', `roster.php?rid=${r.rosterid}`);
  const device = new Map<string, Roster>();
  let receipt: Receipt | undefined;
  let day = 0;
  /** One opening of the app, as D1 will do it. */
  const open = () => {
    const saved = b.store.get(STORE)!;
    const now = new Date(Date.UTC(2027, 1, ++day)).toISOString();
    const out = crossOver(saved, readOf(saved, now).rosters, receipt, [...device.values()], now, (n) => `${n} (${now.slice(0, 10)})`);
    receipt = JSON.parse(text(out.receipt)) as Receipt;
    for (const r of out.put) device.set(r.id, r);
    return out.steps[id];
  };
  const there = (notes: string) => call(page, 'POST', 'roster.php', { rosterid: rid, notes });
  const here = (key: string, notes: string) => { device.set(key, { ...device.get(key)!, notes, updatedAt: 'later' }); };
  const shown = () => [...device.values()].map((r) => [r.id, r.notes]);

  await there('0');
  const kept = b.store.get(STORE)!;
  assert.deepEqual([open(), open(), shown()], ['add', 'nothing', [[id, '0']]]);
  await there('1');
  assert.deepEqual([open(), open(), shown()], ['update', 'nothing', [[id, '1']]]);
  here(id, 'mine');
  assert.deepEqual([open(), shown()], ['nothing', [[id, 'mine']]]);
  const two = `${id}~2`;
  for (const n of ['2', '3', '4']) {
    await there(n);
    assert.deepEqual([open(), open(), shown()], [n === '2' ? 'beside' : 'update-beside', 'nothing', [[id, 'mine'], [two, n]]]);
    assert.match(device.get(two)!.name, / \(2027-02-\d\d\)$/, 'the further roster has its own name');
  }
  here(two, 'mine too');
  await there('5');
  assert.deepEqual([open(), open(), shown()], ['both-changed', 'nothing', [[id, 'mine'], [two, 'mine too']]]);
  // The first one deleted here: the further one is still the player's own work
  const first = device.get(id)!;
  device.delete(id);
  await there('5 again');
  assert.deepEqual([open(), shown()], ['both-changed', [[two, 'mine too']]]);
  device.set(id, first);
  device.delete(two);
  await there('6');
  assert.deepEqual([open(), shown()], ['nothing', [[id, 'mine']]], 'deleted here, and stays so');
  assert.equal(receipt!.kept, kept);
  assert.equal(receipt!.later, b.store.get(STORE));

  // Deleted in the app; deleted on the old side
  device.clear(); receipt = undefined;
  open(); device.delete(id); await there('7');
  assert.deepEqual([open(), device.size], ['nothing', 0]);
  receipt = undefined;
  open(); await call(page, 'DELETE', `roster.php?rid=${rid}`);
  assert.deepEqual([open(), device.size, !!receipt!.rosters[id]], [undefined, 1, true]);

  // The same change on both sides
  const c = browser(JSON.parse(kept) as Store);
  b.store.set(STORE, c.store.get(STORE)!); device.clear(); receipt = undefined;
  open(); here(id, 'x'); await there('x');
  assert.deepEqual([open(), device.size], ['nothing', 1]);

  // It was here from a backup file before the first copy, and differs: it is not written over, then or later
  device.set(id, { ...device.get(id)!, notes: 'from a file' }); receipt = undefined;
  assert.deepEqual([open(), open(), shown()], ['differs', 'nothing', [[id, 'from a file']]], 'said once');
  await there('8');
  assert.deepEqual([open(), shown()], ['beside', [[id, 'from a file'], [two, '8']]]);

  // The further one came from a backup file too, and this receipt does not know it: it is not written over
  here(two, 'my own'); receipt = undefined;
  open(); await there('9');
  assert.deepEqual([open(), shown()], ['both-changed', [[id, 'from a file'], [two, 'my own']]]);
});

test('crossing: what changed on the old side while a roster was deleted here waits until the roster comes back', () => {
  const team = { factionid: 'IMP', killteamid: 'KAS' };
  const store = (notes: string | null) => text({ rosters: notes === null ? [] : [{ rosterid: 'a', rostername: 'R', notes, ...team }], operatives: [] });
  const id = 'kt21-a', two = `${id}~2`;
  /** A device of its own for each row: what is said at each opening, and what stands there at the end. */
  const device = () => {
    const have = new Map<string, Roster>();
    let receipt: Receipt | undefined;
    let waits: string[] = [];
    return {
      have, waits: () => waits, receipt: () => receipt!, notes: () => [...have.values()].map((r) => [r.id, r.notes]).sort(),
      edit: (key: string, notes: string) => { have.set(key, { ...have.get(key)!, notes }); },
      /** `null`: the roster is deleted on the old page too. */
      open: (notes: string | null) => {
        const out = crossOver(store(notes), readOf(store(notes)).rosters, receipt, [...have.values()], NOW, (n) => `${n} (old)`);
        receipt = JSON.parse(text(out.receipt)) as Receipt;
        waits = out.waits;
        for (const r of out.put) have.set(r.id, r);
        assert.ok(!text(receipt).includes('waits'), 'said, and stored nowhere');
        assert.equal(receipt.later ?? receipt.kept, store(notes), 'the newest old text is kept, also while it waits');
        return out.steps[id];
      },
    };
  };
  // The copy comes back from a backup as the tool wrote it
  const a = device();
  a.open('1');
  const asWritten = a.have.get(id)!;
  a.have.delete(id);
  assert.deepEqual([a.open('2'), a.open('2'), a.notes()], ['nothing', 'nothing', []], 'deleted, and stays so');
  a.have.set(id, asWritten);
  assert.deepEqual([a.open('2'), a.open('2'), a.notes()], ['update', 'nothing', [[id, '2']]]);
  // Opening after opening while it is deleted, with a change each time: nothing stored, nothing back, and the receipt does not grow
  const h = device();
  h.open('1');
  h.have.delete(id);
  const entry = text(h.receipt().rosters);
  for (const n of ['2', '3', '4', '4', '5']) assert.deepEqual([h.open(n), h.notes(), text(h.receipt().rosters), Object.keys(h.receipt()).sort()], ['nothing', [], entry, ['at', 'kept', 'later', 'rosters']]);
  // Which ones wait is said at every opening: while the copy is deleted, or the further roster alone, and the old one changed. Else it is not
  const w = device();
  const says = (notes: string | null) => { w.open(notes); return w.waits(); };
  assert.deepEqual([says('1'), says('2')], [[], []]);
  const back = w.have.get(id)!;
  w.have.delete(id);
  assert.deepEqual([says('2'), says('3'), says('3'), says(null), says('2'), says('4')], [[], [id], [id], [], [], [id]], 'deleted: unchanged, changed, still, gone there too, as it was, changed');
  w.have.set(id, back);
  assert.deepEqual([says('4'), says('4')], [[], []], 'back again, and taken in');
  w.edit(id, 'mine');
  says('5');
  const beside = w.have.get(two)!;
  w.have.delete(two);
  assert.deepEqual([says('5'), says('6'), says('6')], [[], [id], [id]], 'the further one alone is deleted');
  w.have.set(two, beside);
  assert.deepEqual([says('6'), says('7')], [[], []]);
  w.edit(two, 'mine too');
  assert.deepEqual([w.open('8'), w.waits()], ['both-changed', []], 'told is not waiting');
  // It comes back from a backup older than the copy the receipt knows: it counts as the player's, and nothing is written over it
  const o = device();
  o.open('1');
  const older = o.have.get(id)!;
  o.open('2');
  o.have.delete(id);
  o.open('3');
  o.have.set(id, older);
  assert.deepEqual([o.open('3'), o.open('3'), o.notes()], ['beside', 'nothing', [[id, '1'], [two, '3']]]);
  // It comes back with the player's own change: both changed
  const b = device();
  b.open('1');
  b.edit(id, 'mine');
  const mine = b.have.get(id)!;
  b.have.delete(id);
  b.open('2');
  b.have.set(id, mine);
  assert.deepEqual([b.open('2'), b.open('2'), b.notes()], ['beside', 'nothing', [[id, 'mine'], [two, '2']]]);
  // The further roster is deleted and comes back: as written, and with a change
  for (const [own, step, at] of [[false, 'update-beside', '3'], [true, 'both-changed', 'mine too']] as const) {
    const c = device();
    c.open('1');
    c.edit(id, 'mine');
    c.open('2');
    if (own) c.edit(two, 'mine too');
    const further = c.have.get(two)!;
    c.have.delete(two);
    assert.deepEqual([c.open('3'), c.notes()], ['nothing', [[id, 'mine']]]);
    c.have.set(two, further);
    assert.deepEqual([c.open('3'), c.open('3'), c.notes()], [step, 'nothing', [[id, 'mine'], [two, at]]]);
  }
  // The old one is back where it was: nothing waits any more
  const d = device();
  d.open('1');
  const first = d.have.get(id)!;
  d.have.delete(id);
  d.open('2');
  d.have.set(id, first);
  assert.deepEqual([d.open('1'), d.notes()], ['nothing', [[id, '1']]]);
  // The first one is again as the tool wrote it while a further one stands: the further one alone goes on
  const f = device();
  f.open('1');
  const again = f.have.get(id)!;
  f.edit(id, 'mine');
  f.open('2');
  f.have.set(id, again);
  assert.deepEqual([f.open('3'), f.notes()], ['update-beside', [[id, '1'], [two, '3']]]);
  // The same change on both sides makes them one again: the next old change is written over it, and adds none
  const g = device();
  g.open('1');
  g.edit(id, '2');
  assert.deepEqual([g.open('2'), g.open('3'), g.notes()], ['nothing', 'update', [[id, '3']]]);
  // The same roster from a backup file is here when the old one is first seen: an equal one says nothing, another one is named, once
  for (const [notes, step] of [['1', 'nothing'], ['other', 'differs']] as const) {
    const e = device();
    e.have.set(id, { ...first, notes });
    assert.deepEqual([e.open('1'), e.open('1'), e.notes()], [step, 'nothing', [[id, notes]]]);
    assert.deepEqual([e.open('2'), e.notes()], notes === '1' ? ['update', [[id, '2']]] : ['beside', [[id, 'other'], [two, '2']]]);
  }
});

test('old rosters: the ready-made teams show the same points, warnings and hints as those made in the app', () => {
  const b = browser();
  const page = visit(b);
  const fill = page.KTFill;
  const differs: string[] = [];
  for (const { factionid, killteamid } of page.KT21DATA.killteams) {
    const rosterid = `${factionid}${killteamid}`;
    const ops = fill.starter(factionid, killteamid)!.parts.flatMap((p) => p.ops);
    const got = readOf({
      rosters: [{ rosterid, rostername: 'R', factionid, killteamid }],
      operatives: ops.map((o, seq) => ({ rosterid, rosteropid: `${seq}`, seq, factionid, killteamid, fireteamid: o.op.fireteamid, opid: o.op.opid, wepids: o.weapons.map((w) => w.wepid).join(',') })),
    }).rosters[0].roster;
    const team = teams.find((t) => t.id === got.teamId)!;
    const mine = { operatives: kt21.fillTeam!({ ...got, operatives: [] }, team) };
    const says = (r: Pick<Roster, 'operatives'>) => [kt21.costs({ ...got, ...r }, team), kt21.validate({ ...got, ...r }, team).map((i) => [i.level, i.code, i.message])];
    if (text(says(got)) !== text(says(mine))) differs.push(killteamid);
    assert.deepEqual(kt21.fillTeam!(got, team), [], `${killteamid}: nothing is left to fill`);
  }
  assert.deepEqual(differs, []);
});

test('old rosters: the very early kind, with the fields and in the order of the old page', async () => {
  const early = [
    { teamname: 'First', factionid: 'IMP', killteamid: 'KAS', operatives: [{ factionid: 'IMP', killteamid: 'KAS', fireteamid: 'KAS', opid: 'SGT', opname: 'Ada', wepids: 'PP,CS' }] },
    { teamname: 'Gone', factionid: 'IMP', killteamid: 'NOPE', operatives: [] },
    { teamname: 'Bad' },
  ];
  const got = readEarlyTeams(text(early), pack, NOW);
  assert.ok(got.state === 'read');
  assert.deepEqual(got.rosters.map((r) => [r.roster.id, r.roster.name, r.roster.teamId, r.roster.operatives, r.look.map((l) => l.what)]), [
    ['kt21-early-2', 'Gone', 'IMP-NOPE', [], ['IMP-NOPE']], ['kt21-early-1', 'First', 'IMP-KAS', [{ uid: 'kt21-early-1-1', typeId: 'KAS-SGT', name: 'Ada', weaponIds: ['PP', 'CS'], equipmentIds: [] }], []],
  ]);
  assert.deepEqual(got.leftOut, [{ name: 'Bad', why: 'rosterid' }]);
  assert.deepEqual(readEarlyTeams(text(early), pack, NOW), got);
  assert.deepEqual([readEarlyTeams(null, pack, NOW).state, readEarlyTeams('[{', pack, NOW).state, readEarlyTeams('{}', pack, NOW).state], ['none', 'unreadable', 'unreadable']);
  // The old code is sent what importV1Teams sends, team after team: each goes on top of the list, its operatives one below the other
  const three = ['A', 'B', 'C'].map((teamname) => ({ teamname, factionid: 'IMP', killteamid: 'KAS', operatives: [1, 2].map((n) => ({ ...early[0].operatives![0], opname: `${teamname}${n}` })) }));
  const b = browser();
  const page = visit(b);
  for (const t of three) {
    const r = (await call(page, 'POST', 'roster.php', { userid: 'local', factionid: t.factionid, killteamid: t.killteamid, rostername: t.teamname })).body as StoredRoster;
    for (const o of t.operatives) await call(page, 'POST', 'rosteroperative.php', { userid: 'local', rosterid: r.rosterid, ...o });
  }
  const names = (s: OldStore) => (s as Read).rosters.map(({ roster: r }) => [r.name, ...r.operatives.map((o) => o.name)]);
  assert.deepEqual(names(readEarlyTeams(text(three), pack, NOW)), names(readOf(b.store.get(STORE)!)));
  // The six fields and the three are the ones of the old reader
  const body = read('js/app.js').split('$scope.importV1Teams = function() {')[1].split('localStorage.removeItem')[0];
  assert.deepEqual([...new Set([...body.matchAll(/\b(?:oldOp|team)\.(\w+)/g)].map((m) => m[1]))].sort(), ['factionid', 'fireteamid', 'killteamid', 'operatives', 'opid', 'opname', 'teamname', 'wepids']);
});
