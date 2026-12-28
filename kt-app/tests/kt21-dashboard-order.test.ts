// The old Kill Team 2021 game screen (dashboard.html): the order in a box of its own colour, and the cross for Injured.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';

const root = new URL('../../', import.meta.url);
const read = (p: string) => readFileSync(new URL(p, root), 'utf8');
const html = read('dashboard.html');
const css = html.match(/<style>([\s\S]*?)<\/style>/)?.[1].replace(/\/\*[\s\S]*?\*\//g, '') ?? '';
const screen = [...css.matchAll(/@media screen \{((?:[^{}]*\{[^}]*\})*)\s*\}/g)].map((m) => m[1]).join('');
/** What the screen style says for one selector, letter for letter. */
const rule = (sel: string) => {
  const found = [...screen.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter((m) => m[1].trim() === sel).map((m) => m[2].trim());
  assert.equal(found.length, 1, `${sel}: ${found.length} rules`);
  return found[0];
};

const light = (hex: string) => {
  const long = hex.length === 4 ? [...hex.slice(1)].map((c) => c + c).join('') : hex.slice(1);
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(long.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: string, b: string) => {
  const [x, y] = [light(a), light(b)];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
};

test('kt21 dashboard: each order has its own box, sign and word, on your side and on the opponent\'s', () => {
  const buttons = [...html.matchAll(/<button type="button" class="btn btn-sm kt-dash-(engage|conceal)" ng-class="operative\.oporder == 'engage' \? '(btn-\w+)' : '(btn-\w+)'" aria-pressed="\{\{ operative\.oporder (==|!=) 'engage' \}\}" ng-click="setOperativeOrder\(operative, '(\w+)'\);">(.*?)<\/button>/g)];
  assert.deepEqual(buttons.map((m) => m[1]), ['engage', 'conceal', 'engage', 'conceal']);
  for (const [, order, on, off, is, call, inside] of buttons) {
    assert.equal(call, order);
    assert.equal(is, order === 'engage' ? '==' : '!=', order);
    // Paper keeps the old look: its two classes and its white sign
    assert.deepEqual([on, off], order === 'engage' ? ['btn-primary', 'btn-secondary'] : ['btn-secondary', 'btn-primary']);
    const word = order === 'engage' ? 'Engage' : 'Conceal';
    assert.equal(inside, `<img class="kt-dash-paper" style="height: 1.1em;" alt="" src="img/icons/${word}White.png" /><img class="noprint" alt="" src="img/icons/kt21-${order}.svg" /> ${word}`);
  }
  assert.equal(html.match(/ng-click="setOperativeOrder\(/g)?.length, 4);
  assert.equal(html.match(/<div class="kt-dash-turn [^"]*" ng-class="\{'kt-dash-done': operative\.activated\}" ng-if="MODE == 'Dashboard' && !opIsDead\(operative\)">/g)?.length, 2);
  assert.equal(html.match(/<div class="btn-group kt-dash-order" role="group"/g)?.length, 2);
});

test('kt21 dashboard: Engage is orange and Conceal blue, darker once activated, and all of it can be read', () => {
  const card = read('css/styles.css').match(/--blackbg: (#\w+);/)?.[1] ?? '';
  const chosen = rule('.kt-dash-turn > .kt-dash-order > .btn.btn[aria-pressed="true"]');
  const other = rule('.kt-dash-turn > .kt-dash-order > .btn.btn');
  assert.match(chosen, /background: var\(--full\) !important;/);
  assert.match(rule('.kt-dash-done > .kt-dash-order > .btn.btn[aria-pressed="true"]'), /^background: var\(--dim\) !important;$/);
  assert.match(other, /border: 1px solid var\(--rim\) !important;.* background: none !important;/);
  const word = chosen.match(/[^-]color: (#\w+) !important;/)?.[1] ?? '', edge = chosen.match(/border-color: (#\w+) !important;/)?.[1] ?? '', quiet = other.match(/[^-]color: (#\w+) !important;/)?.[1] ?? '';
  const colours: Record<string, string[]> = { engage: ['#cf4522', '#6e2814', '#e2603c'], conceal: ['#1f74bd', '#173f66', '#3f8fd6'] };
  for (const [order, want] of Object.entries(colours)) {
    const [full, dim, rim] = ['full', 'dim', 'rim'].map((n) => rule(`.kt-dash-${order}`).match(new RegExp(`--${n}: (#\\w{6});`))?.[1] ?? '');
    assert.deepEqual([full, dim, rim], want, order);
    const sign = read(`img/icons/kt21-${order}.svg`).match(/<g fill="(#\w+)"/)?.[1] ?? '';
    for (const box of [full, dim]) {
      assert.ok(contrast(word, box) >= 4.5, `${order}: the word on ${box}`);
      assert.ok(contrast(sign, box) >= 3, `${order}: the sign on ${box}`);
    }
    for (const [what, line] of Object.entries({ 'the box': full, 'the edge when not chosen': rim })) assert.ok(contrast(line, card) >= 3, `${order}: ${what} on the card`);
  }
  assert.ok(contrast(edge, card) >= 3 && contrast(quiet, card) >= 4.5);
  // An operative that is out: name, pencil and skull in a lighter grey than the .greytext of css/styles.css (M228)
  assert.equal(rule('.opcard .card-title .greytext'), 'color: #999 !important;');
  assert.ok(contrast('#999999', card) >= 4.5, 'the name of an operative that is out on the card');
});

test('kt21 dashboard: Injured is the cross and its word; on a folded card the cross alone', () => {
  assert.doesNotMatch(html, /fa-heartbeat/);
  const when = 'operative.isinjured && !opIsDead(operative)';
  assert.equal(html.split(`<span class="kt-dash-hurt noprint" ng-if="${when}"><img alt="Injured" title="Injured" src="img/icons/kt21-injured.svg" /></span>`).length - 1, 2);
  // Straight before the card's body: the style asks the next element whether the card is open
  const line = `<div class="kt-dash-injured noprint" ng-if="MODE == 'Dashboard' && ${when}"><span><img alt="" src="img/icons/kt21-injured.svg" /> Injured</span></div>\n\t\t<div class="p-0 opinfo opinfo opinfo_{{ operative.rosteropid }} collapse show"`;
  assert.equal(html.split(line).length - 1, 2);
  for (const state of ['show', 'collapsing']) assert.match(screen, new RegExp(`\\.kt-dash-injured:has\\(\\+ \\.opinfo\\.${state}\\)[^{]*\\{ height: 0; padding-top: 0; \\}`));
  const folded = '.opinfo:not(.show):not(.collapsing))';
  assert.equal(rule(`.kt-dash-injured:has(+ ${folded}`), 'display: none;');
  assert.match(rule('.kt-dash-paper, .kt-dash-hurt'), /^display: none;$/);
  // Only a hurt operative's card gives the cross room: a whole one keeps the height it had
  assert.match(rule(`.card-title:has(.kt-dash-hurt):has(~ .kt-dash-turn ~ ${folded}`), /padding-right: 36px !important;/);
  assert.match(rule('.kt-dash-injured'), /pointer-events: none;/);
  assert.match(rule(`.card-title:has(~ .kt-dash-turn ~ ${folded} .kt-dash-hurt`), /position: absolute;/);
});

test('kt21 dashboard: the signs are our own drawings and work without a connection', () => {
  const core = JSON.parse(read('sw.js').match(/var CORE = (\[[\s\S]*?\]);/)?.[1] ?? '[]') as string[];
  for (const name of ['engage', 'conceal', 'injured']) {
    const svg = read(`img/icons/kt21-${name}.svg`);
    assert.match(svg, /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" viewBox="/);
    assert.doesNotMatch(svg, /<(?:image|script|use|style|foreignObject)|href|data:/i, `${name}: shapes only, no picture inside`);
  }
  // The build says nothing about a picture that is missing from the list
  const used = [...new Set([...html.matchAll(/src="(img\/icons\/[^"{]+)"/g)].map((m) => m[1]))];
  assert.ok(used.length >= 6);
  for (const file of used) {
    assert.ok(existsSync(new URL(file, root)), file);
    assert.equal(core.filter((f) => f === file).length, 1, `${file} in the CORE list of sw.js`);
  }
});
