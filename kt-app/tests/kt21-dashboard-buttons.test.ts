// The old Kill Team 2021 game screen (dashboard.html): the places for a finger, on this page and no other.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

const root = new URL('../../', import.meta.url);
const read = (p: string) => readFileSync(new URL(p, root), 'utf8');
const html = read('dashboard.html');

/** Every element with a tap that changes a counter: its tag, its attributes, its call. */
const steps = [...html.matchAll(/<(\w+)([^<>]*\bng-click="(update(?:CP|TP|VP|RP|OpW)\([^"]*)"[^<>]*)>\s*<i class="far fa-(minus|plus)-square/g)]
  .map(([, tag, attrs, call, sign]) => ({ tag, attrs, call, sign }));

test('kt21 dashboard: every minus and plus is a button with a name, and the name, the sign and the number say the same', () => {
  const own = ['CP', 'TP', 'VP', 'RP'].flatMap((k) => [`update${k}(-1, dashboardroster);`, `update${k}(1, dashboardroster);`]);
  const wounds = Array.from({ length: 8 }, () => ['updateOpW(operative, -1);', 'updateOpW(operative, 1);']).flat();
  assert.deepEqual(steps.map((s) => s.call), [...own, ...wounds]);
  assert.equal(html.match(/ng-click="update(?:CP|TP|VP|RP|OpW)\(/g)?.length, steps.length, 'a tap on something without a sign');
  for (const { tag, attrs, call, sign } of steps) {
    assert.equal(tag, 'button', call);
    assert.match(attrs, /type="button"/, call);
    assert.match(attrs, /class="kt-dash-step"/, call);
    assert.doesNotMatch(attrs, /style=/, `${call}: a style of its own wins over the size`);
    assert.equal(sign, call.includes('-1') ? 'minus' : 'plus', call);
    const name = attrs.match(/aria-label="([^"]*)"/)?.[1] ?? '';
    assert.match(name, new RegExp(` ${sign}(?:$|: \\{\\{ operative\\.opname \\}\\}$)`), `${call}: its name is "${name}"`);
  }
  // As before: in the card view an operative of somebody else has no minus and plus (two tables, own side and opponent's)
  assert.equal(steps.filter((s) => s.attrs.includes('ng-if="operative.userid == currentuser.userid"')).length, 8);
});

test('kt21 dashboard: the sizes stand in the page, for the screen only', () => {
  const css = html.match(/<style>([\s\S]*?)<\/style>/)?.[1] ?? '';
  const screen = css.slice(css.indexOf('@media screen {'), css.indexOf('@media screen and'));
  const step = screen.match(/\.kt-dash-step \{([^}]*)\}/)?.[1] ?? '';
  assert.match(step, /min-width: 44px;/);
  assert.match(step, /min-height: max\(44px, 2\.75rem\);/);
  assert.match(screen, /\.kt-dash-turn > label, \.kt-dash-turn \.btn \{ min-height: max\(44px, 2\.75rem\); \}/);
  assert.match(css, /@media print \{\s*\.kt-dash-step \{ display: none; \}\s*\}/);
  assert.equal(css.replace(/\/\*[\s\S]*?\*\//g, '').replace(/@media [^{]*\{(?:[^{}]*\{[^}]*\})*\s*\}/g, '').trim(), '', 'a rule outside @media would reach the printed page');
  assert.equal(html.match(/class="kt-dash-turn /g)?.length, 2, 'Activated and the order: own side and the opponent\'s');
  assert.equal(html.match(/class="kt-dash-wounds"/g)?.length, 8);
});

test('kt21 dashboard: no other page and no shared style sheet has these places', () => {
  const others = [...readdirSync(root).filter((f) => f.endsWith('.html') && f !== 'dashboard.html'), ...readdirSync(new URL('css/', root)).map((f) => `css/${f}`)];
  assert.ok(others.includes('roster.html') && others.includes('css/offline.css'));
  assert.deepEqual(others.filter((f) => read(f).includes('kt-dash-')), []);
});

test('kt21 dashboard: the tick boxes beside your ploys and Tac Ops have their words in the place to tap', () => {
  assert.match(html, /\.kt-dash-tick \{[^}]*min-width: 44px; min-height: max\(44px, 2\.75rem\);/);
  const places = [...html.matchAll(/<label class="pointer kt-dash-tick">(<input type="checkbox"[^\n]*>) ([^\n<]+)<\/label>/g)];
  assert.deepEqual(places.map((m) => m[2]), ['{{ ploy.ployname }}', 'VP 1', 'VP 2', '{{ tacop.title }}', '{{ ploy.ployname }}']);
  assert.deepEqual(places.map((m) => m[1].match(/ng-change="(\w+)\(/)?.[1]), ['toggleStratPloy', 'setTacOpScore', 'setTacOpScore', 'activateTacOp', 'toggleStratPloy']);
  // Taking the tick of a Tac Op in play away wipes its VP 1 and VP 2: only its box takes the tap, not its name
  assert.equal(html.match(/<label class="pointer kt-dash-tick"><input type="checkbox" id="\{\{ tacop\.tacopid \}\}-active" aria-label="\{\{ tacop\.title \}\}" [^\n]*ng-change="activateTacOp\([^\n]*\/><\/label>\r?\n\s*\{\{ tacop\.title \}\}/g)?.length, 1);
  assert.match(html, /\.float-end > \.kt-dash-tick \{ margin-left: 8px; \}/);
});

test('kt21 dashboard: minus, Wounds and plus stand on one line at every window and letter size', () => {
  const css = html.match(/<style>([\s\S]*?)<\/style>/)?.[1].replace(/\/\*[\s\S]*?\*\//g, '') ?? '';
  // Only the counters at the top (CP, Turn, VP) split, and only under 375 px: a bound for Wounds would show up here
  assert.deepEqual(css.match(/@media [^{]*(?= \{)/g), ['@media screen', '@media screen and (max-width: 374.98px)', '@media screen', '@media print']);
  const rules = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map(([, sel, body]) => ({ sel: sel.trim(), body: body.trim() }));
  const wounds = rules.filter((r) => /kt-dash-(?:wounds|w)\b/.test(r.sel));
  assert.ok(wounds.length >= 4);
  for (const { sel, body } of wounds) assert.doesNotMatch(body, /flex-wrap|order:|flex:|flex-direction|display: (?:block|grid)/, `${sel}: the number would leave the line of its signs`);
  const has = (sel: string, body: string) => assert.ok(rules.some((r) => r.sel === sel && r.body === body), `${sel} { ${body} } is gone: with larger letters the plus runs out of its card`);
  has('.opinfo h3 td', 'padding-left: 1px; padding-right: 1px;');
  has('.kt-dash-wounds > .kt-dash-n', 'margin: 0 -.1em; pointer-events: none;');
  has('.opinfo .col-12 .kt-dash-wounds > .kt-dash-n', 'margin: 0 -.25em;');
  has('.opinfo .col-12 h3 td', 'width: 13%;');
  has('.opinfo .col-12 h3 td:last-child', 'width: 35%;');
  // Without it the skull beside a long name narrows the stats below it: the plus of a dead operative was cut off in the list view
  has('.opinfo.p-0', 'clear: right;');
  // The picture gives the room that is missing. offline.css holds it at its width: these rules undo that, on this page only
  has('.opinfo > .row.p-0', 'flex-wrap: nowrap;');
  has('.opinfo > .row > .col-5.h-100', 'flex-shrink: 1;');
  has('.opinfo > .row > .col-5.h-100 + .col-7', 'width: auto; min-width: auto;');
  assert.ok(html.indexOf('css/offline.css') < html.indexOf('<style>'), 'equal weight: the later rule wins');
  assert.match(read('css/offline.css'), /\.opinfo > \.row > \.col-5\.h-100,/);
  assert.equal(html.match(/<div class="row m-0 p-0">\s*(?:<!--[\s\S]*?-->\s*)?<div ng-if="[^"]*" class="col-5 m-0 p-0 pointer h-100"/g)?.length, 2, 'picture and stats: own side and the opponent\'s');
});

test('kt21 dashboard: VP 1 and VP 2 of a Tac Op hand over both ticks in their order, and the head of a ploy or Tac Op is one row', () => {
  for (const n of [1, 2]) {
    const box = html.match(new RegExp(`<input type="checkbox" id="\\{\\{ tacop\\.tacopid \\}\\}-VP${n}"[^\\n]*?/> VP ${n}</label>`, 'g')) ?? [];
    assert.equal(box.length, 1);
    assert.match(box[0], new RegExp(`ng-model="tacop\\.VP${n}" ng-true-value="1" ng-false-value="0" ng-change="setTacOpScore\\(dashboardroster, tacop, tacop\\.VP1, tacop\\.VP2\\);"`));
  }
  const css = html.match(/<style>([\s\S]*?)<\/style>/)?.[1] ?? '';
  const screen = css.slice(css.indexOf('@media screen {'), css.indexOf('@media screen and'));
  assert.ok(screen.includes('.kt-dash-head { display: flex; align-items: center; justify-content: space-between; }'));
  assert.ok(screen.includes('.kt-dash-head > * { margin-bottom: 0; }'));
  assert.ok(screen.includes('.kt-dash-head > h5:first-child { display: flex !important; align-items: center; }'));
  const heads = [...html.matchAll(/<div class="line-top-light kt-dash-head">\r?\n([\s\S]*?ng-change="(\w+)\()/g)].map((m) => m[2]);
  assert.deepEqual(heads, ['toggleStratPloy', 'activateTacOp', 'activateTacOp', 'toggleStratPloy'], 'your Strategic Ploys, a Tac Op in play, the other Tac Ops, the Strategic Ploys of the opponent');
});

test('kt21 dashboard: the list view asks for the operative by its name, and has no minus and plus where there are no Wounds', () => {
  assert.doesNotMatch(html, /operaive/);
  assert.equal(html.match(/<span ng-show="!opHasEq\(operative, 'OpMod', 'APL'\)">\{\{ operative\.APL \}\}<\/span><span ng-repeat="eq in getOpEq\(operative, 'OpMod', 'APL'\)">\{\{ eq\.eqvar2 \}\}<\/span>/g)?.length, 4);
  // Card view and list view, own side and the opponent's, and the tables of 2024 nobody sees
  assert.equal(html.match(/class="kt-dash-wounds" ng-if="operative\.baseoperative\.W != '-'">/g)?.length, 8);
  assert.equal(html.match(/ ng-if="operative\.baseoperative\.W == '-'">\s*-\s*</g)?.length, 8);
});

test('kt21 dashboard: the signs of Spec Ops are buttons for a finger too, with XP and Rested below each other', () => {
  const mine = 'operative.userid == currentuser.userid';
  const signs = [...html.matchAll(/<(\w+)([^<>]*\bng-click="((?:update(?:XP|Rested)|specops\.(?:xp|rested))\([^"]*|rostertoedit\.newreqpts = [^"]*)"[^<>]*)>\s*<i class="far fa-(minus|plus)-square/g)]
    .map(([, tag, attrs, call, sign]) => ({ tag, attrs, call, sign, name: attrs.match(/aria-label="([^"]*)"/)?.[1] ?? '' }));
  const card = ['updateXP(-1, operative);', 'updateXP(1, operative);', 'updateRested(-1, operative);', 'updateRested(1, operative);'];
  assert.deepEqual(signs.map((s) => s.call), [
    'rostertoedit.newreqpts = rostertoedit.newreqpts - 1;', 'rostertoedit.newreqpts = rostertoedit.newreqpts + 1;',
    'specops.xp(-1);', 'specops.xp(1);', 'specops.rested(-1);', 'specops.rested(1);', ...card, ...card,
  ]);
  for (const { tag, attrs, call, sign, name } of signs) {
    assert.equal(tag, 'button', call);
    assert.match(attrs, /type="button" class="kt-dash-step"/, call);
    assert.doesNotMatch(attrs, /style=/, call);
    assert.equal(sign, / ?- ?1/.test(call) ? 'minus' : 'plus', call);
    const word = /xp/i.test(call) ? 'XP' : /rested/i.test(call) ? 'Rested' : 'Requisition Points';
    assert.equal(name, `${word} ${sign}${call.startsWith('update') ? ': {{ operative.opname }}' : ''}`);
  }
  assert.equal(signs.filter((s) => s.attrs.includes(`ng-if="${mine}"`)).length, 8);
  // On paper the four stand in one row as before: the two rows are for the screen
  const css = html.match(/<style>([\s\S]*?)<\/style>/)?.[1] ?? '';
  const screen = css.slice(css.indexOf('@media screen {'), css.indexOf('@media screen and'));
  assert.match(screen, /\.kt-dash-so > \.col-3:nth-child\(odd\) \{ width: 40%;/);
  assert.match(screen, /\.kt-dash-so > \.col-3:nth-child\(even\) \{ width: 60%; display: flex; align-items: center; \}/);
  assert.match(screen, /\.kt-dash-so > \.col-3 \{ margin: 4px 0; \}/);
  // What comes after a row in the two boxes reaches a few points over a sign; without this the sign does not answer there
  assert.match(screen, /#specopsopmodal \.kt-dash-step, #editrosternarrmodal \.kt-dash-step \{ position: relative; \}/);
  assert.equal(html.match(/m-0 p-0 kt-dash-so">\s*<div class="col-3">/g)?.length, 2);
});
