// The menus, lists, tabs and the two-part switch (../src/ui/components/ui.tsx), as far as they can be drawn: what they open is drawn
// only in a browser, at the end of <body>. And the rule about a trembling second tap, with a clock of its own.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { draw } from './fixtures/draw.ts';
import { load } from './fixtures/browser.ts';
import { steady } from '../src/ui/steady.ts';

const { Menu } = await load<Record<string, unknown>>('ui/components/ui.tsx');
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

test('the sections stand behind the three lines at every width', () => {
  const app = read('../src/App.tsx');
  assert.match(app, /<nav className="navbar navbar-dark /);
  assert.match(app, /<MenuButton\s+label="Menu" icon="bars"/);
  assert.doesNotMatch(app + read('../src/index.css'), /navbar-expand|navbar-collapse|navbarNav/);
});
