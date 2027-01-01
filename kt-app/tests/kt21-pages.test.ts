// The old addresses of the Kill Team 2021 pages that are in the app for good (rules, compendium, faction, killteam.html), and
// js/kt21-pages.js, which knows where each leads. A mistake there strands people or sends them in circles, so every address is tried here.
// (Nothing here may import src/site.ts: it needs import.meta.env, which node --test does not have.)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import vm from 'node:vm';
import type { Plugin } from 'vite';
import { findRule } from '../src/rulesets/book.ts';
import { addressOf, isHere, oldPage } from '../src/rulesets/kt21/oldPages.ts';
import { KT21_RULES } from '../src/rulesets/kt21/rules.ts';
import { convertKtdash21, parseKt21Data } from '../src/data/ktdash21.ts';
import { PAGES, inEdition, parseHash, routeHref, type Page, type Route } from '../src/store/route.ts';
import viteConfig from '../vite.config.ts';

const read = (p: string) => readFileSync(new URL(`../../${p}`, import.meta.url), 'utf8');

/** Where a device that chose the old pages kept that, until WP-159. Only the tiny pages name it, to take it away. */
const KEY = 'ktdash.kt21-pages';
const TRIAL_KEY = 'ktdash.kt21-trial';
const SOURCE = read('js/kt21-pages.js');
/** The old addresses, each a tiny page that hands over. */
const TINY = ['rules.html', 'compendium.html', 'faction.html', 'killteam.html'];

interface Pages {
  TRIAL_KEY: string;
  canTry: Record<string, boolean>;
  trying(): boolean;
  tryOut(on: boolean): void;
  onTrial(page: string | undefined): boolean;
  canRunApp(): boolean;
  isNew(page: string | undefined): boolean;
  choose(which: string): void;
  appAddress(pathname: string, search: string, hash: string): string;
}
type Storage = 'works' | 'blocked' | 'refuses'; // blocked: reading window.localStorage throws; refuses: its methods do

/** The script with another value in `canTry`, as a later package will commit it. */
function withTry(canTry?: Record<string, boolean>): string {
  if (!canTry) return SOURCE;
  const text = SOURCE.replace(/canTry = \{[^}]*\}/, `canTry = ${JSON.stringify(canTry)}`);
  assert.ok(text !== SOURCE || SOURCE.includes(`canTry = ${JSON.stringify(canTry)}`), 'canTry found in js/kt21-pages.js');
  return text;
}

/** The script a tiny page has of its own, behind js/kt21-pages.js. */
function ownScript(page: string): string {
  const found = [...read(page).matchAll(/<script>\n([\s\S]*?)<\/script>/g)];
  assert.equal(found.length, 1, `${page}: one script of its own`);
  return found[0][1];
}

type Listener = (event: unknown) => void;
type Listeners = Map<string, Listener[]>;

function listen(listeners: Listeners) {
  return (type: string, listener: Listener) => { listeners.set(type, [...listeners.get(type) ?? [], listener]); };
}

// A page just large enough for the setting of the trial: it has no HTML parser, so innerHTML is a failure.
interface FakeNode {
  tag: string; text: string; className: string; hidden: boolean; textContent: string; innerHTML: string;
  children: FakeNode[]; parentNode: FakeNode | null;
  taps: Listener[]; // its own click listeners
  readonly nextSibling: FakeNode | null;
  readonly classList: { toggle(name: string, on: boolean): void };
  setAttribute(name: string, value: string): void;
  getAttribute(name: string): string | null;
  appendChild(child: FakeNode): FakeNode;
  insertBefore(child: FakeNode, before: FakeNode | null): FakeNode;
  closest(selector: string): FakeNode | null;
  addEventListener(type: string, listener: Listener): void;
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
    tag, text: '', className: attrs.get('class') ?? '', hidden: attrs.has('hidden'), children: [], parentNode: null, taps: [],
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
    addEventListener(type, listener) {
      assert.equal(type, 'click');
      node.taps.push(listener);
    },
  };
  for (const child of children) node.appendChild(child);
  return node;
}

/** A page with its title and some content; `setting` adds the place for the trial's setting on settings.html. The test fires the events itself. */
function madePage({ setting = false } = {}) {
  const title = fakeNode('h1', { class: 'orange cinzel' });
  const block = fakeNode('div', { id: 'kt21Pages', hidden: '' });
  const content = fakeNode('div', {}, setting ? [block] : []);
  const body = fakeNode('body', {}, [title, content]);
  const all = (node: FakeNode): FakeNode[] => [node, ...node.children.flatMap(all)];
  const listeners: Listeners = new Map();
  const windowListeners: Listeners = new Map();
  const fire = (type: string, target?: FakeNode, keys: { ctrlKey?: boolean; metaKey?: boolean; shiftKey?: boolean } = {}) => {
    const event = { type, target, ctrlKey: false, metaKey: false, shiftKey: false, ...keys, defaultPrevented: false, preventDefault() { event.defaultPrevented = true; } };
    if (type === 'click') for (const listener of target?.taps ?? []) listener(event);
    for (const listener of (type === 'pageshow' ? windowListeners : listeners).get(type) ?? []) listener(event);
    return event;
  };
  return {
    title, content, body, block, listeners, windowListeners, fire,
    /** The lines the script added straight into the body. */
    lines: () => body.children.filter((c) => c !== title && c !== content),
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

interface Options {
  canTry?: Record<string, boolean>; storage?: Storage; made?: MadePage;
  stored?: string; // under KEY
  trial?: string; // under TRIAL_KEY
  also?: [key: string, value: string][]; // other keys the browser holds, put in first
  lacks?: string[]; // entries of NEEDS in the script that this browser does not have; none: it can run the app
  script?: string | null; // in place of js/kt21-pages.js; null: it did not load
}

/** What the app needs of a browser (NEEDS in js/kt21-pages.js), but for the entries in `lacks`. */
function browser(lacks: string[] = []): Record<string, unknown> {
  const has = (name: string) => !lacks.includes(name);
  return {
    ...(has('BroadcastChannel') ? { BroadcastChannel: function BroadcastChannel() {} } : {}),
    ...(has('structuredClone') ? { structuredClone: (value: unknown) => value } : {}),
    // The context has its own Array, with at(): an older one stands in front of it
    ...(has('Array.prototype.at') ? {} : { Array: { prototype: {} } }),
    ...(has('HTMLDialogElement.prototype.showModal') ? { HTMLDialogElement: class { showModal() {} } } : {}),
  };
}

/** Opens an address the way a browser would: runs the script and writes down everything it does. */
function open(address: string, { canTry, stored, trial, also = [], storage = 'works', made, lacks, script = withTry(canTry) }: Options = {}) {
  const at = new URL(address, 'https://example.test/');
  const replaced: string[] = [];
  const rewritten: string[] = [];
  const reloaded: string[] = [];
  const kept = new Map<string, string>(also);
  if (stored !== undefined) kept.set(KEY, stored);
  if (trial !== undefined) kept.set(TRIAL_KEY, trial);
  const refuse = () => { throw new Error('storage is blocked'); };
  const location = {
    protocol: at.protocol, pathname: at.pathname, search: at.search, hash: at.hash, href: at.href,
    replace: (to: string) => { replaced.push(new URL(to, at).href); },
    reload: () => { reloaded.push(at.href); },
  };
  const page: Record<string, unknown> = {
    ...browser(lacks),
    location,
    history: {
      state: null,
      replaceState: (_state: unknown, _title: string, to: string) => { rewritten.push(new URL(to, at).href); },
    },
  };
  Object.defineProperty(page, 'localStorage', {
    get: storage === 'blocked' ? refuse : () => (storage === 'refuses' ? { getItem: refuse, setItem: refuse, removeItem: refuse } : {
      getItem: (k: string) => kept.get(k) ?? null,
      setItem: (k: string, v: string) => { kept.set(k, v); },
      removeItem: (k: string) => { kept.delete(k); },
    }),
  });
  page.window = page;
  if (made) Object.assign(page, { document: made.document, addEventListener: listen(made.windowListeners) });
  vm.createContext(page);
  if (script !== null) vm.runInContext(script, page);
  const file = at.pathname.slice(at.pathname.lastIndexOf('/') + 1).replace(/(?<!\.html)$/, '.html').replace('.html.html', '.html');
  if (TINY.includes(file)) vm.runInContext(ownScript(file), page);
  return { pages: page.KT21Pages as Pages, location, replaced, rewritten, reloaded, kept };
}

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


const kt21 = (page: Page, id?: string): Route => ({ edition: 'kt21', page, id });
/** Every old address there is, with the app's own for the same thing: the Rules page and its 181 places, the list, 9 factions, 52 kill teams. */
const ADDRESSES: [old: string, route: Route][] = [
  ['rules.html', kt21('rules')], ...ruleKeys().map((key): [string, Route] => [`rules.html#${key}`, kt21('rules', key)]),
  ['compendium.html', kt21('factions')], ...factions.map((f): [string, Route] => [`faction.html?fa=${f.factionid}`, kt21('faction', f.factionid)]),
  ...teams.map((t): [string, Route] => [`killteam.html?fa=${t.fa}&kt=${t.kt}`, kt21('team', `${t.fa}-${t.kt}`)]),
];
const CHOICES = [undefined, 'old', 'new'];

test('kt21 pages: every old address hands over once to the same rule, faction or kill team, whatever the device holds and however old it is', () => {
  assert.equal(ADDRESSES.length, 1 + 181 + 1 + 9 + 52);
  const device = [undefined, ['BroadcastChannel'], needs()];
  let cases = 0;
  for (const stored of [...CHOICES, '{']) for (const trial of [undefined, '1']) for (const storage of ['works', 'blocked', 'refuses'] as const) for (const lacks of device) {
    for (const [old, route] of ADDRESSES) {
      cases++;
      const { replaced, rewritten, kept } = open(old, { stored, trial, storage, lacks });
      assert.deepEqual([replaced, rewritten], [[site(`app/index.html${routeHref(route)}`)], []], `${old} ${stored} ${trial} ${storage} ${lacks}`);
      // The choice of the old pages is gone where storage works; nothing else changes, and nothing is stored
      assert.deepEqual([...kept], [...(stored === undefined || storage === 'works' ? [] : [[KEY, stored]]), ...(trial === undefined ? [] : [[TRIAL_KEY, trial]])], old);
    }
  }
  assert.equal(cases, 4 * 2 * 3 * 3 * 244);
});

test('kt21 pages: old=1, from any folder, without .html, with more in the address: handed over all the same', () => {
  const cases: [from: string, to: string][] = [
    ['rules.html?old=1#cover', 'app/index.html#kt21/rules/cover'], ['rules?old=1#cover', 'app/index.html#kt21/rules/cover'], ['rules#cover', 'app/index.html#kt21/rules/cover'],
    ['compendium.html?old=1', 'app/index.html#kt21/factions'], ['compendium', 'app/index.html#kt21/factions'],
    ['faction.html?fa=IMP&old=1', 'app/index.html#kt21/faction/IMP'], ['killteam.html?old=1&fa=IMP&kt=KAS', 'app/index.html#kt21/team/IMP-KAS'],
    ['ktdash/killteam?fa=IMP&kt=KAS&utm_source=x', 'ktdash/app/index.html#kt21/team/IMP-KAS'], ['killteam.html', 'app/index.html#kt21/factions'], ['faction.html?fa=%', 'app/index.html#kt21/factions'],
  ];
  for (const [from, to] of cases) for (const stored of CHOICES) for (const storage of ['works', 'blocked', 'refuses'] as const) {
    assert.deepEqual(open(from, { stored, storage }).replaced, [site(to)], from);
  }
  // No other page is sent anywhere, the app's own and a page opened with old=1 included
  for (const page of ['app/index.html#kt21/rules/cover', 'app/', 'settings.html', 'index.html', 'rosters.html?old=1', 'maps.html#kt21']) {
    const { replaced, rewritten, kept } = open(page, { stored: 'old' });
    assert.deepEqual([replaced, rewritten, [...kept]], [[], [], [[KEY, 'old']]], page);
  }
});

test('kt21 pages: in the minutes of an update, old and new files together send nobody in circles', () => {
  // A tiny page with the script from before, which stayed on an old page for old=1 or a stored "old": the page hands over by itself and
  // takes the choice away, so the app from before shows its own page too. (That app went back to an old page only for a stored "old".)
  const before = `window.KT21Pages = { appAddress: ${/function appAddress[\s\S]*?\n\t\}/.exec(SOURCE)![0]} };`.replace(/part\(/g, 'String(').replace(/param\(search, '(\w+)'\)/g, "(new RegExp('$1=([^&]*)').exec(search) || ['', ''])[1]").replace('nameOf(pathname)', "pathname.replace(/.*\\//, '').replace('.html', '')");
  const mixed = open('killteam.html?fa=IMP&kt=KAS&old=1', { stored: 'old', script: before });
  assert.deepEqual([mixed.replaced, mixed.kept.size], [[site('app/index.html#kt21/team/IMP-KAS')], 0]);
  // The app from before with the script of today: its two questions are answered, it keeps its own pages, and its old link stores nothing
  const { pages, kept } = open('app/index.html#kt21/team/IMP-KAS', { stored: 'old' });
  assert.deepEqual([pages.isNew('rules'), pages.isNew('factions'), pages.isNew(undefined), pages.isNew('rosters')], [true, true, false, false]);
  pages.choose('old');
  assert.deepEqual([...kept], [[KEY, 'old']]);
  // The script did not load: the page stays, and says where to go on. No loop, no empty page
  for (const page of TINY) assert.deepEqual(open(page, { script: null }).replaced, [], page);
});

test('kt21 pages: the four tiny pages are the same but for title and link, load one script, and are kept for offline use', () => {
  const list = /var CORE = (\[[\s\S]*?\]);/.exec(read('sw.js'));
  assert.ok(list, 'CORE found in sw.js');
  const core = JSON.parse(list[1]) as string[];
  for (const file of [...TINY, 'js/kt21-pages.js', 'settings.html', 'app/index.html']) assert.equal(core.filter((f) => f === file).length, 1, file);
  assert.ok(!core.includes('js/rules.js'), 'no page loads js/rules.js any more: it is the source of the app\'s rules (scripts/import/kt21-rules.ts)');
  const level = (page: string) => read(page).replace(/<title>[^<]*<\/title>/, '').replace(/#kt21\/\w+">Open \w+</, '');
  const named: Record<string, [title: string, link: string]> = { 'rules.html': ['Rules', 'rules'], 'compendium.html': ['Factions', 'factions'], 'faction.html': ['Factions', 'factions'], 'killteam.html': ['Factions', 'factions'] };
  for (const page of TINY) {
    const html = read(page);
    const [title, link] = named[page];
    assert.equal(level(page), level('rules.html'), page);
    assert.ok(html.length < 2000, `${page} is small`);
    assert.ok(html.includes(`<title>${title} | KT Primer &middot; Kill Team 2021</title>`) && html.includes(`<p>This page has moved. <a style="color: #fff;" href="app/index.html#kt21/${link}">Open ${title}</a></p>`), page);
    assert.deepEqual([...html.matchAll(/<script[^>]*>/g)].map((m) => m[0]), ['<script src="js/kt21-pages.js">', '<script>'], page);
    assert.ok(html.indexOf('<script>') < html.indexOf('</head>'), 'before anything is drawn');
    assert.doesNotMatch(ownScript(page), /=>|\b(?:let|const)\b|`|\?\./, 'old syntax');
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

  assert.equal(factions.length, 9);
  for (const { factionid: fa } of factions) check(appAddress('/faction.html', `?fa=${fa}`, ''), `kt21/faction/${fa}`, { page: 'faction', id: fa });
  check(appAddress('/compendium.html', '', ''), 'kt21/factions', { page: 'factions' });

  assert.equal(teams.length, 52);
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

// The app's half: where the app's own links to Kill Team 2021 lead (src/rulesets/kt21/oldPages.ts)

const HOSTED = { hosted: true, root: '../' };

test('kt21 pages in the app: every menu entry leads to its page, and every pill to its page or to the landing page', () => {
  // Written down by hand from App.tsx as it was before the switch: change a line only when a page moves on purpose.
  // Two purposes so far: Rules and Factions have moved; and since WP-90 the KT21 pill leads to the landing page from everywhere but Rules,
  // Dice, Painting and Settings.
  const table: [from: string, to: string][] = [
    ['', '../index.html'], // also from the maps, which show home there
    ['factions', '../index.html'],
    ['faction/IMP', '../index.html'],
    ['team/IMP-KAS', '../index.html'],
    ['team/IMP-KAS/my-pack', '../index.html'],
    ['rosters', '../index.html'],
    ['roster/abc', '../index.html'],
    ['dashboard', '../index.html'],
    ['dashboard/abc', '../index.html'],
    ['rules', '#kt21/rules'],
    ['rules/cover', '#kt21/rules'], // the pill keeps the page, not the rule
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
      for (const [address, to] of table) {
        assert.equal(addressOf(inEdition(parseHash(`#${from}/${address}`)!, 'kt21'), HOSTED), to, `${from}/${address}`);
      }
    }

  const menu: Partial<Record<Page, string>> = {
      factions: '#kt21/factions', dashboard: '../dashboard.html', rosters: '../rosters.html', paint: '#kt21/paint',
      maps: '../maps.html#kt21', rules: '#kt21/rules', dice: '#kt21/dice', settings: '../settings.html',
    };
  for (const [page, to] of Object.entries(menu)) assert.equal(addressOf(kt21(page as Page), HOSTED), to, page);
  assert.equal(addressOf(kt21('dashboard', 'abc'), HOSTED), '../dashboard.html', 'the old dashboard takes no game id');

  for (const edition of ['kt18', 'kt24'] as const) {
      for (const page of Object.keys(menu) as Page[]) {
        assert.equal(addressOf({ edition, page }, HOSTED), page === 'maps' ? `../maps.html#${edition}` : `#${edition}/${page}`);
      }
      assert.equal(addressOf({ edition, page: 'dashboard', id: 'abc' }, HOSTED), `#${edition}/dashboard/abc`);
    }
});

test('the edition buttons of the old pages: to the landing page, but on Settings and Maps to the same page', () => {
  // No script rewrites these links, and scripts/check-links.ts drops what follows the "#"
  const home = ['app/index.html#kt18', 'index.html', 'app/index.html#kt24'];
  const table: Record<string, string[]> = {
    about: home, index: home, name: home,
    dashboard: home, gallery: home, roster: home, rosters: home,
    settings: ['app/index.html#kt18/settings', 'settings.html', 'app/index.html#kt24/settings'],
    maps: ['maps.html#kt18', 'maps.html#kt21', 'maps.html#kt24'],
  };
  const withMenu = readdirSync(new URL('../../', import.meta.url)).filter((f) => f.endsWith('.html') && read(f).includes('id="navbarNav"'));
  assert.deepEqual(withMenu.map((f) => f.replace('.html', '')).sort(), Object.keys(table).sort());
  for (const [page, to] of Object.entries(table)) {
    const group = /<span class="kt-editions[^>]*>([\s\S]*?)<\/span>/.exec(read(`${page}.html`))?.[1] ?? '';
    const links = [...group.matchAll(/<a [^>]*href="([^"]*)"[^>]*>([^<]*)<\/a>/g)].map(([, href, words]) => [words, href]);
    assert.deepEqual(links, ['KT18', 'KT21', 'KT24'].map((words, i) => [words, to[i]]), `${page}.html`);
  }
});

test('kt21 pages in the app: which pages are shown there, and no link of the app leads to a tiny page', () => {
  const own: Page[] = ['rules', 'factions', 'faction', 'team', 'dice', 'paint', 'scheme'];
  for (const page of PAGES) {
    for (const id of [undefined, 'IMP-KAS', 'cover']) {
      const route = kt21(page, id);
      assert.equal(isHere(route, true), own.includes(page), page);
      assert.equal(addressOf(route, HOSTED), own.includes(page) ? routeHref(route) : `../${oldPage(route)}`, page);
      // Not for a page of the app either, should anything ever ask: the tiny page would send the visitor back
      assert.ok(!TINY.includes(oldPage(route).split(/[?#]/)[0]), page);
      // Not on the published site: every address stays in the app
      assert.equal(addressOf(route, { hosted: false, root: './' }), routeHref(route));
    }
    for (const edition of ['kt18', 'kt24'] as const) assert.deepEqual([isHere({ edition, page }, true), isHere({ edition, page }, false)], [page !== 'maps', true], page);
  }
  // By hand in no other file either
  const src = new URL('../src/', import.meta.url);
  const files = [...readdirSync(src, { recursive: true, encoding: 'utf8' }).filter((f) => /\.tsx?$/.test(f)).map((f) => `kt-app/src/${f.replaceAll('\\', '/')}`), 'kt-app/cannot-start.html'];
  const said = files.filter((f) => /(?:compendium|faction|killteam|rules)\.html/.test(read(f).replace(/^\s*(?:\/\/|\*|\/\*).*$/gm, '').replace(/\/\/ .*$/gm, '')));
  assert.deepEqual(said, []);
  assert.ok(files.length > 50);
});

test('kt21 pages in the app: the old address of the pages that have not moved', () => {
  const cases: [Route, string][] = [
    [kt21('home'), 'index.html'], [kt21('rosters'), 'rosters.html'], [kt21('roster', 'abc'), 'rosters.html'], [kt21('dashboard'), 'dashboard.html'],
    [kt21('dashboard', 'abc'), 'dashboard.html'], [kt21('settings'), 'settings.html'], [kt21('settings', 'data'), 'settings.html'],
  ];
  for (const [route, old] of cases) assert.equal(oldPage(route), old, JSON.stringify(route));
  assert.ok(read('kt-app/src/App.tsx').includes('location.replace(ROOT + oldPage(route))'), 'the app hands over with replace: with a step in the history, Back would only lead there again');
});

test('kt21 pages in the app: a link to a part of the Maps page is written as the map tool reads it', () => {
  for (const edition of ['kt18', 'kt21', 'kt24'] as const) {
    const to = (id?: string) => addressOf({ edition, page: 'maps', id }, HOSTED);
    assert.deepEqual([to(), to('random'), to('search=Sentries')], ['', '/random', '/search=Sentries'].map((end) => `../maps.html#${edition}${end}`));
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
  // The player's name, shared with the old pages on purpose, and the Into the Dark switch of the old Rules page, which is only read
  assert.deepEqual(found, ['store/settings.ts: ktdash21.username', 'store/settings.ts: ktdash21.rules.itd']);
});

test('kt21 pages in the app: the Rules page has every rule an old address can name', () => {
  assert.deepEqual([...ruleKeys()].filter((key) => !findRule(KT21_RULES, key)), []); // a copy: the list is made in another vm context
});

// Trying a page on one device before it is turned on: `canTry` and TRIAL_KEY in js/kt21-pages.js. Only the first test follows the
// `canTry` that is committed there; the others bring their own value, so letting a page be tried changes that one.

const TRIED = { canTry: { rosters: true } };
/** What a device may hold that does not mean "on". */
const NOT_ON = [undefined, '0', 'true', 'on', '', ' 1', '11'];

/** Opens an address with a made-up page, and lets the page finish loading. */
function load(address: string, options: Parameters<typeof open>[1] = {}) {
  const made = madePage({ setting: address.includes('settings') });
  const opened = open(address, { ...options, made });
  made.fire('DOMContentLoaded');
  return { ...opened, made };
}

/** The setting the script built, or nothing; `marked` is the button that shows the state in force. */
function theTrial(made: MadePage) {
  const block = made.document.getElementById('kt21Trial');
  if (!block) return null;
  const [off, on, ...more] = block.children.filter((c) => c.tag === 'button');
  assert.ok(off && on && !more.length, 'two buttons');
  const state = (b: FakeNode) => `${b.className} ${b.getAttribute('aria-pressed')}`;
  const [yes, no] = ['btn h3 btn-primary true', 'btn h3 btn-secondary false'];
  const marked = state(off) === yes && state(on) === no ? 'off' : state(on) === yes && state(off) === no ? 'on' : `${state(off)} / ${state(on)}`;
  return { block, off, on, marked };
}

function tap(made: MadePage, times: number) {
  for (let i = 0; i < times; i++) made.fire('click', made.title);
}


test('kt21 pages, trial: as committed, no page is left to try, and the choice of the old pages is gone from script and Settings', () => {
  const { pages, kept } = open('index.html', { trial: '1' });
  assert.deepEqual({ ...pages.canTry }, {});
  assert.equal(pages.TRIAL_KEY, TRIAL_KEY);
  for (const page of ['rules', 'factions', 'rosters', undefined, 'constructor']) assert.equal(pages.onTrial(page), false, page);
  assert.deepEqual([...kept], [[TRIAL_KEY, '1']]);
  assert.doesNotMatch(SOURCE, /ktdash\.kt21-pages|shipped|data-kt21-pages|Try the new page/);
  const html = read('settings.html');
  assert.ok(html.includes('<script src="js/kt21-pages.js"></script>'), 'settings.html loads the script, or no device can turn a trial on or off');
  const display = html.slice(html.indexOf('id="display"'), html.indexOf('id="game-options"'));
  assert.match(display, /<div id="kt21Pages" hidden><\/div>\s*<\/div>\s*<h2[^>]*$/, 'the place for the setting of the trial, last of the Display settings');
  assert.doesNotMatch(html, /data-kt21-pages|Kill Team 2021 Pages/);
});

test('kt21 pages, trial: a page is on trial only when it can be tried, the device asked, can run the app, and it is not opened from disk', () => {
  for (const canTry of [{}, { rosters: true }, { rosters: false }] as Record<string, boolean>[]) for (const trial of [...NOT_ON, '1']) for (const storage of ['works', 'blocked', 'refuses'] as const) {
    for (const lacks of [undefined, ...tooOld()]) for (const from of ['https://example.test/index.html', 'http://127.0.0.1:8348/index.html', 'file:///C:/ktdash/index.html']) {
      const { pages } = open(from, { canTry, trial, storage, lacks });
      const trying = storage === 'works' && trial === '1';
      assert.equal(pages.trying(), trying);
      assert.equal(pages.onTrial('rosters'), canTry.rosters === true && trying && !lacks && !from.startsWith('file:'), JSON.stringify({ canTry, trial, storage, lacks, from }));
      for (const other of [undefined, 'settings', 'constructor']) assert.equal(pages.onTrial(other), false);
    }
  }
});

test('kt21 pages, trial: turning it on stores one key, turning it off removes it, and blocked storage does not throw', () => {
  const { pages, kept } = open('index.html', TRIED);
  pages.tryOut(true);
  assert.deepEqual([[...kept], pages.trying(), pages.onTrial('rosters')], [[[TRIAL_KEY, '1']], true, true]);
  pages.tryOut(false);
  assert.deepEqual([kept.size, pages.trying()], [0, false]);
  for (const other of ['1', 1, 'on', undefined, null]) { pages.tryOut(other as unknown as boolean); assert.equal(kept.size, 0, String(other)); }
  for (const storage of ['blocked', 'refuses'] as const) {
    const stuck = open('index.html', { ...TRIED, storage }).pages;
    assert.doesNotThrow(() => { stuck.tryOut(true); stuck.tryOut(false); stuck.tryOut(true); });
    assert.equal(stuck.trying(), false);
  }
});

test('kt21 pages, trial: its setting is on no page unless someone asked for it', () => {
  for (const end of ['', '?old=1', '?try=0', '?try', '?try=11', '?retry=1', '?try=true', '#try=1', '?Try=1']) {
    for (const stored of CHOICES) {
      const { made, kept, reloaded } = load(`settings.html${end}`, { ...TRIED, stored });
      assert.equal(theTrial(made), null, end);
      assert.equal(made.content.children.length, 1, end);
      assert.deepEqual([...kept], stored === undefined ? [] : [[KEY, stored]], end);
      assert.deepEqual(reloaded, [], end);
    }
  }
  const others = ['index.html?try=1', 'app/index.html?try=1#kt21/settings', 'file:///C:/ktdash/settings.html?try=1'];
  for (const address of others) {
    const { made, kept } = load(address, TRIED);
    assert.equal(made.title.taps.length, 0, address);
    tap(made, 6);
    assert.equal(theTrial(made), null, address);
    assert.equal(kept.size, 0, address);
  }
});

test('kt21 pages, trial: try=1 in the address of Settings shows the setting, which says the pages are not finished', () => {
  for (const address of ['settings.html?try=1', 'settings?try=1', 'settings.html?old=1&try=1', 'ktdash/settings.html?try=1#display']) {
    const { made, kept, reloaded } = load(address, TRIED);
    const { block, off, on, marked: state } = theTrial(made)!;
    assert.equal(made.block.nextSibling, block, address);
    assert.equal(made.content.children.length, 2, address);
    assert.equal(block.className, 'col-12 col-md-6 m-0 p-0');
    assert.deepEqual(block.children.filter((c) => c.tag === 'h5').map((c) => c.textContent), ['Unfinished Pages']);
    for (const words of ['on this device only', 'not finished', 'Off puts everything back']) assert.ok(block.textContent.includes(words), words);
    assert.deepEqual([off, on].map((b) => [b.getAttribute('type'), b.getAttribute('data-kt21-trial'), b.textContent]), [['button', 'off', 'Off'], ['button', 'on', 'On']]);
    assert.equal(state, 'off', address);
    assert.deepEqual([kept.size, reloaded.length], [0, 0], address);
  }
});

test('kt21 pages, trial: five taps on the title of Settings show the setting too, and four do not', () => {
  const { made, kept, reloaded } = load('settings.html', TRIED);
  tap(made, 4);
  assert.equal(theTrial(made), null);
  made.fire('click', made.content);
  assert.equal(theTrial(made), null, 'a tap elsewhere is not counted');
  tap(made, 1);
  assert.equal(theTrial(made)?.marked, 'off');
  tap(made, 7);
  assert.equal(made.content.children.length, 2, 'still one block');
  assert.deepEqual([kept.size, reloaded.length], [0, 0]);
});

test('kt21 pages, trial: On and Off store or remove the one key, load the page again, and leave every other key alone', () => {
  const also: [string, string][] = [
    ['ktdash21.db', '{"app":"ktdash","version":1,"rosters":[{"rosterid":"r1"}],"operatives":[],"tacops":[]}'], ['ktdash21.settings', '{"display":"card"}'],
    ['ktdash21.username', 'Someone'], ['kt-app.settings', '{"textSize":"large"}'], ['ktdash.home-screen-hint', '1'],
  ];
  const asked = load('settings.html?try=1', { ...TRIED, also });
  asked.made.fire('click', theTrial(asked.made)!.on.children[0]); // the icon in the button
  assert.deepEqual([...asked.kept], [...also, [TRIAL_KEY, '1']]);
  assert.equal(asked.reloaded.length, 1);

  const { made, kept, reloaded } = load('settings.html', { ...TRIED, also, trial: '1' });
  assert.equal(theTrial(made)?.marked, 'on');
  made.fire('click', theTrial(made)!.off);
  assert.deepEqual([...kept], also);
  assert.equal(reloaded.length, 1);

  for (const storage of ['blocked', 'refuses'] as const) {
    const stuck = load('settings.html?try=1', { ...TRIED, storage });
    assert.doesNotThrow(() => stuck.made.fire('click', theTrial(stuck.made)!.on));
    assert.equal(theTrial(stuck.made)?.marked, 'off');
    assert.equal(stuck.pages.trying(), false);
  }
});

test('kt21 pages, trial: a device that left it on sees the setting with On marked, as committed too, and Off takes it away for good', () => {
  for (const options of [{ trial: '1' }, { ...TRIED, trial: '1' }, { trial: '1', stored: 'old' }]) {
    for (const address of ['settings.html', 'settings.html?old=1', 'settings.html?try=0']) {
      const { made, kept, reloaded } = load(address, options);
      assert.equal(theTrial(made)?.marked, 'on', address);
      assert.equal(made.block.nextSibling, theTrial(made)!.block);
      assert.equal(made.title.taps.length, 0, address);
      made.fire('click', theTrial(made)!.off);
      assert.deepEqual([kept.has(TRIAL_KEY), reloaded.length], [false, 1], address);
    }
  }
  // Afterwards, and for everybody else: nothing, however it is asked for
  for (const address of ['settings.html', 'settings.html?try=1']) {
    const { made, kept } = load(address);
    assert.equal(made.title.taps.length, 0, address);
    tap(made, 6);
    assert.deepEqual([theTrial(made), kept.size, made.content.children.length], [null, 0, 1], address);
  }
});

// A browser that cannot run the app (WP-37)

/** NEEDS as the script holds it. */
function needs(): string[] {
  const list = /\n\tvar NEEDS = (\[[^\]]*\]);\n/.exec(SOURCE);
  assert.ok(list, 'NEEDS found in js/kt21-pages.js');
  return [...(vm.runInNewContext(list[1]) as string[])]; // a copy: the list is made in another vm context
}
/** Each need missing by itself, and all of them together. */
const tooOld = (): string[][] => [...needs().map((need) => [need]), needs()];

test('kt21 pages, old browser: it can run the app only when it has everything the app needs', () => {
  assert.deepEqual(needs(), ['BroadcastChannel', 'structuredClone', 'Array.prototype.at']);
  for (const address of ['index.html', 'rules.html#cover', 'settings.html', 'app/index.html#kt21/rules', 'file:///C:/ktdash/rules.html']) {
    for (const storage of ['works', 'blocked', 'refuses'] as const) {
      assert.equal(open(address, { storage }).pages.canRunApp(), true, address);
      for (const lacks of tooOld()) assert.equal(open(address, { storage, lacks }).pages.canRunApp(), false, `${address} without ${lacks}`);
    }
  }
  assert.equal(tooOld().length, 4);
  // Something of that name that is not a function does not count, and a missing step on the way does not throw
  const run = (more: Record<string, unknown>) => {
    const page: Record<string, unknown> = { ...browser(), location: new URL('https://example.test/index.html'), ...more };
    page.window = page;
    vm.createContext(page);
    vm.runInContext(SOURCE, page);
    return (page.KT21Pages as Pages).canRunApp();
  };
  assert.equal(run({}), true);
  for (const more of [{ BroadcastChannel: {} }, { structuredClone: 'yes' }, { Array: {} }, { Array: null }]) {
    assert.equal(run(more), false, Object.keys(more)[0]);
  }
});

test('kt21 pages, old browser: no setting of the trial on Settings, however it is asked for, and nothing it holds changes', () => {
  for (const lacks of tooOld()) for (const canTry of [{}, { rosters: true }] as Record<string, boolean>[]) for (const trial of [undefined, '1']) for (const page of ['settings.html', 'settings.html?try=1']) {
    const { made, kept, reloaded } = load(page, { canTry, trial, stored: 'old', lacks });
    tap(made, 6);
    assert.deepEqual([theTrial(made), made.title.taps.length, reloaded.length], [null, 0, 0], page);
    assert.deepEqual([...kept], [[KEY, 'old'], ...(trial === undefined ? [] : [[TRIAL_KEY, trial]])], page);
  }
  assert.ok(theTrial(load('settings.html?try=1', TRIED).made), 'the same page in a browser that can run the app');
});

test('kt21 pages, trial: the script names one key and a tiny page one, and neither anything that a visitor saved', () => {
  assert.deepEqual([...new Set([...SOURCE.matchAll(/['"`](ktdash[^'"`]*)['"`]/g)].map((m) => m[1]))], [TRIAL_KEY]);
  assert.deepEqual([...SOURCE.matchAll(/localStorage\.(\w+)/g)].map((m) => m[1]), ['getItem', 'setItem', 'removeItem']);
  for (const page of TINY) {
    assert.deepEqual([...ownScript(page).matchAll(/localStorage\.(\w+)\(([^)]*)\)/g)].map((m) => [m[1], m[2]]), [['removeItem', `'${KEY}'`]], page);
  }
  for (const text of [SOURCE, ...TINY.map(read)]) for (const word of ['ktdash21', 'kt-app.', 'indexedDB', 'sessionStorage', 'document.cookie', 'innerHTML']) assert.ok(!text.includes(word), word);
});

// The links of the pages that have not moved: they still name the old addresses, and each opens what it says

/** Every link to the old Rules page in the root pages' own files: [file, the key after #]. */
function linksToRules(): [file: string, key: string][] {
  const pages = readdirSync(new URL('../../', import.meta.url)).filter((f) => f.endsWith('.html'));
  return pages.flatMap((file) => [...read(file).matchAll(/href="rules\.html(?:#([^"]*))?"/g)].map((m): [string, string] => [file, m[1] ?? '']));
}

test('kt21 pages: every link to the Rules page on the old pages opens a rule the new page has', () => {
  const links = linksToRules();
  const plain = links.filter(([, key]) => !key).map(([file]) => file);
  // The menu of nine pages, the tile of the home page and one sentence of About & Help
  assert.deepEqual(plain.sort(), [
    'about.html', 'about.html', 'dashboard.html', 'gallery.html', 'index.html', 'index.html', 'maps.html', 'name.html', 'roster.html', 'rosters.html', 'settings.html',
  ]);
  const keyed = links.filter(([, key]) => key);
  assert.ok(keyed.every(([file]) => file === 'about.html'));
  assert.deepEqual(keyed.map(([, key]) => key), [
    'first-game', 'line-of-sight', 'tokens', 'critical-ops', 'sentries', 'killzone-terrain', 'killzone-register', 'jungle', 'spec-ops', 'allied-games',
    'house-rules', 'spec-ops',
  ]);
  for (const [file, key] of links) {
    const { replaced } = open(`rules.html${key && `#${key}`}`);
    assert.deepEqual(replaced, [site(`app/index.html#kt21/rules${key && `/${key}`}`)], `${file} ${key}`);
    const route = parseHash(replaced[0].slice(replaced[0].indexOf('#')))!;
    assert.deepEqual([route.edition, route.page, route.id], ['kt21', 'rules', key || undefined]);
    if (key) assert.ok(findRule(KT21_RULES, key), `${file}: ${key} is in the app's rules`);
  }
});

test('kt21 pages: the dice calculator no longer says that Rules is on the KTDash pages', () => {
  const screen = read('kt-app/src/ui/screens/Rules.tsx');
  assert.ok(!screen.includes('is on the KTDash pages'));
  assert.match(screen, /Shooting and fighting odds with the KT21 weapon rules\. Everything else for Kill Team 2021:\{' '\}/);
  // Its four links still go through the switch, so each leads to the page a visitor gets
  for (const page of ['factions', 'rosters', 'dashboard', 'rules']) assert.ok(screen.includes(`<a href={pageHref({ edition, page: '${page}' })}>`), page);
});

test('kt21 pages: the app has every faction and kill team under the id the old address gives, and none for a wrong one', () => {
  const pack = convertKtdash21(parseKt21Data(read('data/kt21.js')));
  const landsOn = (address: string) => { const [to] = open(address).replaced; return parseHash(to.slice(to.indexOf('#')))!; };
  const teamOf = (address: string) => { const { page, id } = landsOn(address); assert.equal(page, 'team', address); return pack.teams.find((t) => t.id === id); };
  for (const { factionid, killteamid, killteamname } of killteams as (Data['killteams'][number] & { killteamname: string })[]) {
    assert.equal(teamOf(`killteam.html?fa=${factionid}&kt=${killteamid}`)?.name, killteamname);
    // A shared or tagged link: what else stands in it is passed over
    assert.equal(teamOf(`killteam.html?utm_source=x&kt=${killteamid}&fa=${factionid}&y=2#z`)?.name, killteamname);
  }
  for (const { factionid } of factions) {
    const { page, id } = landsOn(`faction.html?fa=${factionid}`);
    assert.deepEqual([page, pack.factions.some((f) => f.id === id) && pack.teams.some((t) => t.factionId === id)], ['faction', true], factionid);
  }
  assert.notEqual(teamOf('killteam.html?fa=TAU&kt=HC')!.name, teamOf('killteam.html?fa=IMP&kt=HC')!.name);
  // Unknown, misspelt, in small letters, and the kill teams taken off the site: no kill team, so the page says "Kill team not found" with a way to all factions
  const aside = Object.keys((dataPage.KT21DATA as unknown as { setaside: Record<string, string> }).setaside);
  assert.equal(aside.length, 3);
  for (const [fa, kt] of [['IMP', 'NOPE'], ['XXX', 'KAS'], ['imp', 'kas'], ...aside.map((k) => k.split('/'))]) assert.equal(teamOf(`killteam.html?fa=${fa}&kt=${kt}`), undefined, `${fa} ${kt}`);
  assert.match(read('kt-app/src/ui/screens/Factions.tsx'), /\{what\} not found\. <a href=\{routeHref\(\{ edition, page: 'factions' \}\)\}>Show all factions<\/a>/);
});

test('kt21 pages: every link to an old Factions page is one of these, and each hands over', () => {
  const pages = readdirSync(new URL('../../', import.meta.url)).filter((f) => f.endsWith('.html'));
  const links = pages.flatMap((file) => [...read(file).matchAll(/href="((?:compendium|faction|killteam)\.html[^"]*)"/g)].map((m): [string, string] => [file, m[1]]));
  const count = (is: (href: string) => boolean) => { const n: Record<string, number> = {}; for (const [file, href] of links) if (is(href)) n[file.replace('.html', '')] = (n[file.replace('.html', '')] ?? 0) + 1; return n; };
  // The menu of nine pages, the tile of the home page, one sentence of About & Help
  assert.deepEqual(count((h) => h === 'compendium.html'), {
    about: 2, dashboard: 1, gallery: 1, index: 2, maps: 1, name: 1, roster: 1, rosters: 1, settings: 1,
  });
  assert.deepEqual(count((h) => h.startsWith('faction.html?fa={{')), {});
  assert.deepEqual(count((h) => h.startsWith('killteam.html?fa={{')), { gallery: 1, roster: 1, rosters: 1 });
  assert.equal(links.length, 11 + 3);
  for (const [file, href] of links) {
    const address = href.replace(/\{\{[^}]*factionid[^}]*\}\}/, 'IMP').replace(/\{\{[^}]*killteamid[^}]*\}\}/, 'KAS');
    assert.ok(!address.includes('{{'), `${file}: ${href}`);
    // Both ids are in the link, so it opens the faction or the kill team itself and not the list
    const to = href.startsWith('killteam') ? 'team/IMP-KAS' : href.startsWith('faction') ? 'faction/IMP' : 'factions';
    assert.deepEqual(open(address).replaced, [site(`app/index.html#kt21/${to}`)], `${file}: ${href}`);
  }
});
