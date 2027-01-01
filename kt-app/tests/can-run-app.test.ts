// Which browsers can run the app, said once: NEEDS and canRunApp in js/kt21-pages.js. The app's own page asks it before it shows an empty screen
// (cannot-start.html). Here: that page's script, that there is one list, and that the app needs nothing the list does not cover.
// Which Safari has what is general knowledge and esbuild's table: nobody here can run an old Safari.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import vm from 'node:vm';
import { transformWithEsbuild, type Plugin } from 'vite';
import viteConfig from '../vite.config.ts';

const read = (p: string) => readFileSync(new URL(`../../${p}`, import.meta.url), 'utf8');
const filesOf = (dir: string, ends: RegExp) => readdirSync(new URL(`../../${dir}`, import.meta.url), { recursive: true, encoding: 'utf8' })
  .map((f) => `${dir}/${f.replaceAll('\\', '/')}`).filter((f) => ends.test(f));

const SCRIPT = read('js/kt21-pages.js');
const FRAGMENT = read('kt-app/cannot-start.html');
/**
 * The oldest Safari, and so the oldest iOS and iPadOS, that the list lets into the app: what the app needs today. The owner's
 * own floor is newer, iOS 16.0 (Planning/AGENT-BRIEF.md). So this may be raised as far as '16', together with NEEDS and the
 * sentence, in a package that says so. Beyond that, or lower, is his decision.
 */
const FLOOR = '15.4';

function needs(): string[] {
  const list = /\n\tvar NEEDS = (\[[^\]]*\]);\n/.exec(SCRIPT);
  assert.ok(list, 'NEEDS found in js/kt21-pages.js');
  return [...(vm.runInNewContext(list[1]) as string[])];
}

/** Is Safari version `a` newer than `b`? */
const newer = (a: string, b: string) => { const [x, y] = [a, b].map((v) => v.split('.').map(Number)); return x[0] > y[0] || (x[0] === y[0] && (x[1] ?? 0) > (y[1] ?? 0)); };

// The page's own script, on a made-up page

/** The script between the tags of cannot-start.html. */
function ownScript(): string {
  const found = /<script>\n([\s\S]*?)\n\s*<\/script>/.exec(FRAGMENT);
  assert.ok(found, 'the script of cannot-start.html');
  return found[1];
}

interface FakeEl { hidden: boolean; attrs: Record<string, string>; heard: Record<string, () => void>; getAttribute(n: string): string | null; setAttribute(n: string, v: string): void; addEventListener(t: string, f: () => void): void }
function el(attrs: Record<string, string> = {}, hidden = false): FakeEl {
  const e: FakeEl = {
    hidden, attrs: { ...attrs }, heard: {},
    getAttribute: (n) => e.attrs[n] ?? null,
    setAttribute: (n, v) => { e.attrs[n] = v; },
    addEventListener: (t, f) => { assert.ok(!e.heard[t], `one listener for ${t}`); e.heard[t] = f; },
  };
  return e;
}

/** The app's own file, as the build writes it into the page. */
const OWN = 'script[type="module"][src^="./assets/"]';
/** Whether an element with these attributes answers to a selector such as OWN. */
const answers = (attrs: Record<string, string>, selector: string) => [...selector.matchAll(/\[([\w-]+)(?:(\^?=)"([^"]*)")?\]/g)]
  .every(([, name, how, value]) => name in attrs && (!how || (how === '=' ? attrs[name] === value : attrs[name].startsWith(value))));

/**
 * Opens the app's page at `hash`. `can`: what canRunApp answers; 'no script': js/kt21-pages.js did not load; 'old script': a copy
 * from before it had canRunApp. `foreign`: a browser extension has put a module script of its own in front of the app's.
 * `without`: an element that is missing from the page. `steps`: the pages this tab has been on, this one included.
 */
function openApp(hash: string, can: boolean | 'no script' | 'old script' = true, { entry = true, foreign = false, without = '', steps = 2 } = {}) {
  const root = el();
  const old = el({ 'data-why': 'old' });
  const failed = el({ 'data-why': 'failed' });
  const back = el({ 'data-why': 'old' });
  const again = el({ 'data-why': 'failed' });
  const lines = [old, el({ 'data-why': 'old' }), failed, el({ 'data-why': 'failed' })]; // two paragraphs for each case
  const box = { hidden: true, querySelectorAll: (s: string) => { assert.equal(s, '[data-why]'); return [...lines, again, back]; }, querySelector: (s: string) => { assert.equal(s, 'button[data-why="old"]'); return back; } };
  const app = el({ type: 'module', src: './assets/index.js' });
  const other = el({ type: 'module', src: 'chrome-extension://abc/m.js' });
  const scripts = [...(foreign ? [other] : []), ...(entry ? [app] : [])];
  const page: Record<string, unknown> = {
    location: { hash }, history: { length: steps },
    document: {
      getElementById: (id: string) => (id === without ? null : ({ 'cannot-start': box, root })[id] ?? null),
      querySelector: (s: string) => { assert.equal(s, OWN); return scripts.find((e) => answers(e.attrs, s)) ?? null; },
    },
    // Any timer would be a guess at how slow a phone may be
    setTimeout: () => { throw new Error('no timer'); }, setInterval: () => { throw new Error('no timer'); }, requestAnimationFrame: () => { throw new Error('no timer'); },
  };
  if (can === 'old script') page.KT21Pages = { isNew: () => false };
  else if (can !== 'no script') page.KT21Pages = { canRunApp: () => can };
  page.window = page;
  vm.createContext(page);
  vm.runInContext(ownScript(), page);
  const shown = () => (box.hidden ? null : { why: lines.filter((l) => !l.hidden).map((l) => l.attrs['data-why']).filter((w, i, all) => all.indexOf(w) !== i) /* both of a case, or none */, root: root.hidden });
  const buttons = () => [!back.hidden && 'Back', !again.hidden && 'Load the page again'].filter(Boolean);
  return { page, app, other, root, shown, buttons, started: () => { vm.runInContext("'use strict'; window.KTAppStarted = true;", page); } };
}

test('cannot start: a browser that cannot run the app reads the sentence at once, whatever the address, and no way out leads back here', () => {
  for (const hash of ['', '#', '#kt21/rules', '#kt21/rules/cover', '#kt21/rules/%zz', '#kt21/factions', '#kt21/faction/IMP', '#kt21/team/IMP-KAS', '#kt21/dice', '#kt18/rules', '#kt24/dashboard/abc', '#paint']) {
    const { shown, app, buttons } = openApp(hash, false);
    assert.deepEqual([shown(), buttons()], [{ why: ['old'], root: true }, ['Back']], hash);
    assert.deepEqual(app.heard, {}, 'nothing waits for the app');
  }
  assert.deepEqual(openApp('#kt21/factions', false, { steps: 1 }).buttons(), [], 'from a bookmark: nothing to go back to');
  for (const steps of [1, 2]) { const failed = openApp('#kt21/factions', true, { steps }); failed.app.heard.error(); assert.deepEqual(failed.buttons(), ['Load the page again']); }
  // One link, in the page as written, to a page that is no tiny one; and a button for each of the two cases
  assert.deepEqual([...FRAGMENT.matchAll(/href="([^"]*)"[^>]*>([^<]*)</g)].map((m) => [m[1], m[2]]), [['../index.html', 'Kill Team 2021 home']]);
  assert.deepEqual([...FRAGMENT.matchAll(/<button type="button" class="btn btn-primary btn-lg m-1" data-why="(\w+)" onclick="([^"]*)">([^<]*)<\/button>/g)].map((m) => [m[1], m[2], m[3]]), [
    ['failed', 'window.location.reload()', 'Load the page again'], ['old', 'window.history.back()', 'Back'],
  ]);
  // The words as the owner settled them (31 December 2026): two short paragraphs for each case, nothing between them
  assert.deepEqual([...FRAGMENT.matchAll(/<p data-why="(\w+)">([^<]*)<\/p>/g)].map((m) => [m[1], m[2]]), [
    ['old', 'This page needs a newer browser. On an iPhone or iPad, update the device to iOS or iPadOS 15.4 or later.'],
    ['old', 'For Kill Team 2021, My Rosters, Play and Maps still work here.'],
    ['failed', 'This page could not start. Check your connection and load the page again. If that does not help, try again later.'],
    ['failed', 'For Kill Team 2021, My Rosters, Play and Maps still work.'],
  ]);
  const home = read('index.html');
  assert.ok(!home.includes('kt21-pages.js') && !/location\.(?:replace|href)\s*[=(]/.test(home), 'the home page sends nobody on');
  // What the two sentences promise is there
  for (const file of ['rosters.html', 'dashboard.html', 'maps.html']) assert.ok(read(file).length > 10000, file);
});

test('cannot start: a browser that can run the app never reads it, however slow, unless the script fails to load or stops before its end', () => {
  for (const can of [true, 'no script', 'old script'] as const) {
    for (const hash of ['', '#kt21/rules/cover', '#kt24/rules']) {
      const note = `${can} ${hash}`;
      const slow = openApp(hash, can);
      assert.equal(slow.shown(), null, note);
      assert.deepEqual(Object.keys(slow.app.heard).sort(), ['error', 'load'], note);
      // The app started: its script ran to the end of src/main.tsx before the browser said "loaded"
      slow.started();
      slow.app.heard.load();
      assert.equal(slow.shown(), null, note);

      const stopped = openApp(hash, can);
      stopped.app.heard.load();
      assert.deepEqual(stopped.shown(), { why: ['failed'], root: true }, note);

      const missing = openApp(hash, can);
      missing.app.heard.error();
      missing.app.heard.load(); // shown once: the first reason stays
      assert.deepEqual(missing.shown()?.why, ['failed'], note);
    }
  }
  // A page without the app's script (no build makes one) shows nothing and does not throw
  assert.equal(openApp('', true, { entry: false }).shown(), null);
});

test('cannot start: the page watches the app\'s own file, not a module script that a browser extension put in front', () => {
  // The built page has the app's file under the address the script looks for: a change of the build must not switch the net off unseen
  const tags = [...read('app/index.html').matchAll(/<script\b([^>]*)>/g)]
    .map(([, attrs]) => Object.fromEntries([...attrs.matchAll(/([\w-]+)="([^"]*)"/g)].map(([, name, value]) => [name, value])));
  const own = tags.filter((attrs) => answers(attrs, OWN));
  assert.equal(own.length, 1, 'one module script under ./assets/ in app/index.html');
  assert.ok(existsSync(new URL(`../../app/${own[0].src}`, import.meta.url)), own[0].src);

  for (const event of ['load', 'error']) {
    const { app, other, shown, started } = openApp('#kt24/rules', true, { foreign: true });
    other.heard[event]?.(); // before the app's own file has run
    assert.equal(shown(), null, event);
    started();
    app.heard.load();
    assert.equal(shown(), null, event);
  }
  // The net still holds beside such a script
  const broken = openApp('#kt24/rules', true, { foreign: true });
  broken.app.heard.error();
  assert.deepEqual(broken.shown()?.why, ['failed']);
  // The selector is read here the way a browser reads it
  assert.ok(answers({ type: 'module', src: 'x.js' }, 'script[type="module"][src]') && !answers({ type: 'module', src: 'x.js' }, OWN) && !answers({ src: './assets/x.js' }, OWN));
});

test('cannot start: the second sentence goes away when the app starts after all, and stays when it does not', () => {
  for (const event of ['load', 'error']) {
    const { page, app, root, shown, started } = openApp('#kt21/rules/cover');
    assert.notEqual(page.KTAppStarted, true, 'not started yet');
    app.heard[event]();
    assert.deepEqual(shown()?.why, ['failed'], event);
    assert.notEqual(page.KTAppStarted, true, 'the sentence is not the mark');
    started();
    assert.equal(shown(), null, event);
    assert.equal(root.hidden, false, 'the app is visible');
    assert.equal(page.KTAppStarted, true, 'the mark still reads true');
    app.heard.load();
    assert.equal(shown(), null, 'and it does not come back');
  }
  // Only the app's own mark takes it away
  const stopped = openApp('');
  stopped.app.heard.load();
  for (const value of [undefined, false, 1, 'true']) {
    stopped.page.KTAppStarted = value;
    assert.deepEqual(stopped.shown(), { why: ['failed'], root: true }, String(value));
  }
  // The mark is set inside the app's first file: setting it never throws, whatever is missing from the page
  for (const without of ['cannot-start', 'root']) {
    const { page, started } = openApp('', true, { without });
    started();
    assert.equal(page.KTAppStarted, true, without);
  }
  // The first sentence is not touched by the mark: such a browser cannot run the app
  const old = openApp('#kt24/rules', false);
  old.started();
  assert.deepEqual(old.shown()?.why, ['old']);
});

test('cannot start: the sentence is in the page of the published build only, hidden, after the app\'s own element', () => {
  const page = (mode: string) => {
    const { plugins } = viteConfig({ mode, command: 'build' }) as { plugins: unknown[] };
    const plugin = plugins.flat().find((p) => (p as Plugin).name === 'ktdash') as { transformIndexHtml(html: string): string };
    return plugin.transformIndexHtml(read('kt-app/index.html'));
  };
  const site = page('site');
  assert.match(site, /<div id="root"><\/div>\n {4}<div id="cannot-start" hidden>/);
  assert.equal(site.split('id="cannot-start"').length, 2);
  assert.ok(site.indexOf('<script src="../js/kt21-pages.js"></script>') < site.indexOf('id="cannot-start"'), 'the list is loaded first');
  assert.ok(site.indexOf('</script>\n  </body>') > site.indexOf('id="cannot-start"'));
  for (const html of [site, page('production'), page('development')]) assert.ok(!html.includes('<!-- cannot-start -->') && !html.includes('What a visitor reads'), 'no comment is left');
  for (const mode of ['production', 'development']) assert.ok(!page(mode).includes('cannot-start') && !page(mode).includes('KTAppStarted'), mode);
  // Two paragraphs and a button for each of the two cases: the script shows one set
  assert.equal(FRAGMENT.match(/<(?:p|button)[^>]* data-why=/g)?.length, 6);
  // The title is set in from the edge of the screen, as the other page titles are
  assert.match(FRAGMENT, /<h1 class="orange cinzel px-2">KT Primer<\/h1>/);
  // The sentence names the oldest iOS the list stands for
  assert.match(FRAGMENT, new RegExp(`<p data-why="old">[^<]*iOS or iPadOS ${FLOOR.replace('.', '\\.')} or later\\.</p>`));
});

test('cannot start: one list. The page asks js/kt21-pages.js and names no feature itself, and the app says when it has started', () => {
  assert.equal(SCRIPT.split('var NEEDS = ').length, 2);
  assert.match(SCRIPT, /\n\t\tcanRunApp: canRunApp,\n/);
  assert.match(ownScript(), /if \(pages && typeof pages\.canRunApp === 'function' && !pages\.canRunApp\(\)\) return show\('old'\);/);
  for (const word of ['BroadcastChannel', 'structuredClone', 'prototype', 'showModal', 'HTMLDialogElement', 'typeof window', 'setTimeout', 'setInterval', 'requestAnimationFrame', 'innerHTML', 'localStorage', 'indexedDB']) {
    assert.ok(!FRAGMENT.includes(word), word);
  }
  // Nothing in the app's source asks or copies the list either
  for (const file of filesOf('kt-app/src', /\.tsx?$/)) assert.ok(!/canRunApp|NEEDS\b/.test(read(file)), file);
  // The app must not start behind the sentence. In a browser without BroadcastChannel its first file stops, because the channel is
  // made with no check for it. A check there belongs to a package that lowers the floor and changes NEEDS with it
  const source = filesOf('kt-app/src', /\.tsx?$/).map(read).join('\n');
  assert.equal(source.split('new BroadcastChannel(').length, 2, 'the channel is made in one place');
  assert.ok(!/typeof BroadcastChannel|'BroadcastChannel' in\b/.test(source), 'and with no check for it');
  // The mark is the last statement of the app's first file: everything it imports has run by then
  const main = read('kt-app/src/main.tsx');
  assert.match(main, /\n\);\n\n\/\/ [^\n]*\nwindow\.KTAppStarted = true;\n$/);
  assert.equal(main.split('KTAppStarted = ').length, 2, 'set once');
  assert.match(ownScript(), /app\.addEventListener\('load', function \(\) \{ if \(window\.KTAppStarted !== true\) show\('failed'\); \}\);/);
});

test('cannot start: the three scripts that must run in an old browser are written in old syntax', () => {
  // Without comments and quoted texts: no arrow, let, const, class, template, spread, ?. or ??
  const bare = (code: string) => code.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '').replace(/'(?:[^'\\\n]|\\.)*'/g, "''");
  const newer = /=>|\b(?:let|const|class|async|await|of)\b|`|\.\.\.|\?\.|\?\?|\*\*/;
  for (const [name, code] of [['js/kt21-pages.js', SCRIPT], ['js/screen-on.js', read('js/screen-on.js')], ['cannot-start.html', ownScript()]]) {
    const found = newer.exec(bare(code));
    assert.equal(found, null, `${name}: ${found?.[0]}`);
  }
  // The check works
  for (const code of ['var a = () => 1;', 'let a;', 'var a = b?.c;', 'var a = `b`;', 'for (var a of b) {}']) assert.ok(newer.test(bare(code)), code);
  assert.ok(!newer.test(bare("var a = 'let b = `c`'; // const d\n/* e => f */")));
});

// What the app uses, against the list

/**
 * What a browser got after Safari 14.1, with the first Safari that has it ('none': not yet). Found in the app, an entry
 * must not be newer than FLOOR, unless NOT_NEEDED says why the app works without it.
 */
const WATCHED: [name: string, safari: string, find: RegExp][] = [
  ['BroadcastChannel', '15.4', /\bBroadcastChannel\b/],
  ['structuredClone', '15.4', /\bstructuredClone\b/],
  ['Array.prototype.at', '15.4', /\.at\(/],
  ['HTMLDialogElement.prototype.showModal', '15.4', /\bshowModal\b/],
  ['Object.hasOwn', '15.4', /\bObject\.hasOwn\b/],
  ['findLast', '15.4', /\.findLast(?:Index)?\(/],
  ['crypto.randomUUID', '15.4', /\brandomUUID\b/],
  ['navigator.locks', '15.4', /\bnavigator\.locks\b/],
  ['toSorted, toReversed, toSpliced', '16', /\.to(?:Sorted|Reversed|Spliced)\(/],
  ['AbortSignal.timeout', '16', /\bAbortSignal\.timeout\b/],
  ['Array.fromAsync', '16.4', /\bArray\.fromAsync\b/],
  ['OffscreenCanvas', '16.4', /\bOffscreenCanvas\b/],
  ['CompressionStream', '16.4', /\b(?:De)?[cC]ompressionStream\b/],
  ['navigator.wakeLock', '16.4', /\bwakeLock\b/], // js/screen-on.js asks for it behind a check; the app asks that script
  ['navigator.storage.estimate', '17', /\.estimate\(/],
  ['URL.canParse', '17', /\bURL\.canParse\b/],
  ['Set methods', '17', /\.(?:isSubsetOf|isSupersetOf|isDisjointFrom|symmetricDifference)\(/],
  ['popover methods', '17', /\.(?:show|hide|toggle)Popover\(/],
  ['Promise.withResolvers', '17.4', /\bwithResolvers\b/],
  ['Object.groupBy', '17.4', /\.groupBy\(/],
  ['AbortSignal.any', '17.4', /\bAbortSignal\.any\b/],
  ['Promise.try', '18.2', /\bPromise\.try\b/],
  ['view transitions', '18', /\bstartViewTransition\b/],
  ['requestIdleCallback', 'none', /\brequestIdleCallback\b/],
  ['file pickers', 'none', /\bshow(?:Save|Open)FilePicker\b/],
  ['scheduler', 'none', /\bscheduler\.(?:postTask|yield)\b/],
  // Styles
  [':has()', '15.4', /:has\(/],
  ['dvh and its kin', '15.4', /\d(?:dvh|svh|lvh|dvw|svw|lvw)\b/],
  [':focus-visible', '15.4', /:focus-visible/],
  ['::backdrop', '15.4', /::backdrop/],
  ['@layer', '15.4', /@layer\b/],
  ['@container', '16', /@container\b/],
  ['subgrid', '16', /\bsubgrid\b/],
  ['color-mix()', '16.2', /\bcolor-mix\(/],
  ['text-wrap', '17.4', /\btext-wrap\s*:/],
  ['light-dark()', '17.5', /\blight-dark\(/],
  ['scrollbar-gutter', '18.2', /\bscrollbar-gutter\b/],
  ['field-sizing', 'none', /\bfield-sizing\b/],
];

/** Newer than FLOOR and in the app all the same, with the reason it is not needed. A new line here is a claim: check it. */
const NOT_NEEDED: Record<string, string> = {
  'navigator.storage.estimate': 'inside a try: without it "Save all pictures" does not measure the room first (src/ui/offline.ts)',
  'Promise.withResolvers': 'Dexie copies it only where the browser has it',
  'view transitions': 'in React itself, inside a try, for a component the app does not use',
  'scrollbar-gutter': 'keeps the page from shifting sideways while a pop-up is open; without it the page shifts by the width of the scrollbar',
};

/** The built app, and the source the next build is made from. */
const APP_FILES = [...filesOf('app/assets', /\.(?:js|css)$/), ...filesOf('kt-app/src', /\.(?:tsx?|css)$/)];

test('can run the app: everything the list names is a real need, and the app uses nothing newer than the list covers', () => {
  const list = needs();
  assert.deepEqual(list, ['BroadcastChannel', 'structuredClone', 'Array.prototype.at']);
  assert.ok(filesOf('app/assets', /\.js$/).length >= 4 && filesOf('kt-app/src', /\.tsx?$/).length > 50, 'the app is there');
  const texts = APP_FILES.map((file) => [file, read(file)] as const);
  const usedIn = (find: RegExp) => texts.filter(([, text]) => find.test(text)).map(([file]) => file);

  // The list: each entry is watched, came with FLOOR or before, and is used by the built app and by its source
  for (const need of list) {
    const watched = WATCHED.find(([name]) => name === need);
    assert.ok(watched, `${need} is in WATCHED`);
    assert.ok(!newer(watched[1], FLOOR), `${need} came with Safari ${watched[1]}`);
    const used = usedIn(watched[2]);
    assert.ok(used.some((f) => f.startsWith('app/')) && used.some((f) => f.startsWith('kt-app/src/')), `${need} is used: ${used}`);
  }
  assert.ok(list.some((need) => WATCHED.find(([name]) => name === need)![1] === FLOOR), 'FLOOR is the newest need');

  // The app: nothing newer than the floor, unless NOT_NEEDED says why
  for (const [name, safari, find] of WATCHED) {
    const used = usedIn(find);
    if (!used.length) {
      assert.ok(!(name in NOT_NEEDED), `${name} is no longer used: take it out of NOT_NEEDED`);
      continue;
    }
    if (safari !== 'none' && !newer(safari, FLOOR)) continue;
    assert.ok(name in NOT_NEEDED, `${used.join(', ')} uses ${name}, which Safari has ${safari === 'none' ? 'not at all' : `from ${safari}`}. ` +
      `The list lets every browser from Safari ${FLOOR} into the app. Use it only behind a check and say so in NOT_NEEDED. Or raise the floor, as far as ` +
      'Safari 16.0 and no further (the owner\'s own floor, Planning/AGENT-BRIEF.md), in a package that says so: then NEEDS in js/kt21-pages.js, FLOOR here ' +
      'and the sentence in cannot-start.html change together.');
  }
});

test('can run the app: the guard notices a newer call and a newer style, in the build and in the source', () => {
  const find = (name: string) => WATCHED.find(([n]) => n === name)![2];
  assert.ok(find('Object.groupBy').test('const a=Object.groupBy(b,c=>c.d)'));
  assert.ok(find('toSorted, toReversed, toSpliced').test('return list.toSorted((a, b) => a - b);'));
  assert.ok(find('@container').test('@container (min-width:400px){.a{color:red}}'));
  assert.ok(find('Array.prototype.at').test('l.at(-1)') && !find('Array.prototype.at').test('format(a)'));
  assert.ok(newer('16', FLOOR) && newer('15.10', '15.4') && !newer('15.4', FLOOR) && !newer('14.1', FLOOR));
});

const opts = { loader: 'js', sourcemap: false, legalComments: 'none', format: 'esm' } as const;
/** Whether esbuild would have to rewrite this code for a Safari of that version: it knows which syntax each one reads. */
async function rewrittenFor(code: string, safari: string, loader: 'js' | 'ts' | 'tsx' = 'js'): Promise<boolean> {
  try {
    const [asIs, old] = await Promise.all(['esnext', `safari${safari}`].map((target) => transformWithEsbuild(code, `x.${loader}`, { ...opts, loader, target })));
    return asIs.code !== old.code;
  } catch {
    return true; // it cannot be rewritten at all
  }
}
/** Top-level await: the browser would say "loaded" before src/main.tsx has finished, and the sentence would show over a working app. */
const waitsAtTop = (code: string, loader: 'js' | 'ts' | 'tsx' = 'js') => transformWithEsbuild(code, `x.${loader}`, { ...opts, loader, target: 'esnext', format: 'cjs' }).then(() => false, () => true);

test('can run the app: the built app and its source hold no syntax that the oldest Safari of the list cannot read, and no top-level await', async () => {
  const scripts = [...filesOf('app/assets', /\.js$/), ...filesOf('kt-app/src', /\.tsx?$/)];
  for (const file of scripts) {
    const loader = file.endsWith('.tsx') ? 'tsx' : file.endsWith('.ts') ? 'ts' : 'js';
    assert.equal(await rewrittenFor(read(file), FLOOR, loader), false, `${file} holds syntax that Safari ${FLOOR} cannot read`);
    assert.equal(await waitsAtTop(read(file), loader), false, `${file} has a top-level await`);
  }
  // The check works: what Safari 16.4 brought is noticed, what 15.4 reads is not
  assert.equal(await rewrittenFor('export const a = /(?<=a)b/.test("ab");', FLOOR), true, 'lookbehind');
  assert.equal(await rewrittenFor('export class A { static { A.x = 1; } }', FLOOR), true, 'class static block');
  assert.equal(await rewrittenFor('export class A { #a = 1; b = 2; static c = 3; has(o) { return #a in o; } }\nexport let d; d ??= e?.f ?? 1;', FLOOR), false);
  assert.equal(await rewrittenFor('export class A { b = 2 }', '13.1'), true);
  assert.equal(await waitsAtTop('export const a = await b();'), true);
  assert.equal(await waitsAtTop('export const a = async () => await b();'), false);
});
