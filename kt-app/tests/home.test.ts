// Home as it is drawn: a short head, and "Your First Game" straight under My Rosters. How it looks is shown in a browser only (WP-85).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { all, draw, has, parse, words } from './fixtures/draw.ts';
import { load } from './fixtures/browser.ts';
import { ruleset } from '../src/rulesets/index.ts';

const { HomeScreen } = await load<{ HomeScreen: unknown }>('ui/screens/Home.tsx');

// Kill Team 2021's home on the published site is still the old index.html
for (const edition of ['kt18', 'kt24'] as const) {
  test(`${edition}: Home has no large name, ten bars, and the second leads to the chapter Your First Game`, () => {
    const page = parse(draw(HomeScreen, { edition }));
    assert.equal(all(page, (e) => e.tag === 'h1').length, 0);
    const bars = (el: typeof page) => all(el, (e) => e.tag === 'h3' && has(e, 'orange'));
    const names = bars(page).map(words);
    assert.equal(names.length, 10);
    assert.deepEqual(names.slice(0, 3), ['My Rosters', 'Your First Game', 'Dashboard']);
    const [link] = all(bars(page)[1], (e) => e.tag === 'a');
    assert.equal(link.attrs.href, `#${edition}/rules/first-game`);
    const [grid, ...more] = all(page, (e) => has(e, 'kt-tiles'));
    assert.equal(more.length, 0);
    assert.deepEqual(bars(grid).map(words), names.slice(2), 'in the grid it would stand alone in the last row');
    assert.ok(ruleset(edition).rules.sections.some((s) => s.id === link.attrs.href.split('/')[2]), 'the Rules page has that chapter');
  });
}
