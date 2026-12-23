// js/kt21-pages.js decides, for each old Kill Team 2021 page, whether a visitor stays on it or is handed to the new
// page in the app. A mistake there strands people or sends them in circles, so every address it can meet is tried here.
// (Nothing here may import src/site.ts: it needs import.meta.env, which node --test does not have.)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import vm from 'node:vm';
import type { Plugin } from 'vite';
import { findRule } from '../src/rulesets/book.ts';
import { addressOf, isHere, oldPage, switchOf } from '../src/rulesets/kt21/oldPages.ts';
import { KT21_RULES } from '../src/rulesets/kt21/rules.ts';
import type { RuleBook } from '../src/rulesets/types.ts';
import { PAGES, inEdition, parseHash, routeHref, type Page, type Route } from '../src/store/route.ts';
import viteConfig from '../vite.config.ts';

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

type Listener = (event: unknown) => void;
type Listeners = Map<string, Listener[]>;

function listen(listeners: Listeners) {
  return (type: string, listener: Listener) => { listeners.set(type, [...listeners.get(type) ?? [], listener]); };
}

// A page just large enough for the setting and the line on an old page: it has no HTML parser, so innerHTML is a failure.
interface FakeNode {
  tag: string; text: string; className: string; hidden: boolean; textContent: string; innerHTML: string;
  children: FakeNode[]; parentNode: FakeNode | null;
  readonly nextSibling: FakeNode | null;
  readonly classList: { toggle(name: string, on: boolean): void };
  setAttribute(name: string, value: string): void;
  getAttribute(name: string): string | null;
  appendChild(child: FakeNode): FakeNode;
  insertBefore(child: FakeNode, before: FakeNode | null): FakeNode;
  closest(selector: string): FakeNode | null;
}

/** The selectors the script uses: [attribute] and tag.class. */
function matches(node: FakeNode, selector: string): boolean {
  const attribute = /^\[([\w-]+)\]$/.exec(selector);
  if (attribute) return node.getAttribute(attribute[1]) !== null;
  const [tag, name] = selector.split('.');
  return node.tag === tag && node.className.split(' ').includes(name);
}

function fakeNode(tag: string, attributes: Record<string, string> = {}, children: FakeNode[] = []): FakeNode {
  const attrs = new Map(Object.entries(attributes));
  const node: FakeNode = {
    tag, text: '', className: attrs.get('class') ?? '', hidden: attrs.has('hidden'), children: [], parentNode: null,
    get textContent() { return node.text + node.children.map((c) => c.textContent).join(''); },
    set textContent(text: string) { node.text = text; node.children = []; },
    set innerHTML(_: string) { throw new Error('the script must not write HTML'); },
    get nextSibling() { return node.parentNode?.children[node.parentNode.children.indexOf(node) + 1] ?? null; },
    get classList() {
      return {
        toggle(name: string, on: boolean) {
          const names = node.className.split(' ').filter((n) => n && n !== name);
          node.className = (on ? [...names, name] : names).join(' ');
        },
      };
    },
    setAttribute: (name, value) => { attrs.set(name, value); },
    getAttribute: (name) => attrs.get(name) ?? null,
    appendChild: (child) => node.insertBefore(child, null),
    insertBefore(child, before) {
      child.parentNode = node;
      node.children.splice(before ? node.children.indexOf(before) : node.children.length, 0, child);
      return child;
    },
    closest: (selector) => (matches(node, selector) ? node : node.parentNode?.closest(selector) ?? null),
  };
  for (const child of children) node.appendChild(child);
  return node;
}

/** A page with its title and some content; `setting` adds the block of settings.html. The test fires the events itself. */
function madePage({ setting = false } = {}) {
  const title = fakeNode('h1', { class: 'orange cinzel' });
  const newButton = fakeNode('button', { class: 'btn h3', 'data-kt21-pages': 'new' }, [fakeNode('i')]);
  const oldButton = fakeNode('button', { class: 'btn h3', 'data-kt21-pages': 'old' }, [fakeNode('i')]);
  const block = fakeNode('div', { id: 'kt21Pages', hidden: '' }, [newButton, oldButton]);
  const content = fakeNode('div', {}, setting ? [block] : []);
  const body = fakeNode('body', {}, [title, content]);
  const all = (node: FakeNode): FakeNode[] => [node, ...node.children.flatMap(all)];
  const listeners: Listeners = new Map();
  const windowListeners: Listeners = new Map();
  const fire = (type: string, target?: FakeNode, keys: { ctrlKey?: boolean; metaKey?: boolean; shiftKey?: boolean } = {}) => {
    const event = { type, target, ctrlKey: false, metaKey: false, shiftKey: false, ...keys, defaultPrevented: false, preventDefault() { event.defaultPrevented = true; } };
    for (const listener of (type === 'pageshow' ? windowListeners : listeners).get(type) ?? []) listener(event);
    return event;
  };
  return {
    title, content, body, block, newButton, oldButton, listeners, windowListeners, fire,
    /** The lines the script added straight into the body. */
    lines: () => body.children.filter((c) => c !== title && c !== content),
    links: () => all(body).filter((n) => n.tag === 'a'),
    document: {
      addEventListener: listen(listeners),
      getElementById: (id: string) => all(body).find((n) => n.getAttribute('id') === id) ?? null,
      querySelector: (selector: string) => all(body).find((n) => matches(n, selector)) ?? null,
      querySelectorAll: (selector: string) => all(body).filter((n) => matches(n, selector)),
      createElement: (tag: string) => fakeNode(tag),
      createTextNode: (text: string) => { const node = fakeNode('#text'); node.text = text; return node; },
    },
  };
}
type MadePage = ReturnType<typeof madePage>;

/** Opens an address the way a browser would: runs the script and writes down everything it does. */
function open(address: string, { shipped, stored, storage = 'works', made }: { shipped?: Shipped; stored?: string; storage?: Storage; made?: MadePage } = {}) {
  const at = new URL(address, 'https://example.test/');
  const replaced: string[] = [];
  const rewritten: string[] = [];
  const kept = new Map<string, string>(stored === undefined ? [] : [[KEY, stored]]);
  const refuse = () => { throw new Error('storage is blocked'); };
  const location = {
    protocol: at.protocol, pathname: at.pathname, search: at.search, hash: at.hash, href: at.href,
    replace: (to: string) => { replaced.push(new URL(to, at).href); },
  };
  const page: Record<string, unknown> = {
    location,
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
  if (made) Object.assign(page, { document: made.document, addEventListener: listen(made.windowListeners) });
  vm.createContext(page);
  vm.runInContext(withShipped(shipped), page);
  return { pages: page.KT21Pages as Pages, location, replaced, rewritten, kept };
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

// The app's half: where the app's own links to Kill Team 2021 lead (src/rulesets/kt21/oldPages.ts)

const hosted = (shipped?: Shipped, stored?: string, storage?: Storage) => {
  const { isNew } = open('app/index.html', { shipped, stored, storage }).pages;
  return { hosted: true, root: '../', isNew };
};
const kt21 = (page: Page, id?: string): Route => ({ edition: 'kt21', page, id });
const STATES: Shipped[] = [
  { rules: false, factions: false }, { rules: true, factions: false }, { rules: false, factions: true }, ALL_NEW,
];

test('kt21 pages in the app: as committed, every pill and menu entry leads where it led before the switch', () => {
  // Written down by hand from App.tsx as it was before the switch: change a line only when a page moves on purpose
  const pill: [from: string, to: string][] = [
    ['', '../index.html'], // also from the maps, which show home there
    ['factions', '../compendium.html'],
    ['faction/IMP', '../compendium.html'],
    ['team/IMP-KAS', '../compendium.html'],
    ['team/IMP-KAS/my-pack', '../compendium.html'],
    ['rosters', '../rosters.html'],
    ['roster/abc', '../rosters.html'],
    ['dashboard', '../dashboard.html'],
    ['dashboard/abc', '../dashboard.html'],
    ['rules', '../rules.html'],
    ['rules/cover', '../rules.html'],
    ['settings', '../settings.html'],
    ['settings/data', '../settings.html'],
    ['dice', '#kt21/dice'],
    ['paint', '#kt21/paint'],
    ['paint/orks.goffs', '#kt21/paint/orks.goffs'],
    ['paint/saved', '#kt21/paint/saved'],
    ['scheme/abc', '#kt21/scheme/abc'],
    ['scheme/abc/guide', '#kt21/scheme/abc/guide'],
  ];
  for (const from of ['kt18', 'kt24']) {
    for (const [address, to] of pill) {
      assert.equal(addressOf(inEdition(parseHash(`#${from}/${address}`)!, 'kt21'), hosted()), to, `${from}/${address}`);
    }
  }

  const menu: Partial<Record<Page, string>> = {
    factions: '../compendium.html', dashboard: '../dashboard.html', rosters: '../rosters.html', paint: '#kt21/paint',
    maps: '../maps.html#kt21', rules: '../rules.html', dice: '#kt21/dice', settings: '../settings.html',
  };
  for (const [page, to] of Object.entries(menu)) assert.equal(addressOf(kt21(page as Page), hosted()), to, page);
  assert.equal(addressOf(kt21('dashboard', 'abc'), hosted()), '../dashboard.html', 'the old dashboard takes no game id');

  for (const edition of ['kt18', 'kt24'] as const) {
    for (const page of Object.keys(menu) as Page[]) {
      assert.equal(addressOf({ edition, page }, hosted()), page === 'maps' ? `../maps.html#${edition}` : `#${edition}/${page}`);
    }
    assert.equal(addressOf({ edition, page: 'dashboard', id: 'abc' }, hosted()), `#${edition}/dashboard/abc`);
  }
});

test('kt21 pages in the app: which pages are shown there, for every state of the switch', () => {
  const own: Page[] = ['dice', 'paint', 'scheme'];
  const group: Partial<Record<Page, 'rules' | 'factions'>> = { rules: 'rules', factions: 'factions', faction: 'factions', team: 'factions' };
  for (const page of PAGES) {
    assert.equal(switchOf(page), group[page], page);
    for (const shipped of STATES) {
      for (const stored of [undefined, 'old', 'new']) {
        const { isNew } = hosted(shipped, stored);
        const moved = group[page] !== undefined && shipped[group[page]] && stored !== 'old';
        const note = `${page} ${JSON.stringify(shipped)} ${stored}`;
        assert.equal(isHere(kt21(page), true, isNew), own.includes(page) || moved, note);
        assert.equal(isHere(kt21(page), false, isNew), true, note);
        for (const edition of ['kt18', 'kt24'] as const) {
          assert.equal(isHere({ edition, page }, true, isNew), page !== 'maps', note);
          assert.equal(isHere({ edition, page }, false, isNew), true, note);
        }
      }
    }
  }
  // Not on the published site: every address stays in the app, whatever is shipped
  for (const page of PAGES) {
    const route = kt21(page, 'IMP-KAS');
    assert.equal(addressOf(route, { hosted: false, root: './', isNew: () => false }), routeHref(route));
  }
});

test('kt21 pages in the app: every rule, faction and kill team has the same address in both directions', () => {
  const { appAddress } = open('index.html').pages;
  const check = (route: Route, old: string) => {
    assert.equal(oldPage(route), old);
    const at = new URL(old, 'https://example.test/');
    const app = appAddress(at.pathname, at.search, at.hash);
    assert.equal(app, `app/index.html${routeHref(route)}`);
    assert.equal(oldPage(parseHash(app.slice(app.indexOf('#')))!), old);
    assert.equal(addressOf(route, hosted()), `../${old}`);
    assert.equal(addressOf(route, hosted(ALL_NEW)), routeHref(route));
    assert.equal(addressOf(route, hosted(ALL_NEW, 'old')), `../${old}`);
  };
  const keys = ruleKeys();
  assert.deepEqual([keys.length, factions.length, teams.length], [181, 10, 55]);
  for (const key of keys) check(kt21('rules', key), `rules.html#${key}`);
  for (const { factionid: fa } of factions) check(kt21('faction', fa), `faction.html?fa=${fa}`);
  for (const { fa, kt } of teams) check(kt21('team', `${fa}-${kt}`), `killteam.html?fa=${fa}&kt=${kt}`);
  check(kt21('rules'), 'rules.html');
  check(kt21('factions'), 'compendium.html');
  // Ids are held decoded, and are encoded again
  check(kt21('rules', 'a b/c'), 'rules.html#a%20b%2Fc');
  check(kt21('team', 'I/M-K#S'), 'killteam.html?fa=I%2FM&kt=K%23S');
});

test('kt21 pages in the app: the old address of the other pages, and of incomplete ones', () => {
  const cases: [Route, string][] = [
    [kt21('home'), 'index.html'],
    [kt21('rosters'), 'rosters.html'],
    [kt21('roster', 'abc'), 'rosters.html'],
    [kt21('dashboard'), 'dashboard.html'],
    [kt21('dashboard', 'abc'), 'dashboard.html'],
    [kt21('settings'), 'settings.html'],
    [kt21('settings', 'data'), 'settings.html'],
    [kt21('faction'), 'compendium.html'],
    [kt21('team'), 'compendium.html'],
    [kt21('team', 'IMP'), 'compendium.html'],
    [kt21('team', '-KAS'), 'compendium.html'],
    [kt21('team', 'IMP-'), 'compendium.html'],
    [kt21('team', 'IMP-KAS-2'), 'killteam.html?fa=IMP&kt=KAS-2'],
    [{ ...kt21('team', 'IMP-KAS'), packId: 'my-pack' }, 'killteam.html?fa=IMP&kt=KAS'],
  ];
  for (const [route, old] of cases) assert.equal(oldPage(route), old, JSON.stringify(route));
});

test('kt21 pages in the app: a link to a part of the Maps page is written as the map tool reads it', () => {
  for (const edition of ['kt18', 'kt21', 'kt24'] as const) {
    for (const shipped of STATES) {
      const to = (id?: string) => addressOf({ edition, page: 'maps', id }, hosted(shipped));
      assert.equal(to(), `../maps.html#${edition}`);
      assert.equal(to('random'), `../maps.html#${edition}/random`);
      assert.equal(to('search=Sentries'), `../maps.html#${edition}/search=Sentries`);
    }
  }
});

test('kt21 pages in the app: whoever is sent to an old page stays there', () => {
  const stays: [Route, string][] = [
    [kt21('rules'), 'rules.html?old=1'],
    [kt21('rules', 'cover'), 'rules.html?old=1#cover'],
    [kt21('factions'), 'compendium.html?old=1'],
    [kt21('faction', 'IMP'), 'faction.html?fa=IMP&old=1'],
    [kt21('team', 'IMP-KAS'), 'killteam.html?fa=IMP&kt=KAS&old=1'],
    [kt21('team', 'IMP'), 'compendium.html?old=1'],
  ];
  for (const [route, address] of stays) {
    assert.equal(oldPage(route, true), address);
    for (const shipped of STATES) {
      for (const stored of [undefined, 'old', 'new']) {
        for (const storage of ['works', 'blocked', 'refuses'] as const) {
          assert.deepEqual(open(address, { shipped, stored, storage }).replaced, [], address);
        }
      }
    }
    // The old page takes old=1 out of its address again
    assert.deepEqual(open(address).rewritten, [site(oldPage(route))], address);
  }
  // These never hand over and don't clean their address, so they get no old=1
  for (const page of ['home', 'rosters', 'roster', 'dashboard', 'maps', 'settings'] as const) {
    for (const id of [undefined, 'abc']) assert.equal(oldPage(kt21(page, id), true), oldPage(kt21(page, id)), page);
  }
});

test('kt21 pages in the app: the published build loads the script before its styles, the others not at all', () => {
  const head = (mode: string) => {
    const { plugins } = viteConfig({ mode, command: 'build' }) as { plugins: unknown[] };
    const plugin = plugins.flat().find((p) => (p as Plugin).name === 'ktdash') as { transformIndexHtml(html: string): string };
    return plugin.transformIndexHtml(read('kt-app/index.html'));
  };
  const line = '<script src="../js/kt21-pages.js"></script>';
  const html = head('site');
  assert.equal(html.split(line).length, 2);
  assert.ok(html.indexOf(line) < html.indexOf('rel="stylesheet"') && html.indexOf(line) < html.indexOf('type="module"'));
  assert.ok(!head('production').includes('kt21-pages'));
  assert.ok(SOURCE.includes('window.KT21Pages ='), 'js/kt21-pages.js is there');
});

test('kt21 pages in the app: nothing new reads or writes what the old pages saved', () => {
  const src = new URL('../src/', import.meta.url);
  const found = readdirSync(src, { recursive: true, encoding: 'utf8' })
    .map((f) => f.replaceAll('\\', '/'))
    .filter((f) => /\.tsx?$/.test(f))
    // Not the file name ktdash21.ts
    .flatMap((f) => [...readFileSync(new URL(f, src), 'utf8').matchAll(/ktdash21\.(?!ts\b)[\w.]*/g)].map((m) => `${f}: ${m[0]}`));
  assert.deepEqual(found, ['store/settings.ts: ktdash21.username']); // the player's name, shared with the old pages on purpose
});

/** Rules of the old page that a book lacks, once its page has moved: links and bookmarks to them would find nothing. */
const missingKeys = (book: RuleBook, shipped: Shipped) => (shipped.rules ? ruleKeys().filter((key) => !findRule(book, key)) : []);

test('kt21 pages in the app: the Rules page moves only when it has every rule of the old one', () => {
  assert.deepEqual(missingKeys(KT21_RULES, open('index.html').pages.shipped), []);
  // The guard works: it misses a section taken out of the book (the first that the old page has too), and only then
  const first = KT21_RULES.sections.find((section) => ruleKeys().includes(section.id))!;
  const without = { ...KT21_RULES, sections: KT21_RULES.sections.filter((section) => section !== first) };
  assert.ok(missingKeys(without, ALL_NEW).includes(first.id));
  assert.ok(!missingKeys(KT21_RULES, ALL_NEW).includes(first.id));
  assert.deepEqual(missingKeys(without, { rules: false, factions: true }), []);
});

// The part a person can touch: the setting on settings.html and the line on an old page, on a made-up page

/** Opens an address with a made-up page, and lets the page finish loading. */
function load(address: string, options: Parameters<typeof open>[1] = {}) {
  const made = madePage({ setting: address.includes('settings') });
  const opened = open(address, { ...options, made });
  made.fire('DOMContentLoaded');
  return { ...opened, made };
}

/** Which of the two buttons is marked. */
function marked({ newButton, oldButton }: MadePage): string {
  const state = (b: FakeNode) => `${b.className} ${b.getAttribute('aria-pressed')}`;
  const [on, off] = ['btn h3 btn-primary true', 'btn h3 btn-secondary false'];
  if (state(newButton) === on && state(oldButton) === off) return 'new';
  if (state(oldButton) === on && state(newButton) === off) return 'old';
  return `${state(newButton)} / ${state(oldButton)}`;
}

/** The one line on the page, straight under the title, and its link. */
function theLine(made: MadePage) {
  const [line, ...more] = made.lines();
  assert.ok(line && !more.length, 'one line');
  assert.equal(made.title.nextSibling, line, 'straight after the title');
  assert.equal(line.textContent, 'This is the old page. Try the new page');
  for (const name of ['kt-switch-line', 'small', 'greytext', 'center', 'noprint', 'm-0']) assert.ok(line.className.split(' ').includes(name), name);
  const [link] = made.links();
  return { link, href: () => link.getAttribute('href') };
}

function noControls(made: MadePage, note: string) {
  assert.deepEqual(made.lines(), [], note);
  assert.equal(made.block.hidden, true, note);
  assert.deepEqual([...made.listeners.keys()].filter((type) => type !== 'DOMContentLoaded'), [], note);
}

test('kt21 pages, controls: none while nothing is shipped', () => {
  for (const page of OLD_PAGES) {
    for (const stored of [undefined, 'old', 'new']) {
      const { made, kept } = load(`${page}?old=1`, { stored });
      noControls(made, page);
      assert.deepEqual([made.listeners.size, made.windowListeners.size], [0, 0], page);
      assert.equal(kept.get(KEY), stored);
    }
  }
});

test('kt21 pages, controls: none on a page opened from disk, or in the app', () => {
  for (const page of OLD_PAGES) {
    for (const stored of [undefined, 'old']) {
      noControls(load(`file:///C:/ktdash/${page}`, { shipped: ALL_NEW, stored }).made, page);
    }
  }
  noControls(load('app/index.html#kt21/rules', { shipped: ALL_NEW }).made, 'app');
});

test('kt21 pages, controls: one line under the title of an old page whose new one is there', () => {
  const kept = load('rules.html', { shipped: { rules: true, factions: false }, stored: 'old' });
  assert.equal(theLine(kept.made).href(), 'app/index.html#kt21/rules');
  assert.deepEqual(kept.replaced, []);

  const blocked = load('rules.html?old=1#cover', { shipped: { rules: true, factions: false }, storage: 'blocked' });
  assert.equal(theLine(blocked.made).href(), 'app/index.html#kt21/rules/cover');
  assert.deepEqual(blocked.replaced, []);

  const factionPages: [string, string][] = [
    ['compendium.html', 'kt21/factions'], ['faction.html?fa=IMP', 'kt21/faction/IMP'], ['killteam.html?fa=IMP&kt=KAS', 'kt21/team/IMP-KAS'],
  ];
  for (const [address, to] of factionPages) {
    assert.equal(theLine(load(address, { shipped: ALL_NEW, stored: 'old' }).made).href(), `app/index.html#${to}`);
    assert.deepEqual(load(address, { shipped: { rules: true, factions: false }, stored: 'old' }).made.lines(), [], address);
  }
});

test('kt21 pages, controls: the setting shows once a page is shipped, with the choice in force marked', () => {
  for (const shipped of STATES.slice(1)) {
    for (const stored of [undefined, 'old', 'new']) {
      const { made, pages } = load('settings.html', { shipped, stored });
      assert.equal(made.block.hidden, false);
      assert.deepEqual(made.lines(), []);
      assert.equal(marked(made), pages.choice());
    }
  }
});

test('kt21 pages, controls: the setting stores the choice and nothing else, and marks it', () => {
  const { made, kept } = load('settings.html', { shipped: ALL_NEW });
  made.fire('click', made.oldButton);
  assert.deepEqual([...kept], [[KEY, 'old']]);
  assert.equal(marked(made), 'old');
  made.fire('click', made.newButton.children[0]); // the icon in the button
  assert.deepEqual([...kept], [[KEY, 'new']]);
  assert.equal(marked(made), 'new');
  made.fire('click', made.content);
  assert.deepEqual([...kept], [[KEY, 'new']]);

  // Chosen somewhere else, then back to this page from the browser's memory
  kept.set(KEY, 'old');
  made.fire('pageshow');
  assert.equal(marked(made), 'old');

  for (const storage of ['blocked', 'refuses'] as const) {
    const stuck = load('settings.html', { shipped: ALL_NEW, storage }).made;
    assert.doesNotThrow(() => stuck.fire('click', stuck.oldButton));
    assert.equal(marked(stuck), 'new');
  }
});

test('kt21 pages, controls: the link leads to the page as it is at that moment, and Back does not bounce', () => {
  const { made, kept, location, replaced } = load('rules.html', { shipped: ALL_NEW, stored: 'old' });
  const { link, href } = theLine(made);

  location.hash = '#cover'; // history.replaceState on the old Rules page: no event says so
  for (const keys of [{ ctrlKey: true }, { metaKey: true }, { shiftKey: true }]) {
    const event = made.fire('click', link, keys);
    assert.equal(event.defaultPrevented, false, 'left to the browser');
    assert.equal(href(), 'app/index.html#kt21/rules/cover');
  }
  location.hash = '#actions';
  made.fire('auxclick', link); // the middle button: a new tab
  assert.equal(href(), 'app/index.html#kt21/rules/actions');
  assert.deepEqual([replaced, [...kept]], [[], [[KEY, 'old']]]);

  location.hash = '#charge';
  const event = made.fire('click', link);
  assert.equal(event.defaultPrevented, true);
  assert.deepEqual([...kept], [[KEY, 'new']]);
  assert.deepEqual(replaced, [site('app/index.html#kt21/rules/charge')]); // replace, so no step of history is added

  const stuck = load('rules.html?old=1', { shipped: ALL_NEW, storage: 'refuses' });
  stuck.made.fire('click', theLine(stuck.made).link);
  assert.deepEqual(stuck.replaced, [site('app/index.html#kt21/rules')]);
});

test('kt21 pages, controls: settings.html has the setting, hidden until the script shows it', () => {
  const html = read('settings.html');
  const display = html.slice(html.indexOf('id="display"'), html.indexOf('id="game-options"'));
  const block = display.slice(display.indexOf('id="kt21Pages"'));
  assert.match(block, /^id="kt21Pages" hidden>\s*<h5>Kill Team 2021 Pages<\/h5>/);
  assert.equal(block.match(/<h5>/g)?.length, 1, 'the last block of the Display settings');
  assert.deepEqual([...block.matchAll(/<button type="button"[^>]*data-kt21-pages="(\w+)"/g)].map((m) => m[1]), ['new', 'old']);
  assert.ok(!block.includes('ng-'));
});
