// The size of the letters: the device's own Text Size, or the one chosen on the Settings page. How it looks only a browser can tell.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { START, asTextSize, textScale } from '../src/core/textSize.ts';
import { load } from './fixtures/browser.ts';
import { draw } from './fixtures/draw.ts';
import { STYLES } from './fixtures/styles.ts';

test('text size: the steps of an iPhone, the accessibility sizes and what is no iPhone', () => {
  // Body text of the seven ordinary steps, then the five accessibility sizes
  const steps = [14, 15, 16, 17, 19, 21, 23, 28, 33, 40, 47, 53];
  assert.deepEqual(steps.map((px) => textScale('phone', px)), [1, 1, 1, 1, 1.12, 1.24, 1.35, 1.35, 1.35, 1.35, 1.35, 1.35]);
  assert.equal(textScale('phone', 13), 1, 'a Mac');
  assert.equal(textScale('phone', undefined), 1, 'a browser that does not tell');
  for (const px of [undefined, 13, 17, 53]) assert.deepEqual((['normal', 'large', 'extra'] as const).map((c) => textScale(c, px)), [1, 1.2, 1.35], `a choice counts over ${px}`);
  assert.equal(START, 'normal', 'switched off for everyone until it was seen on an iPhone (M223): the device counts only when chosen');
  for (const x of [null, undefined, '', '1', 'Large', 'huge']) assert.equal(asTextSize(x), 'normal', String(x));
});

/** A page with only what src/ui/textSize.ts asks for. `body`: the device's body text, or a browser that does not know the font. */
function page(body: number | undefined) {
  const rootStyle = new Map<string, string>();
  const heard: Record<string, (() => void)[]> = {};
  const listen = (type: string, on: () => void) => void (heard[type] ??= []).push(on);
  const state = { body, probes: 0, asked: 0, attribute: false };
  const doc = {
    visibilityState: 'visible',
    documentElement: {
      style: {
        setProperty: (k: string, v: string) => { rootStyle.set(k, v); state.attribute = true; },
        getPropertyValue: (k: string) => rootStyle.get(k) ?? '',
        removeProperty: (k: string) => { rootStyle.delete(k); },
      },
      getAttribute: () => (state.attribute ? [...rootStyle].map(([k, v]) => `${k}: ${v};`).join(' ') : null),
      removeAttribute: () => { state.attribute = false; },
    },
    createElement: () => {
      const own = { fontSize: '16px' };
      return {
        own,
        style: {
          setProperty: (k: string, v: string) => {
            if (k === 'font-size') own.fontSize = v;
            else if (k === 'font' && v === '-apple-system-body' && state.body) own.fontSize = `${state.body}px`;
          },
        },
        remove: () => { state.probes--; },
      };
    },
    body: { append: () => { state.probes++; state.asked++; } },
    addEventListener: listen,
  };
  Object.assign(globalThis, { document: doc, window: { addEventListener: listen }, getComputedStyle: (e: { own: { fontSize: string } }) => e.own });
  const hear = (type: string) => { for (const on of heard[type] ?? []) on(); };
  return { state, doc, hear, scale: () => rootStyle.get('--text-scale') };
}

test('text size: set before the first drawing, again on coming back, and a choice counts over the phone', async (t) => {
  // With a document left behind, the next module opens a channel between tabs, and the test never ends
  t.after(() => { for (const k of ['document', 'window', 'getComputedStyle', 'localStorage']) Reflect.deleteProperty(globalThis, k); });
  const kept = new Map<string, string>();
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v) } });
  const { followTextSize } = await load<{ followTextSize: () => void }>('ui/textSize.ts');
  const s = await load<{ chooseTextSize: (x: string) => void; exportSettings: () => object }>('store/settings.ts');
  const { state, doc, hear, scale } = page(17);
  s.chooseTextSize('phone');
  followTextSize();
  assert.deepEqual([state.asked, state.probes, scale(), state.attribute], [1, 0, undefined, false], 'the usual size leaves no mark on the page');
  assert.equal(kept.size, 1, 'asking stores nothing more than the choice');

  // To the phone's settings and back
  state.body = 21;
  doc.visibilityState = 'hidden';
  hear('visibilitychange');
  assert.equal(scale(), undefined);
  doc.visibilityState = 'visible';
  hear('visibilitychange');
  assert.equal(scale(), '1.24');
  state.body = 23;
  hear('pageshow');
  assert.equal(scale(), '1.35');

  for (const [choice, want] of [['normal', undefined], ['large', '1.2'], ['extra', '1.35'], ['normal', undefined], ['phone', '1.35']] as const) {
    s.chooseTextSize(choice);
    assert.equal(scale(), want, choice);
    assert.equal(kept.get('kt-app.text-size'), choice);
  }
  state.body = undefined; // no iPhone
  hear('pageshow');
  assert.deepEqual([scale(), state.attribute, state.probes], [undefined, false, 0]);
  assert.deepEqual([...kept.keys()], ['kt-app.text-size']);
  assert.deepEqual(Object.keys(s.exportSettings()), ['editions', 'playerName'], 'it belongs to the device, not to the backup file');
});

test('text size: one rule in the style sheet, on the screen only, and the app asks before it draws', () => {
  const read = (p: string) => readFileSync(new URL(`../src/${p}`, import.meta.url), 'utf8');
  const css = STYLES;
  const at = css.indexOf('var(--text-scale');
  assert.ok(at > 0 && at === css.lastIndexOf('var(--text-scale'), 'used once');
  const block = css.slice(css.lastIndexOf('\n@media', at), at);
  // `html`, not `:root`: a larger size laid over the page by a check has to win
  assert.match(block, /^\n@media screen \{\n\thtml \{[^\n]*\n\t\tfont-size: calc\(100% \* $/);
  const main = read('main.tsx');
  assert.ok(main.indexOf('followTextSize();') > 0 && main.indexOf('followTextSize();') < main.indexOf('createRoot(document'), 'before the first drawing');
});

test('text size: the Settings page offers it, and shows what is chosen', async () => {
  const { TableSize } = await load<{ TableSize: unknown }>('ui/screens/Settings.tsx');
  const html = draw(TableSize, {});
  assert.match(html, /Table Size/);
  assert.equal(html.split('Same as Device').length, 3, 'once in the list, where the test before chose it, and once in the sentence');
});
