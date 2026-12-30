// A Kill Team 2018 roster with one damaged model opens with that model's own card, as a 2024 one does (WP-136). What is asked outside the
// guard around each card must not throw; what the card itself asks must.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ruleset } from '../src/rulesets/index.ts';
import { kt18, kt18ModelCost, kt18Points } from '../src/rulesets/kt18/index.ts';
import { notReady, readyToPlay } from '../src/rulesets/loadout.ts';
import type { DataPack, Kt18Team, Kt24Team, Roster } from '../src/core/types.ts';

const read = <T>(name: string, id: string): T => (JSON.parse(readFileSync(new URL(`../../data/${name}.json`, import.meta.url), 'utf8')) as DataPack).teams.find((t) => t.id === id) as T;
const team = read<Kt18Team>('kt18-battlescribe', 'astra-militarum');
const full = { edition: 'kt18', settings: { pointsLimit: 100 }, operatives: [], equipmentIds: [] } as unknown as Roster;
full.operatives = kt18.fillTeam(full, team);
/** The roster with one model damaged. */
const hurt = (n: number, damage: object): Roster => ({ ...full, operatives: full.operatives.map((o, i) => (i === n ? { ...o, ...damage } : o)) });
const DAMAGE = { 'no weapon list': { weaponIds: undefined }, 'no equipment list': { equipmentIds: undefined }, 'null for a list': { weaponIds: null }, 'words for a list': { equipmentIds: 'Level 1' } };

test('KT18: with a damaged model the points, the lines and "Fill the Rest" still come, and leave only its points out', () => {
  const whole = kt18Points(full, team);
  assert.ok(whole > 90 && whole <= 100);
  for (const [what, damage] of Object.entries(DAMAGE)) {
    const roster = hurt(5, damage);
    const kept = structuredClone(roster);
    const own = kt18ModelCost(team, full.operatives[5]);
    assert.ok(own > 0);
    assert.deepEqual(kt18.costs(roster, team).map((c) => [c.key, c.value]), [['points', whole - own], ['models', full.operatives.length], ['specialists', 4]], what);
    assert.deepEqual(kt18.validate(roster, team).map((i) => i.message), kt18.validate(full, team).map((i) => i.message), what);
    assert.ok(Array.isArray(kt18.fillTeam(roster, team)), what);
    assert.deepEqual(roster, kept, `${what}: nothing stored changes`);
    // Its card asks for its points and has to fail there: that is what puts "This model can't be shown" in its place
    assert.throws(() => kt18ModelCost(team, roster.operatives[5]), what);
    // Deleted from that card
    assert.equal(kt18Points({ operatives: roster.operatives.filter((o) => o.uid !== roster.operatives[5].uid) }, team), whole - own, what);
  }
});

test('KT18: a damaged roster still can\'t be checked before a game, and is not called complete', () => {
  assert.deepEqual([notReady(full, team), readyToPlay(full, team)], [[], true]);
  for (const [what, damage] of Object.entries(DAMAGE)) {
    assert.throws(() => notReady(hurt(5, damage), team), what);
    assert.equal(readyToPlay(hurt(5, damage), team), false, what);
  }
});

test('KT24: a damaged roster is read as before', () => {
  const kasrkin = read<Kt24Team>('kt24-ktdash', 'IMP-KAS');
  const roster = { edition: 'kt24', settings: {}, operatives: [], equipmentIds: [] } as unknown as Roster;
  roster.operatives = ruleset('kt24').fillTeam(roster, kasrkin);
  const without = (key: string) => ({ ...roster, operatives: roster.operatives.map((o, i) => (i === 3 ? { ...o, [key]: undefined } : o)) });
  assert.throws(() => notReady(without('weaponIds'), kasrkin));
  assert.deepEqual(notReady(without('equipmentIds'), kasrkin), []);
});
