// The name of the site is KT Primer (M267). It was KTDash, and that word stays in two places only: where vjosset and his KTDash are
// credited, and in names nobody reads: the address, the repository and everything saved data is stored under. This file holds both
// sides: no old name where a visitor reads one, and no stored name changed along with it.
// (Nothing here may import src/site.ts or src/App.tsx: they need import.meta.env, which node --test does not have.)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import ts from 'typescript';

const ROOT = new URL('../../', import.meta.url);
const read = (p: string) => readFileSync(new URL(p, ROOT), 'utf8');
const OLD = /KTDash|KT App/gi;
const PAGES = readdirSync(ROOT).filter((n) => n.endsWith('.html')).sort();
const WITH_BAR = PAGES.filter((p) => read(p).includes('<nav class="navbar'));
const SCRIPTS = readdirSync(new URL('js/', ROOT)).filter((n) => n.endsWith('.js') && !n.includes('.min.')).map((n) => `js/${n}`).concat('sw.js').sort();
const SOURCES = readdirSync(new URL('kt-app/src/', ROOT), { recursive: true }).map((n) => `kt-app/src/${String(n).replaceAll('\\', '/')}`).filter((n) => /\.tsx?$/.test(n)).sort();

/** What a script says in quotes, in a template or between tags: no comment, no identifier, no import. */
function wordsOf(file: string): string[] {
  const found: string[] = [];
  const kind = file.endsWith('.tsx') ? ts.ScriptKind.TSX : file.endsWith('.ts') ? ts.ScriptKind.TS : ts.ScriptKind.JS;
  const go = (n: ts.Node) => {
    const parts = ts.isStringLiteralLike(n) || ts.isJsxText(n) || ts.isTemplateHead(n) || ts.isTemplateMiddleOrTemplateTail(n);
    if (parts && !ts.isImportDeclaration(n.parent) && !ts.isExportDeclaration(n.parent)) found.push((n as ts.LiteralLikeNode).text.replace(/\s+/g, ' ').trim());
    ts.forEachChild(n, go);
  };
  go(ts.createSourceFile(file, read(file), ts.ScriptTarget.Latest, true, kind));
  return found;
}

/** A page as it is read: no comments, no scripts, no addresses. Titles of pictures, labels and the browser tab stay in. */
const readable = (html: string) => html.replace(/<!--[\s\S]*?-->/g, '').replace(/<script\b[\s\S]*?<\/script>/g, '').replace(/ (?:href|src|ng-src)="[^"]*"/g, '').replace(/\s+/g, ' ');

test('name: no page at the root says KTDash or KT App but in the credits of About & Help', () => {
  assert.equal(PAGES.length, 15);
  const left = PAGES.flatMap((p) => [...readable(read(p)).matchAll(OLD)].map((m) => `${p}: ${readable(read(p)).slice(m.index, m.index + 40)}`));
  assert.deepEqual(left, [
    'about.html: KTDash, keep it: it opens KT Primer. Del', // what an icon from before the new name says
    "about.html: KTDash, vjosset's Kill Team site, as it ",
    'about.html: KTDash added late were never archived in',
    'about.html: KTDash</a>. The 25 Kill Team 2018 factio',
    'about.html: KTDash was created by vjosset (github.co',
    "about.html: KTDash. It still uses vjosset's interfac",
  ], 'a page says the old name: write KT Primer. A new credit to vjosset goes into this list');
});

test('name: no sentence of the scripts and of the app says KTDash or KT App but the credits and what nobody is shown', () => {
  const left = [...SCRIPTS, ...SOURCES].flatMap((f) => wordsOf(f).flatMap((w) => [...w.matchAll(/KTDash|KTDASH|KT App/g)].map((m) => `${f}: ${w.slice(m.index, m.index + 32).trim()}`)));
  assert.deepEqual(left, [
    // Two functions no page calls any more
    'js/app.js: KTDash!', 'js/app.js: KTDash!',
    // The console only
    'js/local-api.js: KTDash Offline: data/kt21.js did', 'js/local-api.js: KTDash Offline: could not read s', 'js/local-api.js: KTDash Offline: portraits unavai', 'js/local-api.js: KTDash Offline API error',
    'js/offline-boot.js: KTDash Offline: pictures not sav', 'js/offline-boot.js: KTDash Offline: pictures not rem', 'js/offline-boot.js: KTDash Offline: service worker n',
    // Where the data and the pictures come from: vjosset's KTDash
    'kt-app/src/data/ktdash21.ts: KTDash)', 'kt-app/src/data/ktdash21.ts: KTDash offline data',
    'kt-app/src/ui/screens/Factions.tsx: KTDash by vjosset, and Games Wor',
    'kt-app/src/ui/screens/Maps.tsx: KTDash map packs.', // only in a build that is not published
    'kt-app/src/ui/screens/Settings.tsx: KTDash', 'kt-app/src/ui/screens/Settings.tsx: KTDash. The pictures of Imperium',
  ], 'a sentence says the old name: write KT Primer. A new credit to vjosset goes into this list');
  for (const p of ['kt-app/index.html', 'kt-app/cannot-start.html', 'kt-app/capacitor.config.ts', 'manifest.webmanifest']) assert.doesNotMatch(readable(read(p)).replace(/ktdash -->/, ''), /KTDash|KT App/, p);
});

test('name: the names of saved data, caches and files of both kinds are the ones they always were', () => {
  const names = [...SCRIPTS, ...SOURCES].flatMap((f) => wordsOf(f).filter((w) => /^(ktdash|kt-app|kt21-ktdash|kt24-ktdash)[\w.-]*$/.test(w)).map((w) => w.replace(/^(ktdash21-)[0-9a-f]{12}$/, '$1')));
  // Two files share some of these keys: a key renamed in one of them alone would leave the list above as it is
  const shared = [...SCRIPTS, ...SOURCES].flatMap((f) => [...new Set(wordsOf(f))].filter((w) => ['ktdash.home-screen-hint', 'ktdash21.username', 'ktdash.list-tap', 'ktdash.screen-on', 'ktdash-media-v1', 'ktdash21.rules.itd', 'ktdash21-'].includes(w)).map((w) => `${w} ${f}`)).sort();
  assert.deepEqual(shared, ['ktdash-media-v1 js/offline-boot.js', 'ktdash-media-v1 kt-app/src/ui/offline.ts', 'ktdash-media-v1 sw.js', 'ktdash.home-screen-hint js/offline-boot.js', 'ktdash.home-screen-hint kt-app/src/ui/components/Keep.tsx', 'ktdash.list-tap js/offline-boot.js', 'ktdash.list-tap kt-app/src/ui/listTap.ts', 'ktdash.screen-on js/screen-on.js', 'ktdash21- sw.js', 'ktdash21.rules.itd js/rules.js', 'ktdash21.rules.itd kt-app/src/store/settings.ts', 'ktdash21.username js/local-api.js', 'ktdash21.username kt-app/src/store/settings.ts']);
  assert.ok(read('sw.js').includes("k.indexOf('ktdash21-')"), 'the worker must look for old copies of the site by the name they were given');
  assert.deepEqual([...new Set(names)].sort(), [
    'kt-app', 'kt-app-backup', 'kt-app.edition', 'kt-app.matches', 'kt-app.paint.last', 'kt-app.paint.tiles', 'kt-app.rules.', 'kt-app.rules.kt21.itd',
    'kt-app.settings', 'kt-app.text-size', 'kt21-ktdash', 'kt24-ktdash', 'ktdash', 'ktdash-media-', 'ktdash-media-v1', 'ktdash-offline-kt21',
    'ktdash.backup.kt-app', 'ktdash.backup.kt21', 'ktdash.home-screen-hint', 'ktdash.kt21-trial', 'ktdash.list-tap', 'ktdash.screen-on', 'ktdash21', 'ktdash21-', 'ktdash21.dashboardopponentrosterid',
    'ktdash21.dashboardrosterid', 'ktdash21.db', 'ktdash21.maptool.', 'ktdash21.myteams', 'ktdash21.rules.itd', 'ktdash21.settings', 'ktdash21.username',
  ], 'a name saved data is stored under was changed, lost or added: a changed one loses what a visitor saved. A new one goes into this list');
  // The new name is part of no stored name: only the files a visitor saves begin with it
  const fresh = [...SCRIPTS, ...SOURCES].flatMap((f) => wordsOf(f).filter((w) => /kt-?primer/i.test(w) && !w.includes('KT Primer')).map((w) => `${f}: ${w}`));
  assert.deepEqual(fresh, ['js/local-api.js: kt-primer-2021-', 'js/local-api.js: kt-primer-2021-backup-', 'kt-app/src/ui/components/Keep.tsx: kt-primer-2018-2024-backup-', 'kt-app/src/ui/screens/Rosters.tsx: kt-primer-20']);
  assert.match(read('sw.js'), /var CACHE = 'ktdash21-[0-9a-f]{12}';/);
});

test('name: each saved file names the editions that are in it', () => {
  // Two files, and neither holds everything: "kt-primer-backup" would sound as if it did, and a roster left out of it would be lost (M379)
  assert.ok(read('js/local-api.js').includes("downloadJson(d, 'kt-primer-2021-backup-' + stamp() + '.json');"));
  assert.ok(read('js/local-api.js').includes("downloadJson(d, 'kt-primer-2021-' + fileName(r ? r.rostername : rid) + '.json');"));
  assert.ok(read('kt-app/src/ui/components/Keep.tsx').includes('download(`kt-primer-2018-2024-backup-${nowIso().slice(0, 10)}.json`, await exportBackup());'));
  // The file of one roster: kt-primer-2018-<roster> or kt-primer-2024-<roster> (M383)
  assert.ok(read('kt-app/src/ui/screens/Rosters.tsx').includes('download(`kt-primer-20${r.edition.slice(2)}-${r.name}.json`, r);'));
});

test('name: the sentences that Lawrence and the editor settled stand word for word', () => {
  const about = readable(read('about.html'));
  for (const s of [
    'KT Primer is an unofficial Kill Team companion with rules, rosters, games and painting, for three editions of the game. ',
    "The data was taken from archived copies of KTDash, vjosset's Kill Team site, as it stood for the 2021 edition, ",
    "KT Primer began as a copy of KTDash. It still uses vjosset's interface and code, his operative portraits and his Kill Team 2024 data. ",
  ]) assert.ok(about.includes(s), s);
  const phone = /id="home-screen">On an iPhone or iPad<\/h2>(.*?)<h2/.exec(about)?.[1] ?? '';
  assert.ok(phone.includes('<p> If the icon on your Home Screen still says KTDash, keep it: it opens KT Primer. Deleting the icon can delete the rosters and games saved in it. Before you delete it, open it and save your backup files there, not in Safari. </p>'), 'the paragraph about the icon, under "On an iPhone or iPad"');
  for (const p of WITH_BAR) assert.ok(read(p).includes('<span class="greytext">KT Primer &middot; Kill Team 2021 &middot; Unofficial fan tool &middot; Your rosters stay in this browser</span>'), p);
  assert.ok(read('kt-app/src/data/packs.ts').includes("'. Kill Team 2021 rosters and games from it are not shown here: the Kill Team 2021 pages keep their own'"));
});

test('name: the installed app is called KT Primer and stays the same app', () => {
  const m = JSON.parse(read('manifest.webmanifest'));
  assert.deepEqual([m.name, m.short_name, m.description], ['KT Primer', 'KT Primer', 'Unofficial Kill Team companion: rules, rosters, games and painting']);
  // Without an id the start address is what a browser knows an installed app by
  assert.deepEqual([m.start_url, m.scope, 'id' in m, m.icons.map((i: { src: string }) => i.src)], ['index.html', './', false, ['img/icons/icon-192x192.png', 'img/icons/icon-512x512.png']]);
});

test('name: every browser tab says the page, KT Primer and the edition', () => {
  for (const p of PAGES) assert.match(read(p), /<title>[^<|]+ \| KT Primer &middot; Kill Team 2021<\/title>/, p);
  assert.ok(read('js/maptool.js').includes("document.title = 'Maps | KT Primer \\u00b7 Kill Team 20' + (ed || 'kt21').slice(2);"));
  assert.ok(read('kt-app/src/ui/hooks.ts').includes('document.title = `${page ? `${page} | ` : \'\'}KT Primer \\u00b7 ${EDITION_LABEL[edition]}`;'));
  assert.match(read('kt-app/index.html'), /<title>KT Primer<\/title>/);
});

test('name: the bar of every page has it in one piece, and no wider than the name before it', () => {
  assert.equal(WITH_BAR.length, 9);
  for (const p of WITH_BAR) assert.equal(read(p).split('<span class="kt-brand">KT&nbsp;Primer</span>').length, 2, p);
  assert.ok(read('kt-app/src/App.tsx').includes('/> <span className="kt-brand">KT&nbsp;Primer</span></h1>'), 'with a plain space "KT" would stay alone where the name does not fit');
  // Anton, in parts of the letter size: KTDASH is 2.806 wide, KT PRIMER 3.913. The bar on the iPad held upright has 16 points to spare
  const size = Number(/\.kt-brand \{[^}]*font-size: ([\d.]+)em/.exec(read('css/offline.css'))?.[1]);
  assert.ok(size >= 0.7 && size * 3.913 <= 2.806, `where the room is short the name is set at ${size}em: larger than 0.717 it takes more room than KTDASH did, and the bar has none`);
});

test('name: the three rules that keep the bar whole stand in the styles', () => {
  const old = read('css/offline.css'); const app = read('kt-app/src/index.css');
  assert.match(old, /@media \(max-width: 23\.436em\) \{[^\n]*\n\t\.navbar-brand > h1 \{/);
  // One rule sets the name smaller, the second gives it its full size where the bar has the room (M378)
  const wide = '@media (min-width: 620px) and (max-width: 991.98px), (min-width: 1100px) { /* where the bar has the room */\n\t.kt-brand {\n\t\tfont-size: 1em;';
  assert.ok(old.includes(wide), 'the name is as large as the old one from 620 to 991 and from 1100 up');
  assert.equal(old.split('.kt-brand {').length - 1, 2, 'the size of the name is set in a place this test does not know: measure the bar again');
  assert.ok(old.includes('@media (min-width: 992px) and (max-width: 61.98em), (min-width: 1200px) and (max-width: 71em) {\n\t.navbar-expand-lg {\n\t\tflex-wrap: wrap;\n\t}\n\t.navbar-expand-lg > .navbar-collapse {\n\t\tflex-basis: calc(100% - 52px);'), 'with larger letters in the browser the last entries and the bulb lie beyond the side');
  assert.match(app, /@media screen and \(min-width: 340\.02px\) and \(max-width: 450px\) \{\n\t#root > \.navbar > \.navbar-brand \{\n\t\tmargin-right: 4px;/);
});
