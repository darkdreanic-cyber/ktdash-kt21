// The old Kill Team 2021 Rules page (../js/rules.js), run as a page runs it: after ../js/kt21-pages.js, in a page that is a
// handful of made-up elements. It pins what a visitor would notice. The old page writes its Into the Dark choice only
// while it is the page the visitor stays on. A rule that a link named is found again once the page has settled, unless
// the visitor moved the page. And the controls of the Rules pages have room for a finger (../css/rules.css).
// Where the page really ends up, and what a finger really hits, only a browser shows.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { STYLES } from './fixtures/styles.ts';

const read = (p: string) => readFileSync(new URL(`../../${p}`, import.meta.url), 'utf8');

const ITD = 'ktdash21.rules.itd';
const KEY = 'ktdash.kt21-pages';
const TRIAL_KEY = 'ktdash.kt21-trial';
const PAGES_JS = read('js/kt21-pages.js');
const RULES_JS = read('js/rules.js');
const RULES_CSS = read('css/rules.css');

type Shipped = Record<'rules' | 'factions', boolean>;
type Storage = 'works' | 'blocked' | 'refuses'; // blocked: reading window.localStorage throws; refuses: its methods do

const compiled = new Map<string, vm.Script>();
/** A script of the old page, read once. */
function script(name: string, text: string): vm.Script {
  if (!compiled.has(text)) compiled.set(text, new vm.Script(text, { filename: `OLD/${name}` }));
  return compiled.get(text)!;
}

/** js/kt21-pages.js with other values in `shipped` and `canTry`, as kt21-pages.test.ts does it. */
function pagesJs(shipped?: Shipped, canTry?: Shipped): string {
  let text = PAGES_JS;
  for (const [name, value] of [['shipped', shipped], ['canTry', canTry]] as const) {
    if (!value) continue;
    const before = text;
    text = text.replace(new RegExp(`${name} = \\{[^}]*\\}`), `${name} = ${JSON.stringify(value)}`);
    assert.notEqual(text, before, `${name} found in js/kt21-pages.js`);
  }
  return text;
}

// The sections and rules of the old page, and which of them only Into the Dark has
interface OldSection { id: string; itdOnly?: boolean; items: { key: string; itdOnly?: boolean }[] }
const list = /\n\tvar SECTIONS = (\[[\s\S]*?\n\t\]);/.exec(RULES_JS);
assert.ok(list, 'SECTIONS found in js/rules.js');
const SECTIONS = vm.runInNewContext(`(${list[1]})`) as OldSection[];
const SECTION_IDS = new Set(SECTIONS.map((s) => s.id));
const ALL = SECTIONS.flatMap((s) => [s.id, ...s.items.map((i) => i.key)]);
const DARK = SECTIONS.flatMap((s) => [...(s.itdOnly ? [s.id] : []), ...s.items.filter((i) => s.itdOnly || i.itdOnly).map((i) => i.key)]);

type Listener = (this: unknown, event: Record<string, unknown>) => void;
type Listeners = Map<string, Listener[]>;
interface Scroll { id: string; how: unknown }

interface Options {
  shipped?: Shipped; canTry?: Shipped; storage?: Storage;
  stored?: string; // under KEY
  trial?: string; // under TRIAL_KEY
  itd?: string; // under ITD
  pages?: boolean; // false: js/kt21-pages.js did not load
  fonts?: boolean; // false: a browser without document.fonts
  refusesInstant?: boolean; // a browser whose scrollIntoView throws at the word 'instant'
  loaded?: boolean; // the page had loaded before js/rules.js ran
}

/** Opens an address of the old Rules page as a browser would, until the page is built, and writes down what the page does. */
function open(address: string, o: Options = {}) {
  const at = new URL(address, 'https://example.test/');
  const replaced: string[] = [];
  const written: string[] = []; // every write that was tried, as key=value
  const scrolls: Scroll[] = [];
  const kept = new Map<string, string>();
  if (o.stored !== undefined) kept.set(KEY, o.stored);
  if (o.trial !== undefined) kept.set(TRIAL_KEY, o.trial);
  if (o.itd !== undefined) kept.set(ITD, o.itd);
  const before = [...kept];
  const storage = o.storage ?? 'works';
  const refuse = () => { throw new Error('storage is blocked'); };

  const onDocument: Listeners = new Map();
  const onWindow: Listeners = new Map();
  const listen = (to: Listeners) => (type: string, listener: Listener) => { to.set(type, [...to.get(type) ?? [], listener]); };

  function element(id: string) {
    const classes = new Set<string>(SECTION_IDS.has(id) ? ['rsection'] : []);
    const own: Listeners = new Map();
    const el = {
      id, value: '', checked: true, open: false, innerHTML: '', textContent: '', offsetHeight: 60, offsetWidth: 300,
      classList: {
        contains: (name: string) => classes.has(name),
        add: (name: string) => { classes.add(name); },
        remove: (name: string) => { classes.delete(name); },
        toggle: (name: string, on: boolean) => { if (on) classes.add(name); else classes.delete(name); },
      },
      // A rule is inside its section. An Into the Dark rule or section carries .ritd-only. No search hides anything.
      closest: (selector: string): unknown => (selector === '.ritd-only' ? (DARK.includes(id) ? el : null) : selector === 'details' ? el : null),
      addEventListener: listen(own),
      querySelectorAll: (): unknown[] => [],
      querySelector: (): unknown => null,
      getAttribute: (): string | null => null,
      scrollIntoView: (how: unknown) => {
        if (o.refusesInstant && typeof how === 'object' && (how as { behavior?: string }).behavior === 'instant') throw new TypeError('instant is not a ScrollBehavior');
        scrolls.push({ id, how: typeof how === 'object' ? { ...how } : how });
      },
      fire(type: string) { for (const l of own.get(type) ?? []) l.call(el, { type, target: el }); },
    };
    return el;
  }
  const FIXED = ['rulesContent', 'rulesToc', 'rulesItd', 'rulesSearch', 'rulesOpenAll', 'rulesCloseAll', 'rulesCount'];
  const made = new Map<string, ReturnType<typeof element>>();
  const byId = (id: string) => {
    if (!FIXED.includes(id) && !ALL.includes(id)) return null;
    if (!made.has(id)) made.set(id, element(id));
    return made.get(id)!;
  };
  const body = element('body');
  const root = { style: {} as Record<string, string> };

  let ready: () => void = () => { /* no fonts */ };
  const fonts = o.fonts === false ? undefined : { status: 'loading', ready: new Promise<void>((done) => { ready = done; }) };

  const page: Record<string, unknown> = {
    location: { protocol: at.protocol, pathname: at.pathname, search: at.search, hash: at.hash, href: at.href, replace: (to: string) => { replaced.push(new URL(to, at).href); } },
    history: { state: null, replaceState: () => { /* the address only */ } },
    innerHeight: 844,
    // What js/kt21-pages.js may ask of a browser before it hands over (what the app needs; Array.prototype.at is there)
    BroadcastChannel: function BroadcastChannel() { /* not used */ }, structuredClone: (value: unknown) => value,
    HTMLDialogElement: class { showModal() { /* not used */ } },
    matchMedia: () => ({ matches: true }),
    addEventListener: listen(onWindow),
    console: { warn: () => { /* the old page's one known warning */ } },
    document: {
      readyState: o.loaded ? 'complete' : 'loading', body, documentElement: root, fonts,
      addEventListener: listen(onDocument),
      getElementById: byId,
      querySelector: (): unknown => null,
      querySelectorAll: (): unknown[] => [],
    },
  };
  Object.defineProperty(page, 'localStorage', {
    get: storage === 'blocked' ? refuse : () => ({
      getItem: storage === 'refuses' ? refuse : (k: string) => kept.get(k) ?? null,
      setItem: (k: string, v: string) => { written.push(`${k}=${v}`); if (storage === 'refuses') refuse(); kept.set(k, String(v)); },
      removeItem: (k: string) => { written.push(`${k} removed`); if (storage === 'refuses') refuse(); kept.delete(k); },
    }),
  });
  page.window = page;
  vm.createContext(page);
  if (o.pages !== false) script('js/kt21-pages.js', pagesJs(o.shipped, o.canTry)).runInContext(page);
  script('js/rules.js', RULES_JS).runInContext(page);
  const fire = (to: Listeners, type: string, event: Record<string, unknown> = {}) => { for (const l of to.get(type) ?? []) l.call(undefined, { type, ...event }); };
  if (!o.loaded) fire(onDocument, 'DOMContentLoaded');
  return {
    replaced, written, scrolls, kept, before, body, root, box: byId('rulesItd')!, html: byId('rulesContent')!.innerHTML,
    /** Something reaches the window: the visitor's wheel, touchstart, keydown or mousedown, or the page's own load. */
    happens: (type: string) => fire(onWindow, type),
    /** A click on something inside the page that leads to a rule. */
    follow: (key: string) => fire(onDocument, 'click', {
      preventDefault: () => { /* stays on the page */ },
      target: { closest: (selector: string) => (selector === '.rpop-goto, .rtoc-link' ? { getAttribute: () => `#${key}` } : null) },
    }),
    /** The fonts have come. */
    fontsReady: async () => { ready(); await new Promise((r) => { setImmediate(r); }); },
  };
}

const NEW: Shipped = { rules: true, factions: false };
const OFF: Shipped = { rules: false, factions: false };
const site = (path: string) => `https://example.test/${path}`;

// ---------- the Into the Dark choice ----------

test('kt21 old rules: 181 addresses, 15 of them of Into the Dark', () => {
  assert.equal(ALL.length, 181);
  assert.equal(new Set(ALL).size, 181);
  assert.equal(DARK.length, 15);
  assert.ok(DARK.includes('into-the-dark') && DARK.includes('terrain-hatchway') && !DARK.includes('cover'));
});

test('kt21 old rules: the page a visitor stays on keeps its Into the Dark choice as before', () => {
  for (const shipped of [OFF, NEW]) {
    const stays: Options = shipped === NEW ? { shipped, stored: 'old' } : { shipped };
    // Nothing chosen yet: shown, and written down as shown
    const first = open('rules.html', stays);
    assert.deepEqual([first.replaced, first.written], [[], [`${ITD}=1`]]);
    assert.ok(first.body.classList.contains('rules-itd') && first.box.checked);
    // Switched off earlier: it stays off, also when a link names a rule that is not of Into the Dark
    const off = open('rules.html#cover', { ...stays, itd: '0' });
    assert.deepEqual(off.written, [`${ITD}=0`]);
    assert.ok(!off.body.classList.contains('rules-itd') && !off.box.checked);
    // A link to an Into the Dark rule turns it on, and that is kept: the old page has always done so
    for (const key of DARK) {
      const on = open(`rules.html#${key}`, { ...stays, itd: '0' });
      assert.deepEqual([on.replaced, on.written], [[], [`${ITD}=0`, `${ITD}=1`]], key);
      assert.equal(on.kept.get(ITD), '1', key);
      assert.ok(on.body.classList.contains('rules-itd') && on.box.checked, key);
    }
    // The tick box
    const ticked = open('rules.html', { ...stays, itd: '1' });
    ticked.box.checked = false;
    ticked.box.fire('change');
    assert.deepEqual(ticked.written, [`${ITD}=1`, `${ITD}=0`]);
  }
  // A tab left open on the old page stays the old page, also after New was chosen in another tab
  const tab = open('rules.html', { shipped: NEW, stored: 'old', itd: '0' });
  tab.kept.set(KEY, 'new');
  tab.follow('into-the-dark');
  assert.deepEqual(tab.written, [`${ITD}=0`, `${ITD}=1`]);
});

test('kt21 old rules: a page that hands over writes nothing, whatever it gets done before the browser leaves', () => {
  const ways: Options[] = [{ shipped: NEW }, { shipped: NEW, stored: 'new' }, { shipped: OFF, trial: '1' }, { shipped: NEW, trial: '1' }];
  for (const way of ways) {
    for (const itd of [undefined, '0', '1']) {
      for (const key of ['', 'cover', ...DARK]) {
        const page = open(`rules.html${key && `#${key}`}`, { ...way, itd });
        const what = JSON.stringify({ way, itd, key });
        assert.deepEqual(page.replaced, [site(`app/index.html#kt21/rules${key && `/${key}`}`)], what);
        // The page was built in full, and a link to an Into the Dark rule still shows that rule
        assert.equal(page.scrolls.length, key ? 1 : 0, what);
        assert.equal(page.body.classList.contains('rules-itd'), itd !== '0' || DARK.includes(key), what);
        assert.deepEqual([page.written, [...page.kept]], [[], page.before], what);
        // Later, too: the end of loading, and a link inside the page
        page.happens('load');
        page.follow('into-the-dark');
        assert.deepEqual([page.written, [...page.kept]], [[], page.before], what);
      }
    }
  }
});

test('kt21 old rules: it stops writing exactly when js/kt21-pages.js hands over, in every state that script can be in', () => {
  const states: Shipped[] = [OFF, NEW, { rules: false, factions: true }, { rules: true, factions: true }];
  const addresses = [
    'rules.html', 'rules#into-the-dark', 'ktdash/rules.html#cover', 'rules.html?old=1#into-the-dark', 'rules.html?x=1&old=1',
    'rules.html?old=11#terrain-wall', 'rules.html?bold=1#old=1', 'file:///C:/ktdash/rules.html#into-the-dark',
  ];
  let handed = 0, stayed = 0;
  for (const shipped of states) {
    for (const canTry of [NEW, OFF]) {
      for (const trial of [undefined, '1']) {
        for (const stored of [undefined, 'old', 'new']) {
          for (const storage of ['works', 'refuses', 'blocked'] as const) {
            for (const address of addresses) {
              const page = open(address, { shipped, canTry, trial, stored, storage, itd: '0' });
              const what = JSON.stringify({ shipped, canTry, trial, stored, storage, address });
              assert.ok(page.replaced.length <= 1, what);
              if (page.replaced.length) handed++; else stayed++;
              // Storage that is blocked cannot be written to at all, and nothing is tried
              assert.equal(page.written.length > 0, !page.replaced.length && storage !== 'blocked', what);
              assert.ok(page.written.every((w) => w.startsWith(`${ITD}=`)), what);
            }
          }
        }
      }
    }
  }
  assert.ok(handed > 100 && stayed > 100, `${handed} handed over, ${stayed} stayed`);
});

test('kt21 old rules: a tick of the box is the visitor\'s own choice and is kept, also on a page that is handing over', () => {
  const page = open('rules.html#into-the-dark', { shipped: NEW, itd: '0' });
  assert.equal(page.replaced.length, 1);
  assert.equal(page.box.checked, true); // shown for the rule the link named, and not kept
  page.box.checked = false;
  page.box.fire('change');
  assert.deepEqual(page.written, [`${ITD}=0`]);
  page.box.checked = true;
  page.box.fire('change');
  assert.deepEqual(page.written, [`${ITD}=0`, `${ITD}=1`]);
});

test('kt21 old rules: without js/kt21-pages.js the page works and writes as before', () => {
  const page = open('rules.html#into-the-dark', { pages: false, itd: '0' });
  assert.deepEqual(page.written, [`${ITD}=0`, `${ITD}=1`]);
  assert.equal(page.scrolls.length, 1);
});

test('kt21 old rules: the script asks js/kt21-pages.js, once, and has one place that writes', () => {
  const code = RULES_JS.replace(list[1], '[]');
  const count = (what: string) => code.split(what).length - 1;
  assert.equal(count('localStorage.setItem('), 1);
  assert.equal(count('KT21Pages'), 1);
  assert.equal(count('LEAVING'), 2); // where it is asked, and where it is used
  assert.equal(count('\'old=1\''), 1);
  // It names no key of the hand-over and repeats nothing of what is shipped or tried
  assert.doesNotMatch(code, /ktdash\.kt21|shipped|canTry|onTrial|trying|choice\(/);
  // Written as the rest of the file, for the oldest phones, which get this page: no arrow, no ?., no template text
  assert.doesNotMatch(code, /=>|\?\.|`/);
});

// ---------- arriving at the rule a link named ----------

const INSTANT = (block: string) => ({ behavior: 'instant', block });

test('kt21 old rules: arriving at a rule, the place is found without the smooth movement, and again when the fonts are in and the page has loaded', async () => {
  for (const [key, block] of [['cover', 'center'], ['line-of-sight', 'start'], ['into-the-dark', 'start']] as const) {
    const page = open(`rules.html#${key}`, { itd: '0' });
    assert.deepEqual(page.scrolls, [{ id: key, how: INSTANT(block) }], key);
    assert.equal(page.root.style.scrollBehavior, 'auto', key); // nor does the browser glide there by itself
    await page.fontsReady();
    assert.deepEqual(page.scrolls, [{ id: key, how: INSTANT(block) }, { id: key, how: INSTANT(block) }], key);
    page.happens('load');
    assert.deepEqual(page.scrolls.slice(2), [{ id: key, how: INSTANT(block) }], key);
  }
  // No rule named, or one that does not exist: the page stays at its top
  for (const address of ['rules.html', 'rules.html#', 'rules.html#nope']) {
    const page = open(address);
    await page.fontsReady();
    page.happens('load');
    assert.deepEqual(page.scrolls, [], address);
    assert.deepEqual(page.root.style, {}, address);
  }
});

test('kt21 old rules: once the visitor has moved the page himself, it is never moved again', async () => {
  for (const does of ['wheel', 'touchstart', 'keydown', 'mousedown']) {
    const page = open('rules.html#cover');
    page.happens(does);
    await page.fontsReady();
    page.happens('load');
    assert.equal(page.scrolls.length, 1, does);
  }
  // Between the fonts and the end of loading
  const page = open('rules.html#cover');
  await page.fontsReady();
  page.happens('touchstart');
  page.happens('load');
  assert.equal(page.scrolls.length, 2);
});

test('kt21 old rules: a link inside the page moves smoothly, once', async () => {
  const page = open('rules.html');
  page.follow('line-of-sight');
  assert.deepEqual(page.scrolls, [{ id: 'line-of-sight', how: { behavior: 'smooth', block: 'start' } }]);
  await page.fontsReady();
  page.happens('load');
  assert.equal(page.scrolls.length, 1);
});

test('kt21 old rules: a browser without document.fonts, or one that refuses "instant", still goes to the rule', async () => {
  const none = open('rules.html#cover', { fonts: false });
  none.happens('load');
  assert.equal(none.scrolls.length, 2);
  const old = open('rules.html#line-of-sight', { refusesInstant: true });
  await old.fontsReady();
  assert.deepEqual(old.scrolls, [{ id: 'line-of-sight', how: true }, { id: 'line-of-sight', how: true }]);
  const centred = open('rules.html#cover', { refusesInstant: true });
  assert.deepEqual(centred.scrolls, [{ id: 'cover', how: false }]);
  // A page that had loaded before the script ran has no load to wait for
  const late = open('rules.html#cover', { loaded: true });
  late.happens('load');
  assert.equal(late.scrolls.length, 1);
});

// ---------- room for a finger (css/rules.css, which the old page and the app's three Rules pages share) ----------

/** The declarations of the rule with exactly this selector, outside any @media. */
function rule(selector: string): string {
  const plain = RULES_CSS.replace(/\/\*[\s\S]*?\*\//g, '').replace(/@media[^{]*\{(?:[^{}]*\{[^{}]*\})*[^{}]*\}/g, '');
  const found = plain.split('}').map((r) => r.split('{')).filter(([s]) => s.trim() === selector);
  assert.equal(found.length, 1, `${selector} is once in css/rules.css, outside @media`);
  return found[0][1].replace(/\s+/g, ' ').trim();
}

test('rules pages: the check\'s answers, Back, Start Again and the draw buttons are 44 px high on every screen', () => {
  assert.equal(rule('.rflow-answer, .rflow-tools .btn, .rdraw .btn'), 'min-height: 44px;');
  assert.equal(rule('.rflow-answer'), 'min-width: 6em;');
});

test('rules pages: the close cross, "Show in the rules", Expand All, Collapse All and the add-on label take a tap in a larger place, and look as before', () => {
  assert.equal(rule('.rpop-close::after'), 'content: \'\'; position: absolute; top: -10px; right: -12px; width: 44px; height: 44px;');
  assert.equal(rule('.rpop-goto::after'), 'content: \'\'; position: absolute; left: 0; right: 0; top: -2px; bottom: -12px;');
  assert.equal(rule('.rules-buttons .btn::after'), 'content: \'\'; position: absolute; left: 0; right: 0; top: -8px; bottom: -8px;');
  assert.equal(rule('.rpop-goto, .rules-buttons .btn'), 'position: relative;');
  assert.equal(rule('label.rules-itd-toggle, .rules-itd-toggle > label'), 'display: inline-block; padding: 10px 0; margin: -10px 0;');
  // What draws them is as it was
  assert.equal(rule('.rpop-close'), 'position: absolute; top: 0.1em; right: 0.35em; border: 0; background: none; color: var(--white); font-size: 1.3em; line-height: 1;');
  assert.equal(rule('.rpop-goto'), 'color: var(--maintext);');
  assert.equal(rule('.rules-buttons .btn'), 'margin-right: 0.25em;');
  assert.equal(rule('.rules-itd-toggle'), 'white-space: nowrap; cursor: pointer;');
});

// ---------- linked words on paper (css/styles.css, css/rules.css, and the app's own in the app) ----------

interface Tag { tag: string; classes: string[]; href?: boolean }
const bare = (css: string) => css.replace(/\/\*[\s\S]*?\*\//g, '');
const sheet = (p: string) => bare(read(p));

/** The `color` that wins on the last of these nested elements, by weight and then by place, as in a browser. It knows
    tags, classes, [href] and states, and reads > as a space; a selector with anything else in it (:not, +, #id) is passed over. */
function colourOf(sheets: string[], path: Tag[], medium: 'screen' | 'print', state: string): string {
  const fits = (part: string, el: Tag) => (part.match(/\[href\]|[.:]*[\w-]+/g) ?? []).every((p) => (
    p === '[href]' ? !!el.href : p[0] === ':' ? el.tag === 'a' && ((p === ':link' && state !== ':visited') || p === state)
      : p[0] === '.' ? el.classes.includes(p.slice(1)) : p === el.tag));
  const reaches = (parts: string[], at: number): boolean => fits(parts[parts.length - 1], path[at])
    && (parts.length === 1 || path.slice(0, at).some((_, i) => reaches(parts.slice(0, -1), i)));
  let won = '';
  let most = -1;
  const walk = (css: string) => {
    for (const [, head, body] of css.matchAll(/([^{}]+)\{((?:[^{}]|\{[^{}]*\})*)\}/g)) {
      if (head.trim().startsWith('@')) {
        if (medium === 'print' ? /^@media (?!screen[^,]*$)/.test(head.trim()) : head.trim() === '@media screen') walk(body); // paper: every size of window too
        continue;
      }
      const colour = /(?:^|;)\s*color:\s*([^;]+)/.exec(body)?.[1].trim();
      if (!colour) continue;
      for (const selector of head.split(',').map((s) => s.trim().replace(/\s*>\s*/g, ' '))) {
        if (!/^(?:\[href\]|[\w.:\s-])+$/.test(selector) || !reaches(selector.split(/\s+/), path.length - 1)) continue;
        const weight = (colour.includes('!important') ? 10000 : 0) + 100 * (selector.match(/[.[:]/g) ?? []).length + (selector.match(/(?:^|\s)\w/g) ?? []).length;
        if (weight >= most) { most = weight; won = colour; }
      }
    }
  };
  for (const s of sheets) walk(s);
  return won;
}

test('rules pages: on paper a linked word has the colour of its sentence, and on the old page\'s screen its own as before', () => {
  const sentence: Tag[] = [
    { tag: 'body', classes: ['rules-itd'] }, { tag: 'div', classes: ['container', 'oswald', 'rules-page'] }, { tag: 'details', classes: ['rsection'] },
    { tag: 'div', classes: ['rsection-body'] }, { tag: 'ul', classes: ['rtext'] }, { tag: 'li', classes: [] },
  ];
  const files = [...read('rules.html').matchAll(/href="(css\/(?!bootstrap)[\w.]+)"/g)].map((m) => m[1]);
  assert.deepEqual(files, ['css/styles.css', 'css/offline.css', 'css/rules.css']);
  const old = files.map(sheet);
  for (const [page, sheets] of [['old page', old], ['app', [...old, bare(STYLES)]]] as const) {
    for (const classes of [['rterm'], []]) { // a word that opens its rule, and a link to another page
      const word = [...sentence, { tag: 'a', classes, href: true }];
      for (const state of ['', ':visited', ':hover', ':focus']) {
        const what = `${page}, a.${classes.join('.')}${state}`;
        assert.equal(colourOf([...sheets], word, 'print', state), 'inherit', `${what} on paper`);
        if (page === 'app') continue; // its look on the screen may change
        const lit = classes.length > 0 && (state === ':hover' || state === ':focus');
        assert.equal(colourOf([...sheets], word, 'screen', state), lit ? '#FFF' : 'var(--white)', `${what} on the screen`);
      }
    }
  }
});

test('rules pages: every linked word the old page writes is dark on paper, with the words round it', () => {
  const old = ['css/styles.css', 'css/offline.css', 'css/rules.css'].map(sheet);
  const outer: Tag[] = [{ tag: 'body', classes: ['rules-itd'] }, { tag: 'div', classes: ['container', 'oswald', 'rules-page'] }];
  const path: Tag[] = [...outer];
  const seen = new Map<string, Tag[]>();
  let links = 0;
  for (const [, close, tag, attrs] of open('rules.html').html.matchAll(/<(\/?)([a-z]\w*)((?:\s+[\w-]+(?:="[^"]*")?)*)\s*\/?>/g)) {
    if (close) { while (path.pop()!.tag !== tag); continue; }
    if (['img', 'br', 'path', 'circle', 'rect', 'polygon'].includes(tag)) continue;
    path.push({ tag, classes: (/ class="([^"]*)"/.exec(attrs)?.[1] ?? '').split(' ').filter(Boolean), href: / href="/.test(attrs) });
    if (tag === 'a') { links++; seen.set(path.map((e) => e.tag + '.' + e.classes.join('.')).join(' '), [...path]); }
  }
  assert.equal(path.length, outer.length, 'every element was closed');
  assert.ok(links > 200, links + ' links');
  for (const [what, tags] of seen) {
    for (const state of ['', ':visited', ':hover', ':focus', ':active']) {
      let at = tags.length, colour = '';
      do colour = colourOf([...old], tags.slice(0, at), 'print', state); while ((!colour || colour === 'inherit') && --at);
      assert.equal(colour, '#000', what + state);
    }
  }
});
