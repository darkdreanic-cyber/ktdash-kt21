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

/**
 * js/offline-boot.js on a page with the list: the bar, the list and the button take real events, `clock` says when each was.
 * `draw` is the page's boot(), `timers` what waits for its time. `clock.now` is the page's own clock and `began` what the shared one read when that began. `store` is sessionStorage.
 */
function page(classes: string, { now = 1000, began = 50_000, store = new Map<string, string>(), blocked = false } = {}) {
  const clock = { now };
  const noop = () => { /* not used */ };
  const sessionStorage = {
    getItem: (k: string) => { if (blocked) throw new Error('blocked'); return store.get(k) ?? null; },
    setItem: (k: string, v: string) => { if (blocked) throw new Error('blocked'); store.set(k, v); },
    removeItem: (k: string) => { if (blocked) throw new Error('blocked'); store.delete(k); },
  };
  const timers: { run: () => void; at: number }[] = [];
  const KTLocal: { closedByTap?: (e: unknown) => void; installAngular: () => void; installJQuery: () => void; ready: { then: (f: () => void) => void } } = {
    installAngular: noop, installJQuery: () => { throw new Error('nothing to draw with'); }, ready: { then: (f) => { boot = f; } },
  };
  let boot = noop;
  /** The time goes on by `ms`, and what waited for it happens. */
  const pass = (ms: number) => {
    clock.now += ms;
    for (const t of timers.splice(0)) if (t.at <= clock.now) t.run(); else timers.push(t);
  };
  const draw = () => { assert.throws(boot, /nothing to draw with/, 'boot() ran, as far as this page goes'); pass(0); };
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
  const document = { readyState: 'complete', activeElement: undefined as unknown, getElementById: (id: string) => (id === 'navbarNav' ? list : null), addEventListener: noop, body: {} };
  vm.runInNewContext(read('js/offline-boot.js'), {
    window, document, angular: { module: noop }, KTLocal, setTimeout: (run: () => void, ms: number) => { timers.push({ run, at: clock.now + ms }); }, location: { protocol: 'file:', pathname: '/maps.html' }, navigator: {},
    sessionStorage, performance: { now: () => clock.now }, Date: { now: () => began + clock.now },
  });
  const at = (e: Event) => Object.defineProperty(e, 'timeStamp', { value: clock.now });
  const fire = (name: string, more = {}) => { const e = at(Object.assign(new Event(`${name}.bs.dropdown`, { cancelable: true, bubbles: true }), more)); bar.dispatchEvent(e); return !e.defaultPrevented; };
  // A click on the list, by default a finger's on its first entry. True when it goes on: to the entry, and to Bootstrap, which closes the list
  // `to` is the page the tapped entry leads to; without it the finger is on no link
  const tap = ({ to, ...more }: { to?: string; detail?: number; clientX?: number; clientY?: number } = {}) => {
    let stopped = false;
    const e = at(Object.assign(new Event('click', { cancelable: true }), { detail: 1, clientX: 200, clientY: 75, stopPropagation: () => { stopped = true; } }, more));
    if (to) Object.defineProperty(e, 'target', { value: { closest: (s: string) => (s === 'a[href]' ? { pathname: to } : null) } });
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
  return { clock, bar, set, window, document, entry, focused, capture, fire, tap, press, under, pass, draw, KTLocal };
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
function chosen(more = {}, store?: Map<string, string>) {
  const p = page('dropdown-menu', { store });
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

/** The page a tap on an entry led to, `later` seconds after that tap: a page with the row, as dashboard.html. */
function nextPage(first: ReturnType<typeof page>, store: Map<string, string>, later: number, more = {}) {
  // 0.1 s after it began to load
  return page('navbar-collapse collapse', { now: 100, began: 50_000 + first.clock.now + later * 1000 - 100, store, ...more });
}
const AWAY = { to: '/dashboard.html' };

test('the next page: a trembling second tap on the spot of the entry that led there is refused', () => {
  const store = new Map<string, string>();
  const first = chosen(AWAY, store);
  assert.equal(store.size, 1);
  const p = nextPage(first, store, 0.3);
  assert.equal(store.size, 0, 'the note is taken, so no later page reads it');
  assert.deepEqual([...p.capture].sort(), ['click', 'dblclick', 'pointerdown'], 'heard before anything on the page');
  for (const type of ['pointerdown', 'click', 'dblclick']) assert.equal(p.under(type), false, type);
  assert.equal(p.under('click', { detail: 0 }), true, 'a key, or a screen reader');
  assert.equal(p.under('pointerdown', { clientX: 225 }), true, 'a tap elsewhere');
});

test('the next page: the spot is shut until the page is drawn, and 0.35 s longer', () => {
  const store = new Map<string, string>();
  const p = nextPage(chosen(AWAY, store), store, 0.25);
  assert.equal(p.under('click'), false, 'the second tap');
  p.pass(700);
  for (const type of ['pointerdown', 'click', 'dblclick']) assert.equal(p.under(type), false, `${type} 0.95 s after the first tap, on a page that is not drawn`);
  assert.equal(p.under('pointerdown', { clientX: 225 }), true, 'a tap elsewhere');
  assert.equal(p.under('click', { detail: 0 }), true, 'a key');
  p.pass(2000);
  p.draw();
  p.pass(340);
  assert.equal(p.under('click'), false, '0.34 s after it was drawn');
  p.pass(340);
  assert.equal(p.under('click'), false, 'the refused one started the time anew');
  p.pass(360);
  assert.equal(p.under('click'), true, 'a meant tap');
  p.pass(7000);
  assert.equal(p.under('click'), true, 'and the 10 s of a page never drawn shut nothing once it is drawn');
});

test('the next page: a page that still says "Loading" is not drawn', () => {
  const store = new Map<string, string>();
  const p = nextPage(chosen(AWAY, store), store, 0.25);
  const scope = { loading: true };
  Object.assign(p.window, { angular: { element: () => ({ scope: () => scope }) } });
  p.draw();
  p.pass(800);
  assert.equal(p.under('click'), false, '0.8 s after boot(), the saved data is not there yet');
  scope.loading = false;
  p.pass(50);
  p.pass(340);
  assert.equal(p.under('click'), false, '0.34 s after it came');
  p.pass(360);
  assert.equal(p.under('click'), true, 'a meant tap');
});

test('the next page: a page that is never drawn opens the spot after 10 s', () => {
  const store = new Map<string, string>();
  const p = nextPage(chosen(AWAY, store), store, 0.25);
  p.pass(9900);
  assert.equal(p.under('click'), false);
  p.pass(100);
  p.pass(360);
  assert.equal(p.under('click'), true);
});

test('the next page: drawn without a note, or with its own list used meanwhile, it shuts nothing', () => {
  const none = page('navbar-collapse collapse');
  none.draw();
  assert.equal(none.under('click'), true);
  const store = new Map([['ktdash.list-tap', '{"at":50900,"x":200,"y":75}']]);
  const p = page('dropdown-menu', { store });
  p.fire('show'); p.fire('shown');
  p.pass(1000);
  assert.equal(p.tap({ clientX: 20, clientY: 300 }), true, 'beside its own list');
  p.pass(400);
  p.draw();
  assert.equal(p.under('click', { clientX: 20, clientY: 300 }), true, '0.4 s after that tap');
});

test('the next page: a second tap still heard by the first page starts the wait anew there too', () => {
  const store = new Map<string, string>();
  const first = chosen(AWAY, store);
  first.clock.now += 250;
  assert.equal(first.under('pointerdown'), false, 'the second tap, before the next page came');
  assert.equal(nextPage(first, store, 0.25).under('pointerdown'), false, 'the third, 0.5 s after the first');
});

test('the next page: no note for a tap that leads nowhere, and blocked storage stops nothing', () => {
  for (const more of [{ to: '/maps.html' }, { clientX: 20, clientY: 500 }]) {
    const store = new Map<string, string>();
    chosen(more, store);
    assert.equal(store.size, 0, JSON.stringify(more));
  }
  const store = new Map<string, string>();
  const p = page('dropdown-menu', { store, blocked: true });
  p.fire('show'); p.fire('shown');
  p.clock.now += 1000;
  assert.equal(p.tap(AWAY), true);
  p.clock.now += 100;
  assert.equal(p.under('pointerdown'), false, 'this page is guarded all the same');
  const next = page('navbar-collapse collapse', { store, blocked: true });
  assert.deepEqual(next.capture, []);
  assert.equal(next.under('pointerdown'), true);
});

test('the next page: a note that is not one, or that the clock has put in the future, locks nothing', () => {
  for (const bad of ['', 'x', '{}', '{"at":"soon","x":200,"y":75}']) {
    const p = page('navbar-collapse collapse', { store: new Map([['ktdash.list-tap', bad]]) });
    assert.equal(p.under('pointerdown'), true, bad);
  }
  for (const [at, heard] of [[9e12, true], [51_000 - 10_100, true], [51_000 + 10_100, true], [51_000 - 9900, false]] as const) { // the page reads it at 51000
    const p = page('navbar-collapse collapse', { store: new Map([['ktdash.list-tap', JSON.stringify({ at, x: 200, y: 75 })]]) });
    assert.equal(p.under('pointerdown'), heard, String(at));
  }
});

test('a page with the row is left alone', () => {
  const p = page('navbar-collapse collapse');
  p.fire('show');
  assert.deepEqual(p.set, {});
  assert.equal(p.fire('hide'), true);
});

test('the map list of Maps on a small screen: once it has closed, a second tap on the spot is not heard by the board', () => {
  const p = page('dropdown-menu');
  const js = read('js/maptool.js');
  const part = (a: string, b: string) => { const at = js.indexOf(a); const end = js.indexOf(b, at); assert.ok(at > 0 && end > at, a); return js.slice(at, end); };
  const open = new Set(['side-open']);
  const wrap = { classList: { contains: (c: string) => open.has(c), remove: (c: string) => open.delete(c) }, setAttribute: () => { /* not used */ } };
  const on: Record<string, (e: unknown) => void> = {};
  const global = { innerWidth: 390 };
  const close = vm.runInNewContext(`${part('var closing = false;', 'function setTool(')} ${part('// On small screens a tap outside the panel', '// Focus that leaves the open list')} closeSideOnSmall`, {
    global, KTLocal: p.KTLocal, $: () => wrap, document: { addEventListener: (type: string, f: (e: unknown) => void) => { on[type] = f; } },
  }) as () => void;
  const target = { closest: (s: string) => (s === '#mtStage' ? {} : null) };
  /** A finger's tap on the board: whether its press and its click get there. */
  const tap = (more = {}) => {
    const e = { detail: 1, clientX: 300, clientY: 500, timeStamp: p.clock.now, target, stopPropagation: () => { /* not used */ }, ...more };
    const press = p.under('pointerdown', { clientX: e.clientX, clientY: e.clientY });
    if (press) on.pointerdown(e);
    const click = p.under('click', { clientX: e.clientX, clientY: e.clientY, detail: e.detail });
    if (click) on.click(e);
    return [press, click];
  };
  assert.deepEqual(tap(), [true, true], 'the tap beside the list, whose click still works what it is on');
  assert.equal(open.size, 0, 'closes it');
  p.pass(200);
  assert.deepEqual(tap(), [false, false], 'the second tap');
  assert.equal(p.under('dblclick', { clientX: 300, clientY: 500 }), false);
  p.pass(200);
  assert.deepEqual(tap({ clientX: 340 }), [true, true], 'a tap elsewhere');
  p.pass(200);
  assert.deepEqual(tap({ clientX: 340 }), [true, true], 'and a second one there: that tap closed nothing');
  p.pass(400);
  open.add('side-open');
  on.pointerdown({ target: { closest: () => ({}) } }); // the finger comes down in the list
  close(); // and its click chose a map
  on.click({ detail: 1, clientX: 100, clientY: 300, timeStamp: p.clock.now });
  p.pass(200);
  assert.deepEqual(tap({ clientX: 100, clientY: 300 }), [false, false], 'after a map chosen in the list too');
  p.pass(400);
  open.add('side-open');
  close(); // Escape
  on.click({ detail: 0, clientX: 300, clientY: 500, timeStamp: p.clock.now }); // Enter on what has the focus
  assert.deepEqual(tap(), [true, true], 'a key guards nothing');
  p.pass(400);
  open.add('side-open');
  on.pointerdown({ target, stopPropagation: () => { /* not used */ } }); // a finger that slides: the list closes, and no click comes
  p.pass(1000);
  assert.deepEqual([tap(), tap()], [[true, true], [true, true]], 'a double tap after that is meant');
  p.pass(400);
  global.innerWidth = 1024;
  open.add('side-open');
  assert.deepEqual(tap(), [true, true]);
  p.pass(100);
  assert.deepEqual(tap(), [true, true], 'on a wide screen the list stays, and nothing is guarded');
});
