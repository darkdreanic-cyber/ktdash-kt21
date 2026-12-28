// A new Kill Team 2021 game on the old pages opens at 2 CP and 2 VP (M133), and the Settings page says what the numbers are.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { type Browser, browser, read, visit } from './fixtures/old-pages.ts';

const APP = new vm.Script(read('js/app.js'), { filename: 'OLD/js/app.js' });
const KEY = 'ktdash21.settings';
interface Call { url: string; data?: string; success(data: unknown): void }
interface Scope { settings: Record<string, string>; newroster: object; currentuser: object; dashboardopponentroster: null; createRoster(): void; resetDash(r: object): void; setSetting(k: string, v: string, quiet: boolean): void }

/** One visit to an old page, with its real controller; `calls` holds what it asks of js/local-api.js. */
function open(b: Browser) {
  const page = visit(b) as unknown as Record<string, unknown>;
  const calls: Call[] = [];
  const chain: unknown = new Proxy(function () { /* any call */ }, { get: () => chain, apply: () => chain });
  let controller: ((...args: unknown[]) => void) | undefined;
  Object.assign(page, {
    angular: { module: () => ({ controller: (_: string, fn: typeof controller) => { controller = fn; return chain; } }) },
    $: Object.assign(() => chain, { ajax: (c: Call) => { calls.push(c); } }), toast: () => {}, GetQS: () => null, navigator: {}, setInterval: () => {},
  });
  APP.runInContext(page as vm.Context);
  const scope = {} as Scope;
  controller!(scope, {}, { get: () => ({ then: () => ({ catch: () => {} }) }) });
  return { scope, calls };
}
const saved = (b: Browser) => JSON.parse(b.store.get(KEY)!) as Record<string, string>;
const with_ = (settings: object) => { const b = browser(); b.store.set(KEY, JSON.stringify(settings)); return b; };

test('kt21 new game: a first visit starts at 2 CP and 2 VP, and so do a new roster and New game (reset)', () => {
  const b = browser();
  const { scope, calls } = open(b);
  assert.deepEqual([saved(b).startcp, saved(b).startvp], ['2', '2']);
  Object.assign(scope, { currentuser: { userid: 'local' }, newroster: { faction: { factionid: 'IMP' }, killteam: { killteamid: 'KAS', killteamname: 'Kasrkin' }, rostername: '' } });
  scope.createRoster();
  const made = JSON.parse(calls.at(-1)!.data!) as Record<string, string>;
  assert.deepEqual([made.CP, made.VP], ['2', '2']);
  scope.resetDash({ rosterid: 'R1' });
  assert.match(calls.at(-1)!.url, /rosterreset\.php\?rid=R1&CP=2&VP=2&order=engage$/);
});

test('kt21 new game: the 3 that the site stored by itself becomes 2 once; a 3 chosen after that, and every other number, stays', () => {
  const b = with_({ edition: 'kt21', startcp: '3', startvp: '2' });
  assert.equal(open(b).scope.settings.startcp, '2');
  assert.equal(saved(b).startcp, '2');
  open(b).scope.setSetting('startcp', '3', true);
  assert.equal(open(b).scope.settings.startcp, '3', 'chosen after the change');
  for (const n of ['0', '1', '2', '4']) assert.equal(open(with_({ startcp: n, startvp: '0' })).scope.settings.startcp, n);
  assert.equal(open(with_({ startcp: '3', startvp: '0' })).scope.settings.startvp, '0', 'an unpainted roster keeps its 0');
});

test('kt21 new game: opening a page changes no roster that is there', () => {
  const b = browser({ app: 'ktdash-offline-kt21', version: 1, rosters: [{ rosterid: 'R1', seq: 0, rostername: 'Begun', factionid: 'IMP', killteamid: 'KAS', CP: 3, VP: 2, TP: 1 }], operatives: [], tacops: [] } as never);
  b.store.set(KEY, JSON.stringify({ startcp: '3' }));
  const before = b.store.get('ktdash21.db');
  const { calls } = open(b);
  assert.ok(before);
  assert.equal(b.store.get('ktdash21.db'), before);
  assert.deepEqual(calls.filter((c) => /reset|roster\.php\?rid/.test(c.url)), []);
});

test('kt21 words: Settings says what the numbers are, its switches read On and Off, and an empty list says what a roster is', () => {
  const flat = (f: string) => read(f).replace(/\s+/g, ' ');
  const settings = flat('settings.html');
  assert.doesNotMatch(settings, /deployed or reset/, 'Deploy sets no numbers');
  for (const s of [
    'How many Victory Points a new roster starts with. "New game (reset)" goes back to it.',
    'How many Command Points a new roster starts with. "New game (reset)" goes back to it.',
    '2 is the bonus for a roster painted to Battle Ready standard, which the rules award at the end of the battle. Choose 0 if yours is not fully painted.',
    "2 is the Core Book's start for a team with a LEADER (0 without). Each player gains 1 more in every Strategy phase, the first one included. With the Critical Ops cards, start at 3.",
    'those of your own teams are saved automatically.',
  ]) assert.ok(settings.includes(s), s);
  const buttons = [...settings.matchAll(/<button class="btn h3"[^>]*?(?: aria-label="([^"]*)")? ng-click="setSetting\('(\w+)', '(\w+)'\);"[^>]*>(.*?)<\/button>/g)]
    .map(([, name, key, value, inner]) => ({ name, key, value, word: inner.replace(/<[^>]*>|&nbsp;/g, '').trim() }));
  assert.deepEqual(buttons.filter((x) => /^(On|Off)$/.test(x.word)).map((x) => `${x.key} ${x.value} ${x.word}`), [
    'display card On', 'display list Off', 'useoptypeasname n On', 'useoptypeasname y Off', 'showopseq y On', 'showopseq n Off', 'showopid y On', 'showopid n Off',
    'applyeqmods y On', 'applyeqmods n Off', 'shownarrative y On', 'shownarrative n Off', 'closequarters y On', 'closequarters n Off', 'autoinccp y On', 'autoinccp n Off',
  ]);
  for (const x of buttons.filter((y) => /^(On|Off)$/.test(y.word))) assert.match(x.name ?? '', new RegExp(`^[A-Z].*: ${x.word}$`), x.key);
  assert.deepEqual(buttons.filter((x) => !/^(On|Off)$/.test(x.word)).map((x) => x.word), ['Show Name First', 'Show Type First', 'Engage', 'Conceal']);
  const roster = 'You have no roster yet. A roster is your saved list of operatives. For each battle you pick your kill team from it.';
  for (const f of ['index.html', 'rosters.html']) assert.ok(flat(f).includes(roster), f);
});
