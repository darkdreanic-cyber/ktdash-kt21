// One menu on every Kill Team 2021 page. KTDash's own pages carry it nine times, written by hand; the app draws
// its own from src/ui/nav.ts. Nothing but this file holds the two together: the same entries, order, words and icons,
// each leading to the same page from either side.
// (Nothing here may import src/site.ts or src/App.tsx: they need import.meta.env, which node --test does not have.)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import vm from 'node:vm';
import { addressOf } from '../src/rulesets/kt21/oldPages.ts';
import { PAGES, type Page, type Route } from '../src/store/route.ts';
import { navLinks, navOf } from '../src/ui/nav.ts';

const ROOT = new URL('../../', import.meta.url);
const read = (p: string) => readFileSync(new URL(p, ROOT), 'utf8');
const SITE = 'https://example.test/';

// ---- The old pages' side: read from the files themselves

interface OldEntry { label: string; icon: string; title?: string; href: string; marked?: string; page?: string }

/** What the reading below did not understand. The first test wants it empty. */
const ODD: string[] = [];

/** The entries of a page's menu, or nothing when the page has no menu. */
function menuOf(file: string): OldEntry[] | undefined {
  const nav = /<nav class="navbar[\s\S]*?<\/nav>/.exec(read(file));
  if (!nav) return undefined;
  const list = /<ul class="navbar-nav[^"]*">([\s\S]*?)<\/ul>/.exec(nav[0])?.[1] ?? '';
  const entries = [...list.matchAll(/<li class="nav-item"><a class="([^"]*)"((?: [\w-]+="[^"]*")*)><span class="fas fa-([\w-]+) fa-fw"><\/span>&nbsp;([^<]+)<\/a><\/li>/g)].map((m) => {
    const attrs = new Map([...m[2].matchAll(/ ([\w-]+)="([^"]*)"/g)].map((a) => [a[1], a[2]] as const));
    const classes = m[1].split(' ');
    if (!classes.includes('nav-link')) ODD.push(`${file}: ${m[4]} is no nav-link`);
    if (classes.includes('active') !== attrs.has('aria-current')) ODD.push(`${file}: ${m[4]} is marked for the eye or for a screen reader, not for both`);
    for (const name of attrs.keys()) if (!['href', 'title', 'aria-current', 'data-page'].includes(name)) ODD.push(`${file}: ${m[4]} has ${name}`);
    return { label: m[4], icon: m[3], title: attrs.get('title'), href: attrs.get('href') ?? '', marked: attrs.get('aria-current'), page: attrs.get('data-page') };
  });
  if (entries.length !== list.split('<li').length - 1 || !entries.length) ODD.push(`${file}: an entry of the menu was not read`);
  return entries;
}

const HTML = readdirSync(ROOT).filter((f) => f.endsWith('.html')).sort();
const MENUS = new Map(HTML.flatMap((f) => { const m = menuOf(f); return m ? [[f, m] as const] : []; }));
/** What to do when the two sides differ: printed with the first difference. */
const BOTH = 'The Kill Team 2021 menu is written by hand in nine root pages (index.html and its neighbours) and once in the app (kt-app/src/ui/nav.ts): change an entry on both sides in one commit.';
function sameMenu(actual: unknown, expected: unknown, where: string) {
  try {
    assert.deepEqual(actual, expected);
  } catch (e) {
    throw new Error(`${BOTH}\nThey differ in ${where}. ${(e as Error).message}`, { cause: e });
  }
}
const words = (entries: readonly { label: string; icon: string; title?: string }[]) => entries.map((e) => [e.label, e.icon, e.title]);

test('old pages: nine carry the menu, and it is the same list in every one', () => {
  assert.deepEqual(ODD, []);
  assert.deepEqual([...MENUS.keys()], [
    'about.html', 'dashboard.html', 'gallery.html', 'index.html', 'maps.html', 'name.html', 'roster.html', 'rosters.html', 'settings.html',
  ]);
  assert.deepEqual(HTML.filter((f) => !MENUS.has(f)), ['compendium.html', 'faction.html', 'killteam.html', 'printcards.html', 'printroster.html', 'rules.html']);
  const model = MENUS.get('index.html')!;
  assert.deepEqual(model.map((e) => e.label), ['Factions', 'Play', 'My Rosters', 'Maps', 'Rules', 'Names', 'Painting', 'Dice', 'Settings']);
  for (const [file, menu] of MENUS) {
    sameMenu(words(menu), words(model), `${file} (+) and index.html (-)`);
    // The Maps page names its own edition; without one the map tool shows Kill Team 2021 (fromHash in js/maptool.js)
    assert.deepEqual(menu.map((e) => e.href), model.map((e) => (file === 'maps.html' && e.href === 'maps.html' ? 'maps.html#kt21' : e.href)), file);
  }
});

/** The entry each old page marks as the one you are on. Home and About & Help are in no menu. */
const MARKED: Record<string, string | undefined> = {
  'index.html': undefined, 'about.html': undefined,
  'dashboard.html': 'Play',
  'rosters.html': 'My Rosters', 'roster.html': 'My Rosters', 'gallery.html': 'My Rosters',
  'maps.html': 'Maps', 'name.html': 'Names', 'settings.html': 'Settings',
};

test('old pages: each marks the entry of the page it is, and no other', () => {
  assert.deepEqual(Object.keys(MARKED).sort(), [...MENUS.keys()]);
  for (const [file, menu] of MENUS) {
    assert.deepEqual(menu.filter((e) => e.marked).map((e) => e.label), MARKED[file] ? [MARKED[file]] : [], file);
  }
});

// ---- The app's side

const hosted = { hosted: true, root: '../', href: (to: Route) => addressOf(to, { hosted: true, root: '../' }) };
const alone = { hosted: false, root: './', href: (to: Route) => addressOf(to, { hosted: false, root: './' }) };

test('kt21: the menu of the app is the menu of the old pages: the same entries, order, words and icons', () => {
  const model = MENUS.get('index.html')!;
  for (const page of PAGES) {
    sameMenu(words(navLinks({ edition: 'kt21', page }, hosted)), words(model), 'the app (+) and index.html (-)');
  }
  // A build without KTDash's own pages has no Names page: the same list without it
  assert.deepEqual(words(navLinks({ edition: 'kt21', page: 'dice' }, alone)), words(model.filter((e) => e.label !== 'Names')));
  assert.deepEqual(navOf('kt21').filter((e) => e.old).map((e) => [e.label, e.old]), [['Names', 'name.html']]);
  assert.equal(new Set(navLinks({ edition: 'kt21', page: 'dice' }, hosted).map((l) => l.key)).size, model.length, 'a key for each entry');
});

// ---- Where an entry leads, through the tiny pages behind the old addresses (kt21-pages.test.ts tries those one by one)

/** Opens an address as a browser would: where the visitor is afterwards. */
function open(address: string): string {
  const at = new URL(address, SITE);
  let landed = at.href;
  const own = /<script>\n([\s\S]*?)<\/script>\n\t<\/head>/.exec(at.pathname.endsWith('.html') && !at.pathname.includes('/app/') ? read(at.pathname.slice(1)) : '')?.[1];
  const page: Record<string, unknown> = {
    location: { protocol: at.protocol, pathname: at.pathname, search: at.search, hash: at.hash, href: at.href, replace: (to: string) => { landed = new URL(to, at).href; } },
    localStorage: { getItem: () => null, removeItem: () => { /* nothing is kept */ } },
  };
  page.window = page;
  vm.createContext(page);
  vm.runInContext(read('js/kt21-pages.js'), page);
  if (own?.includes('appAddress')) vm.runInContext(own, page);
  return landed === `${SITE}maps.html` ? `${SITE}maps.html#kt21` : landed; // the Maps page without an edition shows Kill Team 2021
}

test('kt21: every entry leads to the same page from an old page and from the app', () => {
  const app = navLinks({ edition: 'kt21', page: 'dice' }, hosted).map((l) => l.href);
  const there = app.map((href) => new URL(href, `${SITE}app/index.html`).href);
  // The app's own entries lead there at once: none relies on an old address to hand the visitor back
  assert.deepEqual(there.map(open), there);
  for (const page of PAGES) assert.deepEqual(navLinks({ edition: 'kt21', page }, hosted).map((l) => l.href), app, page);
  for (const [file, menu] of MENUS) assert.deepEqual(menu.map((e) => open(new URL(e.href, SITE + file).href)), there, file);
  // Where that is, by hand, so that both sides being wrong together shows too
  assert.deepEqual(there, [
    'app/index.html#kt21/factions', 'dashboard.html', 'rosters.html', 'maps.html#kt21', 'app/index.html#kt21/rules', 'name.html', 'app/index.html#kt21/paint', 'app/index.html#kt21/dice', 'settings.html',
  ].map((p) => SITE + p));
});

test('kt21: the entry of the page you are on is marked in the app as on the old page', () => {
  const marked = (page: Page) => navLinks({ edition: 'kt21', page }, alone).filter((l) => l.active).map((l) => l.label);
  /** The app's page for each old page that has one. */
  const pages: Record<string, Page | undefined> = {
    'index.html': 'home', 'about.html': undefined,
    'dashboard.html': 'dashboard', 'rosters.html': 'rosters', 'roster.html': 'roster', 'gallery.html': undefined,
    'maps.html': 'maps', 'name.html': undefined, 'settings.html': 'settings',
  };
  assert.deepEqual(Object.keys(pages).sort(), [...MENUS.keys()]);
  for (const [file, page] of Object.entries(pages)) {
    if (page) assert.deepEqual(marked(page), MARKED[file] ? [MARKED[file]] : [], file);
  }
  // The pages only the app has
  assert.deepEqual((['factions', 'faction', 'team', 'rules', 'paint', 'scheme', 'dice'] as const).map(marked), [['Factions'], ['Factions'], ['Factions'], ['Rules'], ['Painting'], ['Painting'], ['Dice']]);
  // On the published site too, and never two entries
  for (const page of PAGES) {
    const on = navLinks({ edition: 'kt21', page }, hosted).filter((l) => l.active);
    assert.deepEqual(on.map((l) => l.label), marked(page), page);
    assert.ok(on.length <= 1, page);
  }
});

// ---- Kill Team 2018 and 2024: nothing changes

test('kt18 and kt24: the menu is as it was before Kill Team 2021 got its own list', () => {
  // Written down by hand from NAV in App.tsx as it was (main at 8e978d5): change a line only on purpose
  const was: [page: Page, label: string, icon: string, also: Page[]][] = [
    ['factions', 'Factions', 'book-dead', ['faction', 'team']],
    ['dashboard', 'Play', 'dice', []],
    ['rosters', 'My Rosters', 'users', ['roster']],
    ['paint', 'Painting', 'palette', ['scheme']],
    ['maps', 'Maps', 'map', []],
    ['rules', 'Rules', 'book', []],
    ['dice', 'Dice', 'dice-d6', []],
    ['settings', 'Settings', 'cogs', []],
  ];
  for (const edition of ['kt18', 'kt24'] as const) {
    for (const where of [hosted, alone]) {
      for (const page of PAGES) {
        for (const game of [undefined, 'abc']) {
          const note = `${edition} ${page} ${where.hosted} ${game}`;
          assert.deepEqual(navLinks({ edition, page }, where, game), was.map(([to, label, icon, also]) => ({
            key: to, label, icon, title: undefined,
            href: to === 'maps' && where.hosted ? `../maps.html#${edition}` : `#${edition}/${to}${to === 'dashboard' && page !== 'dashboard' && game ? `/${game}` : ''}`,
            active: to === page || also.includes(page),
          })), note);
        }
      }
    }
  }
});

test('kt18 and kt24 on the Maps page: the map tool sends each entry to the app page of the same name', () => {
  // js/maptool.js rewrites the menu of maps.html for KT18 and KT24 from its data-page names, and hides Names
  const menu = MENUS.get('maps.html')!;
  const kt21 = navOf('kt21');
  assert.deepEqual(menu.map((e) => e.page), kt21.map((e) => e.page ?? 'names'));
  for (const file of MENUS.keys()) if (file !== 'maps.html') assert.ok(MENUS.get(file)!.every((e) => e.page === undefined), file);
  assert.match(read('js/maptool.js'), /classList\.toggle\('hidden', other && page === 'names'\)/);
  // The same entries as the app shows for those editions; there the order is the app's own
  for (const edition of ['kt18', 'kt24'] as const) {
    assert.deepEqual(menu.filter((e) => e.page !== 'names').map((e) => e.label).sort(), navOf(edition).map((e) => e.label).sort());
    for (const e of navOf(edition)) assert.ok(e.page && (PAGES as readonly string[]).includes(e.page) && !e.old && !e.title, e.label);
  }
});

// ---- A phone held sideways: the menu scrolls by itself (css/offline.css)

test('the longest menu and the bar are lower than the screens on which the menu does not scroll by itself', () => {
  const css = read('css/offline.css');
  const rule = /@media \(max-width: 991\.98px\) and \(max-height: (\d+)em\) \{\s*\.navbar-collapse \{([^}]*)\}\s*\.navbar-collapse\.show \{([^}]*)\}/.exec(css);
  assert.ok(rule, 'the rule for a low screen');
  assert.match(rule[2], /max-height: calc\(100vh - ([^;]+)\);\s*max-height: calc\(100dvh - \1\);/, 'dvh last, after a line for browsers without it');
  assert.match(rule[3], /overflow-y: auto;/);
  const row = 1.5 + 2 * Number(/\n\.navbar-nav \.nav-link \{\s*padding-top: ([\d.]+)rem;/.exec(css)?.[1]); // a line of text and its padding, in rem
  const bar = 2.6875 + 0.0225 * 991.98 / 16; // the widest screen that has the menu button
  const rows = Math.max(...[...MENUS.values()].map((m) => m.length), ...(['kt18', 'kt21', 'kt24'] as const).map((e) => navOf(e).length));
  assert.ok(rows * row + bar < Number(rule[1]), `${rows} rows of ${row}rem and a bar of ${bar}rem on a screen of ${rule[1]}em`);
});
