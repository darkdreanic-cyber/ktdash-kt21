// The menus, lists, tabs and the two-part switch (../src/ui/components/ui.tsx), as far as they can be drawn: what they open is drawn
// only in a browser, at the end of <body>. And the rule about a trembling second tap (../src/ui/steady.ts), with a clock of its own.
// No test sees what needs a browser, so whoever changes a menu, list, box or tab tries it there: that a list hands on what was chosen in
// it, that a tap on a tab changes it, that a link closes its menu, that a greyed entry cannot be pressed, and that a second tap, sent
// without waiting for the page and on a slowed one, does nothing.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { createElement } from 'react';
import { draw, parse, type El } from './fixtures/draw.ts';
import { load } from './fixtures/browser.ts';
import { STYLES } from './fixtures/styles.ts';
import { afterChoice, guard, mayClose, quickTaps, steady, wait } from '../src/ui/steady.ts';

const { Halves, Loading, Menu, Select, Tabs } = await load<Record<string, unknown>>('ui/components/ui.tsx');
const read = (p: string) => readFileSync(new URL(p, import.meta.url), 'utf8').replace(/\r\n/g, '\n');

/** A tap made at a time in ms, and whether it was refused. A key's has no `detail`. */
function tap(at: number, detail = 1, x = 0, y = 0) {
  const t = { timeStamp: at, detail, isTrusted: true, clientX: x, clientY: y, refused: 0, preventDefault: () => { t.refused++; }, stopPropagation: () => { t.refused++; } };
  return t;
}

/** A menu or list with the rule on it: `press` is a tap on its button, made at a time in ms and heard `late` ms after it. */
function trembling() {
  let clock = 0;
  let open = false;
  let choices = 0;
  const { onOpenChange, entries } = steady(() => clock, () => { choices++; });
  const ask = (next: boolean, reason: string, at: number, late = 0, detail = 1) => {
    clock = at + late;
    let refused = false;
    onOpenChange(next, { reason, event: { timeStamp: at, detail }, cancel: () => { refused = true; } });
    if (!refused) open = next;
    return open;
  };
  return {
    press: (at: number, late?: number) => ask(!open, 'trigger-press', at, late),
    close: (at: number, reason: string, detail?: number) => ask(false, reason, at, 0, detail),
    entry: (at: number, detail?: number) => { const t = tap(at, detail); entries.onClickCapture(t); return t.refused > 0; },
    choices: () => choices,
  };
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

test('a menu goes by the time of the finger: a tap the page hears late is still a second tap', () => {
  const m = trembling();
  assert.equal(m.press(1000, 500), true, 'the page is slow: it opens at 1500');
  assert.equal(m.press(1120, 900), true, 'made before it opened, heard 0.5 s after');
  assert.equal(m.press(1700, 900), true, '0.2 s after it opened, heard after the wait');
  assert.equal(m.press(2060, 40), false, '0.36 s after the refused one');
});

test('a second tap chooses no entry that has just come under it; a later one and a key do', () => {
  const m = trembling();
  m.press(1000);
  assert.deepEqual([m.entry(1120), m.entry(1120, 0), m.entry(1460), m.entry(1820)], [true, false, true, false]);
});

test('only an entry chosen by tap starts the wait after a choice', () => {
  const m = trembling();
  for (const [reason, detail] of [['item-press', 0], ['escape-key', 0], ['outside-press', 1], ['trigger-press', 1]] as const) { m.press(1000); m.close(5000, reason, detail); }
  assert.equal(m.choices(), 0);
  for (const reason of ['item-press', 'link-press']) { m.press(1000); m.close(5000, reason); }
  assert.equal(m.choices(), 2);
});

test('after a choice a second tap on its spot does nothing; a tap elsewhere, a later one and a key work', () => {
  let clock = 0;
  const page = afterChoice(() => clock);
  const hear = (at: number, x: number, y: number, more = {}) => { const t = Object.assign(tap(at, 1, x, y), more); page.hear(t); return t.refused === 2; };
  assert.equal(hear(1000, 100, 200), false, 'nothing was chosen yet');
  clock = 1400; // a slow page: it hears the tap of 1000 only now, and the list closes
  page.chosen();
  assert.equal(hear(1120, 104, 210), true, 'made before the list closed');
  assert.equal(hear(1500, 100, 240), false, '40 px away');
  assert.equal(hear(1600, 100, 200, { detail: 0 }), false, 'a key');
  assert.equal(hear(1740, 100, 234), true, '34 px away');
  assert.equal(hear(2080, 100, 200), true, '0.34 s after the refused one');
  assert.equal(hear(2440, 100, 200), false, '0.36 s after that');
});

test('in a game a quick second tap on the same button does not count, and steady ones all do', () => {
  const own = quickTaps();
  const tapped = (button: string, ...times: number[]) => times.map((timeStamp) => own.counts(button, { timeStamp, detail: 1 }));
  assert.deepEqual(tapped('0 plus', 1000, 1200, 1349, 1350), [true, false, false, true], 'a refused tap does not start the time anew');
  assert.deepEqual(tapped('0 minus', 1360, 1370), [true, false], 'another button counts at once');
  assert.deepEqual(tapped('1 plus', 1380), [true], 'and so does the same one of the other player');
  assert.deepEqual(tapped('damage', 5000, 5370, 5740, 6110, 6480), [true, true, true, true, true], 'five taps 0.37 s apart');
  assert.deepEqual([6490, 6500].map((timeStamp) => own.counts('damage', { timeStamp, detail: 0 })), [true, true], 'a key or a script always');
  assert.deepEqual(tapped('damage', 6830), [true], 'which leaves the time of the finger as it was');
  assert.deepEqual(quickTaps().counts('damage', { timeStamp: 0, detail: 1 }), true, 'the first tap of a page');
});

test('a choice by letting a mouse go: the click made for it has no place of its own', () => {
  const page = afterChoice(() => 1000);
  page.hear(tap(1000, 1, 100, 200));
  page.hear(Object.assign(tap(1000), { isTrusted: false }));
  page.chosen();
  const second = tap(1150, 1, 101, 200);
  page.hear(second);
  assert.equal(second.refused, 2);
});

test('a box refuses a tap made before it came, however late the page hears it, and takes one from 0.35 s on', () => {
  let clock = 1000;
  const own = wait(() => clock);
  const { onMouseDownCapture, onMouseUpCapture, onClickCapture } = guard(own);
  const refused = (hear: typeof onClickCapture, at: number, detail?: number) => { const t = tap(at, detail); hear(t); return t.refused === 2; };
  own.begin();
  clock = 1700; // 0.8 s after the tap of 900
  for (const hear of [onMouseDownCapture, onMouseUpCapture, onClickCapture]) assert.equal(refused(hear, 900), true);
  assert.equal(refused(onClickCapture, 1370), false, 'the refused one was made before the box came: it does not lengthen the wait');
  assert.equal(refused(onClickCapture, 1100, 0), false, 'a key');
  assert.equal(refused(onClickCapture, 1300), true);
  assert.equal(refused(onClickCapture, 1640), true, '0.34 s after the refused one');
  assert.equal(refused(onClickCapture, 2000), false);
});

test('a press on the dark closes a box unless it trembles or the box is held; X, buttons and Escape always do', () => {
  const box = () => { const own = wait(() => 1000); own.begin(); return own; };
  assert.equal(mayClose(box(), 'outside-press', 900), false, 'made before the box came');
  assert.equal(mayClose(box(), 'outside-press', 1340), false);
  assert.equal(mayClose(box(), 'outside-press', 1370), true);
  assert.equal(mayClose(box(), 'outside-press', 1370, true), false, 'held');
  for (const reason of ['escape-key', 'close-press']) assert.equal(mayClose(box(), reason, 1010, true), true, reason);
  const own = box();
  mayClose(own, 'outside-press', 1200, true);
  assert.equal(own.refuses(1500), true, 'a refused press on the dark starts the wait anew for the box too');
});

test('every box, menu and list has the rule on it, and the page hears each tap through it first', () => {
  const ui = read('../src/ui/components/ui.tsx');
  assert.match(ui, /own\.begin\(\);\s*setOpen\(true\);/, 'the wait of a box begins as it comes');
  assert.match(ui, /<Popup\s[^>]*\{\.\.\.guard\(own\)\}\s*>/, 'what lands in the box');
  assert.match(ui, /onPointerDown=\{\(e\) => \{ me\.current\.pressed = e\.timeStamp; \}\}/, 'what lands on the dark');
  assert.match(ui, /if \(mayClose\(own, why\.reason, me\.current\.pressed, props\.held\)\) close\(\); else why\.cancel\(\);/);
  for (const kind of ['Menu', 'Select']) {
    assert.match(ui, new RegExp(`<Base${kind}\\.Root[^>]*onOpenChange=\\{onOpenChange\\}`), kind);
    assert.match(ui, new RegExp(`<Base${kind}\\.Popup [^>]*\\{\\.\\.\\.entries\\}>`), kind);
  }
  assert.match(ui, /\['mousedown', 'mouseup', 'click'\] as const\) globalThis\.addEventListener\?\.\(kind, choice\.hear, true\)/);
  assert.doesNotMatch(ui, /performance\.now/, 'no time of the page beside the rule');
});

test('the box that explains a rule has the rule on it: what lands in it, and what lands beside it once it closed, moved or changed its size', () => {
  const box = read('../src/ui/components/RuleBook.tsx');
  assert.match(box, /useLayoutEffect\(\(\) => \{\s*const el = box\.current;[^]*?own\.begin\(\);\s*\}, \[key, at, own\]\);/, 'its wait begins with each rule it shows');
  assert.match(box, /<div key=\{key\} className=\{cx\('rpop kt-rpop'.* ref=\{box\} \{\.\.\.guard\(own\)\}>/, 'what lands in the box');
  assert.match(box, /className="rpop-close" aria-label="Close" onClick=\{\(\) => \{ choice\.chosen\(\); onClose\(\);/, 'its X');
  const page = read('../src/ui/screens/Rules.tsx');
  assert.match(page, /const goTo = \(key: string\) => \{\s*choice\.chosen\(\);/, '"Show in the rules" and the list of sections');
  assert.match(page, /const explain = useCallback\([^]*?\n    choice\.chosen\(\);[^]*?setExplained\(/, 'a word of the page or in the box');
});

test('a typed letter finds the entry of a menu: both kinds have their name as Base UI wants it', () => {
  assert.equal(read('../src/ui/components/ui.tsx').match(/<BaseMenu\.(?:Link)?Item key=\{i\.label\} label=\{i\.label\}/g)?.length, 2);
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
  assert.doesNotMatch(app + STYLES, /navbar-expand|navbar-collapse|navbarNav/);
});

test('a new page fades in by its strength alone, for less movement not at all', () => {
  const css = STYLES.replace(/\/\*[\s\S]*?\*\//g, '');
  assert.match(css, /@media screen and \(prefers-reduced-motion: no-preference\) \{\s*\.kt-fade \{\s*animation: kt-fade \.22s ease-out;\s*\}/);
  assert.match(css, /@keyframes kt-fade \{\s*from \{\s*opacity: \.4;\s*\}\s*\}/);
  assert.equal(css.split('.kt-fade').length, 2, 'no other rule: a transform or a filter would move the fixed picture of a kill team');
  assert.match(read('../src/App.tsx'), /<Sheet key=\{screenKey\(route\)\}><Screen route=\{route\} \/><\/Sheet>/, 'the box has the key itself, or only the first page would fade');
  assert.match(draw(Loading, { children: 'Loading...' }), /^<h3 class="center kt-loading" role="status">/, 'the fade knows it by this class');
});
