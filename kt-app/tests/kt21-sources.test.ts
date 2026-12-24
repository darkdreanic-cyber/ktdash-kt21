// Where the rules of each Kill Team 2021 kill team were printed: data/kt21-sources.js, and the one line the old kill team
// page draws from it (KTPrinted in js/app.js, killteam.html). A line is in that file only when the page that proves it was
// seen as a picture (DECISIONS M46). These tests hold the form: they cannot tell a right line from a wrong one of the same form.
// "Kill Team: Moroch" on Kasrkin and "White Dwarf 999" on Hunter Clade pass every test here: only the eye on the page stops them.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import vm from 'node:vm';

const ROOT = new URL('../../', import.meta.url);
const read = (p: string) => readFileSync(new URL(p, ROOT), 'utf8');
const FILE = 'data/kt21-sources.js';
const TEXT = read(FILE);

/** The books a line may name: 'Kill Team: <Name>' as the cover says, or 'Kill Team Annual <year>', in order. It starts empty:
 *  a name goes in here only with its cover seen as a picture, in the edit that writes the first row naming it. */
const BOOKS: string[] = [];
/** A White Dwarf by its issue number, and nothing after it: no month, no page. */
const ISSUE = /^White Dwarf [1-9]\d\d$/;
/** The kill teams without a line, in order. It starts with all 52. A key leaves this list in the same edit that writes its row,
 *  after the cover and the first page of the team's rules were seen as pictures. Never change it only to make a test green. */
const NONE: string[] = [
  'AEL/BOK', 'AEL/COM', 'AEL/COR', 'AEL/CW', 'AEL/HOTA', 'AEL/MND', 'AEL/TRP', 'AEL/VDT',
  'CHAOS/BLD', 'CHAOS/CSM', 'CHAOS/CULT', 'CHAOS/DAEM', 'CHAOS/DG', 'CHAOS/FELL', 'CHAOS/GPI', 'CHAOS/LEG', 'CHAOS/NC', 'CHAOS/TS', 'CHAOS/WC',
  'IMP/AES', 'IMP/ECC', 'IMP/ESS', 'IMP/FW', 'IMP/GK', 'IMP/HC', 'IMP/IG', 'IMP/INB', 'IMP/INQ', 'IMP/INTS', 'IMP/KAS', 'IMP/NOV', 'IMP/PHO', 'IMP/SCT', 'IMP/SFJ', 'IMP/SM', 'IMP/TOE', 'IMP/VG',
  'NEC/HIER', 'NEC/TW',
  'ORK/GSK', 'ORK/KOM',
  'SPEC/ATP',
  'TAU/CM', 'TAU/FSKB', 'TAU/HC', 'TAU/PF',
  'TYR/BBRO', 'TYR/BC', 'TYR/HF', 'TYR/WB',
  'VOT/HKS', 'VOT/HKY',
];

interface Team { factionid: string; killteamid: string }
interface Printed { of(killteam?: unknown): string }

/** Scripts of the old pages, run as a page runs them (as in kt21-offered.test.ts): their `window`, and the page's scope as `scope`. */
function run(...files: string[]): Record<string, unknown> {
  const noop = () => { /* nothing to do */ };
  const chain: unknown = new Proxy(function () { /* any call */ }, { get: () => chain, apply: () => chain });
  let controller: ((...args: unknown[]) => void) | undefined;
  const module = { controller: (_: string, fn: (...args: unknown[]) => void) => { controller = fn; return chain; } };
  const win: Record<string, unknown> = {
    localStorage: { getItem: () => null, setItem: noop, removeItem: noop },
    console: { ...console, log: noop }, crypto, setTimeout: noop, clearTimeout: noop, setInterval: noop, Promise, URL, Blob, Response,
    URLSearchParams, addEventListener: noop, angular: { module: () => module }, $: chain, toast: noop, GetQS: () => null, navigator: {},
    location: { search: '', href: 'http://localhost/killteam.html', pathname: '/killteam.html' },
    document: { addEventListener: noop, body: { setAttribute: noop }, readyState: 'complete', getElementById: () => null, querySelectorAll: () => [] },
  };
  win.window = win;
  win.self = win;
  vm.createContext(win);
  for (const f of files) new vm.Script(read(f), { filename: f }).runInContext(win);
  win.scope = {};
  controller?.(win.scope, {}, { get: () => ({ then: () => ({ catch: noop }) }) });
  return win;
}

const DATA = run('data/kt21.js').KT21DATA as { killteams: Team[]; setaside?: Record<string, string> };
// Array.from and the spread: what a page's script makes is no Array or Object of this file, and deepEqual minds
const TEAMS = Array.from(DATA.killteams, (k) => `${k.factionid}/${k.killteamid}`);
const LINES: Record<string, unknown> = { ...(run(FILE).KT21SOURCES as object) };
const HTML = readdirSync(ROOT).filter((f) => f.endsWith('.html')).sort();
const LINE = '<p class="small greytext m-0 ng-cloak" ng-if="printedIn(killteam)">Rules printed in <span ng-bind="printedIn(killteam)"></span></p>';
const count = (text: string, part: string) => text.split(part).length - 1;

test('the file: one comment, one list, one kill team to a row, in the order of the keys, none twice', () => {
  assert.match(TEXT, /^\/\*[^]*?\*\/\nwindow\.KT21SOURCES = \{\n(?: "[^"\n]+": "[^"\n]*",?\n)*\};\n$/, `${FILE}: a comment, window.KT21SOURCES = {, one "FACTION/TEAM": "line" to a row, then };`);
  assert.ok(!TEXT.includes('\r'), 'line ends are \\n');
  const keys = [...TEXT.matchAll(/^ "([^"]+)": /gm)].map((m) => m[1]);
  assert.deepEqual(keys, [...new Set(keys)].sort(), 'no kill team twice, and the keys in order');
  assert.deepEqual(Object.keys(LINES), keys, 'the page reads what the file says, row for row');
  // As the app will read it one day: the text between the first { and the last }
  assert.deepEqual(JSON.parse(TEXT.slice(TEXT.indexOf('{'), TEXT.lastIndexOf('}') + 1)), LINES);
});

test('every key is a kill team of data/kt21.js: faction id, a slash, kill team id', () => {
  assert.equal(TEAMS.length, new Set(TEAMS).size);
  for (const key of Object.keys(LINES)) {
    assert.ok(TEAMS.includes(key), `${key} is no kill team of data/kt21.js (two teams share the id HC: the faction id is part of the key)`);
    assert.ok(!(key in (DATA.setaside ?? {})), `${key} is taken off the site (M47)`);
  }
});

test('every line is a White Dwarf with its issue number, or a book of the short list', () => {
  assert.deepEqual(BOOKS, [...new Set(BOOKS)].sort(), 'BOOKS: none twice, in order');
  for (const book of BOOKS) {
    assert.match(book, /^Kill Team(?::| Annual) [A-Z0-9][A-Za-z0-9' -]*$/);
    assert.ok(Object.values(LINES).includes(book), `${book} is in BOOKS and no kill team names it`);
  }
  for (const [key, line] of Object.entries(LINES)) {
    assert.ok(typeof line === 'string' && (ISSUE.test(line) || BOOKS.includes(line)), `${key}: ${JSON.stringify(line)} is neither "White Dwarf <issue>" nor a book of BOOKS in this test`);
  }
});

test('the kill teams without a line are the ones written down here, and no other', () => {
  assert.deepEqual(TEAMS.filter((t) => !(t in LINES)).sort(), NONE, 'A kill team gets a line only when its page was seen as a picture, and NONE in this test names the teams without one: change both on purpose');
});

test('the old page: KTPrinted gives the line of a kill team that has one, and nothing for any other', () => {
  const page = run('data/kt21.js', FILE, 'js/local-api.js', 'js/app.js');
  const printed = page.KTPrinted as Printed;
  for (const k of DATA.killteams) {
    const key = `${k.factionid}/${k.killteamid}`;
    assert.equal(printed.of(k), key in LINES ? LINES[key] : '', key);
  }
  assert.equal((page.scope as { printedIn: unknown }).printedIn, printed.of, 'the page asks KTPrinted');
  // Before the kill team is there, what is no kill team, and one taken off the site
  for (const odd of [undefined, null, {}, { factionid: 'IMP' }, { killteamid: 'HC' }, 'IMP/HC', { factionid: 'HBR', killteamid: 'AEF' }]) assert.equal(printed.of(odd), '');
  // A page that does not load the file (every page but killteam.html)
  const without = run('data/kt21.js', 'js/local-api.js', 'js/app.js').KTPrinted as Printed;
  for (const k of DATA.killteams) assert.equal(without.of(k), '');
  // A line of this test's own: the function is tried even while the file holds no row
  page.KT21SOURCES = { 'IMP/HC': 'a line of this test' };
  assert.equal(printed.of({ factionid: 'IMP', killteamid: 'HC' }), 'a line of this test');
  assert.equal(printed.of({ factionid: 'TAU', killteamid: 'HC' }), '', 'two kill teams share the id HC');
  // A file that holds something else: nothing is drawn, nothing breaks
  for (const junk of [null, 'White Dwarf 468', 7, [], { 'IMP/HC': 468 }, { 'IMP/HC': { first: 'White Dwarf 468' } }, { 'IMP/HC': null }, { __proto__: { 'IMP/HC': 'inherited' } }]) {
    page.KT21SOURCES = junk;
    assert.equal(printed.of({ factionid: 'IMP', killteamid: 'HC' }), '', JSON.stringify(junk));
  }
});

test('the old page: killteam.html draws the line once, straight under the description, and no element without one', () => {
  const page = read('killteam.html');
  assert.equal(count(page, LINE), 1, 'the line, as written in this test, stands once in killteam.html');
  assert.equal(count(page, 'printedIn('), 2, 'nothing else on the page asks for it');
  const [description, at, tabs] = ['ng-bind-html="killteam.description"', LINE, 'id="mytabs"'].map((mark) => page.indexOf(mark));
  assert.ok(description > 0 && description < at && at < tabs, 'after the description, before the tabs and the datacards');
  assert.match(page.slice(description, at), /^ng-bind-html="killteam\.description"><\/p>\s*$/, 'straight after the description, in its column');
  // The words come from the data file: neither page nor script holds the name of a book or a magazine
  for (const f of ['killteam.html', 'js/app.js']) assert.doesNotMatch(read(f), /White Dwarf|Kill Team: [A-Z]|Kill Team Annual/, f);
});

test('killteam.html alone loads the file, after the game data and before the page script, and it is kept for offline', () => {
  const tag = `<script src="${FILE}"></script>`;
  const page = read('killteam.html');
  assert.deepEqual(HTML.filter((f) => read(f).includes(FILE)), ['killteam.html']);
  assert.deepEqual(HTML.filter((f) => read(f).includes('printedIn')), ['killteam.html'], 'the print pages, the roster pages and the lists do not show it');
  assert.equal(count(page, tag), 1);
  assert.ok(page.indexOf('<script src="data/kt21.js"></script>') < page.indexOf(tag) && page.indexOf(tag) < page.indexOf('<script src="js/app.js"></script>'));
  // The one line a package adds to sw.js by hand (CLAUDE.md, "Publishing"); the build stops without it (tests/sw.test.ts)
  const core = JSON.parse(/var CORE = (\[[\s\S]*?\]);/.exec(read('sw.js'))![1]) as string[];
  assert.equal(core.filter((f) => f === FILE).length, 1, `${FILE} stands once in the CORE list of sw.js`);
  assert.ok(read('.github/workflows/check.yml').includes(` ../${FILE} `), 'the GitHub check parses the file with the other data files');
});

test('nothing that saves can see the line: of the scripts only js/app.js names it, in one place', () => {
  const scripts = readdirSync(new URL('js/', ROOT)).filter((f) => f.endsWith('.js'));
  assert.deepEqual(scripts.filter((f) => /KT21SOURCES|KTPrinted|kt21-sources/.test(read(`js/${f}`))), ['app.js']);
  assert.equal(count(read('js/app.js'), 'window.KT21SOURCES'), 1, 'read in one place');
  assert.equal(count(read('js/app.js'), 'KTPrinted.of'), 1, 'used in one place: $scope.printedIn');
  assert.doesNotMatch(read('data/kt21.js'), /KT21SOURCES|White Dwarf/, 'the game data holds no source');
});

test('the move: the app shows the line before its own kill team page can be tried or is turned on', () => {
  const flags = ['shipped', 'canTry'].map((name) => new RegExp(`\\bvar ${name} = \\{([^}]*)\\}`).exec(read('js/kt21-pages.js'))?.[1] ?? '');
  assert.ok(flags.every((f) => /\bfactions: (true|false)\b/.test(f)), 'shipped and canTry found in js/kt21-pages.js, each with its factions entry');
  const src = readdirSync(new URL('kt-app/src/', ROOT), { recursive: true, encoding: 'utf8' }).filter((f) => /\.tsx?$/.test(f));
  const reads = src.some((f) => read(`kt-app/src/${f.replaceAll('\\', '/')}`).includes('kt21-sources.js'));
  assert.ok(reads || !flags.some((f) => /\bfactions: true\b/.test(f)), `The old kill team page says where a team's rules were printed ("Rules printed in White Dwarf 468", from ${FILE}, under the description). The app's kill team page does not read that file yet and is about to be shown: make TeamScreen (kt-app/src/ui/screens/Factions.tsx) draw the same line from the same file for Kill Team 2021, and nothing for a team without one, in the commit that sets factions to true`);
});
