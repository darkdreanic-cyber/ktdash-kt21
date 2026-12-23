// js/kt21-pages.js decides, for each old Kill Team 2021 page, whether a visitor stays on it or is handed to the new
// page in the app. A mistake there strands people or sends them in circles, so every address it can meet is tried here.
// (Nothing here may import src/site.ts: it needs import.meta.env, which node --test does not have.)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { parseHash } from '../src/store/route.ts';

const read = (p: string) => readFileSync(new URL(`../../${p}`, import.meta.url), 'utf8');

const KEY = 'ktdash.kt21-pages';
const SOURCE = read('js/kt21-pages.js');
const OLD_PAGES = ['rules.html', 'compendium.html', 'faction.html', 'killteam.html', 'settings.html'];

type Shipped = Record<'rules' | 'factions', boolean>;
interface Pages {
  KEY: string;
  shipped: Shipped;
  choice(): 'old' | 'new';
  choose(which: string): void;
  isNew(page: string | undefined): boolean;
  pageOf(pathname: string): string | undefined;
  appAddress(pathname: string, search: string, hash: string): string;
}
type Storage = 'works' | 'blocked' | 'refuses'; // blocked: reading window.localStorage throws; refuses: its methods do

/** The script with other values in `shipped`, as a later package will commit it. */
function withShipped(shipped?: Shipped): string {
  if (!shipped) return SOURCE;
  const text = SOURCE.replace(/shipped = \{[^}]*\}/, `shipped = ${JSON.stringify(shipped)}`);
  assert.notEqual(text, SOURCE, 'shipped found in js/kt21-pages.js');
  return text;
}

/** Opens an address the way a browser would: runs the script and writes down everything it does. */
function open(address: string, { shipped, stored, storage = 'works' }: { shipped?: Shipped; stored?: string; storage?: Storage } = {}) {
  const at = new URL(address, 'https://example.test/');
  const replaced: string[] = [];
  const rewritten: string[] = [];
  const kept = new Map<string, string>(stored === undefined ? [] : [[KEY, stored]]);
  const refuse = () => { throw new Error('storage is blocked'); };
  const page: Record<string, unknown> = {
    location: {
      protocol: at.protocol, pathname: at.pathname, search: at.search, hash: at.hash, href: at.href,
      replace: (to: string) => { replaced.push(new URL(to, at).href); },
    },
    history: {
      state: null,
      replaceState: (_state: unknown, _title: string, to: string) => { rewritten.push(new URL(to, at).href); },
    },
  };
  Object.defineProperty(page, 'localStorage', {
    get: storage === 'blocked' ? refuse : () => (storage === 'refuses' ? { getItem: refuse, setItem: refuse } : {
      getItem: (k: string) => kept.get(k) ?? null,
      setItem: (k: string, v: string) => { kept.set(k, v); },
    }),
  });
  page.window = page;
  vm.createContext(page);
  vm.runInContext(withShipped(shipped), page);
  return { pages: page.KT21Pages as Pages, replaced, rewritten, kept };
}

const ALL_NEW: Shipped = { rules: true, factions: true };
const site = (path: string) => `https://example.test/${path}`;

// The real ids: every faction and kill team of data/kt21.js, every rule and section of js/rules.js
interface Data { factions: { factionid: string }[]; killteams: { factionid: string; killteamid: string }[] }
const dataPage: { KT21DATA?: Data } & Record<string, unknown> = {};
dataPage.window = dataPage;
vm.createContext(dataPage);
vm.runInContext(read('data/kt21.js'), dataPage);
const { factions, killteams } = dataPage.KT21DATA!;
const teams = killteams.map((k) => ({ fa: k.factionid, kt: k.killteamid }));

function ruleKeys(): string[] {
  const list = /\n\tvar SECTIONS = (\[[\s\S]*?\n\t\]);/.exec(read('js/rules.js'));
  assert.ok(list, 'SECTIONS found in js/rules.js');
  const sections = vm.runInNewContext(`(${list[1]})`) as { id: string; items: { key: string }[] }[];
  return sections.flatMap((s) => [s.id, ...s.items.map((i) => i.key)]);
}

test('kt21 pages: nothing is turned on yet', () => {
  assert.match(SOURCE, /shipped = \{ rules: false, factions: false \}/);
  assert.deepEqual({ ...open('index.html').pages.shipped }, { rules: false, factions: false });
  assert.equal(open('index.html').pages.KEY, KEY);
});

test('kt21 pages: as committed, no old page sends anyone anywhere, changes its address or stores anything', () => {
  for (const page of OLD_PAGES) {
    for (const rest of ['', '#cover', '?fa=IMP', '?fa=IMP&kt=KAS']) {
      for (const stored of [undefined, 'old', 'new']) {
        for (const storage of ['works', 'blocked', 'refuses'] as const) {
          const { replaced, rewritten, kept } = open(page + rest, { stored, storage });
          assert.deepEqual([replaced, rewritten], [[], []], page + rest);
          assert.equal(kept.get(KEY), stored);
        }
      }
    }
  }
});

test('kt21 pages: each old page loads the script first, before anything that takes time', () => {
  for (const page of OLD_PAGES) {
    const scripts = [...read(page).matchAll(/<script[^>]*>/g)].map((m) => m[0]);
    assert.equal(scripts[0], '<script src="js/kt21-pages.js">', page);
    assert.equal(scripts.filter((s) => s.includes('kt21-pages')).length, 1, page);
    assert.ok(read(page).indexOf(scripts[0]) < read(page).indexOf('</head>'), page);
  }
});

test('kt21 pages: the script is kept for offline use', () => {
  const list = /var CORE = (\[[\s\S]*?\]);/.exec(read('sw.js'));
  assert.ok(list, 'CORE found in sw.js');
  assert.equal((JSON.parse(list[1]) as string[]).filter((f) => f === 'js/kt21-pages.js').length, 1);
});

test('kt21 pages: a page is new only when shipped, not chosen old, and not opened from disk', () => {
  for (const rules of [true, false]) {
    for (const factionsOn of [true, false]) {
      for (const stored of [undefined, 'old', 'new', 'OLD', '']) {
        for (const storage of ['works', 'blocked', 'refuses'] as const) {
          for (const from of ['https://example.test/index.html', 'http://127.0.0.1:8348/index.html', 'file:///C:/ktdash/index.html']) {
            const { pages } = open(from, { shipped: { rules, factions: factionsOn }, stored, storage });
            const old = storage === 'works' && stored === 'old';
            const may = !old && !from.startsWith('file:');
            const note = JSON.stringify({ rules, factionsOn, stored, storage, from });
            assert.equal(pages.choice(), old ? 'old' : 'new', note);
            assert.equal(pages.isNew('rules'), rules && may, note);
            assert.equal(pages.isNew('factions'), factionsOn && may, note);
            for (const other of [undefined, 'settings', 'rosters', 'constructor']) assert.equal(pages.isNew(other), false, note);
          }
        }
      }
    }
  }
});

test('kt21 pages: choosing stores old or new and nothing else, and blocked storage does not throw', () => {
  const { pages, kept } = open('index.html', { shipped: ALL_NEW });
  pages.choose('old');
  assert.deepEqual([...kept], [[KEY, 'old']]);
  assert.equal(pages.isNew('rules'), false);
  pages.choose('new');
  assert.deepEqual([...kept], [[KEY, 'new']]);
  assert.equal(pages.isNew('rules'), true);
  pages.choose('something');
  assert.deepEqual([...kept], [[KEY, 'new']]);
  for (const storage of ['blocked', 'refuses'] as const) {
    const blocked = open('index.html', { shipped: ALL_NEW, storage }).pages;
    assert.doesNotThrow(() => blocked.choose('old'));
    assert.equal(blocked.choice(), 'new');
  }
});

test('kt21 pages: which old addresses belong to which page', () => {
  const { pageOf } = open('index.html').pages;
  for (const dir of ['/', '/ktdash/', '/C:/Kill Team/', '']) {
    for (const end of ['', '.html']) {
      assert.equal(pageOf(`${dir}rules${end}`), 'rules');
      for (const p of ['compendium', 'faction', 'killteam']) assert.equal(pageOf(`${dir}${p}${end}`), 'factions');
      for (const p of ['settings', 'index', 'rosters', 'roster', 'dashboard', 'maps', 'about', 'myrules', 'factions', 'killteams', 'constructor']) {
        assert.equal(pageOf(`${dir}${p}${end}`), undefined, dir + p + end);
      }
    }
  }
  for (const p of ['/', '', '/app/', '/app/index.html', '/rules.html/', '/rules/index.html', '/rules.htmlx', '/js/rules.js']) {
    assert.equal(pageOf(p), undefined, p);
  }
});

test('kt21 pages: every rule, faction and kill team has its own address in the app, which the app reads back', () => {
  const { appAddress } = open('index.html').pages;
  const seen = new Set<string>();
  const check = (address: string, expected: string, route: object) => {
    assert.equal(address, `app/index.html#${expected}`);
    assert.ok(!seen.has(address), `${address} is used twice`);
    seen.add(address);
    const { edition, page, id } = parseHash(address.slice(address.indexOf('#')))!;
    assert.deepEqual({ edition, page, id }, { edition: 'kt21', id: undefined, ...route });
  };

  const keys = ruleKeys();
  assert.equal(new Set(keys).size, 181);
  for (const key of keys) check(appAddress('/rules.html', '', `#${key}`), `kt21/rules/${key}`, { page: 'rules', id: key });
  check(appAddress('/rules.html', '', ''), 'kt21/rules', { page: 'rules' });

  assert.equal(factions.length, 10);
  for (const { factionid: fa } of factions) check(appAddress('/faction.html', `?fa=${fa}`, ''), `kt21/faction/${fa}`, { page: 'faction', id: fa });
  check(appAddress('/compendium.html', '', ''), 'kt21/factions', { page: 'factions' });

  assert.equal(teams.length, 55);
  for (const { fa, kt } of teams) {
    check(appAddress('/killteam.html', `?fa=${fa}&kt=${kt}`, ''), `kt21/team/${fa}-${kt}`, { page: 'team', id: `${fa}-${kt}` });
    // The id must split back into the same two at its first "-", which is how the way back will read it
    assert.ok(!`${fa}${kt}`.includes('-'), `${fa} ${kt}`);
  }
  assert.ok(teams.some((t) => t.fa === 'TAU' && t.kt === 'HC') && teams.some((t) => t.fa === 'IMP' && t.kt === 'HC'));
  assert.notEqual(appAddress('/killteam.html', '?fa=TAU&kt=HC', ''), appAddress('/killteam.html', '?fa=IMP&kt=HC', ''));
});

test('kt21 pages: incomplete, encoded and malformed addresses still lead to a page', () => {
  const { appAddress } = open('index.html').pages;
  const cases: [path: string, search: string, hash: string, expected: string][] = [
    ['/rules', '', '#cover', 'kt21/rules/cover'],
    ['/rules.html', '?x=1', '#', 'kt21/rules'],
    ['/rules.html', '', '#a%20b%2Fc', 'kt21/rules/a%20b%2Fc'],
    ['/rules.html', '', '#%E0%A4%A', 'kt21/rules'],
    ['/rules.html', '', '#\ud800', 'kt21/rules'],
    ['/compendium', '?fa=IMP', '', 'kt21/factions'],
    ['/faction.html', '', '', 'kt21/factions'],
    ['/faction.html', '?fa=', '', 'kt21/factions'],
    ['/faction.html', '?fa', '', 'kt21/factions'],
    ['/faction.html', '?fa=%', '', 'kt21/factions'],
    ['/faction.html', '?alfa=IMP', '', 'kt21/factions'],
    ['/faction.html', '?old=1&fa=IMP', '#x', 'kt21/faction/IMP'],
    ['/killteam.html', '?kt=KAS&fa=IMP', '', 'kt21/team/IMP-KAS'],
    ['/killteam.html', '?fa=IMP', '', 'kt21/faction/IMP'],
    ['/killteam.html', '?fa=IMP&kt=', '', 'kt21/faction/IMP'],
    ['/killteam.html', '?fa=IMP&kt=%E0', '', 'kt21/faction/IMP'],
    ['/killteam.html', '?kt=KAS', '', 'kt21/factions'],
    ['/killteam.html', '', '', 'kt21/factions'],
    ['/killteam.html', '?fa=I%2FM&kt=K%23S', '', 'kt21/team/I%2FM-K%23S'],
    ['/killteam.html', '?fa=a+b&kt=c%2Bd', '', 'kt21/team/a%20b-c%2Bd'], // as GetQS in js/utils.js reads them
    ['/killteam.html', '?&&=&fa=IMP&fa=TAU&kt=HC', '', 'kt21/team/IMP-HC'],
  ];
  for (const [path, search, hash, expected] of cases) {
    assert.equal(appAddress(path, search, hash), `app/index.html#${expected}`, path + search + hash);
  }
});

test('kt21 pages: a shipped page hands over once, from any folder, and the other page stays', () => {
  const to = (address: string, shipped = ALL_NEW, stored?: string) => open(address, { shipped, stored });
  assert.deepEqual(to('rules.html#cover').replaced, [site('app/index.html#kt21/rules/cover')]);
  assert.deepEqual(to('rules#cover').replaced, [site('app/index.html#kt21/rules/cover')]);
  assert.deepEqual(to('ktdash/killteam.html?fa=IMP&kt=KAS').replaced, [site('ktdash/app/index.html#kt21/team/IMP-KAS')]);
  assert.deepEqual(to('faction.html?fa=IMP').replaced, [site('app/index.html#kt21/faction/IMP')]);
  assert.deepEqual(to('compendium.html').replaced, [site('app/index.html#kt21/factions')]);
  assert.deepEqual(to('compendium.html', { rules: true, factions: false }).replaced, []);
  assert.deepEqual(to('rules.html', { rules: false, factions: true }).replaced, []);
  assert.deepEqual(to('rules.html', ALL_NEW, 'new').replaced.length, 1);
  assert.deepEqual(to('file:///C:/ktdash/rules.html').replaced, []);
  for (const page of ['rules.html#cover', 'compendium.html', 'faction.html?fa=IMP', 'killteam.html?fa=IMP&kt=KAS']) {
    assert.deepEqual(to(page).rewritten, []);
    const stays = to(page, ALL_NEW, 'old');
    assert.deepEqual([stays.replaced, stays.rewritten], [[], []], page);
  }
  // The app loads the same script: it must do nothing there, nor on any other page
  for (const page of ['app/index.html#kt21/rules/cover', 'app/', 'settings.html', 'index.html', 'rosters.html?old=1', 'settings.html?old=1']) {
    const { replaced, rewritten } = to(page);
    assert.deepEqual([replaced, rewritten], [[], []], page);
  }
});

test('kt21 pages: ?old=1 never hands over, so blocked storage cannot send anyone in circles', () => {
  const addresses = ['rules.html?old=1#cover', 'compendium.html?old=1', 'faction.html?fa=IMP&old=1', 'killteam.html?old=1&fa=IMP&kt=KAS'];
  for (const address of addresses) {
    for (const shipped of [undefined, ALL_NEW]) {
      for (const stored of [undefined, 'old', 'new']) {
        for (const storage of ['works', 'blocked', 'refuses'] as const) {
          assert.deepEqual(open(address, { shipped, stored, storage }).replaced, [], address);
        }
      }
    }
    // Still a new page for this visitor: the address keeps old=1, or a reload would leave the old page
    assert.deepEqual(open(address, { shipped: ALL_NEW, storage: 'blocked' }).rewritten, [], address);
  }
  // Without old=1 a shipped page hands over exactly once, storage or no storage
  for (const storage of ['blocked', 'refuses'] as const) {
    assert.deepEqual(open('rules.html', { shipped: ALL_NEW, storage }).replaced, [site('app/index.html#kt21/rules')]);
  }
});

test('kt21 pages: once the old page is the right one, old=1 and only old=1 leaves the address', () => {
  const cases: [from: string, to: string][] = [
    ['killteam.html?fa=IMP&kt=KAS&old=1', 'killteam.html?fa=IMP&kt=KAS'],
    ['killteam.html?old=1&fa=IMP&kt=KAS#x', 'killteam.html?fa=IMP&kt=KAS#x'],
    ['killteam.html?fa=a%20b&old=1&kt=c%2Bd', 'killteam.html?fa=a%20b&kt=c%2Bd'],
    ['rules.html?old=1#cover', 'rules.html#cover'],
    ['ktdash/rules?old=1', 'ktdash/rules'],
    ['compendium.html?old=1&old=1', 'compendium.html'],
    ['/faction.html?fa=IMP&old=1', 'faction.html?fa=IMP'],
  ];
  for (const [from, to] of cases) {
    assert.deepEqual(open(from).rewritten, [site(to)], from);
    assert.deepEqual(open(from, { shipped: ALL_NEW, stored: 'old' }).rewritten, [site(to)], from);
  }
  for (const from of ['rules.html?old=0', 'rules.html?old', 'rules.html?old=11', 'rules.html?bold=1', 'rules.html#old=1']) {
    assert.deepEqual(open(from).rewritten, [], from);
    assert.equal(open(from, { shipped: ALL_NEW }).replaced.length, 1, from);
  }
});
