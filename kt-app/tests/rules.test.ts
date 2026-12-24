import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { parseMarkup, plainText } from '../src/core/markup.ts';
import { EDITIONS } from '../src/core/types.ts';
import { findRule, matches, ruleLines, sectionLines, titled } from '../src/rulesets/book.ts';
import { ruleset } from '../src/rulesets/index.ts';
import type { RuleBook, RuleItem, RuleSection } from '../src/rulesets/types.ts';
import { PAGES } from '../src/store/route.ts';

const allLines = (b: RuleBook) => [b.source, ...b.sections.flatMap((s) => [s.title, ...sectionLines(s), ...s.items.flatMap(ruleLines)])];
const NONE: ReadonlySet<string> = new Set();

test('markup: bold, links with and without a key, pages', () => {
  assert.deepEqual(parseMarkup('A **bold** [Fall Back] or [move|action-dash], [odds|page:dice]'), [
    { type: 'text', text: 'A ' }, { type: 'bold', text: 'bold' }, { type: 'text', text: ' ' },
    { type: 'rule', text: 'Fall Back', key: 'fall-back' }, { type: 'text', text: ' or ' }, { type: 'rule', text: 'move', key: 'action-dash' },
    { type: 'text', text: ', ' }, { type: 'page', text: 'odds', page: 'dice' },
  ]);
  assert.equal(plainText('**A** [b|c] d'), 'A b d');
});

test('markup: a named symbol, searched by its words', () => {
  assert.deepEqual(parseMarkup('Move {triangle|1"}, then 2{pentagon|6"} or [a|b].'), [
    { type: 'text', text: 'Move ' }, { type: 'symbol', text: '1"', name: 'triangle' }, { type: 'text', text: ', then 2' },
    { type: 'symbol', text: '6"', name: 'pentagon' }, { type: 'text', text: ' or ' }, { type: 'rule', text: 'a', key: 'b' }, { type: 'text', text: '.' },
  ]);
  assert.equal(plainText('Within {triangle|1"} of it'), 'Within 1" of it');
});

test('markup: a page link to a spot on the page', () => {
  assert.deepEqual(parseMarkup('[a map|page:maps/random] [ruins|page:maps/search=Old Ruins] [maps|page:maps]'), [
    { type: 'page', text: 'a map', page: 'maps', spot: 'random' }, { type: 'text', text: ' ' },
    { type: 'page', text: 'ruins', page: 'maps', spot: 'search=Old Ruins' }, { type: 'text', text: ' ' },
    { type: 'page', text: 'maps', page: 'maps' }, // no spot at all, not an empty one
  ]);
});

test('search: a section by its title, or the start of its words', () => {
  const section = { title: 'Wounds & Crit Ops' } as RuleSection;
  assert.ok(titled(section, ['crit', 'op']));
  assert.ok(!titled(section, ['rit']), 'not inside a word');
  assert.ok(!titled(section, ['crit', 'tac']));
  assert.ok(!titled(section, []));
});

test('search: every word, in the name, the text, tables and the add-on part that is shown', () => {
  const rule: RuleItem = {
    key: 'k', name: 'Fall Back', cost: '2AP', text: ['Move away from [enemies|x].'], grid: { head: ['Roll'], rows: [['Lucky']] }, extra: { addOn: 'cq', text: ['Through a hatchway.'] },
  };
  assert.ok(matches(rule, ['back', 'enemies'], NONE));
  assert.ok(matches(rule, ['lucky'], NONE));
  assert.ok(!matches(rule, ['back', 'charge'], NONE));
  assert.ok(!matches(rule, ['hatchway'], NONE));
  assert.ok(matches(rule, ['hatchway'], new Set(['cq'])));
});

for (const e of EDITIONS) {
  const { sections, addOns } = ruleset(e).rules;

  test(`${e} rules: every key once, and every link leads somewhere`, () => {
    const keys = sections.flatMap((s) => [s.id, ...s.items.map((i) => i.key)]);
    assert.deepEqual(keys.filter((k, i) => keys.indexOf(k) !== i), []);
    assert.deepEqual(keys.filter((k) => !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(k)), []);
    for (const line of allLines(ruleset(e).rules)) {
      for (const m of parseMarkup(line)) {
        if (m.type === 'rule') assert.ok(findRule(ruleset(e).rules, m.key), `no rule "${m.key}" for: ${line}`);
        if (m.type === 'page') assert.ok((PAGES as readonly string[]).includes(m.page), `no page "${m.page}" for: ${line}`);
      }
      assert.doesNotMatch(plainText(line), /[[\]{}|]|\*\*/, `markup left over in: ${line}`);
    }
  });

  test(`${e} rules: complete, with known add-ons and existing pictures and icons`, () => {
    const fontAwesome = readFileSync(new URL('../../vendor/fontawesome/css/all.min.css', import.meta.url), 'utf8');
    const known = new Set(addOns.map((a) => a.id));
    for (const s of sections) {
      assert.ok(s.title && s.hint && s.items.length, s.id);
      assert.ok(fontAwesome.includes(`.fa-${s.icon}:before`), `${s.id}: no icon ${s.icon}`);
      if (s.addOn) assert.ok(known.has(s.addOn), s.id);
      for (const g of [s.grid, ...s.items.map((i) => i.grid)]) for (const r of g?.rows ?? []) assert.equal(r.length, g?.head.length, `${s.id}: ${r.join(' / ')}`);
      for (const i of s.items) {
        assert.ok(i.name && (i.text?.length || i.grid || s.kind === 'steps'), i.key);
        for (const a of [i.addOn, i.extra?.addOn]) if (a) assert.ok(known.has(a), i.key);
        for (const f of i.img ?? []) assert.ok(existsSync(new URL(`../../img/tokens/${f}.webp`, import.meta.url)), `${i.key}: ${f}`);
      }
    }
  });

  test(`${e} rules: every answer of a check leads to a question or a result`, () => {
    for (const { id, check } of sections) {
      if (!check) continue;
      const seen = new Set<string>();
      const walk = (k: string) => {
        if (seen.has(k)) return;
        seen.add(k);
        const n = check.nodes[k];
        assert.ok(n, `${id}: ${k}`);
        if ('q' in n) n.answers.forEach((a) => walk(a.next));
      };
      walk(check.start);
      assert.deepEqual(Object.keys(check.nodes).filter((k) => !seen.has(k)), [], id);
    }
  });
}

test('rules: no edition uses the terms of another', () => {
  const terms: Record<(typeof EDITIONS)[number], RegExp> = {
    kt18: /\b(APL|GA|DF|TacOps?|Tac Ops?|Crit Ops?|ploys?|turning points?|counteract\w*|equipment points|incapacitated|control range)\b/i,
    kt21: /\b(counteract\w*|Crit Ops?|control range|battle rounds?|flesh wounds?|injury rolls?|out of action|nerve tests?)\b/i,
    kt24: /\b(GA|DF|EP|equipment points|fire teams?|battle rounds?|flesh wounds?|injury rolls?|out of action|nerve tests?|command roster|pentagon|triangle)\b/i,
  };
  /** Shown too, but without markup. */
  const labels = (b: RuleBook) => [
    ...b.addOns.flatMap((x) => [x.label, x.badge ?? '', x.hint]),
    ...b.sections.flatMap((s) => [s.hint, s.draw ?? '', s.check?.tally ?? '', ...s.items.map((i) => i.cost ?? ''), ...Object.values(s.check?.nodes ?? {}).flatMap((n) => ('q' in n ? n.answers.map((x) => x.label) : [n.title]))]),
  ];
  for (const e of EDITIONS) {
    const mixed = [...allLines(ruleset(e).rules).map(plainText), ...labels(ruleset(e).rules)].filter((l) => terms[e].test(l));
    assert.deepEqual(mixed, [], e);
  }
});
