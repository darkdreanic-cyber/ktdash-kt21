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
import { convertKtdash21, parseKt21Data } from '../src/data/ktdash21.ts';
import type { RuleBook } from '../src/rulesets/types.ts';
import { PAGES, inEdition, parseHash, routeHref, type Page, type Route } from '../src/store/route.ts';
import viteConfig from '../vite.config.ts';

const read = (p: string) => readFileSync(new URL(`../../${p}`, import.meta.url), 'utf8');

const KEY = 'ktdash.kt21-pages';
const TRIAL_KEY = 'ktdash.kt21-trial';
const SOURCE = read('js/kt21-pages.js');
const OLD_PAGES = ['rules.html', 'compendium.html', 'faction.html', 'killteam.html', 'settings.html'];

type Shipped = Record<'rules' | 'factions', boolean>;
interface Pages {
  KEY: string;
  TRIAL_KEY: string;
  shipped: Shipped;
  canTry: Shipped;
  choice(): 'old' | 'new';
  choose(which: string): void;
  trying(): boolean;
  tryOut(on: boolean): void;
  onTrial(page: string | undefined): boolean;
  isNew(page: string | undefined): boolean;
  canRunApp(): boolean;
  pageOf(pathname: string): string | undefined;
  appAddress(pathname: string, search: string, hash: string): string;
}
type Storage = 'works' | 'blocked' | 'refuses'; // blocked: reading window.localStorage throws; refuses: its methods do

/** The script with other values in `shipped` and `canTry`, as a later package will commit it. */
function withShipped(shipped?: Shipped, canTry?: Shipped): string {
  let text = SOURCE;
  for (const [name, value] of [['shipped', shipped], ['canTry', canTry]] as const) {
    if (!value) continue;
    const before = text;
    text = text.replace(new RegExp(`${name} = \\{[^}]*\\}`), `${name} = ${JSON.stringify(value)}`);
    assert.notEqual(text, before, `${name} found in js/kt21-pages.js`);
  }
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
    if (type === 'click') for (const listener of target?.taps ?? []) listener(event);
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

interface Options {
  shipped?: Shipped; canTry?: Shipped; storage?: Storage; made?: MadePage;
  stored?: string; // under KEY
  trial?: string; // under TRIAL_KEY
  also?: [key: string, value: string][]; // other keys the browser holds, put in first
  lacks?: string[]; // entries of NEEDS in the script that this browser does not have; none: it can run the app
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
function open(address: string, { shipped, canTry, stored, trial, also = [], storage = 'works', made, lacks }: Options = {}) {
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
  vm.runInContext(withShipped(shipped, canTry), page);
  return { pages: page.KT21Pages as Pages, location, replaced, rewritten, reloaded, kept };
}

const ALL_NEW: Shipped = { rules: true, factions: true };
const OFF: Shipped = { rules: false, factions: false };
/** Rules has moved and Factions has not: what js/kt21-pages.js committed from 23 to 31 December 2026, and holds again if Factions is ever put back. */
const RULES_ON: Shipped = { rules: true, factions: false };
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

// The one test that follows what is committed in `shipped`. Turning a page on, or back off, changes its name and its first line.
test('kt21 pages: as committed, Rules and Factions are turned on', () => {
  const now = ALL_NEW;
  assert.ok(SOURCE.includes(`\tvar shipped = { rules: ${now.rules}, factions: ${now.factions} };\n`), 'the line of shipped in js/kt21-pages.js');
  const { pages, kept } = open('index.html');
  assert.deepEqual({ ...pages.shipped }, now);
  assert.equal(pages.KEY, KEY);
  // As a visitor gets it: no choice made, nothing on trial, nothing stored
  assert.deepEqual([pages.isNew('rules'), pages.isNew('factions'), pages.onTrial('rules'), pages.onTrial('factions'), kept.size], [now.rules, now.factions, false, false, 0]);
});

test('kt21 pages: an old page whose new one is not shipped sends no one anywhere, changes no address and stores nothing', () => {
  let cases = 0;
  const switched: Record<string, 'rules' | 'factions'> = { 'rules.html': 'rules', 'compendium.html': 'factions', 'faction.html': 'factions', 'killteam.html': 'factions' };
  for (const shipped of [OFF, RULES_ON, ALL_NEW]) {
    // With Rules shipped the other four still stay; with both shipped only Settings does
    for (const page of OLD_PAGES.filter((p) => !shipped[switched[p]])) {
      for (const rest of ['', '#cover', '?fa=IMP', '?fa=IMP&kt=KAS']) {
        for (const stored of [undefined, 'old', 'new']) {
          for (const storage of ['works', 'blocked', 'refuses'] as const) {
            cases++;
            const { replaced, rewritten, kept } = open(page + rest, { shipped, stored, storage });
            assert.deepEqual([replaced, rewritten], [[], []], page + rest);
            assert.deepEqual([...kept], stored === undefined ? [] : [[KEY, stored]], page + rest);
          }
        }
      }
    }
  }
  assert.equal(cases, (5 + 4 + 1) * 4 * 3 * 3);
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
    assert.deepEqual(open(from, { shipped: OFF }).rewritten, [site(to)], from);
    assert.deepEqual(open(from, { shipped: ALL_NEW, stored: 'old' }).rewritten, [site(to)], from);
    // Rules shipped, Factions not: a Factions page is the page they get anyway, the Rules page only for who chose Old
    const rules = from.includes('rules');
    assert.deepEqual(open(from, { shipped: RULES_ON }).rewritten, rules ? [] : [site(to)], from);
    assert.deepEqual(open(from, { shipped: RULES_ON, stored: 'old' }).rewritten, [site(to)], from);
  }
  for (const from of ['rules.html?old=0', 'rules.html?old', 'rules.html?old=11', 'rules.html?bold=1', 'rules.html#old=1']) {
    assert.deepEqual(open(from, { shipped: OFF }).rewritten, [], from);
    assert.equal(open(from, { shipped: RULES_ON }).replaced.length, 1, from);
    assert.equal(open(from, { shipped: ALL_NEW }).replaced.length, 1, from);
  }
});

// The app's half: where the app's own links to Kill Team 2021 lead (src/rulesets/kt21/oldPages.ts)

const hosted = (shipped?: Shipped, stored?: string, storage?: Storage, trial?: string, canTry?: Shipped) => {
  const { isNew } = open('app/index.html', { shipped, stored, storage, trial, canTry }).pages;
  return { hosted: true, root: '../', isNew };
};
const kt21 = (page: Page, id?: string): Route => ({ edition: 'kt21', page, id });
const STATES: Shipped[] = [
  { rules: false, factions: false }, { rules: true, factions: false }, { rules: false, factions: true }, ALL_NEW,
];

test('kt21 pages in the app: every menu entry leads where it led before the switch, but for Rules and Factions once they have moved, and every pill to its page or to the landing page', () => {
  // Written down by hand from App.tsx as it was before the switch: change a line only when a page moves on purpose.
  // Two purposes so far: `rules` and `factions` are where these lead, the two entries that have moved; and since WP-90 the KT21 pill leads
  // to the landing page from everywhere but Rules, Dice, Painting and Settings.
  const table = (rules: string): [from: string, to: string][] => [
    ['', '../index.html'], // also from the maps, which show home there
    ['factions', '../index.html'],
    ['faction/IMP', '../index.html'],
    ['team/IMP-KAS', '../index.html'],
    ['team/IMP-KAS/my-pack', '../index.html'],
    ['rosters', '../index.html'],
    ['roster/abc', '../index.html'],
    ['dashboard', '../index.html'],
    ['dashboard/abc', '../index.html'],
    ['rules', rules],
    ['rules/cover', rules], // the pill keeps the page, not the rule
    ['settings', '../settings.html'],
    ['settings/data', '../settings.html'],
    ['dice', '#kt21/dice'],
    ['paint', '#kt21/paint'],
    ['paint/orks.goffs', '#kt21/paint/orks.goffs'],
    ['paint/saved', '#kt21/paint/saved'],
    ['scheme/abc', '#kt21/scheme/abc'],
    ['scheme/abc/guide', '#kt21/scheme/abc/guide'],
  ];
  const states: [note: string, app: ReturnType<typeof hosted>, rules: string, factions?: string][] = [
    ['nothing shipped', hosted(OFF), '../rules.html'],
    ['Rules shipped', hosted(RULES_ON), '#kt21/rules'],
    ['Rules shipped, New chosen', hosted(RULES_ON, 'new'), '#kt21/rules'],
    ['Rules shipped, Old chosen', hosted(RULES_ON, 'old'), '../rules.html'],
    ['Rules shipped, Old chosen, storage blocked', hosted(RULES_ON, 'old', 'blocked'), '#kt21/rules'],
    ['Rules shipped, a trial left on with no other page to try', hosted(RULES_ON, undefined, undefined, '1', RULES_ON), '#kt21/rules'],
    ['both shipped', hosted(ALL_NEW), '#kt21/rules', '#kt21/factions'],
    ['both shipped, New chosen', hosted(ALL_NEW, 'new'), '#kt21/rules', '#kt21/factions'],
    ['both shipped, Old chosen', hosted(ALL_NEW, 'old'), '../rules.html'],
    ['both shipped, Old chosen, storage blocked', hosted(ALL_NEW, 'old', 'blocked'), '#kt21/rules', '#kt21/factions'],
    ['both shipped, a trial left on', hosted(ALL_NEW, undefined, undefined, '1'), '#kt21/rules', '#kt21/factions'],
    ['both shipped, a trial left on, Old chosen', hosted(ALL_NEW, 'old', undefined, '1'), '../rules.html'],
  ];
  for (const [note, app, rules, factions = '../compendium.html'] of states) {
    for (const from of ['kt18', 'kt24']) {
      for (const [address, to] of table(rules)) {
        assert.equal(addressOf(inEdition(parseHash(`#${from}/${address}`)!, 'kt21'), app), to, `${note}: ${from}/${address}`);
      }
    }

    const menu: Partial<Record<Page, string>> = {
      factions, dashboard: '../dashboard.html', rosters: '../rosters.html', paint: '#kt21/paint',
      maps: '../maps.html#kt21', rules, dice: '#kt21/dice', settings: '../settings.html',
    };
    for (const [page, to] of Object.entries(menu)) assert.equal(addressOf(kt21(page as Page), app), to, `${note}: ${page}`);
    assert.equal(addressOf(kt21('dashboard', 'abc'), app), '../dashboard.html', 'the old dashboard takes no game id');

    for (const edition of ['kt18', 'kt24'] as const) {
      for (const page of Object.keys(menu) as Page[]) {
        assert.equal(addressOf({ edition, page }, app), page === 'maps' ? `../maps.html#${edition}` : `#${edition}/${page}`, note);
      }
      assert.equal(addressOf({ edition, page: 'dashboard', id: 'abc' }, app), `#${edition}/dashboard/abc`, note);
    }
  }
});

test('the edition buttons of the old pages: to the landing page, but on Rules, Settings and Maps to the same page', () => {
  // No script rewrites these links, and scripts/check-links.ts drops what follows the "#"
  const home = ['app/index.html#kt18', 'index.html', 'app/index.html#kt24'];
  const table: Record<string, string[]> = {
    about: home, index: home, name: home,
    compendium: home, faction: home, killteam: home, dashboard: home, gallery: home, roster: home, rosters: home,
    rules: ['app/index.html#kt18/rules', 'rules.html', 'app/index.html#kt24/rules'],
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
    assert.equal(addressOf(route, hosted(OFF)), `../${old}`);
    assert.equal(addressOf(route, hosted(ALL_NEW)), routeHref(route));
    assert.equal(addressOf(route, hosted(ALL_NEW, 'old')), `../${old}`);
  };
  const keys = ruleKeys();
  assert.deepEqual([keys.length, factions.length, teams.length], [181, 9, 52]);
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
    // The old page takes old=1 out of its address again, unless it is still a new page for this visitor
    assert.deepEqual(open(address, { shipped: OFF }).rewritten, [site(oldPage(route))], address);
    assert.deepEqual(open(address, { shipped: ALL_NEW, stored: 'old' }).rewritten, [site(oldPage(route))], address);
    assert.deepEqual(open(address, { shipped: ALL_NEW }).rewritten, [], address);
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
  // The player's name, shared with the old pages on purpose, and the Into the Dark switch of the old Rules page, which is only read
  assert.deepEqual(found, ['store/settings.ts: ktdash21.username', 'store/settings.ts: ktdash21.rules.itd']);
});

/** Rules of the old page that a book lacks, once its page has moved or can be tried: links and bookmarks to them would find nothing. */
const missingKeys = (book: RuleBook, shipped: Shipped, canTry = OFF) => (shipped.rules || canTry.rules ? ruleKeys().filter((key) => !findRule(book, key)) : []);

test('kt21 pages in the app: the Rules page moves, or is tried, only when it has every rule of the old one', () => {
  const asIs = open('index.html').pages;
  assert.ok(asIs.shipped.rules || asIs.canTry.rules, 'the guard looks');
  assert.deepEqual([...missingKeys(KT21_RULES, asIs.shipped, asIs.canTry)], []); // a copy: the list is made in another vm context
  // The guard works: it misses a section taken out of the book (the first that the old page has too), and only then
  const first = KT21_RULES.sections.find((section) => ruleKeys().includes(section.id))!;
  const without = { ...KT21_RULES, sections: KT21_RULES.sections.filter((section) => section !== first) };
  assert.ok(missingKeys(without, ALL_NEW).includes(first.id));
  assert.ok(!missingKeys(KT21_RULES, ALL_NEW).includes(first.id));
  assert.deepEqual(missingKeys(without, { rules: false, factions: true }), []);
  assert.ok(missingKeys(without, OFF, { rules: true, factions: false }).includes(first.id));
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
function theLine(made: MadePage, text = 'This is the old page. Try the new page') {
  const [line, ...more] = made.lines();
  assert.ok(line && !more.length, 'one line');
  assert.equal(made.title.nextSibling, line, 'straight after the title');
  assert.equal(line.textContent, text);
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
      const { made, kept } = load(`${page}?old=1`, { ...TRIED, stored });
      noControls(made, page);
      // Settings waits for five taps on its title, because a page can be tried on one device (see the trial below)
      const settings = page === 'settings.html';
      assert.deepEqual([[...made.listeners.keys()], made.windowListeners.size, made.title.taps.length], settings ? [['DOMContentLoaded'], 0, 1] : [[], 0, 0], page);
      assert.deepEqual(made.body.children, [made.title, made.content], page);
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

// Trying a page on one device before it is shipped: `canTry` and TRIAL_KEY in js/kt21-pages.js. The first test and the one on the
// Factions pages follow the `canTry` that is committed there (never `shipped`); the others bring their own values, so letting another page be tried changes those two.

const TRIED = { shipped: OFF, canTry: { rules: true, factions: false } };
/** What a device may hold that does not mean "on". */
const NOT_ON = [undefined, '0', 'true', 'on', '', ' 1', '11'];
const CHOICES = [undefined, 'old', 'new'];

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

test('kt21 pages, trial: as committed, Rules and Factions can be tried, and no device tries anything unless it asked', () => {
  assert.match(SOURCE, /canTry = \{ rules: true, factions: true \}/);
  const { pages, kept } = open('index.html');
  assert.deepEqual({ ...pages.canTry }, { rules: true, factions: true });
  assert.equal(pages.TRIAL_KEY, TRIAL_KEY);
  assert.notEqual(pages.TRIAL_KEY, pages.KEY);
  assert.equal(pages.trying(), false);
  for (const page of ['rules', 'factions', undefined, 'settings', 'constructor']) assert.equal(pages.onTrial(page), false, page);
  assert.equal(kept.size, 0);
});

test('kt21 pages, trial: a page is on trial only when it can be tried, is not shipped, the device asked, and it is not opened from disk', () => {
  let cases = 0;
  for (const shipped of STATES) for (const canTry of STATES) for (const trial of [...NOT_ON, '1']) for (const stored of CHOICES) {
    for (const storage of ['works', 'blocked', 'refuses'] as const) {
      for (const from of ['https://example.test/index.html', 'http://127.0.0.1:8348/index.html', 'file:///C:/ktdash/index.html']) {
        cases++;
        const { pages } = open(from, { shipped, canTry, trial, stored, storage });
        const note = JSON.stringify({ shipped, canTry, trial, stored, storage, from });
        const works = storage === 'works';
        const disk = from.startsWith('file:');
        const trying = works && trial === '1';
        assert.equal(pages.trying(), trying, note);
        for (const page of ['rules', 'factions'] as const) {
          const onTrial = !shipped[page] && canTry[page] && trying && !disk;
          assert.equal(pages.onTrial(page), onTrial, note);
          assert.equal(pages.isNew(page), (shipped[page] || onTrial) && !(works && stored === 'old') && !disk, note);
        }
        for (const other of [undefined, 'settings', 'constructor']) {
          assert.deepEqual([pages.onTrial(other), pages.isNew(other)], [false, false], note);
        }
      }
    }
  }
  assert.equal(cases, 3456);
});

test('kt21 pages, trial: turning it on stores one key, turning it off removes it, and blocked storage does not throw', () => {
  const { pages, kept } = open('index.html', TRIED);
  pages.tryOut(true);
  assert.deepEqual([...kept], [[TRIAL_KEY, '1']]);
  assert.deepEqual([pages.trying(), pages.onTrial('rules'), pages.isNew('rules')], [true, true, true]);
  pages.choose('old');
  assert.deepEqual([pages.onTrial('rules'), pages.isNew('rules')], [true, false]);
  pages.tryOut(false);
  assert.deepEqual([...kept], [[KEY, 'old']]);
  assert.equal(pages.trying(), false);
  for (const other of ['1', 1, 'on', undefined, null]) {
    pages.tryOut(other as unknown as boolean);
    assert.deepEqual([...kept], [[KEY, 'old']], String(other));
  }
  for (const storage of ['blocked', 'refuses'] as const) {
    const stuck = open('index.html', { ...TRIED, storage }).pages;
    assert.doesNotThrow(() => { stuck.tryOut(true); stuck.tryOut(false); stuck.tryOut(true); });
    assert.deepEqual([stuck.trying(), stuck.isNew('rules')], [false, false]);
  }
});

test('kt21 pages, trial: with the trial on, the old Rules page hands over once, and the Factions pages stay in both halves', () => {
  const on = { ...TRIED, trial: '1' };
  const did = (address: string, options: Parameters<typeof open>[1] = on) => {
    const { replaced, rewritten } = open(address, options);
    return [replaced, rewritten];
  };
  const there = [[site('app/index.html#kt21/rules/cover')], []];
  assert.deepEqual(did('rules.html#cover'), there);
  assert.deepEqual(did('rules.html#cover', { ...on, stored: 'new' }), there);
  const elsewhere = ['compendium.html', 'faction.html?fa=IMP', 'killteam.html?fa=IMP&kt=KAS', 'settings.html', 'index.html', 'app/index.html#kt21/rules/cover', 'file:///C:/ktdash/rules.html'];
  for (const address of elsewhere) assert.deepEqual(did(address), [[], []], address);

  assert.deepEqual(did('rules.html?old=1#cover'), [[], []], 'the address keeps old=1, or a reload would leave the old page');
  assert.deepEqual(did('rules.html#cover', { ...on, stored: 'old' }), [[], []]);
  assert.deepEqual(did('rules.html?old=1#cover', { ...on, stored: 'old' }), [[], [site('rules.html#cover')]]);
  for (const trial of NOT_ON) assert.deepEqual(did('rules.html#cover', { ...TRIED, trial }), [[], []], trial);
  assert.deepEqual(did('rules.html#cover', { ...on, canTry: OFF }), [[], []]);

  // The app's half, and the old pages it sends to
  const app = hosted(TRIED.shipped, undefined, undefined, '1', TRIED.canTry);
  const stay: [Route, string][] = [
    [kt21('factions'), 'compendium.html'], [kt21('faction', 'IMP'), 'faction.html?fa=IMP'], [kt21('team', 'IMP-KAS'), 'killteam.html?fa=IMP&kt=KAS'],
  ];
  for (const [route, old] of stay) {
    assert.equal(isHere(route, true, app.isNew), false, old);
    assert.equal(addressOf(route, app), `../${old}`);
    for (const address of [old, oldPage(route, true)]) {
      const { made, replaced } = load(address, on);
      assert.deepEqual([made.lines(), replaced], [[], []], address);
    }
  }
});

test('kt21 pages, trial: both halves agree, for every rule, on a device that tries and on one that does not', () => {
  const keys = ruleKeys();
  assert.equal(keys.length, 181);
  for (const stored of CHOICES) {
    const tries = hosted(TRIED.shipped, stored, undefined, '1', TRIED.canTry);
    const doesNot = hosted(TRIED.shipped, stored, undefined, undefined, TRIED.canTry);
    const moved = stored !== 'old';
    for (const route of [kt21('rules'), ...keys.map((key) => kt21('rules', key))]) {
      const old = oldPage(route);
      const note = `${old} ${stored}`;
      assert.equal(isHere(route, true, tries.isNew), moved, note);
      assert.equal(addressOf(route, tries), moved ? routeHref(route) : `../${old}`, note);
      assert.deepEqual(open(old, { ...TRIED, stored, trial: '1' }).replaced, moved ? [site(`app/index.html${routeHref(route)}`)] : [], note);
      assert.equal(isHere(route, true, doesNot.isNew), false, note);
      assert.equal(addressOf(route, doesNot), `../${old}`, note);
      assert.deepEqual(open(old, { ...TRIED, stored }).replaced, [], note);
    }
  }
});

test('kt21 pages, trial: as committed, a device that tries gets the new Factions pages and can go back, and any other device what it had', () => {
  const old = ['compendium.html', ...factions.map((f) => `faction.html?fa=${f.factionid}`), ...teams.map((t) => `killteam.html?fa=${t.fa}&kt=${t.kt}`)];
  assert.equal(old.length, 1 + 9 + 52);
  // `canTry` as committed; `shipped` is this test's own, so that turning a page on or back off changes the first test alone
  const app = (stored?: string, trial?: string) => { const { isNew } = open('app/index.html', { shipped: RULES_ON, stored, trial }).pages; return { hosted: true, root: '../', isNew }; };
  for (const address of old) {
    const here = open('index.html').pages.appAddress(`/${address.split('?')[0]}`, address.slice(address.split('?')[0].length), '');
    const route = parseHash(here.slice(here.indexOf('#')))!;
    for (const stored of CHOICES) {
      for (const trial of [undefined, '1']) {
        const note = `${address} ${stored} ${trial}`;
        const moved = trial === '1' && stored !== 'old';
        const held = [...(stored === undefined ? [] : [[KEY, stored]]), ...(trial === undefined ? [] : [[TRIAL_KEY, trial]])];
        const direct = load(address, { shipped: RULES_ON, stored, trial });
        assert.deepEqual([direct.replaced, direct.rewritten, [...direct.kept]], [moved ? [site(here)] : [], [], held], note);
        assert.equal(addressOf(route, app(stored, trial)), moved ? routeHref(route) : `../${address}`, note);
        assert.equal(isHere(route, true, app(stored, trial).isNew), moved, note);
        // Sent to the old page by the new one: it stays there, and only a device that tries reads a line with the way back
        const sent = load(oldPage(route, true), { shipped: RULES_ON, stored, trial });
        assert.deepEqual([sent.replaced, [...sent.kept]], [[], held], note);
        if (trial) assert.equal(theLine(sent.made, 'This is the old page. Try the new page (not finished)').href(), here, note);
        else assert.deepEqual([sent.made.lines(), sent.made.listeners.size === 0 || [...sent.made.listeners.keys()].every((k) => k === 'DOMContentLoaded')], [[], true], note);
      }
    }
  }
  // The other old pages never hand over, tried or not
  for (const page of ['index', 'rosters', 'roster', 'dashboard', 'gallery', 'name', 'about', 'maps', 'printcards', 'printroster', 'settings']) {
    assert.deepEqual(load(`${page}.html`, { shipped: RULES_ON, trial: '1' }).replaced, [], page);
  }
  // Settings without the trial: as before, but for the five taps on its title, which nobody is told of
  const { made, kept } = load('settings.html', { shipped: RULES_ON });
  assert.deepEqual([theTrial(made), made.block.hidden, marked(made), made.lines(), kept.size, made.title.taps.length], [null, false, 'new', [], 0, 1]);
  tap(made, 5);
  assert.equal(theTrial(made)?.marked, 'off');
  assert.equal(kept.size, 0);
});

test('kt21 pages, trial: its setting is on no page unless someone asked for it', () => {
  for (const end of ['', '?old=1', '?try=0', '?try', '?try=11', '?retry=1', '?try=true', '#try=1', '?Try=1']) {
    for (const stored of CHOICES) {
      const { made, kept, reloaded } = load(`settings.html${end}`, { ...TRIED, stored });
      assert.equal(theTrial(made), null, end);
      assert.equal(made.block.hidden, true, end);
      assert.equal(made.content.children.length, 1, end);
      assert.deepEqual([...kept], stored === undefined ? [] : [[KEY, stored]], end);
      assert.deepEqual(reloaded, [], end);
    }
  }
  const others = ['rules.html?try=1', 'compendium.html?try=1', 'faction.html?fa=IMP&try=1', 'killteam.html?fa=IMP&kt=KAS&try=1', 'index.html?try=1', 'app/index.html?try=1#kt21/settings', 'file:///C:/ktdash/settings.html?try=1'];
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
    assert.equal(made.block.hidden, true, address);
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
  assert.equal(made.block.hidden, false);
  assert.equal(marked(made), 'new');
  made.fire('click', made.oldButton);
  assert.deepEqual([...kept], [...also, [TRIAL_KEY, '1'], [KEY, 'old']]);
  assert.equal(reloaded.length, 0);
  made.fire('click', theTrial(made)!.off);
  assert.deepEqual([...kept], [...also, [KEY, 'old']]);
  assert.equal(reloaded.length, 1);

  const back = load('settings.html', { ...TRIED, also, trial: '1' });
  back.made.fire('click', theTrial(back.made)!.off);
  assert.deepEqual([...back.kept], also);

  for (const storage of ['blocked', 'refuses'] as const) {
    const stuck = load('settings.html?try=1', { ...TRIED, storage });
    assert.doesNotThrow(() => stuck.made.fire('click', theTrial(stuck.made)!.on));
    assert.equal(theTrial(stuck.made)?.marked, 'off');
    assert.equal(stuck.pages.trying(), false);
  }
});

test('kt21 pages, trial: while it is on, Settings always shows it and the old Rules page says the new one is not finished', () => {
  const on = { ...TRIED, trial: '1' };
  for (const address of ['settings.html', 'settings.html?old=1', 'settings.html?try=0']) {
    const { made } = load(address, on);
    assert.equal(theTrial(made)?.marked, 'on', address);
    assert.equal(made.title.taps.length, 0, address);
  }
  const unfinished = 'This is the old page. Try the new page (not finished)';
  assert.equal(theLine(load('rules.html', { ...on, stored: 'old' }).made, unfinished).href(), 'app/index.html#kt21/rules');
  const { made, kept, replaced } = load('rules.html?old=1#cover', on);
  const { link, href } = theLine(made, unfinished);
  assert.equal(href(), 'app/index.html#kt21/rules/cover');
  made.fire('click', link);
  assert.deepEqual([...kept], [[TRIAL_KEY, '1'], [KEY, 'new']]);
  assert.deepEqual(replaced, [site('app/index.html#kt21/rules/cover')]);

  for (const stored of CHOICES) assert.deepEqual(load('rules.html?old=1', { ...TRIED, stored }).made.lines(), [], 'the trial is off');
  theLine(load('rules.html?old=1', { ...on, shipped: { rules: true, factions: false } }).made); // shipped: the usual words
});

test('kt21 pages, trial: with no page left to try nothing is offered, but a trial left on can still be turned off', () => {
  const rules = { rules: true, factions: false };
  for (const state of [{ shipped: OFF, canTry: OFF }, { shipped: rules, canTry: rules }, { shipped: ALL_NEW, canTry: ALL_NEW }]) {
    const note = JSON.stringify(state);
    const { made } = load('settings.html?try=1', state);
    assert.equal(made.title.taps.length, 0, note);
    tap(made, 6);
    assert.equal(theTrial(made), null, note);

    const left = load('settings.html', { ...state, trial: '1' });
    assert.equal(theTrial(left.made)?.marked, 'on', note);
    assert.deepEqual([left.pages.onTrial('rules'), left.pages.onTrial('factions')], [false, false], note);
    left.made.fire('click', theTrial(left.made)!.off);
    assert.deepEqual([left.kept.size, left.reloaded.length], [0, 1], note);
  }
});

// A browser that cannot run the app (WP-37): for it no page is new. These bring their own state.

/** NEEDS as the script holds it. */
function needs(): string[] {
  const list = /\n\tvar NEEDS = (\[[^\]]*\]);\n/.exec(SOURCE);
  assert.ok(list, 'NEEDS found in js/kt21-pages.js');
  return [...(vm.runInNewContext(list[1]) as string[])]; // a copy: the list is made in another vm context
}
/** Each need missing by itself, and all of them together. */
const tooOld = (): string[][] => [...needs().map((need) => [need]), needs()];
const SOME_ON: Shipped = { rules: true, factions: false };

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

test('kt21 pages, old browser: no old page hands over, whatever is shipped, tried or stored, and nothing is stored', () => {
  const addresses = ['rules.html', 'rules.html#cover', 'rules', 'compendium.html', 'faction.html?fa=IMP', 'killteam.html?fa=IMP&kt=KAS', 'a/b/rules.html#cover'];
  let cases = 0;
  for (const lacks of tooOld()) {
    for (const state of [{ shipped: ALL_NEW }, { shipped: SOME_ON }, { shipped: OFF, canTry: ALL_NEW, trial: '1' }, { shipped: SOME_ON, canTry: ALL_NEW, trial: '1' }]) {
      for (const stored of CHOICES) {
        for (const storage of ['works', 'blocked', 'refuses'] as const) {
          const device = { ...state, stored, storage, lacks };
          const held = [...(stored === undefined ? [] : [[KEY, stored]]), ...(state.trial === undefined ? [] : [[TRIAL_KEY, state.trial]])];
          for (const address of addresses) {
            cases++;
            const note = `${address} without ${lacks} ${stored} ${storage}`;
            const { pages, replaced, rewritten, kept } = open(address, device);
            assert.deepEqual([replaced, rewritten], [[], []], note);
            assert.deepEqual([pages.isNew('rules'), pages.isNew('factions'), pages.onTrial('rules'), pages.onTrial('factions')], [false, false, false, false], note);
            assert.deepEqual([...kept], held, note);
            // Sent there with old=1: it is the page they get anyway, so the address is put back, as for a device that chose Old
            const [path, hash = ''] = address.split('#');
            const sent = open(`${path}${path.includes('?') ? '&' : '?'}old=1${hash && `#${hash}`}`, device);
            assert.deepEqual([sent.replaced, sent.rewritten], [[], [site(address)]], note);
            assert.deepEqual([...sent.kept], held, note);
          }
        }
      }
    }
  }
  assert.equal(cases, 4 * 4 * 3 * 3 * 7);
  // The same browser with everything it needs is handed over: the cases above test the browser and not the state
  assert.deepEqual(open('rules.html#cover', { shipped: SOME_ON }).replaced, [site('app/index.html#kt21/rules/cover')]);
  assert.deepEqual(open('rules.html#cover', { shipped: OFF, canTry: ALL_NEW, trial: '1' }).replaced, [site('app/index.html#kt21/rules/cover')]);
  // In the app's half nothing is new either, should the app start there after all: every link leads to an old page
  for (const lacks of tooOld()) {
    const app = { hosted: true, root: '../', isNew: open('app/index.html', { shipped: ALL_NEW, lacks }).pages.isNew };
    for (const route of [kt21('rules'), kt21('rules', 'cover'), kt21('factions'), kt21('team', 'IMP-KAS')]) {
      assert.equal(isHere(route, true, app.isNew), false, route.page);
      assert.equal(addressOf(route, app), `../${oldPage(route)}`, route.page);
    }
  }
});

test('kt21 pages, old browser: no line on an old page, and neither setting on Settings, however it is asked for', () => {
  for (const lacks of tooOld()) {
    for (const state of [{ shipped: ALL_NEW }, { shipped: SOME_ON, canTry: ALL_NEW }, { shipped: OFF, canTry: ALL_NEW }]) {
      for (const trial of [undefined, '1']) {
        for (const stored of CHOICES) {
          for (const page of [...OLD_PAGES, 'rules.html?old=1#cover', 'settings.html?try=1']) {
            const note = `${page} without ${lacks} ${trial} ${stored}`;
            const { made, kept, reloaded } = load(page, { ...state, trial, stored, lacks });
            noControls(made, note);
            assert.equal(made.windowListeners.size, 0, note);
            // Not after six taps on the title either: the script did not listen
            assert.equal(made.title.taps.length, 0, note);
            tap(made, 6);
            assert.equal(theTrial(made), null, note);
            assert.deepEqual(made.body.children, [made.title, made.content], note);
            // What the device held stays as it was, a trial left on included: it does nothing there
            assert.deepEqual([...kept], [...(stored === undefined ? [] : [[KEY, stored]]), ...(trial === undefined ? [] : [[TRIAL_KEY, trial]])], note);
            assert.deepEqual(reloaded, [], note);
          }
        }
      }
    }
  }
  // The same pages in a browser that can run the app do get them
  assert.equal(load('settings.html', { shipped: SOME_ON }).made.block.hidden, false);
  assert.ok(theTrial(load('settings.html?try=1', { shipped: OFF, canTry: ALL_NEW }).made));
  theLine(load('rules.html?old=1', { shipped: SOME_ON }).made);
});

test('kt21 pages, trial: the script names two keys of its own and none that a visitor saved', () => {
  assert.deepEqual([...SOURCE.matchAll(/['"`](ktdash[^'"`]*)['"`]/g)].map((m) => m[1]).filter((k, i, all) => all.indexOf(k) === i), [KEY, TRIAL_KEY]);
  for (const word of ['ktdash21', 'kt-app.', 'indexedDB', 'sessionStorage', 'document.cookie', 'innerHTML']) assert.ok(!SOURCE.includes(word), word);
  assert.deepEqual([...SOURCE.matchAll(/localStorage\.(\w+)/g)].map((m) => m[1]), ['getItem', 'setItem', 'getItem', 'setItem', 'removeItem']);
});

// Rules is on for everyone (WP-35). These bring their own state, as the trial's tests do.

/** Every link to the old Rules page in the old pages' own files: [file, the key after #]. */
function linksToRules(): [file: string, key: string][] {
  const pages = readdirSync(new URL('../../', import.meta.url)).filter((f) => f.endsWith('.html'));
  return pages.flatMap((file) => [...read(file).matchAll(/href="rules\.html(?:#([^"]*))?"/g)].map((m): [string, string] => [file, m[1] ?? '']));
}

test('kt21 pages, Rules on: both halves agree for every rule, whatever the device has stored, and the Factions pages stay', () => {
  const keys = ruleKeys();
  assert.equal(keys.length, 181);
  let cases = 0;
  // A damaged choice counts as none: only the exact word old keeps the old page
  for (const stored of [...CHOICES, '', 'OLD', '{']) for (const trial of [undefined, '1', '0']) for (const storage of ['works', 'blocked', 'refuses'] as const) {
    cases++;
    const app = hosted(RULES_ON, stored, storage, trial, RULES_ON);
    const moved = !(storage === 'works' && stored === 'old');
    const device = { shipped: RULES_ON, canTry: RULES_ON, stored, trial, storage };
    const held = [...(stored === undefined ? [] : [[KEY, stored]]), ...(trial === undefined ? [] : [[TRIAL_KEY, trial]])];
    for (const route of [kt21('rules'), ...keys.map((key) => kt21('rules', key))]) {
      const old = oldPage(route);
      const note = `${old} ${stored} ${trial} ${storage}`;
      assert.equal(isHere(route, true, app.isNew), moved, note);
      assert.equal(addressOf(route, app), moved ? routeHref(route) : `../${old}`, note);
      // The old address: one hand-over to the same rule, or none
      const direct = open(old, device);
      assert.deepEqual([direct.replaced, direct.rewritten], [moved ? [site(`app/index.html${routeHref(route)}`)] : [], []], note);
      // Sent there by the app, or by an address with old=1: never handed back, and old=1 goes only for who chose Old
      const sent = open(oldPage(route, true), device);
      assert.deepEqual([sent.replaced, sent.rewritten], [[], moved ? [] : [site(old)]], note);
      assert.deepEqual([[...direct.kept], [...sent.kept]], [held, held], note); // nothing is stored on the way
    }
    for (const route of [kt21('factions'), kt21('faction', 'IMP'), kt21('team', 'IMP-KAS')]) {
      assert.equal(isHere(route, true, app.isNew), false, route.page);
      assert.equal(addressOf(route, app), `../${oldPage(route)}`, route.page);
      assert.deepEqual(open(oldPage(route), device).replaced, [], route.page);
    }
  }
  assert.equal(cases, 54);
  // From disk the old page stays, and so does a copy of the site without the script in the app
  assert.deepEqual(open('file:///C:/ktdash/rules.html#cover', { shipped: RULES_ON }).replaced, []);
  assert.equal(isHere(kt21('rules', 'cover'), true, () => false), false);
});

test('kt21 pages, Rules on: every link to the Rules page on the old pages opens a rule the new page has', () => {
  const links = linksToRules();
  const plain = links.filter(([, key]) => !key).map(([file]) => file);
  // The menu of thirteen pages, the tile of the home page, one sentence of About & Help and the KT21 button of the Rules page itself
  assert.deepEqual(plain.sort(), [
    'about.html', 'about.html', 'compendium.html', 'dashboard.html', 'faction.html', 'gallery.html', 'index.html', 'index.html', 'killteam.html',
    'maps.html', 'name.html', 'roster.html', 'rosters.html', 'rules.html', 'rules.html', 'settings.html',
  ]);
  const keyed = links.filter(([, key]) => key);
  assert.ok(keyed.every(([file]) => file === 'about.html'));
  assert.deepEqual(keyed.map(([, key]) => key), [
    'first-game', 'line-of-sight', 'tokens', 'critical-ops', 'sentries', 'killzone-terrain', 'killzone-register', 'jungle', 'spec-ops', 'allied-games',
    'house-rules', 'spec-ops',
  ]);
  for (const [file, key] of links) {
    const { replaced } = open(`rules.html${key && `#${key}`}`, { shipped: RULES_ON });
    assert.deepEqual(replaced, [site(`app/index.html#kt21/rules${key && `/${key}`}`)], `${file} ${key}`);
    const route = parseHash(replaced[0].slice(replaced[0].indexOf('#')))!;
    assert.deepEqual([route.edition, route.page, route.id], ['kt21', 'rules', key || undefined]);
    if (key) assert.ok(findRule(KT21_RULES, key), `${file}: ${key} is in the app's rules`);
  }
});

test('kt21 pages, Rules on: the old Rules page stays published and kept for offline use, with the way back to it', () => {
  const list = /var CORE = (\[[\s\S]*?\]);/.exec(read('sw.js'));
  assert.ok(list, 'CORE found in sw.js');
  const core = JSON.parse(list[1]) as string[];
  for (const file of ['rules.html', 'js/rules.js', 'css/rules.css', 'js/kt21-pages.js', 'settings.html', 'app/index.html']) {
    assert.equal(core.filter((f) => f === file).length, 1, file);
    assert.ok(read(file).length > 0, file);
  }
  // The old page is still a page of its own: it draws its rules itself
  assert.match(read('rules.html'), /<div id="rulesContent" ng-non-bindable>/);
  assert.match(read('rules.html'), /<script src="js\/rules\.js"><\/script>/);
  // The way back and the choice: the line under the new page's title, and the setting
  assert.match(read('kt-app/src/ui/screens/Rules.tsx'), /<TitleBar icon="book">Rules<\/TitleBar>\s*<OldPageLink \/>/);
  const { made, kept } = load('settings.html', { shipped: RULES_ON });
  assert.equal(made.block.hidden, false);
  assert.equal(marked(made), 'new');
  made.fire('click', made.oldButton);
  assert.deepEqual([...kept], [[KEY, 'old']]);
});

test('kt21 pages, Rules on: nothing says "not finished" any more, and the trial has nothing left to offer', () => {
  const tried: Shipped = { rules: true, factions: false }; // `canTry` as it was when Rules shipped: it need not change when a page ships
  // A device that never tried: no setting of the trial, however it is asked for
  for (const address of ['settings.html', 'settings.html?try=1']) {
    const { made, kept } = load(address, { shipped: RULES_ON, canTry: tried });
    assert.equal(made.title.taps.length, 0, address);
    tap(made, 6);
    assert.equal(theTrial(made), null, address);
    assert.equal(made.block.hidden, false, address);
    assert.equal(kept.size, 0, address);
  }
  // A device that left the trial on: the new page is not "on trial" there either, and both lines use the usual words
  for (const stored of CHOICES) {
    const on = { shipped: RULES_ON, canTry: tried, trial: '1', stored };
    const { pages } = open('app/index.html#kt21/rules', on);
    assert.deepEqual([pages.trying(), pages.onTrial('rules'), pages.isNew('rules')], [true, false, stored !== 'old'], stored);
    theLine(load('rules.html?old=1#cover', on).made, 'This is the old page. Try the new page');
    const settings = load('settings.html', on);
    assert.equal(theTrial(settings.made)?.marked, 'on');
    settings.made.fire('click', theTrial(settings.made)!.off);
    assert.deepEqual([...settings.kept], stored === undefined ? [] : [[KEY, stored]]);
    assert.equal(settings.reloaded.length, 1);
  }
  // The new page's own line takes its words from onTrial, which is false for a shipped page
  const line = read('kt-app/src/ui/components/OldPageLink.tsx');
  assert.match(line, /const trial = window\.KT21Pages\?\.onTrial\?\.\(switchOf\(route\.page\)\) \?\? false;/);
  assert.match(line, /\{trial \? 'This page is not finished\. You are trying it on this device\.' : 'This page is new\.'\}/);
});

test('kt21 pages, Rules on: the dice calculator no longer says that Rules is on the KTDash pages', () => {
  const screen = read('kt-app/src/ui/screens/Rules.tsx');
  assert.ok(!screen.includes('is on the KTDash pages'));
  assert.match(screen, /Shooting and fighting odds with the KT21 weapon rules\. Everything else for Kill Team 2021:\{' '\}/);
  // Its four links still go through the switch, so each leads to the page a visitor gets
  for (const page of ['factions', 'rosters', 'dashboard', 'rules']) assert.ok(screen.includes(`<a href={pageHref({ edition, page: '${page}' })}>`), page);
});

// Factions is on for everyone too (WP-147). These bring their own state as well.

/** The 62 addresses that move with Factions: the list, nine factions, 52 kill teams. */
const FACTION_ROUTES: Route[] = [kt21('factions'), ...factions.map((f) => kt21('faction', f.factionid)), ...teams.map((t) => kt21('team', `${t.fa}-${t.kt}`))];

test('kt21 pages, Factions on: both halves agree for the list, every faction and every kill team, whatever the device has stored', () => {
  assert.equal(FACTION_ROUTES.length, 1 + 9 + 52);
  let cases = 0;
  for (const stored of [...CHOICES, '', 'OLD', '{']) for (const trial of [undefined, '1', '0']) for (const storage of ['works', 'blocked', 'refuses'] as const) {
    cases++;
    const app = hosted(ALL_NEW, stored, storage, trial);
    const moved = !(storage === 'works' && stored === 'old');
    const device = { shipped: ALL_NEW, stored, trial, storage };
    const held = [...(stored === undefined ? [] : [[KEY, stored]]), ...(trial === undefined ? [] : [[TRIAL_KEY, trial]])];
    for (const route of FACTION_ROUTES) {
      const old = oldPage(route);
      const note = `${old} ${stored} ${trial} ${storage}`;
      assert.equal(isHere(route, true, app.isNew), moved, note);
      assert.equal(addressOf(route, app), moved ? routeHref(route) : `../${old}`, note);
      const direct = open(old, device);
      assert.deepEqual([direct.replaced, direct.rewritten], [moved ? [site(`app/index.html${routeHref(route)}`)] : [], []], note);
      // Sent there by "Use the old page": never handed back, and old=1 goes only for who chose Old
      const sent = open(oldPage(route, true), device);
      assert.deepEqual([sent.replaced, sent.rewritten], [[], moved ? [] : [site(old)]], note);
      assert.deepEqual([[...direct.kept], [...sent.kept]], [held, held], note); // nothing is stored on the way
    }
  }
  assert.equal(cases, 54);
  assert.deepEqual(open('file:///C:/ktdash/killteam.html?fa=IMP&kt=KAS', { shipped: ALL_NEW }).replaced, []);
});

test('kt21 pages, Factions on: the app has every faction and kill team under the id the old address gives, and none for a wrong one', () => {
  const pack = convertKtdash21(parseKt21Data(read('data/kt21.js')));
  const landsOn = (address: string) => { const [to] = open(address, { shipped: ALL_NEW }).replaced; return parseHash(to.slice(to.indexOf('#')))!; };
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

test('kt21 pages, Factions on: every link to an old Factions page is one of these, and each hands over', () => {
  const pages = readdirSync(new URL('../../', import.meta.url)).filter((f) => f.endsWith('.html'));
  const links = pages.flatMap((file) => [...read(file).matchAll(/href="((?:compendium|faction|killteam)\.html[^"]*)"/g)].map((m): [string, string] => [file, m[1]]));
  const count = (is: (href: string) => boolean) => { const n: Record<string, number> = {}; for (const [file, href] of links) if (is(href)) n[file.replace('.html', '')] = (n[file.replace('.html', '')] ?? 0) + 1; return n; };
  // The menu of thirteen pages, the tile of the home page, one sentence of About & Help
  assert.deepEqual(count((h) => h === 'compendium.html'), {
    about: 2, compendium: 1, dashboard: 1, faction: 1, gallery: 1, index: 2, killteam: 1, maps: 1, name: 1, roster: 1, rosters: 1, rules: 1, settings: 1,
  });
  assert.deepEqual(count((h) => h.startsWith('faction.html?fa={{')), { compendium: 1, killteam: 1 });
  assert.deepEqual(count((h) => h.startsWith('killteam.html?fa={{')), { compendium: 1, faction: 1, gallery: 1, roster: 1, rosters: 1 });
  assert.equal(links.length, 15 + 2 + 5);
  for (const [file, href] of links) {
    const address = href.replace(/\{\{[^}]*factionid[^}]*\}\}/, 'IMP').replace(/\{\{[^}]*killteamid[^}]*\}\}/, 'KAS');
    assert.ok(!address.includes('{{'), `${file}: ${href}`);
    // Both ids are in the link, so it opens the faction or the kill team itself and not the list
    const to = href.startsWith('killteam') ? 'team/IMP-KAS' : href.startsWith('faction') ? 'faction/IMP' : 'factions';
    assert.deepEqual(open(address, { shipped: ALL_NEW }).replaced, [site(`app/index.html#kt21/${to}`)], `${file}: ${href}`);
    assert.deepEqual(open(address, { shipped: ALL_NEW, stored: 'old' }).replaced, [], `${file}: ${href}, Old`);
  }
});

test('kt21 pages, Factions on: the three old pages stay published and kept for offline use, with the way back on every new one', () => {
  const list = /var CORE = (\[[\s\S]*?\]);/.exec(read('sw.js'));
  assert.ok(list, 'CORE found in sw.js');
  const core = JSON.parse(list[1]) as string[];
  for (const file of ['compendium.html', 'faction.html', 'killteam.html', 'data/kt21.js', 'data/kt21-sources.js', 'js/app.js', 'js/local-api.js']) assert.equal(core.filter((f) => f === file).length, 1, file);
  // Each old page still draws itself
  for (const [file, part] of [['compendium.html', 'ng-repeat="faction in factions"'], ['faction.html', 'ng-repeat="killteam in faction.killteams"'], ['killteam.html', 'ng-repeat="fireteam in killteam.fireteams"']]) assert.ok(read(file).includes(part), file);
  // "Use the old page" stands under the title of the list, a faction, a kill team, and "not found"
  const screens = read('kt-app/src/ui/screens/Factions.tsx').split(/^(?:export )?function /m);
  for (const name of ['FactionsScreen', 'FactionScreen', 'TeamScreen', 'NotFound']) {
    const code = screens.find((s) => s.startsWith(`${name}(`)) ?? '';
    assert.equal(code.split('<OldPageLink />').length, 2, name);
    assert.match(code, /<TitleBar [\s\S]*?<\/TitleBar>\s*<OldPageLink \/>/, name);
  }
});

test('kt21 pages, Factions on: nothing says "not finished" any more, and only a trial left on still shows its setting, to be turned off', () => {
  const both: Shipped = { rules: true, factions: true }; // `canTry` as it was when Factions shipped
  for (const address of ['settings.html', 'settings.html?try=1']) {
    const { made, kept } = load(address, { shipped: ALL_NEW, canTry: both });
    assert.equal(made.title.taps.length, 0, address);
    tap(made, 6);
    assert.equal(theTrial(made), null, address);
    assert.deepEqual([made.block.hidden, marked(made), kept.size], [false, 'new', 0], address);
  }
  for (const stored of CHOICES) {
    const on = { shipped: ALL_NEW, canTry: both, trial: '1', stored };
    for (const [old, id] of [['compendium.html', 'factions'], ['faction.html?fa=IMP', 'faction/IMP'], ['killteam.html?fa=IMP&kt=KAS', 'team/IMP-KAS']]) {
      const { made, pages } = load(`${old}${old.includes('?') ? '&' : '?'}old=1`, on);
      assert.equal(theLine(made, 'This is the old page. Try the new page').href(), `app/index.html#kt21/${id}`);
      assert.deepEqual([pages.onTrial('factions'), pages.isNew('factions')], [false, stored !== 'old']);
    }
    const settings = load('settings.html', on);
    assert.equal(theTrial(settings.made)?.marked, 'on');
    settings.made.fire('click', theTrial(settings.made)!.off);
    assert.deepEqual([...settings.kept], stored === undefined ? [] : [[KEY, stored]]); // the choice stays
    assert.equal(settings.reloaded.length, 1);
    const after = load('settings.html', { ...on, trial: undefined });
    assert.equal(theTrial(after.made), null, 'gone for good');
    assert.equal(after.pages.isNew('factions'), stored !== 'old', 'the new pages stay');
  }
});
