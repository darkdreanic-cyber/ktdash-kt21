// The menus, lists, tabs and the two-part switch (../src/ui/components/ui.tsx), as far as they can be drawn: what they open is drawn
// only in a browser, at the end of <body>. And the rule about a trembling second tap, with a clock of its own.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { createElement } from 'react';
import { draw, parse, type El } from './fixtures/draw.ts';
import { load } from './fixtures/browser.ts';
import { steady } from '../src/ui/steady.ts';

const { Halves, Loading, Menu, Select, Tabs } = await load<Record<string, unknown>>('ui/components/ui.tsx');
const read = (p: string) => readFileSync(new URL(p, import.meta.url), 'utf8').replace(/\r\n/g, '\n');

/** A menu or list with the rule on it: `press` is a tap on its button, at a time in ms. */
function trembling() {
  let clock = 0;
  let open = false;
  const change = steady(() => clock);
  const ask = (next: boolean, reason: string) => { let refused = false; change(next, { reason, cancel: () => { refused = true; } }); if (!refused) open = next; return open; };
  return { press: (at: number) => { clock = at; return ask(!open, 'trigger-press'); }, close: (at: number, reason: string) => { clock = at; return ask(false, reason); } };
}

test('a trembling second tap leaves a menu open, a later one closes it', () => {
  const m = trembling();
  assert.equal(m.press(1000), true);
  assert.equal(m.press(1150), true, 'the second tap, 0.15 s after the first');
  assert.equal(m.press(1650), false, '0.5 s after the refused one');
  assert.equal(m.press(1700), true, 'it opens again at once');
  assert.equal(m.press(2200), false, 'a second tap 0.5 s after it opened');
});

test('every refused tap starts the wait anew', () => {
  const m = trembling();
  m.press(1000);
  assert.equal(m.press(1250), true);
  assert.equal(m.press(1500), true, 'half a second after the first, a quarter after the second');
  assert.equal(m.press(2300), false);
});

test('an entry, a tap beside it and Escape close it at once', () => {
  for (const reason of ['item-press', 'link-press', 'outside-press', 'escape-key']) {
    const m = trembling();
    m.press(1000);
    assert.equal(m.close(1050, reason), false, reason);
  }
});

test('the button of a "..." menu says what it is; its entries are not on the page while it is closed', () => {
  const html = draw(Menu, { label: 'More for Goffs', items: [{ icon: 'copy', label: 'Duplicate', onClick: () => {} }, { icon: 'trash', label: 'Delete', disabled: true }] });
  assert.match(html, /^<div class="btn-group"><button type="button"[^>]* aria-label="More for Goffs"/);
  for (const said of ['aria-haspopup="menu"', 'aria-expanded="false"', 'class="kt-plain kt-tap kt-icon"']) assert.ok(html.includes(said), said);
  assert.doesNotMatch(html, /Duplicate|Delete/);
});

test('a closed list shows its chosen entry, also when that is none, and says what it is for', () => {
  const options = [{ value: '', label: '(none)' }, { value: 'a', label: 'Alpha', group: 'Letters' }];
  const list = (value: string | number, more = {}) => draw(Select, { label: 'Kill Team', value, options, onChange: () => {}, ...more });
  assert.match(list(''), /<span id="([^"]+)" class="h6 cinzel">Kill Team<\/span><button [^>]*role="combobox"[^>]*aria-labelledby="\1"[^>]*class="form-select"[^>]*>\(none\)<i class="kt-arrow" aria-hidden="true"><\/i><\/button>/);
  assert.match(list('a'), />Alpha<i class="kt-arrow" aria-hidden="true"><\/i><\/button>/);
  assert.match(list('gone'), />\(none\)<i class="kt-arrow" aria-hidden="true"><\/i><\/button>/, 'a value that is not in the list shows the first entry');
  assert.match(list('a', { hideLabel: true }), /class="visually-hidden">Kill Team</);
  assert.match(draw(Select, { label: 'Points', value: 125, options: [{ value: 100, label: '100 points' }, { value: 125, label: '125 points' }], onChange: () => {} }), />125 points<i class="kt-arrow" aria-hidden="true"><\/i><\/button>/, 'a number');
  assert.doesNotMatch(list(''), /Alpha|Letters/, 'the entries are drawn only when it is open');
});

test('no list of the browser is left in the app', () => {
  const src = new URL('../src/', import.meta.url);
  for (const f of readdirSync(src, { recursive: true, encoding: 'utf8' }).filter((f) => f.endsWith('.tsx'))) assert.doesNotMatch(readFileSync(new URL(f.replaceAll('\\', '/'), src), 'utf8'), /<select\b/, f);
});

test('tabs: the open one is marked, each name has an unseen bold copy, and one that is not in the row leaves all closed', () => {
  const tabs = (value: string) => draw(Tabs, { label: 'View', value, options: [{ value: 'a', label: 'Alpha' }, { value: 'b', label: 'Beta' }], onChange: () => {} });
  assert.match(tabs('b'), /^<ul [^>]*class="nav nav-tabs"/);
  assert.match(tabs('b'), /role="tablist"/);
  assert.match(tabs('b'), /aria-label="View"/);
  assert.deepEqual([...tabs('b').matchAll(/<button [^>]*role="tab"[^>]*>/g)].map(([b]) => [/aria-selected="(\w+)"/.exec(b)?.[1], /class="([^"]*)"/.exec(b)?.[1]]), [['false', 'nav-link dark'], ['true', 'nav-link active']]);
  assert.equal(tabs('b').split('<span class="kt-chosen"><span aria-hidden="true">Beta</span><span>Beta</span></span>').length, 2);
  assert.doesNotMatch(tabs('elsewhere'), /aria-selected="true"|nav-link active/);
});

test('the two-part switch: one half chosen, the other, or neither', () => {
  const pair = (value: string | undefined, more = {}) => parse(draw(Halves, {
    label: 'What to work out', value, onChange: () => {}, options: [{ value: 'a', label: 'Shooting', picture: createElement('img', { alt: '', src: 'a.png' }) }, { value: 'b', label: 'Fight' }], ...more,
  })).kids[0] as El;
  const halves = (e: El) => (e.kids as El[]).map((k) => [k.tag, k.attrs.type, k.attrs['aria-pressed'], k.attrs.class]);
  const first = pair('a');
  assert.deepEqual([first.attrs.role, first.attrs['aria-label'], first.attrs.class], ['group', 'What to work out', 'btn-group kt-halves kt-at-1']);
  assert.deepEqual(halves(first), [['button', 'button', 'true', 'btn btn-primary'], ['button', 'button', 'false', 'btn btn-secondary']]);
  assert.equal(((first.kids[0] as El).kids[0] as El).tag, 'img', 'the picture stands before the word');
  assert.deepEqual(halves(pair('b')).map((h) => h[2]), ['false', 'true']);
  const none = pair(undefined, { fill: true });
  assert.equal(none.attrs.class, 'btn-group kt-halves kt-fill', 'no orange, and it fills its place');
  assert.deepEqual(halves(none).map((h) => h[2]), ['false', 'false']);
});

test('the sections stand behind the three lines at every width', () => {
  const app = read('../src/App.tsx');
  assert.match(app, /<nav className="navbar navbar-dark /);
  assert.match(app, /<MenuButton\s+label="Menu" icon="bars"/);
  assert.doesNotMatch(app + read('../src/index.css'), /navbar-expand|navbar-collapse|navbarNav/);
});

test('a new page fades in by its strength alone, for less movement not at all', () => {
  const css = read('../src/index.css').replace(/\/\*[\s\S]*?\*\//g, '');
  assert.match(css, /@media screen and \(prefers-reduced-motion: no-preference\) \{\s*\.kt-fade \{\s*animation: kt-fade \.22s ease-out;\s*\}/);
  assert.match(css, /@keyframes kt-fade \{\s*from \{\s*opacity: \.4;\s*\}\s*\}/);
  assert.equal(css.split('.kt-fade').length, 2, 'no other rule: a transform or a filter would move the fixed picture of a kill team');
  assert.match(read('../src/App.tsx'), /<Sheet key=\{screenKey\(route\)\}><Screen route=\{route\} \/><\/Sheet>/, 'the box has the key itself, or only the first page would fade');
  assert.match(draw(Loading, { children: 'Loading...' }), /^<h3 class="center kt-loading" role="status">/, 'the fade knows it by this class');
});
