// The operative card as it is drawn. Kill Team 2021: every card of data/kt21.js against what the old kill team page shows
// (killteam.html, filled by KTLocal.getKillteam in js/local-api.js). KT18 and KT24: every card and list of the published packs
// against the marks in fixtures/cards-drawn.json, taken before Kill Team 2021 got its own drawing.
// To take the marks again: node tests/card-drawn.test.ts --pin. Do that only in a commit that means to change a KT18 or KT24
// card, or that changes their packs, and say so in its message.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import vm from 'node:vm';
import { all, draw, element, has, parse, words, type El } from './fixtures/draw.ts';
import { load } from './fixtures/browser.ts';
import { convertKtdash21, parseKt21Data } from '../src/data/ktdash21.ts';
import type { AnyKillTeam, AnyOperative, DataPack, Edition, EquipmentItem, Kt21Stats } from '../src/core/types.ts';

type Raw = Record<string, any>;
const read = (p: string) => readFileSync(new URL(p, import.meta.url), 'utf8');

const { OpCard } = await load<{ OpCard: unknown }>('ui/components/Datacard.tsx');
const { CompendiumHeading, EquipmentList, Composition } = await load<{ CompendiumHeading: unknown; EquipmentList: unknown; Composition: unknown }>('ui/screens/Factions.tsx');
const { RulesText } = await load<{ RulesText: unknown }>('ui/components/ui.tsx');
const { equipmentFor } = await load<{ equipmentFor(team: AnyKillTeam, pack?: DataPack): EquipmentItem[] }>('ui/hooks.ts');
const gauges = await load<{
  shapeParts?(text: string, glyphs?: boolean): (string | { shape: string; inches: number })[];
  moveInches?(printed: string): number | undefined;
}>('rulesets/kt21/gauges.ts');

/** A datacard as a kill team page draws it. */
const card = (edition: Edition, pack: DataPack, team: AnyKillTeam, op: AnyOperative) => draw(OpCard, { edition, op, team, pack, heading: element(CompendiumHeading, { edition, op }) });

// ---------- KT18 and KT24: drawn as before ----------

const PINS = new URL('./fixtures/cards-drawn.json', import.meta.url);
const PACKS = ['kt18-battlescribe', 'kt24-ktdash'];

/** All that a kill team page draws of a team with these components, and its cards once more as a roster draws them. */
function drawnTeam(pack: DataPack, team: AnyKillTeam): string {
  const edition = pack.edition;
  const ops = team.operatives as AnyOperative[];
  return [
    ...ops.map((op) => card(edition, pack, team, op)),
    ...ops.map((op) => draw(OpCard, { edition, op, team, pack, selectedWeapons: op.weapons.filter((w) => w.isDefault).map((w) => w.id), selectedOptions: [] })),
    draw(EquipmentList, { edition, items: equipmentFor(team, pack), pack }),
    draw(Composition, { team }),
  ].join('\n');
}

function marks(): Record<string, Record<string, string>> {
  return Object.fromEntries(PACKS.map((id) => {
    const pack = JSON.parse(read(`../../data/${id}.json`)) as DataPack;
    return [id, Object.fromEntries(pack.teams.map((team) => [team.id, createHash('sha256').update(drawnTeam(pack, team)).digest('hex').slice(0, 16)]))];
  }));
}

if (process.argv.includes('--pin')) writeFileSync(PINS, `${JSON.stringify(marks(), null, 1)}\n`);

test('cards drawn: every KT18 and KT24 card, equipment list and composition is drawn as it was', () => {
  const now = marks();
  const then = JSON.parse(readFileSync(PINS, 'utf8')) as Record<string, Record<string, string>>;
  assert.deepEqual(Object.keys(now), PACKS);
  assert.deepEqual([Object.keys(now[PACKS[0]]).length, Object.keys(now[PACKS[1]]).length], [25, 56]);
  for (const id of PACKS) {
    const changed = Object.keys({ ...then[id], ...now[id] }).filter((team) => then[id]?.[team] !== now[id][team]);
    assert.deepEqual(changed, [], `${id}: drawn differently`);
  }
});

test('cards drawn: no KT18 or KT24 card draws a range shape, a weapon of Kill Team 2021\'s own kinds or an inch line', () => {
  for (const id of PACKS) {
    const pack = JSON.parse(read(`../../data/${id}.json`)) as DataPack;
    const html = pack.teams.map((team) => drawnTeam(pack, team)).join('\n');
    for (const mark of ['rsym', 'ktsym', 'kt-inches', 'weptypeE', 'weptypeP']) assert.ok(!html.includes(mark), `${id}: ${mark}`);
    assert.ok(html.includes('weptypeR') && html.includes('weptypeM'));
  }
});
