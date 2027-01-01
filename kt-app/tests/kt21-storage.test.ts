// What the old Kill Team 2021 pages store (js/local-api.js, the key ktdash21.db) and how they back up and restore it.
// These tests pin today's behaviour, faults included: the move into the app runs the same cases against the new code.
// The old scripts run here with the real data, as a page runs them (tests/fixtures/old-pages.ts).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { type Backup, type Browser, type Page, type Store, type StoredOp, type StoredRoster, NAME, STORE, browser, buildStore, call, frozen, lines, plain, read, stored, visit } from './fixtures/old-pages.ts';

const ROSTER_FIELDS = ['userid', 'rosterid', 'seq', 'rostername', 'factionid', 'killteamid', 'notes', 'keyword', 'TP', 'CP', 'VP', 'RP', 'hascustomportrait', 'portraitcopyok', 'eqids', 'ployids', 'tacopids', 'reqpts', 'stratnotes', 'eqnotes', 'specopnotes', 'createddate'];
const OP_FIELDS = ['userid', 'rosterid', 'rosteropid', 'seq', 'opname', 'factionid', 'killteamid', 'fireteamid', 'opid', 'wepids', 'eqids', 'curW', 'notes', 'activated', 'hidden', 'xp', 'oporder', 'hascustomportrait', 'specialism', 'isinjured', 'rested'];
const TACOP_FIELDS = ['userid', 'rosterid', 'tacopid', 'revealed', 'VP1', 'VP2'];
const NOW = '2026-01-10T10:00:00.000Z';
const FROZEN = frozen();

/** A browser with one Kasrkin roster of three operatives, and the page that made it. */
async function kasrkin(): Promise<{ b: Browser; page: Page; rid: string; ops: string[] }> {
  const b = browser();
  const page = visit(b);
  const made = await call(page, 'POST', 'roster.php?pushdown=1', { userid: 'local', factionid: 'IMP', killteamid: 'KAS', rostername: 'First', CP: 3, VP: 2 });
  const rid = (made.body as StoredRoster).rosterid;
  page.KTLocal.addOperatives(rid, ['SGT', 'MED', 'TRP'].map((opid) => ({
    userid: 'local', rosterid: rid, factionid: 'IMP', killteamid: 'KAS', fireteamid: 'KAS', opid, opname: `The ${opid}`, wepids: 'HSL,GB', eqids: '', notes: '',
  })));
  return { b, page, rid, ops: opsOf(stored(b), rid).map((o) => o.rosteropid) };
}
const opsOf = (s: Store, rid: string): StoredOp[] => s.operatives.filter((o) => o.rosterid === rid).sort((x, y) => x.seq - y.seq);
const listed = (s: Store): StoredRoster[] => [...s.rosters].sort((x, y) => x.seq - y.seq);
const byId = <T extends { rosterid: string; rosteropid?: string; tacopid?: string }>(list: T[]): T[] =>
  [...list].sort((x, y) => (`${x.rosterid}/${x.rosteropid ?? x.tacopid ?? ''}` < `${y.rosterid}/${y.rosteropid ?? y.tacopid ?? ''}` ? -1 : 1));
/** The three lists, each sorted by id: two stores hold the same records when these are equal. */
const records = (s: Store) => ({ rosters: byId(s.rosters), operatives: byId(s.operatives), tacops: byId(s.tacops) });
const without = <T extends object>(record: T, ...fields: string[]) => Object.fromEntries(Object.entries(record).filter(([k]) => !fields.includes(k)));
/** A store as "Replace all" or an import writes it back: a maxW of 0 is not written. */
const reread = (s: Store): Store => ({ ...s, operatives: s.operatives.map((o) => (o.maxW === 0 ? (without(o, 'maxW') as StoredOp) : o)) });
/** What test 1 says when the old code no longer makes the store of the file. */
const MOVED = 'data/kt21.js, js/local-api.js or js/fill-team.js now makes another store than tests/fixtures/ktdash21-db.json. '
  + 'If an id of the frozen store is gone from data/kt21.js, saved rosters are broken: do not freeze again, report it. '
  + 'If something was only added, and that was meant: node tests/fixtures/old-pages.ts --freeze, then correct the counts of tests 1 and 2. '
  + 'If nothing was meant to change, the change is wrong.';

test('kt21 storage: the frozen store is what the old pages wrote before the home-made teams were taken off, and write again with them put back', async () => {
  const built = await buildStore();
  // The first line that differs, so that the message is what is read, not 290,000 characters
  const now = lines(built).split('\n');
  const file = read('kt-app/tests/fixtures/ktdash21-db.json').split('\n');
  const at = Array.from({ length: Math.max(now.length, file.length) }).findIndex((_, i) => now[i] !== file[i]);
  assert.equal(at, -1, `${MOVED}\nThe first difference is line ${at + 1} of the file.\n  file: ${file[at]}\n  now:  ${now[at]}`);
  assert.deepEqual(built, FROZEN);
  assert.deepEqual(Object.keys(FROZEN), ['app', 'version', 'rosters', 'operatives', 'tacops']);
  assert.deepEqual([FROZEN.app, FROZEN.version], ['ktdash-offline-kt21', 1]);
  assert.deepEqual([FROZEN.rosters.length, FROZEN.operatives.length, FROZEN.tacops.length], [56, 723, 23]);
  for (const r of FROZEN.rosters) assert.deepEqual(Object.keys(r), ROSTER_FIELDS);
  for (const o of FROZEN.operatives) assert.deepEqual(Object.keys(o), 'maxW' in o ? [...OP_FIELDS, 'maxW'] : OP_FIELDS);
  for (const t of FROZEN.tacops) assert.deepEqual(Object.keys(t), TACOP_FIELDS);
  assert.match(FROZEN.rosters.map((r) => r.rosterid).join(' '), /^([A-Za-z0-9]{8} ){55}[A-Za-z0-9]{8}$/);
  assert.ok(FROZEN.operatives.every((o) => /^[A-Za-z0-9]{10}$/.test(o.rosteropid)));
  assert.equal(new Set(FROZEN.operatives.map((o) => o.rosteropid)).size, 723);
});

test('kt21 storage: the frozen store has every kill team, every kind of operative and every item, and the old page lists it', () => {
  const b = browser(FROZEN);
  const page = visit(b);
  // The 55 kill teams of the day the store was frozen: three of them were taken off the site since (M47)
  const then = visit(browser(FROZEN), [], 'before');
  const data = then.KT21DATA;
  const list = [...page.KTLocal.listRosters()];
  // The list is in the order of seq, which is not the order of the stored array
  assert.deepEqual(list.slice(0, 55).map((r) => `${r.factionid}/${r.killteamid}`), [...data.killteams].map((k) => `${k.factionid}/${k.killteamid}`));
  assert.deepEqual(list.slice(0, 52).map((r) => `${r.factionid}/${r.killteamid}`), [...page.KT21DATA.killteams].map((k) => `${k.factionid}/${k.killteamid}`));
  assert.deepEqual(list.map((r) => r.seq), Array.from({ length: 56 }, (_, i) => i));
  assert.equal(FROZEN.rosters[0].killteamid, 'WDR', 'the array is in the order the rosters were made');
  assert.deepEqual(list.slice(52).map((r) => r.killteamname), ['Assassin Execution Force (taken off for now)', 'Space Hulk Veterans (taken off for now)', 'Warpdivers (taken off for now)', 'NOPE (not in this app)']);
  assert.deepEqual(plain([...then.KTLocal.listRosters()]).slice(0, 52), plain(list).slice(0, 52), 'the other 52 are listed as before');
  const kinds = [...data.killteams].flatMap((k) => [...k.fireteams].flatMap((ft) => [...ft.operatives].map((o) => `${k.factionid}/${k.killteamid}/${ft.fireteamid}/${o.opid}`)));
  const have = new Set(FROZEN.operatives.map((o) => `${o.factionid}/${o.killteamid}/${o.fireteamid}/${o.opid}`));
  assert.equal(kinds.length, 553);
  assert.deepEqual(kinds.filter((k) => !have.has(k)), []);
  assert.equal(have.size, 555, 'and two of the kill team that is not in the data');
  // Every item: the kill team's own on its own roster, the 54 shared ones somewhere
  const items = (rid: string) => new Set(FROZEN.operatives.filter((o) => o.rosterid === rid).flatMap((o) => String(o.eqids).split(',')));
  for (const k of [...data.killteams]) {
    const on = items(list.find((r) => r.factionid === k.factionid && r.killteamid === k.killteamid)!.rosterid);
    assert.deepEqual([...k.equipments].filter((e) => !e.u && !on.has(e.eqid!)), [], k.killteamname);
  }
  const all = new Set(FROZEN.operatives.flatMap((o) => String(o.eqids).split(',')));
  assert.deepEqual(Object.keys(data.universaleq).filter((id) => !all.has(id)), []);
  // The other way round: every weapon and item stored for the 55 kill teams is still one of the data
  for (const r of list.slice(0, 55)) {
    for (const o of [...(list.indexOf(r) < 52 ? page : then).KTLocal.getRoster(r.rosterid)!.operatives]) {
      assert.deepEqual(String(o.wepids).split(',').filter((id) => id && ![...o.weapons].some((w) => w.wepid === id)), [], `${r.killteamid}/${o.opid}`);
      assert.deepEqual(String(o.eqids).split(',').filter((id) => id && ![...o.equipments].some((e) => e.eqid === id)), [], `${r.killteamid}/${o.opid}`);
    }
  }
  // One saved id, two items: the old page shows both, in the order of eqseq
  for (const [kt, id, names] of [['MND', 'RE-SS', ['Spirit Syphon', 'Seeker Spirit']], ['HIER', 'RE-RB', ['Resurrection Beam', 'Rending Blade']]] as const) {
    const roster = page.KTLocal.getRoster(list.find((r) => r.killteamid === kt)!.rosterid)!;
    const holders = [...roster.operatives].filter((o) => String(o.eqids).split(',').includes(id));
    assert.equal(holders.length, 1);
    assert.deepEqual([...holders[0].equipments].filter((e) => e.eqid === id).map((e) => e.eqname), names);
  }
  // What the cases of the move need is there
  const count = (f: (o: StoredOp) => unknown) => FROZEN.operatives.filter(f).length;
  assert.deepEqual({
    hidden: count((o) => o.hidden), xp: count((o) => o.xp), rested: count((o) => o.rested), specialism: count((o) => o.specialism), notes: count((o) => o.notes),
    slain: count((o) => String(o.eqids).split(',').includes('BS-SL')), noMaxW: count((o) => !('maxW' in o)), maxW0: count((o) => o.maxW === 0), hurt: count((o) => Number(o.curW) < Number(o.maxW)),
  }, { hidden: 91, xp: 712, rested: 523, specialism: 580, notes: 262, slain: 8, noMaxW: 2, maxW0: 3, hurt: 123 });
  const rosters = (f: (r: StoredRoster) => unknown) => FROZEN.rosters.filter(f).length;
  assert.deepEqual({
    keyword: rosters((r) => r.keyword), notes: rosters((r) => r.notes), reqpts: rosters((r) => r.reqpts), assets: rosters((r) => r.stratnotes), stash: rosters((r) => r.eqnotes),
    specops: rosters((r) => r.specopnotes), ploys: rosters((r) => r.ployids), playing: rosters((r) => r.TP === 2), tacops: new Set(FROZEN.tacops.map((t) => t.rosterid)).size,
  }, { keyword: 29, notes: 28, reqpts: 46, assets: 19, stash: 18, specops: 18, ploys: 11, playing: 11, tacops: 12 });
  for (const name of ['{{7*7}}', '<b>Bold</b> "Sarge"', 'Zoë Ærø', '  spaced  ', "Kor'vre 5%"]) assert.ok(FROZEN.operatives.some((o) => o.opname === name), name);
  assert.deepEqual(plain(page.KTLocal.stats()), { rosters: 56, operatives: 723, portraits: 0, storageKB: 566, portraitStorage: false });
  assert.deepEqual(b.written, [], 'reading writes nothing');
});

test('kt21 storage: a visit that only looks writes nothing, a save writes the same text again, and every request reads the store first', async () => {
  const text = JSON.stringify(FROZEN);
  const b = browser(text);
  const page = visit(b);
  for (const r of [...page.KTLocal.listRosters()]) assert.ok(page.KTLocal.getRoster(r.rosterid));
  await page.KTLocal.exportData(null);
  await call(page, 'GET', 'roster.php?loadrosterdetail=1&uid=local');
  assert.deepEqual(b.written, []);
  const first = [...page.KTLocal.listRosters()][0];
  await call(page, 'POST', 'roster.php', { userid: 'local', rosterid: first.rosterid, rostername: first.rostername });
  assert.deepEqual(b.written, [STORE]);
  assert.equal(b.store.get(STORE), text, 'the stored text is JSON.stringify of app, version, rosters, operatives, tacops, in that order');
  // Two open tabs, both opened before anything is saved: the second does not write over the first one's roster
  const two = browser();
  const one = visit(two);
  const other = visit(two);
  await call(one, 'POST', 'roster.php?pushdown=1', { factionid: 'IMP', killteamid: 'KAS', rostername: 'One' });
  await call(other, 'POST', 'roster.php?pushdown=1', { factionid: 'ORK', killteamid: 'KOM', rostername: 'Two' });
  assert.deepEqual(listed(stored(two)).map((r) => r.rostername), ['Two', 'One']);
});

test('kt21 storage: a new roster is stored with these 22 fields, on top of the list', async () => {
  const b = browser();
  const page = visit(b);
  assert.equal(b.store.has(STORE), false);
  const one = await call(page, 'POST', 'roster.php?pushdown=1', { userid: 'local', factionid: 'IMP', killteamid: 'KAS', rostername: 'First', CP: 3, VP: 2 });
  assert.equal(one.status, 200);
  const s = stored(b);
  assert.deepEqual(without(s, 'rosters'), { app: 'ktdash-offline-kt21', version: 1, operatives: [], tacops: [] });
  assert.match(s.rosters[0].rosterid, /^[A-Za-z0-9]{8}$/);
  assert.deepEqual(s.rosters, [{
    userid: 'local', rosterid: s.rosters[0].rosterid, seq: 0, rostername: 'First', factionid: 'IMP', killteamid: 'KAS', notes: '', keyword: '', TP: 1, CP: 3, VP: 2, RP: 0,
    hascustomportrait: 0, portraitcopyok: 0, eqids: '', ployids: '', tacopids: '', reqpts: 0, stratnotes: '', eqnotes: '', specopnotes: '', createddate: NOW,
  }]);
  // Without the two numbers of the Settings page: 2 CP and 2 VP
  await call(page, 'POST', 'roster.php', { factionid: 'ORK', killteamid: 'KOM', rostername: 'Second' });
  assert.deepEqual(listed(stored(b)).map((r) => [r.rostername, r.seq, r.CP, r.VP]), [['Second', 0, 2, 2], ['First', 1, 3, 2]]);
  assert.deepEqual(stored(b).rosters.map((r) => r.rostername), ['First', 'Second'], 'the array keeps the order of making');
  // A kill team that is not in the data, and somebody else's roster, are refused
  const before = b.store.get(STORE);
  assert.deepEqual(without(await call(page, 'POST', 'roster.php', { factionid: 'IMP', killteamid: 'NOPE', rostername: 'x' }), 'body'), { status: 404, why: 'Faction or Killteam not found' });
  assert.equal((await call(page, 'POST', 'roster.php', { userid: 'someone', factionid: 'IMP', killteamid: 'KAS' })).status, 404);
  assert.equal(b.store.get(STORE), before);
});

test('kt21 storage: a new operative is stored with these fields, its wounds from the datacard', async () => {
  const { b, page, rid, ops } = await kasrkin();
  const [sgt, med, trp] = opsOf(stored(b), rid);
  assert.match(sgt.rosteropid, /^[A-Za-z0-9]{10}$/);
  assert.deepEqual(sgt, {
    userid: 'local', rosterid: rid, rosteropid: ops[0], seq: 0, opname: 'The SGT', factionid: 'IMP', killteamid: 'KAS', fireteamid: 'KAS', opid: 'SGT', wepids: 'HSL,GB', eqids: '',
    curW: 9, notes: '', activated: 0, hidden: 0, xp: 0, oporder: 'conceal', hascustomportrait: 0, specialism: '', isinjured: 0, rested: 0, maxW: 9,
  });
  assert.deepEqual([med, trp].map((o) => [o.opid, o.seq, o.curW, o.maxW]), [['MED', 1, 8, 8], ['TRP', 2, 8, 8]]);
  // A copy as the roster page asks for it (cloneOp): name, weapons and items, and nothing of the campaign
  await call(page, 'POST', 'rosteroperative.php', { ...sgt, eqids: 'BH-STA-STA,BS-SL', xp: 20, rested: 2, specialism: 'Staunch', hidden: 1, curW: 3 });
  const copy = await call(page, 'POST', 'rosteroperative.php', { userid: 'local', rosterid: rid, factionid: 'IMP', killteamid: 'KAS', fireteamid: 'KAS', opid: 'SGT', opname: 'The SGT(copy)', wepids: 'HSL,GB', eqids: 'BH-STA-STA,BS-SL', curW: '9', notes: '' });
  const made = opsOf(stored(b), rid)[3];
  assert.equal((copy.body as StoredOp).rosteropid, made.rosteropid);
  assert.deepEqual(without(made, 'rosteropid'), without({ ...sgt, seq: 3, opname: 'The SGT(copy)', eqids: 'BH-STA-STA,BS-SL' }, 'rosteropid'));
  // An operative of another kill team is refused; one the kill team does not have is stored as sent, without maxW
  const before = b.store.get(STORE);
  assert.deepEqual(without(await call(page, 'POST', 'rosteroperative.php', { rosterid: rid, factionid: 'ORK', killteamid: 'KOM', fireteamid: 'KOM', opid: 'NOB' }), 'body'), { status: 401, why: "Invalid operative for this roster's killteam" });
  assert.equal((await call(page, 'POST', 'rosteroperative.php', { rosterid: 'nowhere', factionid: 'IMP', killteamid: 'KAS', fireteamid: 'KAS', opid: 'SGT' })).status, 404);
  assert.equal(b.store.get(STORE), before);
  await call(page, 'POST', 'rosteroperative.php', { rosterid: rid, factionid: 'IMP', killteamid: 'KAS', fireteamid: 'KAS', opid: 'GONE', opname: 'Ghost', curW: 4 });
  const ghost = opsOf(stored(b), rid)[4];
  assert.deepEqual([ghost.opid, ghost.curW, 'maxW' in ghost, ghost.wepids, ghost.oporder], ['GONE', 4, false, '', 'conceal']);
});

test('kt21 storage: a changed operative keeps its ids, and only these fourteen fields can change', async () => {
  const { b, page, rid, ops } = await kasrkin();
  const card = plain(page.KTLocal.getRoster(rid)!.operatives[1]);
  assert.ok(Object.keys(card).length > 40, 'the page sends the whole card back');
  // Numbers come as text or as true and false
  const sent = { ...card, opname: 'Renamed', wepids: 'HSL', eqids: 'FG,BH-COM-BW', curW: '5', maxW: '9', notes: 'n', activated: true, hidden: true, xp: '17', oporder: 'engage', specialism: 'Combat', isinjured: 1, rested: '3', seq: 1,
    factionid: 'ORK', killteamid: 'KOM', fireteamid: 'KOM', opid: 'NOB', rosterid: 'elsewhere', userid: 'someone', hascustomportrait: 1 };
  const answer = await call(page, 'POST', 'rosteroperative.php', sent);
  assert.equal(answer.status, 200);
  const after = opsOf(stored(b), rid)[1];
  assert.deepEqual(after, {
    userid: 'local', rosterid: rid, rosteropid: ops[1], seq: 1, opname: 'Renamed', factionid: 'IMP', killteamid: 'KAS', fireteamid: 'KAS', opid: 'MED', wepids: 'HSL', eqids: 'FG,BH-COM-BW',
    curW: 5, notes: 'n', activated: 1, hidden: 1, xp: 17, oporder: 'engage', hascustomportrait: 0, specialism: 'Combat', isinjured: 1, rested: 3, maxW: 9,
  });
  // A field that is not sent, or sent as null, stays
  await call(page, 'POST', 'rosteroperative.php', { rosteropid: ops[1], xp: null, rested: null, notes: null, opname: 'Again' });
  assert.deepEqual(opsOf(stored(b), rid)[1], { ...after, opname: 'Again' });
  assert.deepEqual(opsOf(stored(b), rid).map((o) => o.rosteropid), ops, 'nobody else moved');
  // seq can change as well, and the roster is renumbered at once
  await call(page, 'POST', 'rosteroperative.php', { rosteropid: ops[1], seq: -1 });
  assert.deepEqual(opsOf(stored(b), rid).map((o) => [o.opid, o.seq]), [['MED', 0], ['SGT', 1], ['TRP', 2]]);
  assert.equal((await call(page, 'POST', 'rosteroperative.php', { rosteropid: 'nobody', xp: 1 })).status, 404);
});

test('kt21 storage: a changed roster: sixteen fields can change, and the page never sends its Tac Op or equipment ids', async () => {
  const { b, page, rid } = await kasrkin();
  const first = stored(b).rosters[0];
  // What commitRoster sends
  await call(page, 'POST', 'roster.php', {
    userid: 'local', rosterid: rid, rostername: 'Renamed', factionid: 'ORK', killteamid: 'KOM', seq: 0, notes: 'n', CP: '4', TP: 2, VP: 7, RP: 1, ployids: 'REP,EP', portraitcopyok: 1,
    keyword: 'CADIAN 8TH', reqpts: '3', stratnotes: 'a', eqnotes: 'b', specopnotes: 'c',
  });
  const after = stored(b).rosters[0];
  assert.deepEqual(after, { ...first, rostername: 'Renamed', notes: 'n', CP: 4, TP: 2, VP: 7, RP: 1, ployids: 'REP,EP', portraitcopyok: 1, keyword: 'CADIAN 8TH', reqpts: 3, stratnotes: 'a', eqnotes: 'b', specopnotes: 'c' });
  // Here null empties a field, unlike an operative's
  await call(page, 'POST', 'roster.php', { rosterid: rid, notes: null, reqpts: null });
  assert.deepEqual(stored(b).rosters[0], { ...after, notes: '', reqpts: 0 });
  // The other three of the sixteen: stored when sent, though no page sends the two lists. seq is not renumbered here
  await call(page, 'POST', 'roster.php', { rosterid: rid, tacopids: 'IMP-KAS-KAS-01', eqids: 'FG', seq: '5' });
  assert.deepEqual(stored(b).rosters[0], { ...after, notes: '', reqpts: 0, tacopids: 'IMP-KAS-KAS-01', eqids: 'FG', seq: 5 });
  // The roster's own equipment is answered and not stored
  const before = b.store.get(STORE);
  const eq = await call(page, 'POST', 'rostereq.php', { userid: 'local', rosterid: rid, eqfactionid: 'IMP', eqkillteamid: 'KAS', eqid: 'FG' });
  assert.deepEqual(eq.body, { success: 'OK' });
  assert.equal(b.store.get(STORE), before);
  assert.equal((await call(page, 'POST', 'roster.php', { rosterid: 'nowhere', rostername: 'x' })).status, 404);
});

test('kt21 storage: moving a roster or an operative renumbers seq from 0, and the arrays stay as they were', async () => {
  const { b, page, rid, ops } = await kasrkin();
  for (const name of ['Second', 'Third']) await call(page, 'POST', 'roster.php?pushdown=1', { userid: 'local', factionid: 'IMP', killteamid: 'KAS', rostername: name });
  const names = () => listed(stored(b)).map((r) => r.rostername);
  const id = (name: string) => stored(b).rosters.find((r) => r.rostername === name)!.rosterid;
  assert.deepEqual(names(), ['Third', 'Second', 'First']);
  // Move up: the page swaps the two numbers
  assert.deepEqual((await call(page, 'POST', `roster.php?swapseq=1&rid1=${id('Second')}&seq1=0&rid2=${id('Third')}&seq2=1`)).body, { success: 'OK' });
  assert.deepEqual(names(), ['Second', 'Third', 'First']);
  // To the top and to the bottom: a number far outside, then renumbered
  assert.equal((await call(page, 'POST', `roster.php?setseq=1&rid=${id('First')}&seq=-100`)).body, '0');
  assert.deepEqual(names(), ['First', 'Second', 'Third']);
  assert.equal((await call(page, 'POST', `roster.php?setseq=1&rid=${id('First')}&seq=1000`)).body, '2');
  assert.deepEqual(names(), ['Second', 'Third', 'First']);
  assert.deepEqual(listed(stored(b)).map((r) => r.seq), [0, 1, 2]);
  assert.deepEqual(stored(b).rosters.map((r) => r.rostername), ['First', 'Second', 'Third']);
  // Operatives: the same swap, inside one roster
  await call(page, 'POST', `rosteroperative.php?swapseq=1&rid=${rid}&roid1=${ops[2]}&seq1=1&roid2=${ops[1]}&seq2=2`);
  assert.deepEqual(opsOf(stored(b), rid).map((o) => [o.opid, o.seq]), [['SGT', 0], ['TRP', 1], ['MED', 2]]);
  assert.deepEqual(stored(b).operatives.map((o) => o.opid), ['SGT', 'MED', 'TRP']);
});

test('kt21 storage: a copied roster takes everything along but the ids, the date and the Tac Ops', async () => {
  const { b, page, rid, ops } = await kasrkin();
  await call(page, 'POST', 'rosteroperative.php', { rosteropid: ops[0], eqids: 'BH-STA-STA,BS-SL', xp: 20, rested: 2, specialism: 'Staunch', hidden: 1, curW: 3, notes: 'kept', oporder: 'engage', activated: 1, isinjured: 1 });
  await call(page, 'POST', 'roster.php', { rosterid: rid, notes: 'n', keyword: 'K', reqpts: 3, stratnotes: 'a', eqnotes: 'b', specopnotes: 'c', CP: 5, TP: 3, VP: 9, RP: 1, ployids: 'REP' });
  await call(page, 'POST', 'rostertacop.php', { userid: 'local', rosterid: rid, tacopid: 'IMP-KAS-KAS-01', revealed: 1, VP1: 1, VP2: 0 });
  b.now = '2026-02-02T08:00:00.000Z';
  const answer = await call(page, 'POST', `roster.php?rid=${rid}&clone=1`);
  const s = stored(b);
  const [first, copy] = listed(s);
  assert.equal((answer.body as StoredRoster).rosterid, copy.rosterid);
  assert.notEqual(copy.rosterid, rid);
  assert.deepEqual(copy, { ...first, rosterid: copy.rosterid, seq: 1, rostername: 'Copy of First', createddate: '2026-02-02T08:00:00.000Z' });
  const copies = opsOf(s, copy.rosterid);
  assert.deepEqual(copies.map((o) => without(o, 'rosterid', 'rosteropid')), opsOf(s, rid).map((o) => without(o, 'rosterid', 'rosteropid')));
  assert.equal(new Set([...ops, ...copies.map((o) => o.rosteropid)]).size, 6);
  assert.deepEqual(s.tacops.map((t) => t.rosterid), [rid], 'the Tac Ops in play are not copied');
  assert.equal((await call(page, 'POST', 'roster.php?rid=nowhere&clone=1')).status, 404);
});

test('kt21 storage: a deleted roster takes its operatives and its Tac Ops with it, a deleted operative only itself', async () => {
  const { b, page, rid, ops } = await kasrkin();
  const other = (await call(page, 'POST', `roster.php?rid=${rid}&clone=1`)).body as StoredRoster;
  for (const id of [rid, other.rosterid]) await call(page, 'POST', 'rostertacop.php', { userid: 'local', rosterid: id, tacopid: 'IMP-KAS-KAS-01', revealed: 0, VP1: 0, VP2: 0 });
  assert.deepEqual((await call(page, 'DELETE', `rosteroperative.php?roid=${ops[1]}`)).body, { success: 'OK' });
  assert.deepEqual(opsOf(stored(b), rid).map((o) => [o.opid, o.seq]), [['SGT', 0], ['TRP', 1]]);
  assert.equal(opsOf(stored(b), other.rosterid).length, 3);
  assert.deepEqual((await call(page, 'DELETE', `roster.php?rid=${rid}`)).body, { success: 'OK' });
  const s = stored(b);
  assert.deepEqual(s.rosters.map((r) => [r.rosterid, r.seq]), [[other.rosterid, 0]]);
  assert.deepEqual([...new Set(s.operatives.map((o) => o.rosterid))], [other.rosterid]);
  assert.deepEqual(s.tacops.map((t) => t.rosterid), [other.rosterid]);
  assert.equal((await call(page, 'DELETE', `roster.php?rid=${rid}`)).status, 404);
  assert.equal((await call(page, 'DELETE', `rosteroperative.php?roid=${ops[1]}`)).status, 404);
});

test('kt21 storage: a Tac Op is chosen, revealed, scored and removed as one row per roster and Tac Op', async () => {
  const { b, page, rid } = await kasrkin();
  const row = (extra: object) => ({ userid: 'local', rosterid: rid, tacopid: 'IMP-KAS-KAS-01', ...extra });
  const offered = [...page.KTLocal.getRoster(rid)!.tacops];
  assert.equal(offered.length, 24);
  assert.ok(offered.every((t) => t.active === 0));
  assert.equal((await call(page, 'POST', 'rostertacop.php', row({ revealed: 0, VP1: 0, VP2: 0 }))).status, 200);
  assert.deepEqual(stored(b).tacops, [row({ revealed: 0, VP1: 0, VP2: 0 })]);
  await call(page, 'POST', 'rostertacop.php', row({ revealed: 1, VP1: 0, VP2: 0 }));
  await call(page, 'POST', 'rostertacop.php', row({ revealed: 1, VP1: true, VP2: '1' }));
  assert.deepEqual(stored(b).tacops, [row({ revealed: 1, VP1: 1, VP2: 1 })], 'still one row');
  assert.deepEqual(plain([...page.KTLocal.getRoster(rid)!.tacops].filter((t) => t.active).map((t) => [t.tacopid, t.revealed, t.VP1, t.VP2])), [['IMP-KAS-KAS-01', 1, 1, 1]]);
  assert.equal(stored(b).rosters[0].tacopids, '', 'the roster itself names no Tac Op');
  // Nothing checks that the kill team has the Tac Op
  await call(page, 'POST', 'rostertacop.php', { userid: 'local', rosterid: rid, tacopid: 'NOT-A-TACOP', revealed: 0, VP1: 0, VP2: 0 });
  assert.equal(stored(b).tacops.length, 2);
  assert.equal((await call(page, 'DELETE', 'rostertacop.php', { userid: 'local', rosterid: rid, tacopid: 'NOT-A-TACOP' })).status, 202);
  assert.equal((await call(page, 'DELETE', 'rostertacop.php', { userid: 'local', rosterid: rid, tacopid: 'NOT-A-TACOP' })).status, 404);
  assert.deepEqual(without(await call(page, 'POST', 'rostertacop.php', { rosterid: 'nowhere', tacopid: 'IMP-KAS-KAS-01' }), 'body'), { status: 404, why: 'Invalid rosterid' });
  assert.equal((await call(page, 'DELETE', 'rostertacop.php', row({}))).status, 202);
  assert.deepEqual(stored(b).tacops, []);
});

test('kt21 storage: a backup is the store plus a date and the photos, and "Replace all" gives the same records back', async () => {
  const from = browser(FROZEN);
  from.now = '2026-03-05T20:00:00.000Z';
  const backup = plain(await visit(from).KTLocal.exportData(null));
  assert.deepEqual(Object.keys(backup), ['app', 'version', 'exported', 'rosters', 'operatives', 'tacops', 'portraits']);
  assert.deepEqual(backup, { ...FROZEN, exported: '2026-03-05T20:00:00.000Z', portraits: {} } as Backup);
  assert.deepEqual(from.written, []);
  // On another device, over two rosters that go
  const { b, page, rid } = await kasrkin();
  await call(page, 'POST', `roster.php?rid=${rid}&clone=1`);
  b.now = '2026-04-01T00:00:00.000Z';
  assert.deepEqual(plain(await page.KTLocal.importData(backup, true)), { added: 56, missingKillteams: 4 });
  const restored = stored(b);
  assert.deepEqual(records(restored), records(reread(FROZEN)), 'every roster, operative and Tac Op, with its ids, its date and its place in the list');
  // The one difference: a maxW of 0 is gone
  assert.deepEqual(FROZEN.operatives.filter((o) => o.maxW === 0).map((o) => `${o.killteamid}/${o.opid}`).sort(), ['BBRO/TAC', 'ESS/PSA', 'VG/TACASS']);
  assert.equal(restored.operatives.filter((o) => o.maxW === 0).length, 0);
  assert.deepEqual(restored.rosters.map((r) => r.rosterid), listed(FROZEN).map((r) => r.rosterid), 'the array is now in the order of the list');
  assert.equal(restored.operatives.filter((o) => !('maxW' in o)).length, 5, 'a missing maxW stays missing: the two of the frozen store and these three');
  // The same file again changes nothing, and a second backup equals the first but for its date
  await page.KTLocal.importData(backup, true);
  assert.deepEqual(stored(b), restored);
  assert.deepEqual(without(plain(await visit(b).KTLocal.exportData(null)), 'exported'), without({ ...restored, portraits: {} }, 'exported'));
  // The old page lists them as before
  assert.deepEqual([...visit(b).KTLocal.listRosters()].map((r) => [r.rostername, r.oplist]), [...visit(browser(FROZEN)).KTLocal.listRosters()].map((r) => [r.rostername, r.oplist]));
});

test('kt21 storage: an id that could not be an address, or that a file has twice, gets a new one on "Replace all", and its operatives and Tac Ops follow', async () => {
  const b = browser();
  const page = visit(b);
  const res = await page.KTLocal.importData({
    app: 'ktdash-offline-kt21', version: 1,
    rosters: [{ rosterid: 'has space', seq: 0, rostername: 'Odd', factionid: 'IMP', killteamid: 'KAS' }, { rosterid: 'fine_id-1', seq: 1, rostername: 'Fine', factionid: 'IMP', killteamid: 'KAS' }],
    operatives: [{ rosterid: 'has space', rosteropid: '<b>', opname: 'A', factionid: 'IMP', killteamid: 'KAS', fireteamid: 'KAS', opid: 'SGT' }, { rosterid: 'fine_id-1', rosteropid: 'fine-op', opname: 'B', factionid: 'IMP', killteamid: 'KAS', fireteamid: 'KAS', opid: 'SGT' }, { rosterid: 'nowhere', rosteropid: 'orphan', opname: 'C' }],
    tacops: [{ rosterid: 'has space', tacopid: 'IMP-KAS-KAS-01', revealed: 1 }],
  }, true);
  assert.deepEqual(plain(res), { added: 2, missingKillteams: 0 });
  const s = stored(b);
  const [odd, fine] = s.rosters;
  assert.match(odd.rosterid, /^[A-Za-z0-9]{8}$/);
  assert.equal(fine.rosterid, 'fine_id-1');
  assert.deepEqual(s.operatives.map((o) => [o.rosterid, /^[A-Za-z0-9]{10}$/.test(o.rosteropid) || o.rosteropid, o.opname]), [[odd.rosterid, true, 'A'], ['fine_id-1', 'fine-op', 'B']]);
  assert.deepEqual(s.tacops, [{ userid: 'local', rosterid: odd.rosterid, tacopid: 'IMP-KAS-KAS-01', revealed: 1, VP1: 0, VP2: 0 }]);
  assert.deepEqual(without(odd, 'rosterid'), without({ ...stored((await kasrkin()).b).rosters[0], rostername: 'Odd', CP: 2 }, 'rosterid'), 'what the file leaves out gets the values of a new roster');
  // Two rosters with one id, and two operatives with one id: the first keeps it, and each roster gets the operatives and Tac Ops of both
  const c = browser();
  const roster = (rostername: string, seq: number) => ({ rosterid: 'twin', seq, rostername, factionid: 'IMP', killteamid: 'KAS' });
  const op = (opname: string) => ({ rosterid: 'twin', rosteropid: 'same', opname, factionid: 'IMP', killteamid: 'KAS', fireteamid: 'KAS', opid: 'TRP' });
  const twice = { app: 'ktdash-offline-kt21', version: 1, rosters: [roster('A', 0), roster('B', 1)], operatives: [op('x'), op('y')], tacops: [{ rosterid: 'twin', tacopid: 'IMP-KAS-KAS-01' }] };
  assert.deepEqual(plain(await visit(c).KTLocal.importData(twice, true)), { added: 2, missingKillteams: 0 });
  const w = stored(c);
  assert.deepEqual(w.rosters.map((r) => [r.rostername, r.rosterid === 'twin' || /^[A-Za-z0-9]{8}$/.test(r.rosterid)]), [['A', true], ['B', true]]);
  assert.deepEqual([w.rosters[0].rosterid, w.rosters[1].rosterid === 'twin'], ['twin', false]);
  assert.deepEqual(w.operatives.map((o) => [o.opname, o.rosterid === 'twin' ? 'A' : 'B', o.rosteropid === 'same' || /^[A-Za-z0-9]{10}$/.test(o.rosteropid)]), [['x', 'A', true], ['y', 'A', true], ['x', 'B', true], ['y', 'B', true]]);
  assert.deepEqual([w.operatives[0].rosteropid, new Set(w.operatives.map((o) => o.rosteropid)).size], ['same', 4]);
  assert.deepEqual(w.operatives.slice(2).map((o) => o.rosterid), [w.rosters[1].rosterid, w.rosters[1].rosterid]);
  assert.deepEqual(w.tacops.map((row) => row.rosterid), ['twin', w.rosters[1].rosterid]);
});

test('kt21 storage: "Import Roster File" adds copies with new ids after the rosters that are there', async () => {
  const b = browser(FROZEN);
  const page = visit(b);
  const backup = plain(await page.KTLocal.exportData(null));
  b.now = '2026-04-01T00:00:00.000Z';
  assert.deepEqual(plain(await page.KTLocal.importData(backup, false)), { added: 56, missingKillteams: 4 });
  const s = stored(b);
  assert.deepEqual([s.rosters.length, s.operatives.length, s.tacops.length], [112, 1446, 46]);
  assert.equal(new Set(s.rosters.map((r) => r.rosterid)).size, 112);
  assert.equal(new Set(s.operatives.map((o) => o.rosteropid)).size, 1446);
  assert.deepEqual(records({ ...s, rosters: s.rosters.slice(0, 56), operatives: s.operatives.slice(0, 723), tacops: s.tacops.slice(0, 23) }), records(FROZEN), 'the rosters that were there are untouched');
  // A copy is its original but for the ids and its place
  const list = listed(s);
  const old = listed(FROZEN);
  for (let i = 0; i < 56; i++) {
    const copy = list[56 + i];
    assert.deepEqual(without(copy, 'rosterid'), without({ ...old[i], seq: 56 + i }, 'rosterid'));
    assert.deepEqual(opsOf(s, copy.rosterid).map((o) => without(o, 'rosterid', 'rosteropid')), opsOf(reread(FROZEN), old[i].rosterid).map((o) => without(o, 'rosterid', 'rosteropid')));
    assert.deepEqual(s.tacops.filter((t) => t.rosterid === copy.rosterid).map((t) => without(t, 'rosterid')), FROZEN.tacops.filter((t) => t.rosterid === old[i].rosterid).map((t) => without(t, 'rosterid')));
  }
  // A roster file holds one roster, its operatives and its Tac Ops
  const one = plain(await page.KTLocal.exportData([old[0].rosterid, 'nowhere']));
  const own = <T extends { rosterid: string }>(list: T[]) => list.filter((record) => record.rosterid === old[0].rosterid);
  assert.deepEqual(records(one), records({ ...FROZEN, rosters: own(FROZEN.rosters), operatives: own(FROZEN.operatives), tacops: own(FROZEN.tacops) }));
  assert.deepEqual([one.rosters.length, one.tacops.length], [1, 2]);
});

test('kt21 storage: a roster of a kill team that is not in the data is kept, counted and listed', async () => {
  const b = browser(FROZEN);
  const page = visit(b);
  const gone = [...page.KTLocal.listRosters()][55];
  assert.deepEqual([gone.rostername, gone.killteamname, gone.oplist, gone.factionid], ['A team from another site', 'NOPE (not in this app)', 'LDR, TRP', 'IMP']);
  const roster = plain(page.KTLocal.getRoster(gone.rosterid)!);
  assert.deepEqual(roster.operatives.map((o) => [o.opname, o.opid, o.wepids, o.eqids, o.curW, o.maxW ?? null, o.xp, o.rested, o.specialism, o.W, o.weapons.length, o.equipments.length]),
    [['Nobody', 'LDR', 'A,B', 'X1', 7, 9, 12, 1, 'Scout', '0', 0, 0], ['No one', 'TRP', '', '', 7, null, 0, 0, '', '0', 0, 0]]);
  assert.deepEqual(roster.tacops, []);
  assert.deepEqual(FROZEN.tacops.filter((t) => t.rosterid === gone.rosterid), [{ userid: 'local', rosterid: gone.rosterid, tacopid: 'ZZZ-REC-01OF', revealed: 1, VP1: 1, VP2: 1 }], 'its Tac Op stays stored');
  const file = plain(await page.KTLocal.exportData([gone.rosterid]));
  assert.deepEqual(plain(await visit(browser()).KTLocal.importData(file, true)), { added: 1, missingKillteams: 1 });
});

test('kt21 storage: a file that is not a Kill Team 2021 backup is refused before anything changes', async () => {
  const b = browser(FROZEN);
  const page = visit(b);
  for (const file of [null, [], 'text', {}, { app: 'ktdash-offline-kt21' }, { app: 'ktdash-offline-kt21', rosters: {} }, { kind: 'kt-app-backup', schemaVersion: 1, rosters: [] }, { app: 'kt-app', rosters: [] }]) {
    for (const replace of [true, false]) {
      assert.throws(() => page.KTLocal.importData(file, replace), { message: 'This is not a KT Primer roster or backup file for Kill Team 2021' });
    }
  }
  assert.deepEqual(b.written, []);
  // An entry without an id is left out; the version number is not looked at
  const res = await visit(browser()).KTLocal.importData({ app: 'ktdash-offline-kt21', version: 99, rosters: [{ rostername: 'no id' }, { rosterid: 'ok', factionid: 'IMP', killteamid: 'KAS' }] }, true);
  assert.deepEqual(plain(res), { added: 1, missingKillteams: 0 });
  // KNOWN FAULT: an entry that is no object stops the restore with an error of the code's own, not with the message above
  assert.throws(() => page.KTLocal.importData({ app: 'ktdash-offline-kt21', version: 1, rosters: [null, { rosterid: 'ok', factionid: 'IMP', killteamid: 'KAS' }] }, true), { name: 'TypeError' });
  assert.deepEqual(b.written, []);
  assert.equal([...page.KTLocal.listRosters()].length, 56);
  // A backup without rosters is a backup: "Replace all" then empties the store (the page asks first)
  assert.deepEqual(plain(await page.KTLocal.importData({ app: 'ktdash-offline-kt21', rosters: [] }, true)), { added: 0, missingKillteams: 0 });
  assert.deepEqual(stored(b), { app: 'ktdash-offline-kt21', version: 1, rosters: [], operatives: [], tacops: [] });
});

test('kt21 storage: with storage full a restore fails and the old rosters stay', async () => {
  const { b, page, rid } = await kasrkin();
  const before = b.store.get(STORE)!;
  const backup = plain(await visit(browser(FROZEN)).KTLocal.exportData(null));
  b.full = true;
  for (const replace of [true, false]) {
    assert.throws(() => page.KTLocal.importData(backup, replace), { name: 'QuotaExceededError' });
    assert.equal(b.store.get(STORE), before);
    assert.deepEqual([...page.KTLocal.listRosters()].map((r) => r.rosterid), [rid], 'the page reads the store again and shows the old rosters');
  }
  // Any other save says so and changes nothing
  assert.deepEqual(await call(page, 'POST', 'roster.php', { rosterid: rid, rostername: 'x' }), { status: 500, why: 'Browser storage is full', body: '' });
  assert.equal(b.store.get(STORE), before);
  assert.equal(b.errors.length, 1);
  b.full = false;
  assert.deepEqual(plain(await page.KTLocal.importData(backup, true)), { added: 56, missingKillteams: 4 });
});

test('kt21 storage: KNOWN FAULT: a store that cannot be read counts as empty, and the next save overwrites it', async () => {
  const text = JSON.stringify(FROZEN);
  for (const damaged of [text.slice(0, -20), '{"rosters":{}}', '[]', 'null', '"text"', '{"app":"ktdash-offline-kt21","version":1}']) {
    const b = browser(damaged);
    const page = visit(b);
    assert.deepEqual([...page.KTLocal.listRosters()], [], damaged.slice(0, 20));
    assert.deepEqual(plain(await page.KTLocal.exportData(null)).rosters, []);
    assert.equal(b.store.get(STORE), damaged, 'looking leaves the damaged text where it is');
    await call(page, 'POST', 'roster.php?pushdown=1', { userid: 'local', factionid: 'IMP', killteamid: 'KAS', rostername: 'New' });
    assert.deepEqual(stored(b).rosters.map((r) => r.rostername), ['New'], 'and one save later the 56 are gone');
  }
  // Only text that is not JSON is reported, and only to the console
  const b = browser(text.slice(0, -20));
  visit(b);
  assert.equal(b.errors.length, 1);
  assert.match(b.errors[0], /could not read saved rosters/);
  const quiet = browser('{"rosters":{}}');
  visit(quiet);
  assert.deepEqual(quiet.errors, []);
  // A store with rosters but without the other two lists is read, and the lists are added
  const half = browser({ app: 'ktdash-offline-kt21', version: 1, rosters: FROZEN.rosters.slice(0, 2) });
  assert.equal([...visit(half).KTLocal.listRosters()].length, 2);
});

test('kt21 storage: "Delete All Rosters" leaves an empty store, and the player name has its own key', async () => {
  const b = browser(FROZEN);
  const page = visit(b);
  await page.KTLocal.deleteEverything();
  assert.equal(b.store.get(STORE), '{"app":"ktdash-offline-kt21","version":1,"rosters":[],"operatives":[],"tacops":[]}');
  assert.equal(page.KTLocal.userName(), 'Me');
  page.KTLocal.setUserName(`  ${'x'.repeat(50)}  `);
  assert.equal(b.store.get(NAME), 'x'.repeat(40));
  assert.equal(page.KTLocal.userName(), 'x'.repeat(40));
  assert.deepEqual(b.written, [STORE, NAME]);
  // The only keys js/local-api.js writes: the store, the name, and the date of the last backup file
  const writes = read('js/local-api.js').split('\n').filter((line) => /localStorage\.(setItem|removeItem)\(/.test(line)).map((line) => line.trim());
  assert.deepEqual(writes, [
    'global.localStorage.setItem(STORE_KEY, JSON.stringify(copy));',
    'setUserName: function (n) { global.localStorage.setItem(NAME_KEY, str(n).trim().substring(0, 40)); },',
    "localStorage.setItem('ktdash.backup.kt21', new Date().toISOString());",
  ]);
});

test('kt21 storage: a backup and a copy keep the fields that the frozen store leaves empty', async () => {
  const roster = { ...FROZEN.rosters[0], hascustomportrait: 1, portraitcopyok: 1, eqids: 'FG', tacopids: 'IMP-KAS-KAS-01', ployids: 'REP' };
  const op = { ...FROZEN.operatives.find((o) => o.rosterid === roster.rosterid)!, seq: 0, hascustomportrait: 1 };
  const s: Store = { app: 'ktdash-offline-kt21', version: 1, rosters: [{ ...roster, seq: 0 }], operatives: [op], tacops: [] };
  const from = visit(browser(s));
  const b = browser();
  const page = visit(b);
  await page.KTLocal.importData(plain(await from.KTLocal.exportData(null)), true);
  assert.deepEqual(stored(b), s);
  await call(page, 'POST', `roster.php?rid=${roster.rosterid}&clone=1`);
  const copy = listed(stored(b))[1];
  assert.deepEqual(without(copy, 'rosterid', 'seq', 'rostername', 'createddate'), without(roster, 'rosterid', 'seq', 'rostername', 'createddate'));
  assert.equal(opsOf(stored(b), copy.rosterid)[0].hascustomportrait, 1);
});

test('kt21 storage: KNOWN FAULT: one damaged entry stops the old page, and a damaged list of operatives is lost at the next save', async () => {
  for (const damaged of [{ ...FROZEN, rosters: [null, ...FROZEN.rosters] }, { ...FROZEN, operatives: [null, ...FROZEN.operatives] }, { ...FROZEN, rosters: ['x', ...FROZEN.rosters] }]) {
    const b = browser(damaged);
    assert.throws(() => visit(b), { name: 'TypeError' });
    assert.equal(b.store.get(STORE), JSON.stringify(damaged));
    assert.deepEqual(b.written, []);
  }
  const b = browser({ ...FROZEN, operatives: {} });
  const page = visit(b);
  assert.equal([...page.KTLocal.listRosters()].length, 56);
  await call(page, 'POST', 'roster.php', { rosterid: FROZEN.rosters[0].rosterid, notes: 'x' });
  assert.deepEqual([stored(b).rosters.length, stored(b).operatives.length, stored(b).tacops.length], [56, 0, 23]);
  assert.deepEqual(b.errors, []);
  // The same for the Tac Ops
  const c = browser({ ...FROZEN, tacops: 'x' });
  await call(visit(c), 'POST', 'roster.php', { rosterid: FROZEN.rosters[0].rosterid, notes: 'x' });
  assert.deepEqual([stored(c).rosters.length, stored(c).operatives.length, stored(c).tacops], [56, 723, []]);
  assert.deepEqual(c.errors, []);
});

test('kt21 storage: a file with a photo gives its records back, and one photo that cannot be read refuses the whole file', async () => {
  const { b, page } = await kasrkin();
  const before = b.store.get(STORE);
  const rid = FROZEN.rosters[0].rosterid;
  const withPhoto = (photo: string) => ({ ...FROZEN, exported: NOW, portraits: { [`roster:${rid}`]: photo } });
  for (const replace of [true, false]) {
    assert.throws(() => page.KTLocal.importData(withPhoto('data:image/jpeg;base64,@@@'), replace), { name: 'InvalidCharacterError' });
    assert.equal(b.store.get(STORE), before);
  }
  assert.deepEqual(plain(await page.KTLocal.importData(withPhoto('data:image/jpeg;base64,/9j/4AAQ'), true)), { added: 56, missingKillteams: 4 });
  assert.deepEqual(records(stored(b)), records(reread(FROZEN)));
  // Without IndexedDB the page holds the photo until it is closed. Take no backup in this page: node has no FileReader
  assert.equal(page.KTLocal.stats().portraits, 1);
  assert.equal(visit(b).KTLocal.stats().portraits, 0);
});
