// WP-157, Kill Team 2024: what the whole-book check found and the editor confirmed: grenades and grenade actions a card gives, two lines of
// weapon rules, one Wounds, and the conditions of five rules. And what rosters and games saved before it make of the new data.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import './fixtures/draw.ts';
import { load } from './fixtures/browser.ts';
import { readKt24Models, withRightKt24Models } from '../scripts/import/kt24-models.ts';
import { migrateRoster } from '../src/core/migrations.ts';
import { kt24 } from '../src/rulesets/kt24/index.ts';
import { kt24ShotSpecs } from '../src/rulesets/kt24/weapons.ts';
import type { DataPack, EquipmentItem, Kt24Operative, Kt24Team, Kt24WeaponProfile, Roster, Weapon } from '../src/core/types.ts';

const { weaponLines } = await load<{ weaponLines: (e: 'kt24', u: object) => { label: string; group: string; profile: Kt24WeaponProfile }[] }>('ui/components/UnitPicker.tsx');
const pack = JSON.parse(readFileSync(new URL('../../data/kt24-ktdash.json', import.meta.url), 'utf8')) as DataPack;
const teams = pack.teams as Kt24Team[];
const team = (id: string) => teams.find((t) => t.id === id)!;
const op = (id: string) => teams.flatMap((t) => t.operatives).find((o) => o.id === id)!;
const printed = (w: Weapon<Kt24WeaponProfile>) => w.profiles.map((p) => `${p.atk} ${p.hit}+ ${p.dmg}/${p.crit} ${p.wr.join(', ')}`).join(' | ');
const universal = pack.universalEquipment as EquipmentItem<Kt24WeaponProfile>[];

test('kt24 grenadiers: a card that gives its operative grenades has a line for each weapon and an action for each of the others', () => {
  const wrong: string[] = [];
  const seen: string[] = [];
  for (const t of teams) for (const o of t.operatives) {
    const rule = o.abilities.find((a) => /^This operative can use [^.]*grenades \(see/i.test(a.text));
    if (!rule) continue;
    seen.push(o.id);
    const given = /^This operative can use ([^(]*) grenades/i.exec(rule.text)![1].toLowerCase();
    for (const kind of ['Frag', 'Krak', 'Blight']) {
      const has = o.weapons.filter((w) => w.name === `${kind} Grenade`);
      const base = [...universal, ...(t.equipment as EquipmentItem<Kt24WeaponProfile>[])].find((e) => e.weapon?.name === `${kind} Grenade`)?.weapon?.profiles[0];
      if (given.includes(kind.toLowerCase()) !== (has.length === 1)) wrong.push(`${o.id}: ${kind} Grenade, ${has.length} lines`);
      else if (has.length && has[0].profiles[0].hit !== base!.hit - (/improve the hit/i.test(rule.text) ? 1 : 0)) wrong.push(`${o.id}: ${kind} Grenade, Hit ${has[0].profiles[0].hit}+`);
    }
    for (const kind of ['Smoke', 'Stun']) {
      const has = o.abilities.filter((a) => a.name === `${kind} Grenade` && a.kind === 'action' && a.ap === 1);
      if (given.includes(kind.toLowerCase()) !== (has.length === 1)) wrong.push(`${o.id}: ${kind} Grenade, ${has.length} actions`);
      const own = universal.find((e) => e.name.includes(`Grenade - ${kind}`))!.text;
      for (const a of has) if (!own.endsWith(a.text)) wrong.push(`${o.id}: ${kind} Grenade, other words than the universal action`);
    }
  }
  assert.deepEqual(wrong, []);
  assert.deepEqual(seen.sort(), ['CHAOS-BLD-GRN', 'CHAOS-FELL-TOX', 'CHAOS-PM-BOMB', 'IMP-AOD-GRN', 'IMP-INB-GRN', 'IMP-INQ-INB24-GRN', 'IMP-SPECT-GRN', 'IMP-TEMPAQ-GRN', 'ORK-NOB-BGROT', 'TAU-PF-AG', 'TAU-XV26-LIB', 'TYR-BBRO-SAP', 'VOT-HKS-GRN']);
});

test('kt24 grenadiers: the two new pairs of lines, the two pieces of equipment and the Wounds as printed', () => {
  for (const id of ['IMP-SPECT-GRN', 'IMP-TEMPAQ-GRN']) {
    assert.deepEqual(op(id).weapons.slice(-2).map(printed), ['4 3+ 2/4 Range 6", Blast 2", Saturate', '4 3+ 4/5 Range 6", Piercing 1, Saturate'], id);
    assert.equal(new Set(op(id).weapons.map((w) => w.id)).size, op(id).weapons.length, id);
    assert.equal(new Set(op(id).abilities.map((a) => a.id)).size, op(id).abilities.length, id);
  }
  const item = (t: string, id: string) => { const e = team(t).equipment.find((x) => x.id === id)!; return [printed(e.weapon as Weapon<Kt24WeaponProfile>), e.text.split(',')[0]]; };
  assert.deepEqual(item('TYR-WB', 'TYR-WB-BC'), ['4 4+ 3/5 Range 4", Blast 1", Saturate', 'Once per turning point']);
  // Its limit is the sentence above the line, not a weapon rule
  assert.deepEqual(item('ORK-KOM', 'ORK-KOM-DYN'), ['5 4+ 4/5 Range 4", Blast 1", Heavy (Reposition only), Saturate', 'Once per battle']);
  assert.equal(op('SPEC-TITUS-TIT').stats.wounds, 15);
});

test('kt24 grenadiers: the conditions of five rules', () => {
  const text = (id: string, rule: string) => op(id).abilities.find((a) => a.id === rule)!.text;
  for (const [id, rule] of [['TYR-BBRO-VOX', 'TYR-BBRO-VOX-JAM'], ['AEL-VDT-SDS', 'AEL-VDT-SDS-FOG']]) {
    assert.match(text(id, rule), /, or more than once per turning point\.$/, rule);
    assert.match(text(id, rule), /has completed the activation of a number of/, rule);
    assert.doesNotMatch(text(id, rule), /has activated/, rule);
  }
  assert.match(text('ORK-KOM-NOB', 'ORK-KOM-NOB-GID'), /, or while counteracting\.$/);
  assert.match(text('AEL-HOTA-KAS', 'AEL-HOTA-KAS-A-CUN'), /if this operative is in the killzone and you pass/);
  // Before the activation begins (October 2026)
  const sensor = text('TAU-XV26-NEU', 'TAU-XV26-NEU-MSSP');
  assert.match(sensor, /^SUPPORT\. Once per turning point, when your opponent would activate an enemy operative within 8" of this operative, you can use this rule\. If you do, /);
  assert.doesNotMatch(sensor, /is activated/);
});

/** The pack without the rows of this list that bring a weapon, an action or the Wounds, as it was before. */
function before(): DataPack {
  const mine = readKt24Models().filter((f) => /SPECT-GRN|TEMPAQ-GRN|INB-GRN\/abilities|INB24-GRN\/abilities|FELL-TOX\/abilities|TITUS-TIT/.test(f.at));
  assert.equal(mine.length, 9);
  return withRightKt24Models(pack, mine.map((f) => ({ ...f, from: f.to, to: f.from })));
}
let was: DataPack | undefined;
const old = (id: string) => (was ??= before()).teams.find((t) => t.id === id) as Kt24Team;
const roster = (t: Kt24Team, operatives: Roster['operatives']): Roster => migrateRoster({
  id: 'r', schemaVersion: 1, edition: 'kt24', packId: pack.id, teamId: t.id, name: 'Saved', operatives, equipmentIds: [], settings: {}, createdAt: '2026-12-01T00:00:00.000Z', updatedAt: '2026-12-01T00:00:00.000Z',
});
const bare = (l: Roster['operatives']) => l.map(({ uid: _, ...o }) => o);

test('kt24 grenadiers: a saved roster keeps its weapons and its messages; a new one has the grenades; nobody else starts otherwise', () => {
  const differ: string[] = [];
  for (const t of teams) for (const [i, o] of t.operatives.entries()) {
    const [a, b] = [kt24.newRosterOperative(old(t.id).operatives[i], old(t.id)), kt24.newRosterOperative(o, t)].map((x) => x.weaponIds);
    if (JSON.stringify(a) !== JSON.stringify(b)) differ.push(`${o.id}: + ${b.filter((x) => !a.includes(x)).join(', ')}${a.every((x) => b.includes(x)) ? '' : ', and one lost'}`);
  }
  assert.deepEqual(differ, ['IMP-SPECT-GRN: + IMP-SPECT-GRN-FG, IMP-SPECT-GRN-KG', 'IMP-TEMPAQ-GRN: + IMP-TEMPAQ-GRN-FG, IMP-TEMPAQ-GRN-KG']);
  for (const id of ['IMP-SPECT', 'IMP-TEMPAQ']) {
    const saved = roster(old(id), kt24.fillTeam({ settings: {}, operatives: [] }, old(id)));
    const kept = JSON.stringify(saved);
    assert.deepEqual(kt24.validate(saved, team(id)), kt24.validate(saved, old(id)), id);
    assert.equal(JSON.stringify(saved), kept);
    const fresh = kt24.fillTeam({ settings: {}, operatives: [] }, team(id));
    assert.deepEqual(bare(fresh).map((o) => o.typeId), bare(saved.operatives).map((o) => o.typeId), id);
    assert.equal(fresh.find((o) => o.typeId === `${id}-GRN`)!.weaponIds.filter((w) => /-(FG|KG)$/.test(w)).length, 2, id);
  }
});

test('kt24 grenadiers: Titus starts a new game with 15 Wounds; a game going on keeps the 14 it began with', () => {
  const t = team('SPEC-TITUS');
  const ops = [kt24.newRosterOperative(op('SPEC-TITUS-TIT'), t)];
  const game = (x: Kt24Team) => kt24.matchOperatives(roster(x, ops), x, 0)[0];
  assert.deepEqual([game(t).maxWounds, game(t).wounds], [15, 15]);
  assert.deepEqual([game(old('SPEC-TITUS')).maxWounds, game(old('SPEC-TITUS')).wounds], [14, 14]);
});

test('kt24 grenadiers: the calculator counts the Hit the card shows, and never the +1 a second time', () => {
  let n = 0;
  for (const t of teams) for (const o of t.operatives.filter((x) => x.abilities.some((a) => /grenade/i.test(a.text) && /improve the hit/i.test(a.text)))) {
    for (const w of o.weapons.filter((x) => /^(Frag|Krak|Blight) Grenade$/.test(x.name))) {
      const line = weaponLines('kt24', { key: 'x', team: t, pack, op: o }).find((l) => l.label === w.name && l.group !== 'Equipment')!;
      assert.ok(line, `${o.id}: ${w.name}`);
      assert.equal(kt24ShotSpecs({ profile: line.profile, target: { save: 4 } }).att.hit, 3, `${o.id}: ${w.name}`);
      n++;
    }
  }
  assert.equal(n, 22);
});
