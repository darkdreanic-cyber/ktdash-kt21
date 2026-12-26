// The home-made Kill Team 2021 teams are off the site for now (DECISIONS M47): the faction Homebrew with Assassin Execution
// Force, Space Hulk Veterans and Warpdivers. Their data is kept in scripts/import/kt21-set-aside.json, which no page loads.
// A roster of one of them that a device has saved stays stored byte for byte, is listed, backed up and can be deleted, and
// no page opens it. The frozen store (tests/fixtures/ktdash21-db.json) holds one roster of each, saved before.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync } from 'node:fs';
import { EXPECTED, lines, parse, putBack, readKept, sha, takeOut, write } from '../scripts/import/kt21-set-aside.ts';
import { KT21_STARTERS } from '../src/rulesets/kt21/starters.ts';
import { type Page, type StoredRoster, STORE, browser, call, frozen, lines as storeLines, plain, read, stored, visit } from './fixtures/old-pages.ts';

const FROZEN = frozen();
const TEXT = JSON.stringify(FROZEN);
const KEPT = readKept();
const NOW = parse(read('data/kt21.js'));
const OFF = ['HBR/AEF', 'HBR/SHV', 'HBR/WDR'];
const NAMES = { 'HBR/AEF': 'Assassin Execution Force', 'HBR/SHV': 'Space Hulk Veterans', 'HBR/WDR': 'Warpdivers' };
const key = (r: { factionid: string; killteamid?: string }) => `${r.factionid}/${r.killteamid}`;
const off = FROZEN.rosters.filter((r) => OFF.includes(key(r))).sort((x, y) => x.seq - y.seq);
const others = FROZEN.rosters.filter((r) => !OFF.includes(key(r)) && r.killteamid !== 'NOPE');
const rows = <T>(list: [number, string | null, T][]) => list.map((k) => k[2]);

/** A page with an address, that notes where it is sent. */
function at(b: ReturnType<typeof browser>, search: string, then: 'now' | 'before' = 'now') {
  const page = visit(b, [], then) as Page & { location: { search: string; replace(url: string): void }; KTLocal: Page['KTLocal'] & Record<string, any> };
  const went: string[] = [];
  page.location.search = search;
  page.location.replace = (url: string) => { went.push(url); };
  return { page, went, local: page.KTLocal as Record<string, any> };
}

test('set aside: the three kill teams are kept whole, each with its checksum, and their pictures are on disk', () => {
  const teams = rows(KEPT.killteams) as { factionid: string; killteamid: string; killteamname: string; fireteams: { operatives: unknown[] }[] }[];
  assert.deepEqual(Object.fromEntries(teams.map((k) => [key(k), sha(JSON.stringify(k))])), EXPECTED);
  assert.deepEqual(Object.fromEntries(teams.map((k) => [key(k), k.killteamname])), NAMES);
  assert.deepEqual(teams.map((k) => k.fireteams.flatMap((f) => f.operatives).length), [4, 4, 5]);
  assert.deepEqual(rows(KEPT.factions), [{ factionid: 'HBR', factionname: 'Homebrew', description: 'Fan-made homebrew teams.', seq: 100 }]);
  assert.deepEqual([KEPT.factions, KEPT.killteams, KEPT.tacops, KEPT.captures, KEPT.portraits, KEPT.portraitRenames].map((l) => l.length), [1, 3, 6, 3, 17, 3]);
  assert.deepEqual(KEPT.killteams.map((k) => k[0]), [52, 53, 54]);
  assert.deepEqual(Object.keys(KEPT.starters), OFF);
  const renames = Object.fromEntries(KEPT.portraitRenames.map((k) => [k[1], k[2]])) as Record<string, string>;
  for (const p of rows(KEPT.portraits) as string[]) assert.ok(existsSync(new URL(`../../img/portraits/${renames[p] ?? p}.jpg`, import.meta.url)), p);
  assert.equal(readdirSync(new URL('../../img/portraits/HBR/', import.meta.url), { recursive: true }).filter((f) => String(f).endsWith('.jpg')).length, 31);
});

test('set aside: the published data has 9 factions and 52 kill teams, and names none of the three but in the list of their names', () => {
  assert.deepEqual([NOW.factions.length, NOW.killteams.length, Object.keys(NOW.tacops).length, Object.keys(NOW.captures).length, NOW.portraits.length, Object.keys(NOW.portraitRenames).length], [9, 52, 120, 52, 600, 565]);
  assert.deepEqual(NOW.setaside, NAMES);
  const { setaside: _, ...rest } = NOW;
  const text = JSON.stringify(rest);
  assert.deepEqual(text.match(/"factionid":"HBR"|"HBR[\/-]|homebrew|fan-made|Assassin Execution Force|Space Hulk Veteran|Warpdiver/gi), null);
  // Every Tac Op and shared item a kill team names is still there
  for (const k of NOW.killteams as unknown as { killteamname: string; tacopids: string[]; equipments: { u?: string }[] }[]) {
    assert.deepEqual(k.tacopids.filter((id) => !(id in NOW.tacops)), [], k.killteamname);
    assert.deepEqual(k.equipments.filter((e) => e.u && !(e.u in (NOW.universaleq as object))), [], k.killteamname);
  }
});

test('set aside: put back and taken out again, the two files are the same to the byte', () => {
  const back = putBack(NOW, KEPT);
  assert.deepEqual([back.factions.length, back.killteams.length, back.factions.at(-1)!.factionid, 'setaside' in back], [10, 55, 'HBR', false]);
  assert.deepEqual(back.killteams.slice(52).map(key), OFF);
  const again = takeOut(back);
  assert.equal(write(again.data), read('data/kt21.js'));
  assert.equal(lines(again.kept), read('kt-app/scripts/import/kt21-set-aside.json'));
  assert.throws(() => takeOut(NOW), /not as expected/);
  const changed = structuredClone(back);
  (changed.killteams[53] as unknown as { killteamname: string }).killteamname += '.';
  assert.throws(() => takeOut(changed), /not as expected/);
});

test('set aside: no page, script or offline list names the kept file, and no ready-made team is left', () => {
  const root = readdirSync(new URL('../../', import.meta.url)).filter((f) => /\.html$/.test(f));
  const js = readdirSync(new URL('../../js/', import.meta.url)).filter((f) => /^[a-z0-9-]+\.js$/.test(f) && !/\.min\./.test(f)).map((f) => `js/${f}`);
  for (const f of [...root, ...js, 'sw.js', 'data/index.json']) assert.ok(!/set-aside/.test(read(f)), f);
  assert.ok(!/HBR/.test(read('js/fill-team.js')));
  assert.deepEqual(Object.keys(KT21_STARTERS).filter((id) => id.startsWith('HBR')), []);
  assert.equal(Object.keys(KT21_STARTERS).length, 52);
});

test('set aside: a saved roster of one of the three is listed with its kill team\'s name, and the roster, gallery and print pages send it back to the list', () => {
  const b = browser(TEXT);
  assert.equal(off.length, 3);
  const { local } = at(b, '');
  const list = plain([...local.listRosters()]) as (StoredRoster & { killteamname: string; oplist: string })[];
  assert.equal(list.length, 56);
  assert.deepEqual(list.filter((r) => OFF.includes(key(r))).map((r) => [r.rostername, r.killteamname]), [
    ['Assassin Execution Force 53', 'Assassin Execution Force (taken off for now)'], ['Space Hulk Veterans 54', 'Space Hulk Veterans (taken off for now)'], ['Warpdivers 55', 'Warpdivers (taken off for now)'],
  ]);
  for (const r of [...off, FROZEN.rosters.find((x) => x.killteamid === 'NOPE')!]) {
    for (const open of [(l: Record<string, any>) => l.preload.rosterPage('initRoster', r.rosterid), (l: Record<string, any>) => l.preload.rosterPage('initRosterGallery', r.rosterid), (l: Record<string, any>) => l.preload.printPage('cards'), (l: Record<string, any>) => l.preload.printPage('plain')]) {
      const p = at(b, `?rid=${r.rosterid}`);
      assert.equal(open(p.local), false, r.rostername);
      assert.deepEqual(p.went, [`rosters.html?kept=${r.rosterid}`]);
      assert.ok(!('myRoster' in p.local.preloaded));
    }
  }
  // Any other roster opens as before, and an id that is not there goes to the plain list
  const kasrkin = at(b, `?rid=${others[0].rosterid}`);
  assert.equal(kasrkin.local.preload.rosterPage('initRoster', others[0].rosterid), true);
  assert.deepEqual([kasrkin.went, 'myRoster' in kasrkin.local.preloaded], [[], true]);
  const none = at(b, '?rid=nothere1');
  assert.equal(none.local.preload.rosterPage('initRoster', 'nothere1'), false);
  assert.deepEqual(none.went, ['rosters.html']);
  assert.deepEqual(b.written, []);
  assert.equal(b.store.get(STORE), TEXT);
});

test('set aside: the list says which roster was sent back and why, in the words of rosters.html', () => {
  const b = browser(TEXT);
  const note = (rid: string) => {
    const { local } = at(b, `?kept=${rid}`);
    const scope: Record<string, unknown> = {};
    local.installAngular({ config: () => undefined, run: (inject: unknown[]) => (inject.at(-1) as (s: object) => void)(scope) });
    return plain(scope.kept);
  };
  assert.deepEqual(off.map((r) => note(r.rosterid)), [
    { rosterid: 'Af6SbdyV', killteamname: 'Assassin Execution Force' }, { rosterid: 'Q0vOf8NW', killteamname: 'Space Hulk Veterans' }, { rosterid: '02Xp6xIP', killteamname: 'Warpdivers' },
  ]);
  assert.deepEqual(note('UUwjS8Tx'), { rosterid: 'UUwjS8Tx', killteamname: '' });
  for (const rid of [others[0].rosterid, 'nothere1', '', '<b>']) assert.equal(note(rid), null, rid);
  const html = read('rosters.html').replace(/\s+/g, ' ');
  assert.ok(html.includes('<div ng-if="kept"><p class="offline-box m-2" ng-repeat="r in myRosters | filter: { rosterid: kept.rosterid }: true"> <strong ng-bind="r.rostername"></strong> is kept, but it cannot be opened: '
    + '<span ng-if="kept.killteamname">its home-made kill team, <span ng-bind="kept.killteamname"></span>, has been taken off KTDash for now.</span> '
    + '<span ng-if="!kept.killteamname">its kill team is not on KTDash.</span> It stays in this list and in every backup file, and you can still delete it. </p></div>'));
  assert.deepEqual(b.written, []);
});

test('set aside: the Dashboard is given the 52 other rosters as before, and none without a kill team', async () => {
  const b = browser(TEXT);
  const now = (await call(at(b, '').page, 'GET', 'roster.php?loadrosterdetail=1&uid=local')).body as StoredRoster[];
  const was = (await call(at(browser(TEXT), '', 'before').page, 'GET', 'roster.php?loadrosterdetail=1&uid=local')).body as StoredRoster[];
  assert.deepEqual([now.length, was.length], [52, 55]);
  assert.deepEqual(now, was.slice(0, 52));
  // The Opponent tab asks for one roster by the id it remembers (ktdash21.dashboardopponentrosterid)
  const opponent = (rid: string) => call(at(b, '').page, 'GET', `roster.php?rid=${rid}&loadrosterdetail=1`);
  for (const r of [...off, FROZEN.rosters.find((x) => x.killteamid === 'NOPE')!]) assert.deepEqual([(await opponent(r.rosterid)).status, (await opponent(r.rosterid)).why], [404, 'Roster not found'], r.rostername);
  assert.equal((await opponent(others[0].rosterid)).status, 200);
  // Each of the 52 as the roster page, the print pages and Spec Ops get it: the same answer before and after
  const [p, q] = [at(b, '').local, at(browser(TEXT), '', 'before').local];
  for (const r of others) assert.deepEqual(plain(p.getRoster(r.rosterid, true, true)), plain(q.getRoster(r.rosterid, true, true)), r.rostername);
  assert.deepEqual(b.written, []);
  assert.equal(b.store.get(STORE), TEXT);
});

test('set aside: a backup made before restores after with all 56 rosters, and a kept roster can be saved as a file, copied and deleted', async () => {
  const backup = plain(await visit(browser(TEXT), [], 'before').KTLocal.exportData(null));
  const b = browser();
  assert.deepEqual(plain(await visit(b).KTLocal.importData(backup, true)), { added: 56, missingKillteams: 4 });
  const same = (x: object[], y: object[]) => assert.deepEqual([...x].map((o) => JSON.stringify(o)).sort(), [...y].map((o) => JSON.stringify(o)).sort());
  const maxW0 = (o: Record<string, unknown>) => (o.maxW === 0 ? Object.fromEntries(Object.entries(o).filter(([k]) => k !== 'maxW')) : o);
  same(stored(b).rosters, FROZEN.rosters);
  same(stored(b).operatives, FROZEN.operatives.map(maxW0));
  same(stored(b).tacops, FROZEN.tacops);
  // A backup made after holds them too
  const after = plain(await visit(browser(TEXT)).KTLocal.exportData(null));
  assert.deepEqual([after.rosters, after.operatives, after.tacops], [FROZEN.rosters, FROZEN.operatives, FROZEN.tacops]);
  // One roster as a file, a copy, and Delete Roster
  const c = browser(TEXT);
  const page = visit(c);
  const [aef] = off;
  const file = plain(await page.KTLocal.exportData([aef.rosterid]));
  assert.deepEqual([file.rosters.length, file.operatives.length], [1, FROZEN.operatives.filter((o) => o.rosterid === aef.rosterid).length]);
  const copy = (await call(page, 'POST', `roster.php?rid=${aef.rosterid}&clone=1`)).body as StoredRoster;
  assert.deepEqual([copy.rostername, copy.factionid, copy.killteamid], [`Copy of ${aef.rostername}`, 'HBR', 'AEF']);
  assert.equal((await call(page, 'DELETE', `roster.php?rid=${copy.rosterid}`)).status, 200);
  assert.equal((await call(page, 'DELETE', `roster.php?rid=${aef.rosterid}`)).status, 200);
  const left = stored(c);
  assert.deepEqual([left.rosters.length, left.operatives.some((o) => o.rosterid === aef.rosterid), left.tacops.some((t) => t.rosterid === aef.rosterid)], [55, false, false]);
  same(left.operatives, FROZEN.operatives.filter((o) => o.rosterid !== aef.rosterid));
});

test('set aside: with the data of before, the pages of today open the three rosters as they always did', () => {
  // A phone that has the new scripts and still the old data file
  const b = browser(TEXT);
  for (const r of off) {
    const p = at(b, `?rid=${r.rosterid}`, 'before');
    assert.equal(p.local.preload.rosterPage('initRoster', r.rosterid), true);
    assert.deepEqual(p.went, []);
    assert.equal(p.local.preloaded.myRoster.killteamname, NAMES[key(r) as keyof typeof NAMES]);
  }
  assert.equal(storeLines(stored(b)), storeLines(FROZEN));
  assert.deepEqual(b.written, []);
});

test('set aside: a typed address of the faction or of one of the three finds nothing and leads to the Factions page, and New Roster refuses them', async () => {
  const b = browser(TEXT);
  const { page, local, went } = at(b, '?fa=HBR&kt=AEF');
  assert.deepEqual(plain(local.factions()).map((f: { factionid: string }) => f.factionid), ['IMP', 'ORK', 'AEL', 'TAU', 'CHAOS', 'TYR', 'NEC', 'VOT', 'SPEC']);
  assert.equal((await call(page, 'GET', 'faction.php?factionid=HBR')).status, 404);
  for (const id of OFF) {
    const [fa, kt] = id.split('/');
    assert.equal(local.getKillteam(fa, kt), null);
    assert.equal((await call(page, 'GET', `killteam.php?fa=${fa}&kt=${kt}`)).status, 404);
    assert.equal(local.preload.killteam(fa, kt), false);
    assert.equal(local.killteamPortraitUrl(fa, kt), 'img/noimg.jpg');
    assert.deepEqual(plain(local.picturesOf(fa, kt)), []);
    assert.equal((await call(page, 'POST', 'roster.php?pushdown=1', { userid: 'local', factionid: fa, killteamid: kt, rostername: 'New', CP: 3, VP: 2 })).why, 'Faction or Killteam not found');
    assert.equal(page.KTFill.starter(fa, kt), null);
  }
  assert.equal(local.factionPortraitUrl('HBR'), 'img/noimg.jpg');
  assert.deepEqual([went, b.written], [[], []]);
  // The two pages send an id they do not know to the Factions page
  const script = (file: string) => read(file).replace(/\s+/g, ' ');
  assert.ok(script('faction.html').includes("if (!KTLocal.factions().some(function (f) { return f.factionid === GetQS('fa'); })) { location.replace('compendium.html'); }"));
  assert.ok(script('killteam.html').includes("if (!KTLocal.preload.killteam(GetQS('fa'), GetQS('kt'))) { location.replace('compendium.html'); }"));
});
