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
  assert.equal(css.replace(/@media [^{]*\{(?:[^{}]*\{[^}]*\})*\s*\}/g, '').replace(/\/\*[\s\S]*?\*\//g, '').trim(), '', 'a rule outside @media would reach the printed page');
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
  assert.deepEqual(places.map((m) => m[2]), ['{{ ploy.ployname }}', 'VP 1', 'VP 2', '{{ tacop.title }}']);
  assert.deepEqual(places.map((m) => m[1].match(/ng-change="(\w+)\(/)?.[1]), ['toggleStratPloy', 'setTacOpScore', 'setTacOpScore', 'activateTacOp']);
  // Taking the tick of a Tac Op in play away wipes its VP 1 and VP 2: only its box takes the tap, not its name
  assert.equal(html.match(/<label class="pointer kt-dash-tick"><input type="checkbox" id="\{\{ tacop\.tacopid \}\}-active" aria-label="\{\{ tacop\.title \}\}" [^\n]*ng-change="activateTacOp\([^\n]*\/><\/label>\r?\n\s*\{\{ tacop\.title \}\}/g)?.length, 1);
  assert.match(html, /\.float-end > \.kt-dash-tick \{ margin-left: 8px; \}/);
});
