// Kill Team 2018: the lines of the kill team texts that said another rule than the books (WP-117, decision M137).
// texts.test.ts holds the list against the data by its places; this one looks through every text, so a copy at a new place is seen too.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import type { DataPack, Kt18Team } from '../src/core/types.ts';

const pack = JSON.parse(readFileSync(new URL('../../data/kt18-battlescribe.json', import.meta.url), 'utf8')) as DataPack;
const texts = (x: unknown): string[] => (typeof x === 'string' ? [x] : x && typeof x === 'object' ? Object.values(x).flatMap(texts) : []);
const all = texts(pack);
const count = (words: string) => all.reduce((n, t) => n + t.split(words).length - 1, 0);

/** What it said, what it says, and how often. */
const LINES: [string, string, number][] = [
  ['one or more of the profiles', 'choose one or both of the profiles. If you choose both', 13],
  ['(rather than shaken', '(other than shaken models)', 5], // 3 that were wrong, and Like Fighting a Shadow of Sly Marbo and Deathleaper (WP-118)
  ['wound rolls for 1', 'You can re-roll wound rolls of 1 in the Fight phase for attacks made by models', 2],
  ['enemy model with 18"', 'choose an enemy model within 18" of this model', 4],
  ['ADEPTUS MECHANICUM', 'or ADEPTUS MECHANICUS models within 6"', 4],
  ['this mode ', 'as long as this model is not shaken, roll an additional dice and use the lowest result', 2],
  ['This mode ', 'use a Tactic while this model is on the battlefield', 2],
  ['when attacking when', 'Roll a D3 when this model is selected to attack', 1],
  ['the model in the kill team that can be drawn', 'as long as the models in the kill team that can be drawn from a Legion', 1],
];

test('kt18 rule slips: every line says what the book says, and no copy has the old words', () => {
  const wrong = LINES.flatMap(([was, now, n]) => [
    ...(count(was) ? [`still "${was}" ${count(was)} times`] : []),
    ...(count(now) === n ? [] : [`"${now}" ${count(now)} times, not ${n}`]),
  ]);
  assert.deepEqual(wrong, []);
});

test('kt18 rule slips: each of the two versions of Stoic Hero says which book it is from', () => {
  const heroes = (pack.teams as Kt18Team[]).map((t) => t.equipment.filter((e) => e.name.startsWith('Stoic Hero')).map((e) => [e.name, e.cost, /from one flesh wound /.test(e.text)])).filter((x) => x.length);
  assert.equal(heroes.length, 15);
  for (const h of heroes) assert.deepEqual(h, [['Stoic Hero (Rogue Trader)', 5, true], ['Stoic Hero (Commanders)', 10, false]]);
});

test('kt18 rule slips: each of the two Shield generators of the T’au says whose it is', () => {
  const tau = (pack.teams as Kt18Team[]).find((t) => t.id === 'tau-empire')!;
  const all = tau.equipment.filter((e) => /^shield generator/i.test(e.name));
  assert.deepEqual(all.map((e) => [e.name, e.cost, /on a 5\+ the model does not lose that wound/.test(e.text), tau.operatives.filter((o) => JSON.stringify(o).includes(e.id)).map((o) => o.name)]), [
    ['Shield generator (Shield Drone)', 0, true, ['MV4 Shield Drone']],
    ['Shield generator (battlesuits)', 10, false, ['Commander in XV85 Enforcer Battlesuit', "XV8 Crisis Battlesuit Shas'ui", "XV8 Crisis Battlesuit Shas'vre"]],
  ]);
});
