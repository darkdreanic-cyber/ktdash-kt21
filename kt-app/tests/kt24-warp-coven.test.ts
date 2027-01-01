// WP-158, Kill Team 2024, Warp Coven: the choices their pages give (Warpcoven team rules, PDF pages 5, 6, 9, 11 and 12), and what a roster, a
// game and an edited card saved before keep and show.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { all, draw, has, parse, words } from './fixtures/draw.ts';
import { load } from './fixtures/browser.ts';
import { readKt24Models, withRightKt24Models } from '../scripts/import/kt24-models.ts';
import { optionTaken, toggleOption } from '../src/core/options.ts';
import { newMatch } from '../src/core/match.ts';
import { migrateMatch, migrateRoster } from '../src/core/migrations.ts';
import { kt24 } from '../src/rulesets/kt24/index.ts';
import { notReady, readyToPlay } from '../src/rulesets/loadout.ts';
import type { DataPack, Kt24Operative, Kt24Team, MatchState, OperativeOption, Roster, RosterOperative } from '../src/core/types.ts';

const { OpCard } = await load<{ OpCard: unknown }>('ui/components/Datacard.tsx');
const { TrackedOp } = await load<{ TrackedOp: unknown }>('ui/screens/Dashboard.tsx');
const { applyOverrides } = await load<{ applyOverrides: (t: Kt24Team, packId: string, o: object[]) => Kt24Team }>('data/packs.ts');
const pack = JSON.parse(readFileSync(new URL('../../data/kt24-ktdash.json', import.meta.url), 'utf8')) as DataPack;
const coven = (p = pack) => p.teams.find((t) => t.id === 'CHAOS-WC') as Kt24Team;
const op = (id: string, t = coven()) => t.operatives.find((o) => o.id === `CHAOS-WC-${id}`) as Kt24Operative;
const SORCERERS = ['SOD', 'SOT', 'SOW'];
const OTHERS = ['GNR', 'IB', 'WAR', 'TZC', 'TZHB', 'TZIB', 'TZWAR'];
const BOONS = ['IS', 'TW', 'EFTW', 'WA', 'IF', 'TOF', 'MA', 'AB', 'MOTI'];
const rows = readKt24Models().filter((f) => f.at.startsWith('teams/CHAOS-WC/'));
/** Every id that was an option before: no stored roster is rewritten, so one of them given to another option would be chosen there by itself. */
const GONE = rows.filter((f) => f.to === null).flatMap((f) => [f.from].flat() as OperativeOption[]).map((o) => o.id);

test('warp coven: nine boons for each Sorcerer and for nobody else, no Leader choice', () => {
  assert.deepEqual(coven().operatives.map((o) => o.id.slice(9)), [...SORCERERS, ...OTHERS]);
  for (const id of SORCERERS) {
    assert.deepEqual(op(id).options!.map((o) => o.id), BOONS.map((b) => `CHAOS-WC-${id}-BOT-${b}`));
    assert.ok(op(id).options!.every((o) => o.name.startsWith('Boon of Tzeentch: ') && !o.name.includes('(') && !o.wounds));
    assert.equal(op(id).stats.wounds, 15);
  }
  for (const id of OTHERS) assert.equal(op(id).options, undefined, id);
  const rule = (o: Kt24Operative) => o.abilities.some((a) => a.name === 'Boons of Tzeentch');
  assert.deepEqual(coven().operatives.filter((o) => rule(o as Kt24Operative)).map((o) => o.id.slice(9)), SORCERERS);
});

test('warp coven: Arcane Robes work once per turning point in all', () => {
  const { text } = coven().equipment.find((e) => e.id === 'CHAOS-WC-AR')!;
  assert.match(text, /more than once per turning point, whichever friendly WARPCOVEN SORCERER operative it is for\.$/);
  assert.doesNotMatch(text, /for each/);
});

test('warp coven: the 76 ids that are gone belong to nothing else', () => {
  assert.equal(new Set(GONE).size, 76);
  const used = new Set<string>();
  JSON.stringify(pack, (k, v) => { if (k === 'id' && typeof v === 'string') used.add(v); return v; });
  assert.deepEqual(GONE.filter((id) => used.has(id)), []);
});

test('warp coven: an import takes the choices out, a source without them fits, one with other words stops', () => {
  const was = withRightKt24Models(pack, rows.map((f) => ({ ...f, from: f.to, to: f.from })));
  assert.deepEqual(coven(was).operatives.map((o) => (o.options ?? []).length), [11, 11, 11, 10, 10, 10, 10, 10, 10, 10]);
  assert.deepEqual(withRightKt24Models(was), pack);
  // What is taken from the seven others is the Sorcerers' own list, with the second entry of Astral Bombardment
  const nine = op('SOD').options!.map(({ was: _, ...o }) => o);
  const ten = nine.flatMap((o) => (o.id.endsWith('-AB') ? [o, { ...o, id: `${o.id}-DB`, name: `${o.name} (Doombolt)` }] : [o]));
  for (const id of OTHERS) assert.deepEqual(rows.find((f) => f.at.endsWith(`/CHAOS-WC-${id}/options`))!.from, ten.map((o) => ({ ...o, id: o.id.replace('-SOD-', `-${id}-`) })), id);
  const other = structuredClone(was);
  op('GNR', coven(other)).options![0].text += ' And more.';
  assert.throws(() => withRightKt24Models(other), /Rubric Marine Gunner: no Boons[^]*neither the old nor the right value/);
});

// ---------- What was saved before ----------

/** As the app of release 143 stored it: a Leader, a boon by each of the two ids of Astral Bombardment, and boons on two others. */
const CHOSEN: [string, string[]][] = [
  ['SOD', ['SOD-LDR', 'BOT-AB-DB']], ['SOT', ['BOT-AB-DB']], ['SOW', ['BOT-AB']], ['GNR', ['BOT-TW']], ['TZC', ['BOT-WA', 'BOT-AB-DB']],
];
const saved = (): Roster => ({
  id: 'r', schemaVersion: 1, edition: 'kt24', packId: 'kt24-ktdash', teamId: 'CHAOS-WC', name: 'Saved', equipmentIds: ['CHAOS-WC-AR'], settings: {}, createdAt: 'a', updatedAt: 'b',
  operatives: CHOSEN.map(([id, ids], i) => ({ ...kt24.newRosterOperative(op(id), coven()), uid: `o${i}`, equipmentIds: ids.map((x) => `CHAOS-WC-${id}-${x}`) })),
});
const chosen = (html: string) => all(parse(html), (e) => has(e, 'kt-names')).map(words).filter((w) => /^Chosen Options/i.test(w)).join().replace(/^Chosen Options/i, '');
const card = (ro: RosterOperative, team = coven()) => draw(OpCard, { edition: 'kt24', op: team.operatives.find((o) => o.id === ro.typeId), team, pack, selectedWeapons: ro.weaponIds, selectedOptions: ro.equipmentIds });

test('warp coven, saved: the roster stays as it is stored, Astral Bombardment stays chosen, what is gone is not shown and not complained about', () => {
  const r = saved();
  assert.deepEqual(migrateRoster(structuredClone(r)), r);
  assert.deepEqual(r.operatives.map((ro) => chosen(card(ro))), ['Boon of Tzeentch: Astral Bombardment', 'Boon of Tzeentch: Astral Bombardment', 'Boon of Tzeentch: Astral Bombardment', '', '']);
  const bare = { ...r, operatives: r.operatives.map((ro) => ({ ...ro, equipmentIds: [] })) };
  assert.deepEqual([notReady(r, coven()), readyToPlay(r, coven())], [notReady(bare, coven()), readyToPlay(bare, coven())]);
  // Unticked and ticked again in the editor: once, by the id that stays; the Leader's id is left alone
  const ab = op('SOD').options!.find((o) => o.id.endsWith('-AB'))!;
  const off = toggleOption(ab, r.operatives[0].equipmentIds);
  assert.deepEqual([off, toggleOption(ab, off)], [['CHAOS-WC-SOD-SOD-LDR'], ['CHAOS-WC-SOD-SOD-LDR', 'CHAOS-WC-SOD-BOT-AB']]);
  assert.ok(!op('SOD').options!.some((o) => optionTaken(o, off)));
});

test('warp coven, saved: a game going on keeps its 16 Wounds, a new one has 15', () => {
  const r = saved();
  assert.deepEqual(kt24.matchOperatives(r, coven(), 0).map((o) => `${o.wounds}/${o.maxWounds}`), ['15/15', '15/15', '15/15', '14/14', '10/10']);
  const operatives = kt24.matchOperatives(r, coven(), 0);
  Object.assign(operatives[0], { wounds: 13, maxWounds: 16 });
  const game = newMatch('kt24', 'Saved', ['Strategy', 'Firefight']);
  const raw = { ...game, operatives, sides: [{ ...game.sides[0], rosterId: 'r', packId: 'kt24-ktdash', teamId: 'CHAOS-WC', startingOperatives: 5 }, game.sides[1]], meta: { cpTurn: 1 } } as MatchState;
  const m = migrateMatch(structuredClone(raw));
  assert.deepEqual(m, raw);
  const html = draw(TrackedOp, { index: 0, match: m, op: m.operatives[0], taken: r.operatives[0], team: coven(), pack, folded: false, onFold: () => {} });
  assert.match(words(parse(html)), /13 ?\/16/);
  assert.equal(chosen(html), 'Boon of Tzeentch: Astral Bombardment');
  assert.equal(kt24.applyDamage(m, '0-o0', -9).operatives[0].wounds, 16);
});

test('warp coven, saved: a datacard edited before keeps its own choices until Revert, the Leader and its Wound too', () => {
  const old = withRightKt24Models(pack, rows.map((f) => ({ ...f, from: f.to, to: f.from })));
  const edit = { id: 'kt24-ktdash/CHAOS-WC/CHAOS-WC-SOD', packId: 'kt24-ktdash', teamId: 'CHAOS-WC', operative: { ...op('SOD', coven(old)), name: 'Mine' }, updatedAt: '' };
  const mine = applyOverrides(coven(), 'kt24-ktdash', [edit]);
  assert.match(chosen(card(saved().operatives[0], mine)), /Astral Bombardment \(Doombolt\).*Leader - Destiny|Leader - Destiny.*Astral Bombardment \(Doombolt\)/);
  assert.equal(kt24.matchOperatives(saved(), mine, 0)[0].maxWounds, 16);
});
