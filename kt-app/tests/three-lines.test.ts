// Maps and About & Help: their sections stand behind the three lines at every width (M187). The other root pages keep
// their row until they move into the app. What is drawn is not seen here: these tests hold the parts together.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import vm from 'node:vm';

const ROOT = new URL('../../', import.meta.url);
const read = (p: string) => readFileSync(new URL(p, ROOT), 'utf8').replace(/\r\n/g, '\n');
const TWO = ['about.html', 'maps.html'];
const barOf = (file: string) => /<nav class="navbar[\s\S]*?<\/nav>/.exec(read(file))?.[0];

test('the two pages have the list behind the three lines at every width, the eleven others keep their row', () => {
  const bars = readdirSync(ROOT).filter((f) => f.endsWith('.html')).sort().flatMap((f) => { const bar = barOf(f); return bar ? [[f, bar] as const] : []; });
  assert.equal(bars.length, 13);
  assert.deepEqual(bars.filter(([, bar]) => bar.includes('kt-three-lines')).map(([f]) => f), TWO);
  for (const [file, bar] of bars) {
    if (TWO.includes(file)) {
      assert.doesNotMatch(bar, /navbar-expand|navbar-collapse|"collapse"/, `${file}: nothing opens the row at a width`);
      // Bootstrap takes the .dropdown-menu that follows the button; js/maptool.js and the tests look for #navbarNav
      assert.match(bar, /<button class="navbar-toggler [^"]*" type="button" data-bs-toggle="dropdown" aria-controls="navbarNav" aria-expanded="false" aria-label="Menu">\s*<i [^>]*><\/i>\s*<\/button>\s*<div class="dropdown-menu" id="navbarNav">/, file);
    } else {
      assert.match(bar, /^<nav class="navbar navbar-expand-lg navbar-dark /, `${file}: the row stays`);
      assert.match(bar, /data-bs-toggle="collapse" data-bs-target="#navbarNav"/, file);
    }
  }
});

test('the rules of the list reach no other page', () => {
  const css = read('css/offline.css').replace(/\/\*[\s\S]*?\*\//g, '');
  const from = css.indexOf('.kt-three-lines');
  assert.ok(from > 0);
  const mine = css.slice(from, css.indexOf('@media (max-width: 400px)', from));
  const selectors = [...mine.matchAll(/([^{}]+)\{/g)].map((m) => m[1].trim()).filter((s) => !/^(@|from$|\d+%$)/.test(s)).flatMap((s) => s.split(','));
  assert.ok(selectors.length >= 7);
  for (const s of selectors) assert.match(s.trim(), /^\.kt-three-lines /, s);
  assert.match(mine, /max-height: calc\(100vh - var\(--kt-bar, [^;]+\);\s*max-height: calc\(100dvh - var\(--kt-bar, /, 'dvh last, after a line for browsers without it');
  assert.doesNotMatch(mine, /transform|filter|will-change/, 'the part of the list that lies over the page would shrink to the list');
});

/** js/offline-boot.js on a page with the list: the bar and the button take real events, `at` moves the clock. */
function page(classes: string) {
  const clock = { now: 1000 };
  const focused: string[] = [];
  const entry = {};
  const set: Record<string, string> = {};
  const bar = Object.assign(new EventTarget(), { offsetHeight: 66, style: { setProperty: (k: string, v: string) => { set[k] = v; } }, querySelector: () => ({ focus: () => focused.push('button') }) });
  const list = { classList: { contains: (c: string) => classes.split(' ').includes(c) }, parentNode: bar, contains: (n: unknown) => n === entry };
  const window = new EventTarget();
  const noop = () => { /* not used */ };
  const document = { readyState: 'complete', activeElement: undefined as unknown, getElementById: (id: string) => (id === 'navbarNav' ? list : null), addEventListener: noop, body: {} };
  vm.runInNewContext(read('js/offline-boot.js'), {
    window, document, angular: { module: noop }, KTLocal: { installAngular: noop, ready: { then: noop } }, location: { protocol: 'file:' }, navigator: {},
    Date: { now: () => clock.now },
  });
  const fire = (name: string, more = {}) => { const e = Object.assign(new Event(`${name}.bs.dropdown`, { cancelable: true, bubbles: true }), more); bar.dispatchEvent(e); return !e.defaultPrevented; };
  return { clock, bar, set, window, document, entry, focused, fire };
}

test('the list: a trembling second tap leaves it open, a tap on an entry closes it at once', () => {
  const p = page('dropdown-menu');
  p.fire('show'); p.fire('shown');
  p.clock.now += 150;
  assert.equal(p.fire('hide'), false, 'the second tap');
  p.clock.now += 150;
  assert.equal(p.fire('hide'), false, 'the third tap');
  assert.equal(p.fire('hide', { clickEvent: {} }), true, 'an entry, or a tap beside the list');
  p.clock.now += 400;
  assert.equal(p.fire('hide'), true, 'a while after the last refused tap');
});

test('the list: three slow taps on the button leave it open, a later one closes it', () => {
  const p = page('dropdown-menu');
  p.fire('show'); p.fire('shown'); // the first tap
  p.clock.now += 250;
  assert.equal(p.fire('hide'), false, 'the second tap');
  p.clock.now += 250;
  assert.equal(p.fire('hide'), false, 'the third tap, half a second after it opened');
  p.clock.now += 800;
  assert.equal(p.fire('hide'), true, 'a tap 0.8 s after the last');
});

test('the list: knows the height of the bar, and gives the focus back to the button', () => {
  const p = page('dropdown-menu');
  p.fire('show');
  assert.equal(p.set['--kt-bar'], '66px');
  p.bar.offsetHeight = 110;
  p.window.dispatchEvent(new Event('resize'));
  assert.equal(p.set['--kt-bar'], '110px');
  p.fire('shown'); p.clock.now += 1000;
  p.document.activeElement = p.entry; // Tab went into the list, then Escape
  p.fire('hide'); p.fire('hidden');
  assert.deepEqual(p.focused, ['button']);
  p.document.activeElement = {}; // Tab went on, past the list
  p.fire('hide'); p.fire('hidden');
  assert.deepEqual(p.focused, ['button']);
});

test('a page with the row is left alone', () => {
  const p = page('navbar-collapse collapse');
  p.fire('show');
  assert.deepEqual(p.set, {});
  assert.equal(p.fire('hide'), true);
});
