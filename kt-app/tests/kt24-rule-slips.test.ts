// Kill Team 2024: the lines of the kill team texts that said another rule than the publisher's cards (WP-117, decision M137).
// texts.test.ts holds the list against the data by its places; this one looks through every text, so a copy at a new place is seen too.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { kt24 } from '../src/rulesets/kt24/index.ts';
import { typeLimit } from '../src/rulesets/kt24/composition.ts';
import type { DataPack, Kt24Team, Roster } from '../src/core/types.ts';

const pack = JSON.parse(readFileSync(new URL('../../data/kt24-ktdash.json', import.meta.url), 'utf8')) as DataPack;
const texts = (x: unknown): string[] => (typeof x === 'string' ? [x] : x && typeof x === 'object' ? Object.values(x).flatMap(texts) : []);
const all = texts(pack);
const count = (words: string) => all.reduce((n, t) => n + t.split(words).length - 1, 0);

/** What it said, what it says, and how often. */
const LINES: [string, string, number][] = [
  ['5, 5, 4, 2, 1 and', '6, 5, 5, 2, 1 and', 1],
  ['you would inflict 4D3', 'you would inflict 3D3', 1],
  ['your five selections could', 'your six selections could', 1],
  ['Trip Alarm (1), Booby', 'Trip Alarm (2), Booby', 1],
  ['Proton', 'Photon Grenade Launcher', 3],
  ['Macrocannon · 5 · 4 ·', 'Macrocannon · 5 · 4+ ·', 5],
  ['from the killzone.\n\nAccurate 1:', 'remove your Claim marker from the killzone.', 1],
  ['Fists Other than', 'Fists\n\nOther than Warrior', 1],
  ['Critical Dmg or 4', 'Engage order, Critical Dmg of 4 or more also inflicts 1 less', 1],
  ['Note that Sever does', 'Note that Severe does', 1],
  ['Drill Rokkit rule', 'the Drill Rokkits rule', 1],
  ['visible 2 and', 'inflict d3+2 damage on each operative visible to and within 2"', 1],
  ['Sanctifier Cult Assassin', 'Sanctifier Death Cult Assassin', 1],
  ['Paths to Damnation', 'see Path to Damnation', 1],
  ['move with this operative\'s control', 'end that move within this operative\'s control range. Subtract', 4],
  ['operative if performing', 'a friendly RATLING operative is performing', 1],
  ['any critical hits', 'any critical successes, you can retain 1 normal success as a critical success instead', 12],
  ['can only parry', 'can only block with critical successes', 1],
  ['Inflict critical hits', 'Your successes of _ are critical successes', 1],
  ['Overwatch action', 'but not within control range of friendly operatives, as secondary targets', 1],
  ['other ops', 'Secondary targets are other operatives visible to', 1],
  ['shooting an enemy within 6"', 'shooting an operative within 6" of it', 3],
  ['of this operative. If this operative has not used', 'of this operative (roll separately for each). If this operative has not used', 1],
  ['Any rules that take effect as a result', 'but Punishing and Rending don’t.', 27],
];

test('kt24 rule slips: every line says what the card says, and no copy has the old words', () => {
  const wrong = LINES.flatMap(([was, now, n]) => [
    ...(count(was) ? [`still "${was}" ${count(was)} times`] : []),
    ...(count(now) === n ? [] : [`"${now}" ${count(now)} times, not ${n}`]),
  ]);
  assert.deepEqual(wrong, []);
});

test('kt24 rule slips: the Sanctus Talon\'s token is about fighting, the Sanctus Sniper\'s about shooting', () => {
  const text = (op: string) => (pack.teams.find((t) => t.id === 'TYR-WB') as Kt24Team).operatives.find((o) => o.id === `TYR-WB-${op}`)!.abilities.find((a) => a.id === `TYR-WB-${op}-FSS`)!.text;
  assert.match(text('TAL'), /Whenever this operative is fighting or retaliating against an enemy operative/);
  assert.doesNotMatch(text('TAL'), /shooting/);
  assert.match(text('SNP'), /Whenever this operative is shooting an enemy operative/);
});

test('kt24 rule slips: a team list that limits "these operatives" marks which they are', () => {
  const wrong: string[] = [];
  for (const t of pack.teams as Kt24Team[]) {
    const lines = (t.composition ?? '').split('\n').map((l) => l.trim());
    for (const l of lines.filter((x) => /these operatives (count as|combined)/i.test(x))) {
      const mark = /^(\*|\(\w\))/.exec(l)?.[1];
      if (!mark || !lines.some((x) => x.startsWith('•') && (x.includes(mark) || x.includes(`(1,2)`)))) wrong.push(`${t.id}: ${l}`);
    }
  }
  assert.deepEqual(wrong, []);
  const marked = (id: string) => (pack.teams.find((t) => t.id === id) as Kt24Team).composition!.split('\n').filter((l) => /•.*\*/.test(l)).map((l) => l.replace(/[•*\u2003]/g, '').trim());
  assert.deepEqual(marked('IMP-INB'), ['C.A.T. UNIT', 'GHEISTSKULL']);
  assert.deepEqual(marked('IMP-INQ').filter((l) => /bayonet|SNIPER|C\.A\.T|GHEIST/.test(l)), ['GUNNER with flamer and bayonet', 'GUNNER with grenade launcher and bayonet', 'GUNNER with meltagun and bayonet', 'GUNNER with plasma gun and bayonet', 'SNIPER', 'C.A.T. UNIT', 'GHEISTSKULL']);
});

test('kt24 rule slips: the Nemesis Claw takes each operative once, but for the Warrior', () => {
  const t = pack.teams.find((x) => x.id === 'CHAOS-NC') as Kt24Team;
  assert.deepEqual(t.operatives.map((o) => [o.id.slice(9), typeLimit(o, t)]), [['VIS', 1], ['FRM', 1], ['GNR', 1], ['HGNR', 1], ['SCR', 1], ['SKT', 1], ['VEN', 1], ['WAR', undefined]]);
});

test('kt24 rule slips: a saved Nemesis Claw roster with two Gunners opens as it was and gets a warning, no more', () => {
  const team = pack.teams.find((t) => t.id === 'CHAOS-NC') as Kt24Team;
  const roster = { edition: 'kt24', operatives: ['a', 'b'].map((uid) => ({ uid, typeId: 'CHAOS-NC-GNR', weaponIds: [], equipmentIds: [] })), equipmentIds: [], settings: {} } as unknown as Roster;
  const stored = JSON.stringify(roster);
  const gunner = team.operatives.find((o) => o.id === 'CHAOS-NC-GNR')!;
  assert.deepEqual(kt24.validate(roster, team).filter((i) => i.code === 'max'), [{ level: 'warn', code: 'max', message: `${gunner.name}: 2 taken, max 1.` }]);
  assert.equal(JSON.stringify(roster), stored);
});
