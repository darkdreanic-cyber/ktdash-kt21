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

/** js/offline-boot.js on a page with the list: the bar, the list and the button take real events, `clock` says when each was. */
function page(classes: string) {
  const clock = { now: 1000 };
  const focused: string[] = [];
  const entry = {};
  const set: Record<string, string> = {};
  const bar = Object.assign(new EventTarget(), { offsetHeight: 66, style: { setProperty: (k: string, v: string) => { set[k] = v; } }, querySelector: () => ({ focus: () => focused.push('button'), contains: (n: unknown) => n === window }) });
  const list = Object.assign(new EventTarget(), {
    classList: { contains: (c: string) => classes.split(' ').includes(c) }, parentNode: bar, contains: (n: unknown) => n === entry,
    getBoundingClientRect: () => ({ left: 100, right: 320, top: 50, bottom: 400 }),
  });
  const window = new EventTarget();
  const capture: string[] = [];
  const listen = window.addEventListener.bind(window);
  window.addEventListener = (...all: Parameters<EventTarget['addEventListener']>) => { if (all[2] === true) capture.push(all[0]); listen(...all); };
  const noop = () => { /* not used */ };
  const document = { readyState: 'complete', activeElement: undefined as unknown, getElementById: (id: string) => (id === 'navbarNav' ? list : null), addEventListener: noop, body: {} };
  vm.runInNewContext(read('js/offline-boot.js'), {
    window, document, angular: { module: noop }, KTLocal: { installAngular: noop, ready: { then: noop } }, location: { protocol: 'file:' }, navigator: {},
  });
  const at = (e: Event) => Object.defineProperty(e, 'timeStamp', { value: clock.now });
  const fire = (name: string, more = {}) => { const e = at(Object.assign(new Event(`${name}.bs.dropdown`, { cancelable: true, bubbles: true }), more)); bar.dispatchEvent(e); return !e.defaultPrevented; };
  // A click on the list, by default a finger's on its first entry. True when it goes on: to the entry, and to Bootstrap, which closes the list
  const tap = (more = {}) => {
    let stopped = false;
    const e = at(Object.assign(new Event('click', { cancelable: true }), { detail: 1, clientX: 200, clientY: 75, stopPropagation: () => { stopped = true; } }, more));
    list.dispatchEvent(e);
    assert.equal(stopped, e.defaultPrevented, 'a refused tap neither leads on nor closes the list');
    return !e.defaultPrevented;
  };
  // A finger's tap on the three lines, as the window hears it before Bootstrap does
  const press = () => { window.dispatchEvent(at(new Event('click'))); };
  // What the page under the list is about to hear, a finger's by default on the spot of `tap`. True when it gets there
  const under = (type: string, more = {}) => {
    let stopped = false;
    const e = at(Object.assign(new Event(type, { cancelable: true }), { detail: type === 'pointerdown' ? 0 : 1, clientX: 200, clientY: 75, stopPropagation: () => { stopped = true; } }, more));
    window.dispatchEvent(e);
    assert.equal(stopped, e.defaultPrevented, 'a refused tap is not heard by the page');
    return !e.defaultPrevented;
  };
  return { clock, bar, set, window, document, entry, focused, capture, fire, tap, press, under };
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

test('the list: a trembling second tap that falls on it chooses nothing, a meant one does', () => {
  const p = page('dropdown-menu');
  p.fire('show'); p.fire('shown');
  p.clock.now += 100;
  assert.equal(p.tap(), false, '0.1 s after it opened');
  p.clock.now += 340;
  assert.equal(p.tap(), false, '0.34 s after the refused one: the wait started anew');
  p.clock.now += 370;
  assert.equal(p.tap(), true, 'a meant tap');
});

test('the list: a key, and a tap beside it, are heard at once', () => {
  const p = page('dropdown-menu');
  p.fire('show'); p.fire('shown');
  p.clock.now += 50;
  assert.equal(p.tap({ detail: 0 }), true, 'Enter on an entry');
  assert.equal(p.tap({ clientX: 20 }), true, 'left of the list');
  assert.equal(p.tap({ clientX: 340 }), true, 'right of the list');
  assert.equal(p.tap({ clientY: 500 }), true, 'under the list');
});

test('the list: the wait counts from the finger on the three lines, not from when a slow page drew the list', () => {
  const p = page('dropdown-menu');
  const open = () => { p.press(); p.clock.now += 120; p.fire('show'); p.fire('shown'); p.clock.now -= 120; };
  open();
  p.clock.now += 340;
  assert.equal(p.tap(), false, '0.34 s after the finger');
  p.clock.now += 1000;
  open();
  p.clock.now += 370;
  assert.equal(p.tap(), true, '0.37 s after the finger, 0.25 s after the list came');
  p.clock.now += 1000;
  assert.equal(p.fire('hide'), true, 'Escape later: the tap on the three lines is not counted a second time');
  p.clock.now += 1000;
  open();
  p.clock.now += 300;
  p.press(); // the second tap on the button, heard 0.2 s later
  p.clock.now += 200;
  assert.equal(p.fire('hide'), false, 'it was made 0.3 s after the first');
});

/** The list opened, and a while later a meant tap on it closed it: by default on its first entry. */
function chosen(more = {}) {
  const p = page('dropdown-menu');
  p.fire('show'); p.fire('shown');
  p.clock.now += 1000;
  assert.equal(p.tap(more), true);
  return p;
}

test('after the list: a trembling second tap does not reach the page, on the spot of an entry or beside the list', () => {
  for (const at of [{}, { clientX: 20, clientY: 500 }]) {
    const p = chosen(at);
    assert.deepEqual([...p.capture].sort(), ['click', 'click', 'dblclick', 'pointerdown'], 'heard before the page and Bootstrap hear them');
    p.clock.now += 100;
    for (const type of ['pointerdown', 'click', 'dblclick']) assert.equal(p.under(type, at), false, type);
    const near = { clientX: (at.clientX ?? 200) + 24, clientY: (at.clientY ?? 75) - 24 };
    assert.equal(p.under('pointerdown', near), false, '24 px off both ways');
  }
});

test('after the list: a tap elsewhere, one 0.35 s later and a key are heard', () => {
  const p = chosen();
  p.clock.now += 100;
  assert.equal(p.under('pointerdown', { clientX: 225 }), true, '25 px to the side');
  assert.equal(p.under('pointerdown', { clientY: 50 }), true, '25 px higher');
  assert.equal(p.under('click', { detail: 0 }), true, 'a key');
  p.clock.now += 260;
  assert.equal(p.under('pointerdown'), true, '0.36 s after');
  assert.equal(p.under('click'), true);
  assert.equal(p.under('dblclick', { detail: 2 }), false, 'two taps the browser still counts as one double, 0.36 s apart');
  p.clock.now += 250;
  assert.equal(p.under('dblclick', { detail: 2 }), true, '0.61 s after');
});

test('after the list: of three taps 0.25 s apart on one spot the third is refused too', () => {
  const p = chosen();
  for (const which of ['the second', 'the third']) {
    p.clock.now += 250;
    assert.equal(p.under('pointerdown'), false, which);
    assert.equal(p.under('click'), false, which);
  }
  p.clock.now += 360;
  assert.equal(p.under('pointerdown'), true, 'a while after the last refused tap');
});

test('a page with the row is left alone', () => {
  const p = page('navbar-collapse collapse');
  p.fire('show');
  assert.deepEqual(p.set, {});
  assert.equal(p.fire('hide'), true);
});
