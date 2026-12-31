// How far a slide goes, and that its times are those of the arrows (M309).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { load } from './fixtures/browser.ts';

const { SLIDES, reach, useUnfold } = await load<{
  SLIDES: { open: number; shut: number }; reach: (whole: number, top: number, view: number) => number;
  useUnfold: (first?: boolean, may?: () => boolean) => { open: boolean; moves?: string; turn: () => void };
}>('ui/slide.ts');

test('slide: as far as the whole height, but only to just under the lower edge of the window, and never less than 80 px', () => {
  assert.equal(reach(300, 200, 844), 300, 'it fits');
  assert.equal(reach(5000, 200, 844), 664, '844 - 200 + 20');
  assert.equal(reach(5000, 820, 844), 80, 'its head stands at the foot of the window');
  assert.equal(reach(50, 820, 844), 50, 'low, and still whole');
  assert.equal(reach(644, 200, 844), 644, 'it ends at the edge');
});

test('slide: the arrows of Notes and Recipe Notes turn as long as the slide lasts', () => {
  const css = readFileSync(new URL('../src/last.css', import.meta.url), 'utf8');
  const part = css.slice(css.indexOf('.kt-cardnotes [aria-expanded] > .fas'));
  assert.deepEqual([part.match(/transform (\.\d+)s/)?.[1], part.match(/transition-duration: (\.\d+)s/)?.[1]].map((s) => Number(s) * 1000), [SLIDES.shut, SLIDES.open]);
});

test('slide: where may() says no, a tap opens in one step', () => {
  Object.assign(globalThis, { matchMedia: () => ({ matches: false }) }); // no wish for less movement
  const moves = (may?: () => boolean) => {
    let seen: string | undefined;
    const Probe = () => {
      const u = useUnfold(false, may);
      if (u.open) seen = u.moves;
      else u.turn(); // a tap while the server draws: React draws again with what the tap set
      return null;
    };
    renderToStaticMarkup(createElement(Probe));
    return seen;
  };
  assert.equal(moves(), 'open');
  assert.equal(moves(() => false), undefined);
});
