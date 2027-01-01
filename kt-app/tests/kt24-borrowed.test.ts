// WP-145, Kill Team 2024: the operatives Inquisitorial Agents borrow from four other kill teams carry their own teams' cards, with the old
// faction keyword replaced (Inquisitorial Agents, faction rule Inquisitorial Requisition). The data holds each of them twice, and
// corrections had reached only one of the two copies: the first test holds every borrowed card beside its original.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ignoredForKillOp } from '../src/rulesets/kt24/index.ts';
import type { DataPack, Kt24Operative, Kt24Team, RuleText } from '../src/core/types.ts';

const pack = JSON.parse(readFileSync(new URL('../../data/kt24-ktdash.json', import.meta.url), 'utf8')) as DataPack;
const team = (id: string) => pack.teams.find((t) => t.id === id) as Kt24Team;
const op = (id: string) => pack.teams.flatMap((t) => t.operatives as Kt24Operative[]).find((o) => o.id === id)!;
const AGENT = 'INQUISITORIAL AGENT';

/** Group in the ids, the kill team it comes from, its keyword, its faction rules that are not permitted, how many operatives. */
const GROUPS: [string, string, string, string[], number][] = [
  ['DKK24', 'IMP-DKK', 'DEATH KORPS', ['Guardsmen Orders'], 10],
  ['AES24', 'IMP-AES', 'EXACTION SQUAD', ['Marked for Justice'], 11],
  ['INB24', 'IMP-INB', 'IMPERIAL NAVY BREACHER', ['Breach and Clear'], 10],
  ['KAS24', 'IMP-KAS', 'KASRKIN', ['Rapid Fire', 'Skill at Arms'], 7],
];
/** Rules of one card that speak only of what the borrowed operative cannot use: an order nobody issues, a ploy of the old team. */
const LEFT_OFF: Record<string, string> = { 'IMP-DKK-CON': 'Second in Command', 'IMP-DKK-VOX': 'Relay Orders', 'IMP-DKK-VET': 'Veteran Guardsman', 'IMP-KAS-RT': 'Reconnoitre Killzone' };
/** Differences without a rule in them. The card of the Zealot's own team explains Severe behind its rule. */
const REMINDER = { 'IMP-DKK-ZLT': '\n\nSevere: If you do not retain' } as Record<string, string>;
/** Repress is a permitted faction rule: our own Subductor lists it under Faction Rules, the borrowed one under Abilities. */
const LISTED_ELSEWHERE = ['IMP-AES-SUB Repress*'];

const plain = (s: string) => s.replace(/\s+/g, ' ').trim();
const rule = (r: RuleText) => ({ name: r.name, kind: r.kind, ap: r.ap, text: plain(r.text) });
const arms = (o: Kt24Operative) => o.weapons.map((w) => ({ name: w.name, type: w.type, isDefault: w.isDefault, profiles: w.profiles }));

/** The card an operative brings to Inquisitorial Agents: permitted faction rules keep the old keyword, everything else has the new one. */
function asBorrowed(own: Kt24Operative, word: string, barred: string[]) {
  const swap = (s: string) => s.replaceAll(word, AGENT);
  return {
    stats: own.stats, baseSize: own.baseSize, keywords: own.keywords.map(swap), weapons: arms(own),
    rules: own.abilities.filter((a) => !barred.includes(a.name) && LEFT_OFF[own.id] !== a.name).map((a) => {
      const text = REMINDER[own.id] ? a.text.split(REMINDER[own.id])[0] : a.text;
      const kind = LISTED_ELSEWHERE.includes(`${own.id} ${a.name}`) ? 'ability' as const : a.kind;
      return rule({ ...a, kind, text: a.kind === 'rule' ? text : swap(text) });
    }),
  };
}

test('kt24 borrowed: each of the 38 operatives has the card of its own kill team, but for the named differences', () => {
  const wrong: string[] = [];
  for (const [group, from, word, barred, count] of GROUPS) {
    const borrowed = team('IMP-INQ').operatives.filter((o) => o.id.startsWith(`IMP-INQ-${group}-`));
    assert.equal(borrowed.length, count, group);
    for (const o of borrowed) {
      const own = op(o.id.replace(`IMP-INQ-${group}`, from));
      assert.ok(own, `${o.id}: no such operative in ${from}`);
      const [is, should] = [{ stats: o.stats, baseSize: o.baseSize, keywords: o.keywords, weapons: arms(o), rules: o.abilities.map(rule) }, asBorrowed(own, word, barred)];
      for (const [part, a, b] of [
        ['stats', is.stats, should.stats], ['base', is.baseSize, should.baseSize], ['keywords', is.keywords, should.keywords], ['weapons', is.weapons, should.weapons],
        ...[...new Set([...is.rules, ...should.rules].map((r) => r.name))].map((n) => [n, is.rules.filter((r) => r.name === n), should.rules.filter((r) => r.name === n)] as const),
      ] as const) if (JSON.stringify(a) !== JSON.stringify(b)) wrong.push(`${o.id} (${o.name}), ${part}: not as on ${own.id}. Look at the page, then correct both copies`);
    }
  }
  assert.deepEqual(wrong, []);
});

test('kt24 borrowed: the old faction keyword stands only in the permitted faction rules', () => {
  const names: Record<string, number> = {};
  for (const [group, , word] of GROUPS) {
    for (const o of team('IMP-INQ').operatives.filter((x) => x.id.startsWith(`IMP-INQ-${group}-`))) {
      assert.ok(o.keywords.includes(AGENT) && !o.keywords.includes(word), `${o.name}: ${o.keywords.join(', ')}`);
      for (const a of o.abilities) if (a.text.includes(word)) names[a.name] = (names[a.name] ?? 0) + 1;
    }
  }
  assert.deepEqual(names, { 'Ruthless Efficiency': 11, 'Void Armour': 10 });
});

test('kt24 borrowed: every copy of the Stun Grenade action is as the universal one', () => {
  const action = (s: string) => plain(s.slice(s.indexOf('• Select one enemy operative visible to and within 6"')));
  const universal = action(pack.universalEquipment!.find((e) => e.id === 'UNIVERSAL-UE-UG-STN')!.text!);
  assert.match(universal, /on a 3\+, or a 2\+ if it’s a valid target/);
  const copies = pack.teams.flatMap((t) => (t.operatives as Kt24Operative[]).flatMap((o) => o.abilities.filter((a) => a.name === 'Stun Grenade').map((a) => [o.id, action(a.text)])));
  assert.deepEqual(Object.fromEntries(copies), Object.fromEntries(['CHAOS-FELL-TOX', 'IMP-INB-GRN', 'IMP-INQ-INB24-GRN', 'IMP-TEMPAQ-GRN', 'TAU-XV26-LIB', 'VOT-HKS-GRN'].map((id) => [id, universal])));
});

test('kt24 borrowed: the C.A.T. Unit and the Gheistskull still count for nothing in the kill op', () => {
  assert.deepEqual(team('IMP-INQ').operatives.filter((o) => ignoredForKillOp(o) && o.id.includes('INB24')).map((o) => o.name), ['Navis C.A.T. Unit', 'Navis Gheistskull']);
});
