// WP-158, Kill Team 2024: which of an operative's choices a stored roster holds, also by an id that an option had besides its own, and that
// an id no option has any more is left alone. Invented options; the Warp Coven's own are in kt24-warp-coven.test.ts.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { all, draw, has, parse, words } from './fixtures/draw.ts';
import { load } from './fixtures/browser.ts';
import { optionTaken, toggleOption } from '../src/core/options.ts';
import { MigrationError, migrateOverride } from '../src/core/migrations.ts';
import { kt24 } from '../src/rulesets/kt24/index.ts';
import type { DataPack, Kt24Operative, Kt24Team, OperativeOption, Roster } from '../src/core/types.ts';

const { OpCard } = await load<{ OpCard: unknown }>('ui/components/Datacard.tsx');
const pack = JSON.parse(readFileSync(new URL('../../data/kt24-ktdash.json', import.meta.url), 'utf8')) as DataPack;
const mark: OperativeOption = { id: 'mark', name: 'The Mark', text: 'x', wounds: 2, was: ['mark-2'] };
const other: OperativeOption = { id: 'other', name: 'The Other', text: 'y' };

test('kt24 options: chosen by its own id or by one it had; a tap takes both away and leaves every other id', () => {
  assert.deepEqual([['mark'], ['mark-2'], ['other', 'mark-2'], ['gone'], []].map((ids) => optionTaken(mark, ids)), [true, true, true, false, false]);
  assert.deepEqual(toggleOption(mark, ['gone', 'mark-2', 'other', 'mark']), ['gone', 'other']);
  assert.deepEqual(toggleOption(mark, ['gone', 'other']), ['gone', 'other', 'mark']);
  assert.deepEqual([toggleOption(other, ['gone', 'mark-2']), toggleOption(other, ['mark-2', 'other'])], [['gone', 'mark-2', 'other'], ['mark-2']]);
  // No option names an id that another option of its card still has
  for (const t of pack.teams) for (const o of t.operatives as Kt24Operative[]) for (const x of o.options ?? []) for (const id of x.was ?? []) assert.ok(!o.options!.some((y) => y.id === id), `${o.id}: ${id}`);
});

test('kt24 options: the card and a new game go by it, and an id that no option has does no harm', () => {
  const team = structuredClone(pack.teams.find((t) => t.id === 'IMP-KAS')) as Kt24Team;
  const op = team.operatives[0];
  op.options = [mark, other];
  const shown = (ids: string[]) => {
    const html = parse(draw(OpCard, { edition: 'kt24', op, team, pack, selectedWeapons: [], selectedOptions: ids }));
    return all(html, (e) => has(e, 'kt-names')).map(words).filter((w) => /^Chosen Options/i.test(w)).join();
  };
  assert.deepEqual([shown(['mark-2']), shown(['mark-2', 'mark']), shown(['gone']), shown([])], ['Chosen OptionsThe Mark', 'Chosen OptionsThe Mark', '', '']);
  const game = (ids: string[]) => kt24.matchOperatives({ operatives: [{ uid: 'a', typeId: op.id, weaponIds: [], equipmentIds: ids }] } as unknown as Roster, team, 0)[0];
  assert.deepEqual([['mark-2'], ['mark', 'mark-2'], ['gone']].map((ids) => game(ids).maxWounds - op.stats.wounds), [2, 2, 0]);
  assert.deepEqual(game(['gone']).equipmentIds, ['gone'], 'the stored ids are copied as they are');
});

test('kt24 options: the box "Edit Operative" ticks and unticks by it', () => {
  // EditOperative keeps state and stands in a box that is not drawn here, so its lines are read
  const source = readFileSync(new URL('../src/ui/screens/Rosters.tsx', import.meta.url), 'utf8');
  assert.match(source, /^ {12}selected=\{options\.filter\(\(e\) => optionTaken\(e, ro\.equipmentIds\)\)\.map\(\(e\) => e\.id\)\}$/m);
  assert.match(source, /^ {12}onToggle=\{\(id\) => setRo\(\{ \.\.\.ro, equipmentIds: toggleOption\(options\.find\(\(e\) => e\.id === id\)!, ro\.equipmentIds\) \}\)\}$/m);
});

test('kt24 options: a datacard edit whose `was` is no list of ids is damaged', () => {
  const op = structuredClone((pack.teams.find((t) => t.id === 'IMP-KAS') as Kt24Team).operatives[0]);
  const edit = (was: unknown) => migrateOverride({ id: '', packId: 'kt24-ktdash', teamId: 'IMP-KAS', operative: { ...op, options: [{ ...other, was } as OperativeOption] }, updatedAt: '' });
  assert.deepEqual(edit(['a']).operative.options![0].was, ['a']);
  for (const was of [5, 'a', null, [1]]) assert.throws(() => edit(was), MigrationError);
});
