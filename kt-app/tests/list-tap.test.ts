// The list behind the three lines of Maps and About & Help leads into the app: a trembling second tap there does nothing
// (../src/ui/listTap.ts, ../src/ui/steady.ts). The old pages' side of it is in three-lines.test.ts.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { load } from './fixtures/browser.ts';
import { afterChoice } from '../src/ui/steady.ts';

const { cameFromTheList } = await load<{ cameFromTheList: (page: ReturnType<typeof afterChoice>) => void }>('ui/listTap.ts');
const read = (p: string) => readFileSync(new URL(p, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const KEY = 'ktdash.list-tap';

/** The app as it starts with `note` in sessionStorage. `state.now` is the page's clock, which began at 50000 of the device's. */
function start(note: string | null, blocked = false) {
  const state = { now: 100, drawn: false, loading: false, note };
  const frames: (() => void)[] = [];
  const page = afterChoice(() => state.now);
  const stand = {
    sessionStorage: {
      getItem: (k: string) => { if (blocked) throw new Error('blocked'); return k === KEY ? state.note : null; },
      removeItem: (k: string) => { if (k === KEY) state.note = null; },
    },
    document: { getElementById: () => ({ childElementCount: state.drawn ? 1 : 0 }), querySelector: (s: string) => (s === '.kt-loading' && state.loading ? {} : null) },
    performance: { now: () => state.now },
    Date: { now: () => 50_000 + state.now },
    requestAnimationFrame: (f: () => void) => { frames.push(f); return 0; },
  };
  const during = <T>(work: () => T): T => {
    const old = Object.fromEntries(Object.keys(stand).map((k) => [k, Object.getOwnPropertyDescriptor(globalThis, k)]));
    for (const [k, value] of Object.entries(stand)) Object.defineProperty(globalThis, k, { value, configurable: true, writable: true });
    try { return work(); } finally {
      for (const [k, d] of Object.entries(old)) if (d) Object.defineProperty(globalThis, k, d); else Reflect.deleteProperty(globalThis, k);
    }
  };
  during(() => cameFromTheList(page));
  /** Time goes on by `ms`, then the next frame is drawn. */
  const pass = (ms: number) => { state.now += ms; for (const f of frames.splice(0)) during(f); };
  /** Whether a finger's tap reaches the page: by default on the spot of the note. */
  const heard = (x = 300, y = 340, detail = 1) => {
    let refused = false;
    page.hear({ timeStamp: state.now, detail, isTrusted: true, clientX: x, clientY: y, preventDefault: () => { refused = true; }, stopPropagation: () => { /* not used */ } });
    return !refused;
  };
  return { state, pass, heard, frames };
}
const note = (at = 49_900) => JSON.stringify({ at, x: 300, y: 340 });

test('the spot of the tap that led here is shut until the page is there with its data, and 0.35 s longer', () => {
  const p = start(note());
  assert.equal(p.state.note, null, 'the note is taken, so no later page reads it');
  p.pass(400);
  assert.equal(p.heard(), false, '0.6 s after the tap, nothing drawn yet');
  assert.equal(p.heard(300, 380), true, 'a tap elsewhere');
  assert.equal(p.heard(300, 340, 0), true, 'a key');
  Object.assign(p.state, { drawn: true, loading: true });
  p.pass(900);
  assert.equal(p.heard(), false, '"Loading Rosters..." is not the page');
  p.state.loading = false;
  p.pass(500);
  assert.equal(p.frames.length, 1, 'all of it is there, but this frame is only now being drawn');
  p.pass(600);
  assert.equal(p.heard(), false, 'a slow phone took 0.6 s to draw it');
  assert.equal(p.frames.length, 0, 'it is drawn, and nobody looks any longer');
  p.pass(340);
  assert.equal(p.heard(), false, '0.34 s after it was drawn');
  p.pass(340);
  assert.equal(p.heard(), false, 'the refused one started the wait anew');
  p.pass(360);
  assert.equal(p.heard(), true, 'a meant tap');
});

test('a page that says "Loading" again before its first frame was drawn is not there yet', () => {
  const p = start(note());
  p.state.drawn = true;
  p.pass(100);
  p.state.loading = true;
  p.pass(100);
  p.pass(400);
  assert.equal(p.heard(), false);
  p.state.loading = false;
  p.pass(100);
  p.pass(20);
  p.pass(360);
  assert.equal(p.heard(), true);
});

test('a page that is never drawn opens the spot after 10 s', () => {
  const p = start(note());
  p.pass(9900);
  assert.equal(p.heard(), false);
  p.pass(200);
  p.pass(360);
  assert.equal(p.heard(), true);
});

test('no note, an old one, one from a clock set back, one that is none, and blocked storage shut nothing', () => {
  for (const odd of [null, '', 'x', '{}', '{"at":"soon","x":300,"y":340}', note(50_100 - 10_100), note(50_100 + 10_100)]) {
    const p = start(odd);
    assert.equal(p.heard(), true, String(odd));
    assert.equal(p.frames.length, 0, String(odd));
  }
  assert.equal(start(note(), true).heard(), true, 'blocked');
});

test('the note has one name on both sides, and the app reads it before it draws', () => {
  for (const file of ['../src/ui/listTap.ts', '../../js/offline-boot.js']) assert.match(read(file), /LIST_TAP = 'ktdash\.list-tap';/, file);
  assert.match(read('../SCHEMA.md'), /`ktdash\.list-tap`/);
  assert.match(read('../src/main.tsx'), /\ncameFromTheList\(\);\nstartRouting\(\);\ncreateRoot\(/);
  assert.match(read('../src/ui/components/ui.tsx'), /kt-loading" role="status"/, 'what a page shows that has not read its data');
});
