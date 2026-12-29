// Three agreed lines on the old Kill Team 2021 pages (M237, points 1, 7 and 8): what Turn up did, the New Roster box and a
// complete team, and why a new game starts with VP.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import vm from 'node:vm';
import { browser, read, visit } from './fixtures/old-pages.ts';

const APP = new vm.Script(read('js/app.js'), { filename: 'OLD/js/app.js' });
const dashboard = read('dashboard.html');
interface Note { rosterid: string; TP: number; CP: number; text: string }
interface Roster { rosterid: string; TP: number; CP: number; ployids: string; operatives: object[]; killteam: { ploys: { strat: object[] } } }
interface Scope { settings: Record<string, string>; turnnote?: Note | null; dashboardroster: Roster; dashboardopponentroster: Roster | null; endTurnNote(n: Note | null | undefined, ms: number): void; turnNoteStands(n: Note | null | undefined): boolean; updateTP(inc: number, r: Roster): void; updateCP(inc: number, r: Roster): void }

/** The game screen's own controller with one roster, a clock moved by hand, and everything it sends to be saved. */
function game(auto: string, opponent = false) {
  const page = visit(browser()) as unknown as Record<string, unknown>;
  const sent: string[] = [], clock: { run: () => void; ms: number }[] = [];
  let drawn = 0;
  const chain: unknown = new Proxy(function () { /* any call */ }, { get: () => chain, apply: () => chain });
  let controller: ((...args: unknown[]) => void) | undefined;
  Object.assign(page, {
    angular: { module: () => ({ controller: (_: string, fn: typeof controller) => { controller = fn; return chain; } }) },
    $: Object.assign(() => chain, { ajax: (c: { url: string; data?: string }) => { sent.push(`${c.url} ${c.data ?? ''}`); } }),
    toast: () => {}, GetQS: () => null, navigator: {}, setInterval: () => {}, setTimeout: (run: () => void, ms: number) => { clock.push({ run, ms }); },
  });
  APP.runInContext(page as vm.Context);
  const scope = { $apply: () => { drawn++; } } as unknown as Scope;
  controller!(scope, {}, { get: () => ({ then: () => ({ catch: () => {} }) }) });
  const side = (rosterid: string): Roster => ({ rosterid, TP: 1, CP: 2, ployids: '', operatives: [], killteam: { ploys: { strat: [] } } });
  scope.settings.autoinccp = auto;
  scope.dashboardroster = side('MINE');
  scope.dashboardopponentroster = opponent ? side('THEIRS') : null;
  clock.length = 0;
  const when = dashboard.match(/<p ng-if="([^"]*)"><span ng-bind="turnnote\.text"><\/span>/)?.[1] ?? 'missing';
  /** What stands on the page: the page's own condition, read as AngularJS reads it (nothing from nothing is nothing). */
  const holds = vm.runInThisContext(`(turnnote, dashboardroster, turnNoteStands) => !!(${when.replaceAll('turnnote.', 'turnnote?.')})`) as (n: unknown, r: unknown, s: unknown) => boolean;
  const shown = () => (holds(scope.turnnote, scope.dashboardroster, scope.turnNoteStands) ? scope.turnnote?.text ?? '' : '');
  // No message and no roster yet (the page is loading, or there is no roster): no empty box
  for (const none of [undefined, null]) assert.equal(holds(none, none, scope.turnNoteStands), false, 'an empty box without a message');
  return { scope, sent, clock, shown, drawn: () => drawn };
}

for (const opponent of [false, true]) {
  test(`kt21 three lines: Turn up says the Turning Point and what to do with the CP, ${opponent ? 'with' : 'without'} an opponent`, () => {
    for (const [auto, cp] of [['n', 'Add your CP.'], ['y', 'Your CP has been added.']]) {
      const { scope, shown } = game(auto, opponent);
      assert.equal(shown(), '');
      scope.updateTP(1, scope.dashboardroster);
      assert.equal(shown(), `Turning Point 2. Everyone is ready again. ${cp}`);
      assert.equal(scope.dashboardroster.CP, auto === 'y' ? 3 : 2, 'the message says what happened');
      scope.updateTP(1, scope.dashboardroster);
      assert.equal(shown(), `Turning Point 3. Everyone is ready again. ${cp}`);
      scope.updateCP(1, scope.dashboardroster);
      assert.equal(shown(), '', 'the CP is added: "Add your CP." must not stand there any longer');
    }
  });
}

test('kt21 three lines: the message goes after 8 seconds, with Turn minus, a new game or another roster, and is stored nowhere', () => {
  const { scope, sent, clock, shown, drawn } = game('n');
  const keys = Object.keys(scope.dashboardroster);
  scope.updateTP(1, scope.dashboardroster);
  scope.updateTP(1, scope.dashboardroster);
  assert.deepEqual(clock.map((c) => c.ms), [8000, 8000]);
  clock[0].run();
  assert.match(shown(), /^Turning Point 3\./, 'the time of the first press does not end the second message');
  clock[1].run();
  assert.deepEqual([scope.turnnote, shown(), drawn()], [null, '', 1]);

  scope.updateTP(1, scope.dashboardroster);
  assert.match(shown(), /^Turning Point 4\./);
  scope.endTurnNote(scope.turnnote, 400);
  assert.notEqual(shown(), '', 'a tap: it still takes a second tap');
  assert.equal(clock.at(-1)!.ms, 400);
  clock.at(-1)!.run();
  assert.equal(shown(), '', 'a tap closes it');
  scope.updateTP(-1, scope.dashboardroster);
  scope.updateTP(1, scope.dashboardroster);
  const n = clock.length;
  scope.updateTP(-1, scope.dashboardroster);
  assert.deepEqual([shown(), clock.length], ['', n], 'Turn minus says nothing, and the old number must not stay');
  scope.updateTP(1, scope.dashboardroster);
  scope.dashboardroster = { ...scope.dashboardroster, TP: 1 };
  assert.equal(shown(), '', 'a new game');
  scope.dashboardroster = { ...scope.dashboardroster, TP: 4, rosterid: 'OTHER' };
  assert.equal(shown(), '', 'another roster at the same Turn');
  assert.deepEqual(Object.keys(scope.dashboardroster), keys);
  assert.ok(sent.length > 0 && !sent.some((s) => /turnnote|Everyone is ready/.test(s)));
});

test('kt21 three lines: the message stands over the page, moves nothing, is read out, and does not print', () => {
  const css = dashboard.match(/<style>([\s\S]*?)<\/style>/)![1].replace(/\/\*[\s\S]*?\*\//g, '');
  const rule = (sel: string) => css.split(`\t${sel} {`).length === 2 ? css.split(`\t${sel} {`)[1].split('}')[0] : `not one rule ${sel}`;
  const box = rule('.kt-dash-note'), words = rule('.kt-dash-note > p');
  assert.match(box, /position: fixed;/, 'in the flow of the page it would push the buttons');
  assert.doesNotMatch(box, /padding|height|border|background|animation|transition/, 'empty, the box must have no size: it would take taps');
  assert.doesNotMatch(words, /animation|transition/);
  const z = Number(box.match(/z-index: (\d+);/)?.[1]);
  assert.ok(z > 1020 && z < 1055, 'above the bars that stay at the top, below a box that asks something');
  assert.match(words, /background: #202020; color: #fff; font: 400 1\.25rem/);
  assert.equal(dashboard.split('turnnote').length - 1, 10, 'one place: the tap on it, its four conditions, its text, the button and the line under it');
  const footer = dashboard.slice(dashboard.indexOf('<div class="footer noprint">'));
  assert.match(footer, /<div class="kt-dash-note ng-cloak" role="status" tabindex="-1" ng-click="tapTurnNote\(turnnote, \$event\);"><p ng-if="[^"]*"><span ng-bind="turnnote\.text"><\/span><button type="button" class="kt-dash-undo" ng-if="turnnote\.back" ng-click="undoTurn\(turnnote, \$event\);">Undo turn<\/button><small ng-if="turnnote\.back">Back to Turning Point \{\{ turnnote\.back\[0\]\.TP \}\} as it was<\/small><\/p><\/div>/);
  assert.ok(!dashboard.slice(dashboard.indexOf('id="tracker"'), dashboard.indexOf('id="mytabs"')).includes('note'), 'nothing new beside the counters');
});

test('kt21 three lines: "Start a new game?" names the numbers it sets, from the same two settings', () => {
  const box = dashboard.slice(dashboard.indexOf('id="resetdashmodal"'), dashboard.indexOf('ng-click="resetDash(rostertoreset);"')).replace(/\s+/g, ' ');
  assert.ok(box.includes(`Start a new game? CP, VP, the Turning Point, wounds and Tac Ops go back to the start. <p class="m-0 mt-2">You start with {{ settings['startcp'] }} CP and {{ settings['startvp'] }} VP. Settings says why.</p>`));
  assert.match(read('js/app.js'), /let CP = parseInt\(\$scope\.settings\["startcp"\]\);\s*let VP = parseInt\(\$scope\.settings\["startvp"\]\);/);
  assert.ok(read('settings.html').includes('2 is the bonus for a roster painted to Battle Ready standard'), 'Settings does say why (WP-114 part a)');
});

test('kt21 three lines: the New Roster box says which kill team to pick, the same in all nine pages', () => {
  const pages = readdirSync(new URL('../../', import.meta.url)).filter((f) => f.endsWith('.html') && read(f).includes('id="newrostermodal"'));
  assert.deepEqual(pages, ['about.html', 'dashboard.html', 'gallery.html', 'index.html', 'killteam.html', 'name.html', 'roster.html', 'rosters.html', 'settings.html']);
  const boxes = pages.map((f) => read(f).split('id="newrostermodal"')[1].split('ng-click="createRoster();"')[0]);
  assert.equal(new Set(boxes).size, 1);
  // Without the tick the roster starts empty: the second sentence is hidden and keeps its room, so the tick does not move under the finger
  assert.match(boxes[0], /<div class="modal-body dark p-1">\s*<p class="oswald m-0 p-1">Pick the kill team whose models you have\. <span ng-class="\{invisible: !newroster\.fill\}">It comes filled in\.<\/span><\/p>\s*<h5 class="oswald mt-2 mb-1">Faction<\/h5>/);
  for (const f of pages) assert.equal(read(f).split('whose models you have').length, 2, f);
});

test('kt21 three lines: the roster page says "complete" of the ready-made team only', () => {
  const page = visit(browser()) as unknown as {
    KT21DATA: { killteams: { factionid: string; killteamid: string }[] };
    KTFill: { complete?(r: object | null): boolean; starter(f: string, k: string): { parts: { ops: { op: { opid: string; fireteamid: string }; weapons: { wepid: string }[] }[] }[] } };
  };
  const complete = (r: object | null) => page.KTFill.complete?.(r);
  let teams = 0;
  for (const { factionid, killteamid } of page.KT21DATA.killteams) {
    const ops = [...page.KTFill.starter(factionid, killteamid).parts].flatMap((p) => [...p.ops]).map((o) => ({ opid: o.op.opid, fireteamid: o.op.fireteamid, weapons: [...o.weapons] }));
    const is = (operatives: object[]) => complete({ factionid, killteamid, operatives });
    const id = `${factionid}/${killteamid}`;
    assert.equal(is(ops), true, id);
    assert.equal(is([...ops].reverse()), true, `${id}: in another order`);
    assert.equal(is([]), false, `${id}: empty`);
    assert.equal(is(ops.slice(1)), false, `${id}: one short`);
    assert.equal(is([...ops, ops[0]]), false, `${id}: one more`);
    assert.equal(is([{ ...ops[0], opid: 'OTHER' }, ...ops.slice(1)]), false, `${id}: one changed`);
    const armed = ops.findIndex((o) => o.weapons.length > 0);
    assert.equal(is(ops.map((o, i) => (i === armed ? { ...o, weapons: [] } : o))), false, `${id}: one without a weapon`);
    assert.equal(is(ops.map((o, i) => (i === armed ? { ...o, weapons: [{ wepid: 'OTHER' }, ...o.weapons.slice(1)] } : o))), false, `${id}: one with another weapon`);
    teams++;
  }
  assert.equal(teams, 52);
  assert.equal(complete(null), false);
  assert.match(read('roster.html'), /<div class="p-1 text-center" ng-if="MODE == 'MyRoster'">\s*<p [^\n]*This roster has no operatives yet\.<\/p>\s*<p class="m-1 noprint" ng-if="myRoster\.operatives\.length" ng-class="\{invisible: !fill\.complete\(myRoster\)\}">This is a complete team, ready to play\.<\/p>\s*<button/);
});
