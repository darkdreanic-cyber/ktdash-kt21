// The Dice Calculator's graph and its table "Exact odds" say what the calculation says, for every amount of damage (WP-87 part a). The expected
// list is worked out here from what resolveShooting gives, so that a fault in the function that makes the app's list is seen too.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { all, draw, has, parse, words, type El } from './fixtures/draw.ts';
import { load } from './fixtures/browser.ts';
import { resolveShooting } from '../src/core/dice.ts';
import { kt21ShotSpecs } from '../src/rulesets/kt21/weapons.ts';
import { kt24ShotSpecs } from '../src/rulesets/kt24/weapons.ts';

// The calculator asks the database for the kill teams: it has none
Object.assign(globalThis, { matchMedia: () => ({ matches: false, addEventListener() {} }), window: { addEventListener() {} } });
registerHooks({
  resolve: (name, context, next) => (name === 'dexie-react-hooks'
    ? { url: 'data:text/javascript,export const useLiveQuery = () => undefined', shortCircuit: true } : next(name, context)),
});
interface Odds { label: number | string; chance: number; out: boolean }
const { Bars, Calculator, OddsTable, oddsOf } = await load<{
  Bars: unknown; Calculator: unknown; OddsTable: unknown; oddsOf: (dist: Map<number, number>, wounds: number) => { odds: Odds[]; left: boolean };
}>('ui/components/Calculator.tsx');

const LEFT = 'Chances below about 0.1% are left out.';
const spoken = ', incapacitates the target';
const kt24 = (atk: number, hit: number, dmg: number, crit: number, wr: string[], save: number, more: object = {}) => {
  const { att, def } = kt24ShotSpecs({ profile: { atk, hit, dmg, crit, wr }, target: { save }, ...more });
  return resolveShooting(att, def).dist;
};
const kt21 = (A: number, hit: number, D: number, DC: number, SR: string[], DF: number, SV: number, more: object = {}) => {
  const { att, def } = kt21ShotSpecs({ profile: { A, hit, D, DC, SR }, target: { DF, SV }, ...more });
  return resolveShooting(att, def).dist;
};
/** An attack, the target's Wounds, and what the package worked out for it: how many lines, the first and the last, how many incapacitate, is one left out. */
const ATTACKS: [string, Map<number, number>, number, [number, string, string, number, boolean]][] = [
  ['2024, as the page opens', kt24(4, 3, 3, 4, ['Piercing 1'], 3), 12, [13, '0 damage 18.8%', '15 damage 0.1%', 4, true]],
  ['2024, Lethal 5+ and Rending against cover', kt24(5, 4, 4, 5, ['Lethal 5+', 'Rending'], 4, { inCover: true }), 8, [11, '0 damage 23.1%', '25 damage 0.4%', 8, true]],
  ['2024, obscured', kt24(4, 3, 4, 6, ['Piercing 1'], 5, { obscured: true }), 7, [4, '0 damage 32.0%', '12 damage 8.8%', 2, false]],
  ['2021, as the page opens', kt21(4, 3, 3, 4, ['AP1'], 3, 3), 12, [13, '0 damage 18.8%', '15 damage 0.1%', 4, true]],
  ['2021, MW2', kt21(4, 2, 3, 3, ['MW2'], 3, 3), 8, [16, '0 damage 12.6%', '16 damage 0.3%', 9, true]],
  ['2021, Lethal 5+ against cover', kt21(5, 4, 4, 5, ['Lethal 5+'], 4, 5, { inCover: true }), 10, [13, '0 damage 30.9%', '25 damage 0.1%', 8, true]],
];

/** Every bar and every line of what is drawn, as "12 damage 1.3%", those that incapacitate with a mark. */
const barsOf = (el: El) => all(el, (x) => 'title' in x.attrs && all(x, (y) => has(y, 'kt-bar')).length === 1)
  .map((x) => `${x.attrs.title.replace(':', '')}${all(x, (y) => has(y, 'kt-kill')).length ? ' out' : ''}`);
const linesOf = (el: El) => all(el, (x) => has(x, 'kt-odds')).flatMap((x) => all(x, (y) => y.tag === 'tr')).map((tr) => {
  const [amount, chance, ...rest] = tr.kids.map(words);
  assert.equal(rest.length, 0);
  const out = has(tr, 'kt-out');
  assert.equal(amount.endsWith(spoken), out, 'a screen reader hears what the red says');
  assert.equal(all(tr, (y) => has(y, 'fa-skull')).length, out ? 1 : 0, 'the skull stands beside the red');
  return `${amount.replace(spoken, '')} ${chance}${out ? ' out' : ''}`;
});
const parts = (odds: Odds[], left?: boolean) => [parse(draw(Bars, { odds, line: odds.findIndex((o) => o.out) })), parse(draw(OddsTable, { odds, left, heading: 'Exact odds', out: spoken }))] as const;

test('exact odds: the bars and the lines are what the calculation gives, for six attacks', () => {
  for (const [name, dist, wounds, [count, first, last, outs, leftOut]] of ATTACKS) {
    const expected = [...dist].filter(([, p]) => p > 0.001).sort(([a], [b]) => a - b)
      .map(([damage, p]) => `${damage} damage ${(p * 100).toFixed(1)}%${damage >= wounds ? ' out' : ''}`);
    assert.deepEqual([expected.length, expected[0], expected.at(-1)!.replace(' out', ''), expected.filter((x) => x.endsWith('out')).length], [count, first, last, outs], name);
    const { odds, left } = oddsOf(dist, wounds);
    const [graph, table] = parts(odds, left);
    assert.deepEqual(barsOf(graph), expected, `${name}: the graph`);
    assert.deepEqual(linesOf(table), expected, `${name}: the table`);
    assert.equal(left, leftOut, `${name}: was an amount left out?`);
    assert.equal(words(table).includes(LEFT), leftOut, `${name}: the grey line`);
    // The line in the graph and the stronger line in the table stand before the first one that incapacitates
    const columns = all(graph, (x) => 'title' in x.attrs);
    assert.deepEqual(columns.flatMap((x, n) => (all(x, (y) => has(y, 'fa-skull')).length ? [n] : [])), [count - outs], name);
    assert.deepEqual(all(table, (x) => x.tag === 'tr').flatMap((x, n) => (has(x, 'kt-first-out') ? [n] : [])), [count - outs], name);
    assert.deepEqual(all(table, (x) => x.tag === 'table').map((x) => [x.attrs['aria-label'], all(x, (y) => y.tag === 'tr').length]),
      [['Exact odds, first half', Math.ceil(count / 2)], ['Exact odds, second half', Math.floor(count / 2)]], name);
  }
});

test('exact odds: the page as it opens shows the results, the bars and the table together', () => {
  for (const edition of ['kt21', 'kt24', 'kt18'] as const) {
    const page = parse(draw(Calculator, { edition }));
    const results = all(all(page, (x) => has(x, 'kt-results'))[0], (x) => x.tag === 'td').map(words);
    const bars = barsOf(page), lines = linesOf(page);
    if (edition === 'kt18') {
      assert.equal(results.length, 5);
      assert.deepEqual([bars, lines, words(page).includes('Exact odds')], [[], [], false], edition);
      continue;
    }
    assert.deepEqual(results, ['4.84', '2.8', '81.2'], edition);
    assert.deepEqual([bars.length, lines.length], [13, 13], edition);
    assert.deepEqual(lines, bars, edition);
    assert.equal(lines.filter((x) => x.endsWith(' out')).length, 4, edition);
    assert.ok(words(page).includes(LEFT), edition);
    const graph = all(page, (x) => has(x, 'kt-graph'));
    assert.deepEqual(graph.map((x) => x.attrs['aria-hidden']), ['true'], 'the table says it to a screen reader');
  }
});

test('exact odds: "left out" only where an amount with a chance was, and a small chance is never called 0.0%', () => {
  const none = oddsOf(kt24(4, 3, 0, 0, [], 3), 12);
  assert.deepEqual(none, { odds: [{ label: 0, chance: none.odds[0].chance, out: false }], left: false });
  const [graph, table] = parts(none.odds, none.left);
  assert.ok(!words(table).includes(LEFT));
  assert.deepEqual([barsOf(graph), linesOf(table)], [['0 damage 100.0%'], ['0 damage 100.0%']]);
  assert.deepEqual(all(table, (x) => x.tag === 'table').map((x) => x.attrs['aria-label']), ['Exact odds'], 'one amount, one table');
  assert.equal(all(graph, (x) => has(x, 'fa-skull')).length, 0);
  // An amount that cannot happen is not one that was left out
  const never = kt24(1, 6, 3, 4, ['Balanced'], 3);
  assert.ok([...never.values()].includes(0));
  assert.equal(oddsOf(never, 12).left, false);
  // Both draw all they are given, words as they are (WP-89)
  const own = [{ label: 'No wound', chance: 0.9996, out: false }, { label: 'Out of action', chance: 0.0004, out: true }];
  const [g, t] = parts(own);
  assert.deepEqual(barsOf(g), ['No wound 100.0%', 'Out of action under 0.1% out']);
  assert.deepEqual(linesOf(t), barsOf(g));
});

test('exact odds: under many bars only as many amounts as have room, and always the first that incapacitates', () => {
  const written = (n: number, wounds: number) => {
    const graph = parse(draw(Bars, { odds: Array.from({ length: n }, (_, label) => ({ label, chance: 1 / n, out: label >= wounds })) }));
    return all(graph, (x) => has(x, 'kt-amount')).flatMap((x) => (words(x) ? [Number(words(x))] : []));
  };
  assert.deepEqual(written(13, 12), [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
  assert.deepEqual(written(22, 99), [0, 2, 4, 6, 8, 10, 12, 14, 16, 18, 20]);
  assert.deepEqual(written(33, 10), [0, 3, 6, 10, 15, 18, 21, 24, 27, 30]); // not 9 and 12: too near to 10
});
