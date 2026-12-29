// What the Rules pages draw is what the data says: every line of every rule, in its order, with every extra rule on. The words come
// from the drawn page (tests/fixtures/draw.ts), the wanted ones from the rules of the edition.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { all, draw, has, parse, words } from './fixtures/draw.ts';
import { load } from './fixtures/browser.ts';
import { parseMarkup } from '../src/core/markup.ts';
import type { Edition } from '../src/core/types.ts';
import { ruleset } from '../src/rulesets/index.ts';

// What the page needs of a browser to be drawn once
const kept = new Map<string, string>();
Object.assign(globalThis, {
  matchMedia: () => ({ matches: false }),
  history: { state: null },
  window: { KT21Pages: { isNew: () => true, onTrial: () => false, choose: () => undefined } },
  localStorage: { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v) },
});
const { RulesScreen } = await load<{ RulesScreen: unknown }>('ui/screens/Rules.tsx');
const { showAddOn } = await load<{ showAddOn: (edition: Edition, id: string, show: boolean) => void }>('store/settings.ts');

// A range shape as words() reads it off the page. Not its inches: a 2 before a circle would become 22
const SIGN: Record<string, string> = { triangle: '[TRI]', circle: '[CIRCLE]', square: '[SQUARE]', pentagon: '[PENT]' };
const wanted = (line: string) => parseMarkup(line).map((m) => (m.type === 'symbol' ? SIGN[m.name] ?? `no sign for ${m.name}` : m.text)).join('').replace(/\s+/g, ' ').trim();

// How many rules have a list of lines, lines without a list (in a table and beside a distance) and no lines at all, and how many lines
// are numbered steps. A rule added to the data changes them: a count that falls by itself means that this test passes over rules
const COUNTS = {
  kt18: { listed: 154, plain: 22, without: 5, steps: 17 },
  kt21: { listed: 107, plain: 48, without: 6, steps: 14 },
  kt24: { listed: 175, plain: 55, without: 2, steps: 39 },
};

for (const edition of ['kt18', 'kt21', 'kt24'] as const) {
  test(`rules drawn: ${edition}, every line of every rule stands on the page as in the data`, () => {
    const book = ruleset(edition).rules;
    for (const a of book.addOns) showAddOn(edition, a.id, true);
    const page = parse(draw(RulesScreen, { edition }));
    const found = { listed: 0, plain: 0, without: 0, steps: 0 };
    for (const item of book.sections.flatMap((s) => s.items)) {
      const spots = all(page, (e) => e.attrs.id === `rule-${item.key}`);
      assert.equal(spots.length, 1, `${item.key}: ${spots.length} places on the page`);
      const lists = all(spots[0], (e) => e.tag === 'ul' && has(e, 'rtext'));
      const text = (item.text ?? []).map(wanted);
      if (lists.length) {
        assert.equal(lists.length, 1, item.key);
        assert.deepEqual(all(lists[0], (e) => e.tag === 'li').map(words), text, item.key);
        found.listed++;
      } else {
        const box = all(spots[0], (e) => has(e, 'rdesc') || has(e, 'rdist-value'))[0];
        const lines = (box?.kids ?? []).filter((k) => typeof k !== 'string').filter((k) => k.tag === 'span');
        assert.deepEqual(lines.map(words), text, item.key);
        found[text.length ? 'plain' : 'without']++;
      }
      found.steps += all(spots[0], (e) => e.tag === 'li' && has(e, 'rnumbered')).length;
    }
    assert.deepEqual(found, COUNTS[edition]);
  });
}

test('rules drawn: no colour for .rname as a whole, which on the orange bar of an action would be orange on orange', () => {
  // The file is read by its name: when the style sheet is cut into several, this test has to read them all
  const css = readFileSync(new URL('../src/index.css', import.meta.url), 'utf8').replace(/\/\*[^]*?\*\//g, '');
  const rules = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map(([, selector, body]) => ({ selectors: selector.split(',').map((s) => s.trim()), body }));
  assert.ok(rules.some((r) => r.selectors.includes('.rname .rterm')), 'the rules of the Rules pages were found');
  const wrong = rules.filter((r) => r.selectors.includes('.rname') && /(?:^|[;\s])color\s*:/.test(r.body));
  assert.deepEqual(wrong.map((r) => r.selectors.join(', ')), []);
});
