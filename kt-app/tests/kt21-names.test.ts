// KT21 pages (legacy AngularJS): a roster, operative or player name from an imported file
// must only ever be shown as text. It must never be parsed as HTML or compiled by AngularJS.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const url = (p: string) => new URL(p, import.meta.url);
const read = (p: string) => readFileSync(url(p), 'utf8');

const BRACE = "Brace {{constructor.constructor('window.__a=1')()}}";
const ANGLE = 'Angle <img src=x onerror="window.__b=1">';

// A document just large enough for toast(): it has no HTML parser, so innerHTML is a failure.
interface FakeNode {
  tag?: string; text?: string; children: FakeNode[]; className: string;
  readonly firstChild: FakeNode | null;
  appendChild(c: FakeNode): FakeNode;
  removeChild(c: FakeNode): FakeNode;
}
function fakeNode(init: Partial<Pick<FakeNode, 'tag' | 'text'>>): FakeNode {
  const n: FakeNode = {
    children: [] as FakeNode[], className: '', ...init,
    get firstChild() { return n.children[0] ?? null; },
    appendChild(c: FakeNode) { n.children.push(c); return c; },
    removeChild(c: FakeNode) { n.children.splice(n.children.indexOf(c), 1); return c; },
    set innerHTML(_: string) { throw new Error('toast() must not write HTML'); },
  };
  return n;
}

function loadUtils() {
  const el = fakeNode({ tag: 'div' });
  const page: Record<string, unknown> = {
    document: {
      getElementById: (id: string) => (id === 'toast' ? el : null),
      createElement: (tag: string) => fakeNode({ tag }),
      createTextNode: (text: string) => fakeNode({ text }),
    },
    location: { href: 'http://localhost/rosters.html' },
    sessionStorage: { getItem: () => null, setItem: () => undefined },
    setTimeout: () => 0,
  };
  page.window = page;
  vm.createContext(page);
  vm.runInContext(read('../../js/utils.js'), page);
  return { toast: page.toast as (msg: unknown) => void, el };
}

test('kt21: a toast shows a name as text, never as HTML', () => {
  const { toast, el } = loadUtils();
  for (const name of [ANGLE, BRACE]) {
    toast(`Roster "${name}" deleted`);
    assert.deepEqual(el.children.map((c) => c.tag ?? c.text), [`Roster "${name}" deleted`]);
    assert.equal(el.className, 'show');
  }
});

test('kt21: a toast breaks at every line break and replaces the message before it', () => {
  const { toast, el } = loadUtils();
  toast('first');
  toast('Could not save roster: \r\n<b>one</b>\ntwo');
  assert.deepEqual(el.children.map((c) => c.tag ?? c.text), ['Could not save roster: ', 'br', '<b>one</b>', 'br', 'two']);
  toast(404);
  assert.deepEqual(el.children.map((c) => c.text), ['404']);
});

// js/app.js, with AngularJS replaced by something that accepts any call: only its two helpers run.
function loadApp(preloaded?: Record<string, unknown>) {
  const chain: unknown = new Proxy(function () { /* any call */ }, { get: () => chain, apply: () => chain });
  const page: Record<string, unknown> = { angular: chain, KTLocal: preloaded ? { preloaded } : undefined };
  page.window = page;
  vm.createContext(page);
  vm.runInContext(read('../../js/app.js'), page);
  return page as unknown as { getPreload(name: string): string | null; clearPreload(name: string): void };
}

test('kt21: the pages read saved rosters from KTLocal.preloaded, unchanged, and can clear them', () => {
  const rosters = [{ rosterid: 'T1', rostername: BRACE }, { rosterid: 'T2', rostername: ANGLE }];
  const store: Record<string, unknown> = Object.assign(Object.create(null), { myRosters: rosters });
  const app = loadApp(store);
  assert.deepEqual(JSON.parse(app.getPreload('myRosters')!), rosters);
  assert.equal(app.getPreload('myRoster'), null);
  assert.equal(app.getPreload('constructor'), null);
  app.clearPreload('myRosters');
  assert.equal(app.getPreload('myRosters'), null);
  assert.equal(loadApp().getPreload('myRosters'), null);
});

test('kt21: saved data is not written into <body> attributes, where AngularJS would compile it', () => {
  const api = read('../../js/local-api.js');
  const setAttr = /function setAttr\(name, value\) \{([^}]*)\}/.exec(api);
  assert.ok(setAttr, 'setAttr found');
  assert.match(setAttr[1], /preloaded\[name\] = value;/);
  assert.doesNotMatch(setAttr[1], /setAttribute|document/);
  const written = [...api.matchAll(/document\.body\.setAttribute\('([^']+)'/g)].map((m) => m[1]).sort();
  assert.deepEqual(written, ['data-autoprint', 'ng-init']);
  assert.doesNotMatch(read('../../js/app.js'), /document\.body\.(get|set)Attribute/);
});

test('kt21: the map tool and the rules page are closed to AngularJS', () => {
  const maps = read('../../maps.html');
  assert.match(maps, /<div class="mt-wrap" id="mtWrap" ng-non-bindable>/);
  assert.match(maps, /<div [^>]*id="mtRosterModal" ng-non-bindable[ >]/);
  assert.match(read('../../rules.html'), /<div id="rulesContent" ng-non-bindable>/);
});
