// The button that keeps the screen on: js/screen-on.js on made-up pages, with a stand-in for navigator.wakeLock.
// What a real iPhone answers is shown on a real iPhone only.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import vm from 'node:vm';
import { all, draw, parse } from './fixtures/draw.ts';
import { load } from './fixtures/browser.ts';

const read = (p: string) => readFileSync(new URL(`../../${p}`, import.meta.url), 'utf8');
const SCRIPT = read('js/screen-on.js');
const KEY = 'ktdash.screen-on';

interface Api {
  WORDS: Record<string, string>; state(): string; says(): string; set(on: boolean, say: (w: string) => void): void;
  press(e: { timeStamp: number; detail: number }, say: (w: string) => void): void; watch(f: () => void): () => void;
}
/** One opened page. `refuse`: how many requests the device refuses first. */
function open({ stored = '', refuse = 0, api = true, standalone = undefined as boolean | undefined, cookieStore = true, blocked = false, visible = true } = {}) {
  const kept = new Map<string, string>(stored ? [[KEY, stored]] : []);
  const heard: Record<string, ((e: object) => void)[]> = {};
  const hear = (type: string, f: (e: object) => void) => void (heard[type] ??= []).push(f);
  const log = { asked: 0, released: 0, left: refuse, locks: [] as { released: boolean; release(): Promise<void> }[] };
  const document = { visibilityState: visible ? 'visible' : 'hidden', readyState: 'complete', addEventListener: hear, getElementById: () => null };
  const request = (type: string) => {
    assert.equal(type, 'screen');
    log.asked++;
    if (document.visibilityState !== 'visible' || log.left-- > 0) return Promise.reject(new Error('NotAllowedError'));
    let gone = () => { /* nobody listens yet */ };
    const one = { released: false, addEventListener: (_: string, f: () => void) => { gone = f; }, release: () => { if (!one.released) { one.released = true; log.released++; gone(); } return Promise.resolve(); } };
    log.locks.push(one);
    return Promise.resolve(one);
  };
  const page: Record<string, unknown> = {
    document, addEventListener: hear, navigator: { ...(api ? { wakeLock: { request } } : {}), standalone },
    setTimeout: () => { throw new Error('no timer'); }, setInterval: () => { throw new Error('no timer'); },
    localStorage: blocked ? { getItem() { throw new Error('blocked'); }, setItem() { throw new Error('blocked'); }, removeItem() { throw new Error('blocked'); } }
      : { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v), removeItem: (k: string) => void kept.delete(k) },
  };
  if (cookieStore) page.cookieStore = {};
  page.window = page;
  vm.createContext(page);
  vm.runInContext(SCRIPT, page);
  const screen = page.KTScreenOn as Api;
  const settle = () => new Promise((r) => { setImmediate(r); });
  const fire = async (type: string, e: object = {}) => { for (const f of heard[type] ?? []) f({ type, target: { closest: () => null }, ...e }); await settle(); };
  const said: string[] = [];
  const press = async (timeStamp: number, detail = 1) => { screen.press({ timeStamp, detail }, (w) => said.push(w)); await settle(); };
  /** The browser takes the lock away with the page, as the standard says. */
  const hide = async () => { document.visibilityState = 'hidden'; for (const l of log.locks) await l.release(); await fire('visibilitychange'); };
  const show = async () => { document.visibilityState = 'visible'; await fire('visibilitychange'); };
  return { screen, kept, log, heard, said, settle, fire, press, hide, show, document };
}

test('off is the start: nothing is asked and nothing stored, whatever is tapped', async () => {
  for (const stored of ['', '0', 'x']) {
    const p = open({ stored });
    await p.fire('touchend'); await p.fire('click'); await p.fire('keydown'); await p.hide(); await p.show();
    assert.deepEqual([p.screen.state(), p.log.asked, [...p.kept]], ['off', 0, stored ? [[KEY, stored]] : []], stored);
  }
});

test('one tap turns it on and is remembered, the next turns it off and lets go; a trembling second tap does nothing', async () => {
  const p = open();
  await p.press(1000);
  await p.press(1349);
  assert.deepEqual([p.screen.state(), p.log.asked, p.kept.get(KEY), p.said], ['on', 1, '1', [p.screen.WORDS.on]]);
  await p.press(1698); // refused too: each refused one starts the time anew
  assert.equal(p.screen.state(), 'on');
  await p.press(2048);
  assert.deepEqual([p.screen.state(), p.log.released, p.kept.has(KEY), p.said.at(-1)], ['off', 1, false, p.screen.WORDS.off]);
  await p.press(2049, 0); // a key always counts
  assert.equal(p.screen.state(), 'on');
});

test('a page that opens asks by itself; refused, it waits for one tap anywhere, says so and reports no error', async () => {
  const granted = open({ stored: '1' });
  await granted.settle();
  assert.deepEqual([granted.screen.state(), granted.log.asked], ['on', 1]);
  for (const type of ['touchend', 'click', 'keydown']) {
    const p = open({ stored: '1', refuse: 1 });
    await p.settle();
    assert.deepEqual([p.screen.state(), p.log.asked, p.screen.says()], ['waiting', 1, p.screen.WORDS.waiting], type);
    await p.fire(type);
    assert.deepEqual([p.screen.state(), p.log.asked, p.said], ['on', 2, []], type);
    await p.fire(type);
    assert.equal(p.log.asked, 2, 'held: no tap asks again');
  }
});

test('no loop: each tap asks once, and a refusal asks nothing by itself', async () => {
  const p = open({ stored: '1', refuse: 99 });
  for (let i = 0; i < 20; i++) await p.settle();
  assert.equal(p.log.asked, 1);
  for (let i = 0; i < 5; i++) await p.fire('touchend');
  assert.deepEqual([p.log.asked, p.screen.state(), p.kept.get(KEY)], [6, 'waiting', '1']);
});

test('a tap on the button while it waits has it now; refused even then, it is off and does not pretend', async () => {
  const p = open({ stored: '1', refuse: 1 });
  await p.settle();
  await p.fire('touchend', { target: { closest: () => ({}) } }); // the same finger, on our own button
  assert.equal(p.log.asked, 1, 'the page leaves it to the button, or the click that follows would turn it off');
  await p.press(1000);
  assert.deepEqual([p.screen.state(), p.said], ['on', [p.screen.WORDS.on]]);
  const never = open({ refuse: 99 });
  await never.press(1000);
  assert.deepEqual([never.screen.state(), never.kept.has(KEY), never.said], ['off', false, [never.screen.WORDS.refused]]);
});

test('hidden, the lock is lost and nothing is asked; back in view it is asked for again', async () => {
  const p = open({ stored: '1' });
  await p.settle();
  await p.hide();
  assert.deepEqual([p.screen.state(), p.log.asked], ['waiting', 1]);
  await p.show();
  assert.deepEqual([p.screen.state(), p.log.asked], ['on', 2]);
  // Opened in the background
  const behind = open({ stored: '1', visible: false });
  await behind.settle();
  assert.equal(behind.log.asked, 0);
  // Turned off on another page meanwhile
  await p.hide();
  p.kept.delete(KEY);
  await p.show();
  assert.deepEqual([p.screen.state(), p.log.asked], ['off', 2]);
});

test('turned off before the device answers: the late lock is let go; two answers: one is kept', async () => {
  const p = open({ stored: '1' });
  p.screen.set(false, () => {});
  await p.settle();
  assert.deepEqual([p.screen.state(), p.log.locks.map((l) => l.released)], ['off', [true]]);
  const two = open({ stored: '1' });
  await two.fire('touchend');
  assert.deepEqual([two.screen.state(), two.log.locks.map((l) => l.released)], ['on', [false, true]]);
});

test('where it cannot work nothing is asked or listened to, and the words say what helps', async () => {
  for (const [how, why] of [[{ api: false }, 'none'], [{ standalone: true, cookieStore: false }, 'home'], [{ api: false, standalone: true }, 'home']] as const) {
    const p = open({ stored: '1', ...how });
    await p.press(1000);
    assert.deepEqual([p.screen.state(), p.log.asked, p.heard, p.said, p.kept.get(KEY)], ['cannot', 0, {}, [p.screen.WORDS[why]], '1'], why);
  }
  for (const how of [{ standalone: true }, { standalone: false, cookieStore: false }, { cookieStore: false }]) assert.equal(open(how).screen.state(), 'off', JSON.stringify(how));
});

test('storage is blocked or full: it works until the page is left, also after the device was locked', async () => {
  const p = open({ blocked: true });
  await p.press(1000);
  assert.equal(p.screen.state(), 'on');
  await p.hide();
  await p.show();
  assert.equal(p.screen.state(), 'on');
  await p.press(2000);
  await p.hide();
  await p.show();
  assert.equal(p.screen.state(), 'off');
});

test('the sentence for "turned on" goes by itself: over 100 letters it would wait for its X in the app', () => {
  assert.ok(open().screen.WORDS.on.length <= 100);
  assert.match(read('kt-app/src/ui/components/ScreenOn.tsx'), /notify\(words, words\.length > 100\)/);
});

test('the system takes the lock away while the page is in view: the watchers hear of it, the bulb waits, one tap has it back', async () => {
  const p = open({ stored: '1' });
  await p.settle();
  const heard: string[] = [];
  p.screen.watch(() => heard.push(p.screen.state()));
  await p.log.locks[0].release(); // not by us: a battery that is low
  await p.settle();
  assert.deepEqual([heard, p.screen.state(), p.log.asked, p.kept.get(KEY)], [['waiting'], 'waiting', 1, '1']);
  const old = oldPage({ stored: '1' });
  await old.settle();
  const [button] = old.bar.row;
  assert.equal(button.className, 'kt-screen kt-screen-on');
  await old.locks[0].release();
  await old.settle();
  assert.deepEqual([button.className, old.line.textContent], ['kt-screen kt-screen-waiting', open().screen.WORDS.waiting]);
  await old.tap({ closest: () => null });
  assert.deepEqual([button.className, old.locks.filter((l) => !l.released).length], ['kt-screen kt-screen-on', 1]);
});

test('turned on or off in another tab: this one follows, and another key is none of its business', async () => {
  const p = open();
  p.kept.set(KEY, '1');
  await p.fire('storage', { key: 'ktdash.other' });
  assert.deepEqual([p.screen.state(), p.log.asked], ['off', 0]);
  await p.fire('storage', { key: KEY });
  assert.deepEqual([p.screen.state(), p.log.asked], ['on', 1]);
  p.kept.delete(KEY);
  await p.fire('storage', { key: null }); // all was cleared there
  assert.deepEqual([p.screen.state(), p.log.released, p.said], ['off', 1, []]);
});

test('Settings: the line under the choice is not read out by itself, for the box with the sentence is', () => {
  assert.match(read('settings.html'), /<div id="ktScreenSays"><\/div>/);
  assert.ok(!read('kt-app/src/ui/components/ScreenOn.tsx').includes('aria-live'));
});

test('taps are only listened to: no handler stops one', () => {
  assert.doesNotMatch(SCRIPT, /preventDefault|stopPropagation|stopImmediatePropagation|setInterval/);
  assert.match(SCRIPT, /\{ capture: true, passive: true \}/);
});

test('every page loads it once: the nine with a bar and the app; the two print pages and the four old addresses do not', () => {
  const tag = '<script src="js/screen-on.js"></script>';
  const pages = readdirSync(new URL('../../', import.meta.url)).filter((f) => f.endsWith('.html')).sort();
  const without = pages.filter((f) => read(f).split(tag).length !== 2);
  assert.deepEqual([pages.length, without], [15, ['compendium.html', 'faction.html', 'killteam.html', 'printcards.html', 'printroster.html', 'rules.html']]);
  for (const f of without) assert.ok(!read(f).includes('screen-on'), f);
  assert.match(read('kt-app/vite.config.ts'), /site \? \['<script src="\.\.\/js\/screen-on\.js"><\/script>'\]/);
  assert.equal(read('sw.js').split('"js/screen-on.js"').length, 2, 'in the offline list');
  // Nothing else asks for the lock: one place knows when
  for (const f of readdirSync(new URL('../src/', import.meta.url), { recursive: true, encoding: 'utf8' }).filter((x) => /\.tsx?$/.test(x))) {
    assert.ok(!/\bwakeLock\b/.test(readFileSync(new URL(`../src/${f.replaceAll('\\', '/')}`, import.meta.url), 'utf8')), f);
  }
});

test('the app: the button shows each state, and a build without the script shows none', async () => {
  const { ScreenOnButton, ScreenOnSetting } = await load<{ ScreenOnButton: unknown; ScreenOnSetting: unknown }>('ui/components/ScreenOn.tsx');
  const world = globalThis as { KTScreenOn?: unknown };
  assert.equal(draw(ScreenOnButton, {}) + draw(ScreenOnSetting, {}), '');
  const { WORDS } = open().screen;
  for (const [state, pressed, icon] of [['off', 'false', 'far'], ['on', 'true', 'fas'], ['waiting', 'true', 'fas'], ['cannot', 'false', 'far']]) {
    world.KTScreenOn = { WORDS, state: () => state, says: () => 'words', watch: () => () => {} };
    const [button] = all(parse(draw(ScreenOnButton, {})), (e) => e.tag === 'button');
    assert.deepEqual([button.attrs['aria-pressed'], button.attrs.class, button.attrs['aria-label']], [pressed, `kt-screen kt-screen-${state}`, state === 'waiting' ? WORDS.tapOnce : WORDS.button]);
    assert.ok(draw(ScreenOnButton, {}).includes(`class="${icon} fa-lightbulb fa-fw"`), state);
    assert.equal(draw(ScreenOnSetting, {}).includes('words'), state !== 'off', state);
  }
  // No control of ours round the whole block: a tap on its words or on "On" while it waits must reach `touched`
  assert.ok(!draw(ScreenOnSetting, {}).includes('data-kt-screen'));
  delete world.KTScreenOn;
  const app = read('kt-app/src/App.tsx');
  assert.match(app, /<ScreenOnButton \/>\s*<MenuButton\s+label="Menu"/);
  assert.equal(read('kt-app/src/ui/screens/Settings.tsx').split("{g.id === 'display' && <ScreenOnSetting />}").length, 2);
  for (const half of ['on', 'off']) assert.equal(read('settings.html').split(`data-kt-screen="${half}"`).length, 2, half);
  assert.match(read('kt-app/src/ui/components/ScreenOn.tsx'), /onChange=\{\(v\) => screen\.set\(v === 'on', tell\)\}/);
  // Settings says the same on both sides
  const about = /For passing this device around the table\.[^<\n]*/;
  assert.equal(about.exec(read('settings.html'))?.[0], about.exec(read('kt-app/src/ui/components/ScreenOn.tsx'))?.[0]);
});

/** An old page as far as the script touches it: the bar, the two halves of Settings, the line under them. */
function oldPage({ stored = '', refuse = 0 } = {}) {
  const made = (attrs: Record<string, string> = {}) => {
    const e = {
      attrs, children: [] as unknown[], className: '', hidden: false, disabled: false, text: '', on: new Set<string>(),
      get textContent() { return e.text; }, set textContent(words: string) { e.text = words; e.children.length = 0; },
      setAttribute(k: string, v: string) { attrs[k] = v; }, getAttribute: (k: string) => attrs[k] ?? null,
      appendChild(c: unknown) { e.children.push(c); return c; }, get firstChild() { return e.children[0]; },
      classList: { toggle: (c: string, yes: boolean) => void (yes ? e.on.add(c) : e.on.delete(c)) },
      closest: (s: string) => (s === '[data-kt-screen]' && 'data-kt-screen' in attrs ? e : null),
    };
    return e;
  };
  const toggler = made(), halves = [made({ 'data-kt-screen': 'on' }), made({ 'data-kt-screen': 'off' })], line = made(), body = made();
  const bar = { row: [toggler] as ReturnType<typeof made>[], querySelector: (s: string) => (s === '.navbar-toggler' ? toggler : null), insertBefore(n: ReturnType<typeof made>, at: unknown) { bar.row.splice(bar.row.indexOf(at as typeof toggler), 0, n); } };
  const kept = new Map(stored ? [[KEY, stored]] : []);
  const heard: Record<string, ((e: object) => void)[]> = {};
  const hear = (t: string, f: (e: object) => void) => void (heard[t] ??= []).push(f);
  const locks: { released: boolean; release(): Promise<void> }[] = [];
  const page: Record<string, unknown> = {
    cookieStore: {}, addEventListener: hear, setTimeout: () => 0, clearTimeout: () => {},
    localStorage: { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v), removeItem: (k: string) => void kept.delete(k) },
    navigator: { wakeLock: { request: () => { if (refuse-- > 0) return Promise.reject(new Error('NotAllowedError')); let gone = () => { /* nobody listens yet */ }; const one = { released: false, addEventListener(_: string, f: () => void) { gone = f; }, release() { one.released = true; gone(); return Promise.resolve(); } }; locks.push(one); return Promise.resolve(one); } } },
    document: {
      visibilityState: 'visible', readyState: 'complete', body, addEventListener: hear, createElement: () => made(),
      getElementById: (id: string) => (id === 'navbarNav' ? { parentNode: bar } : id === 'ktScreenSays' ? line : null), querySelectorAll: () => halves,
    },
  };
  page.window = page;
  vm.createContext(page);
  vm.runInContext(SCRIPT, page);
  const settle = () => new Promise((r) => { setImmediate(r); });
  let at = 0;
  const tap = async (target: object) => { at += 1000; for (const t of ['touchend', 'click']) for (const f of heard[t] ?? []) f({ type: t, target, timeStamp: at, detail: 1 }); await settle(); };
  const fire = async (type: string, e: object) => { for (const f of heard[type] ?? []) f({ type, ...e }); await settle(); };
  /** Every text in the box for messages, whatever its parts. */
  const told = () => { const words = (n: { textContent: string; children: unknown[] }): string => n.textContent + n.children.map((c) => words(c as typeof n)).join(''); return words(body); };
  return { bar, body, toggler, halves, line, kept, locks, tap, fire, settle, told };
}

test("the old pages: the button stands before the three lines; it, Settings' halves and the line under them say the same", async () => {
  const p = oldPage({ stored: '1', refuse: 1 });
  await p.settle();
  const [button, last] = p.bar.row;
  assert.equal(last, p.toggler);
  const { WORDS } = open().screen;
  const shows = () => [button.attrs['aria-label'], (button.firstChild as typeof button).className, p.line.textContent];
  assert.deepEqual([shows(), (p.body.children[0] as typeof button).attrs.role], [[WORDS.tapOnce, 'fas fa-lightbulb fa-fw', WORDS.waiting], 'status']);
  const seen = () => [button.className, button.attrs['aria-pressed'], ...p.halves.map((h) => h.on.has('btn-primary')), p.line.textContent !== ''];
  assert.deepEqual(seen(), ['kt-screen kt-screen-waiting', 'true', true, false, true]);
  await p.tap(p.halves[0]); // "On" while it waits
  assert.deepEqual(seen(), ['kt-screen kt-screen-on', 'true', true, false, true]);
  assert.deepEqual([shows(), p.told()], [[WORDS.button, 'fas fa-lightbulb fa-fw', WORDS.on], WORDS.on]);
  await p.tap(p.halves[1]);
  assert.deepEqual([...seen(), p.kept.has(KEY), p.locks[0].released], ['kt-screen kt-screen-off', 'false', false, true, false, false, true]);
  assert.deepEqual([shows(), p.told()], [[WORDS.button, 'far fa-lightbulb fa-fw', ''], WORDS.off]);
  await p.tap(button);
  assert.deepEqual([button.className, p.kept.get(KEY)], ['kt-screen kt-screen-on', '1']);
  // Back by the browser's own arrow: the page comes from its memory, and the choice was changed on another one
  p.kept.delete(KEY);
  await p.fire('pageshow', { persisted: true });
  assert.equal(button.className, 'kt-screen kt-screen-off');
});
