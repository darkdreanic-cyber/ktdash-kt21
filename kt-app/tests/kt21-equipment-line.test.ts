// The line that explains the asterisk on the Equipment tab of a Kill Team 2021 kill team (WP-76, DECISIONS M140, M144), in
// the app (equipmentNote in rulesets/kt21/index.ts, EquipmentTab in ui/screens/Factions.tsx).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { draw } from './fixtures/draw.ts';
import { load } from './fixtures/browser.ts';
import { convertKtdash21, parseKt21Data } from '../src/data/ktdash21.ts';
import { CHOICES_NOTE } from '../src/rulesets/kt21/pageWords.ts';
import type { AnyKillTeam, DataPack, EquipmentItem } from '../src/core/types.ts';

const { EquipmentList, EquipmentTab } = await load<{ EquipmentList: unknown; EquipmentTab: unknown }>('ui/screens/Factions.tsx');
const { equipmentFor } = await load<{ equipmentFor(team: AnyKillTeam, pack?: DataPack): EquipmentItem[] }>('ui/hooks.ts');
const ROOT = new URL('../../', import.meta.url);
const read = (p: string) => readFileSync(new URL(p, ROOT), 'utf8');

/** Lawrence's words */
const LINE = '* You can select this equipment only once per battle. An operative that already carries it counts as that selection.';
/** The kill teams whose Equipment tab has no marked item. A kill team joins or leaves this list on purpose only */
const UNMARKED = ['CHAOS-DAEM', 'CHAOS-GPI', 'IMP-SFJ', 'SPEC-ATP', 'TYR-HF'];
/** The kill teams whose book gives the mark another meaning, each with Lawrence's words for it (M144): Compendium, PDF page 118; Chalnath, 50; Octarius, 67 */
const OWN: Record<string, string> = {
  'AEL-COM': '* An operative can have only one of the marked items that are not grenades. Each marked grenade can be selected only once per battle.',
  'IMP-NOV': '* You can select this equipment up to twice, but a Frag Grenade or a Krak Grenade only once per battle.',
  'ORK-KOM': '* You can select this equipment up to twice, but a Stikkbomb or Dynamite only once per battle.',
};
/** The app's line about the choices of nine kill teams stands above this one (kt21-page-words.test.ts) */
const above = (team: string) => CHOICES_NOTE[team] ? `<p class="p-2 m-0">${CHOICES_NOTE[team]}</p>` : '';
const lineOf = (team: string) => UNMARKED.includes(team) ? '' : OWN[team] ?? LINE;

interface Old { factionid: string; killteamid: string; equipments: { eqid: string; eqname: string; eqcategory: string; eqdescription: string }[] }
const source = read('data/kt21.js');
const raw = parseKt21Data(source).killteams as Old[];
const pack = convertKtdash21(parseKt21Data(source));
const id = (k: Old) => `${k.factionid}-${k.killteamid}`;

test('kt21 equipment line: the kill teams with a marked item on the tab have their line, and no other', () => {
  assert.equal(raw.length, 52);
  const app = (t: AnyKillTeam) => /^<p class="p-2 m-0">([^<]*)<\/p>/.exec(draw(EquipmentTab, { edition: 'kt21', team: t, items: equipmentFor(t, pack), pack }).slice(above(t.id).length))?.[1] ?? '';
  assert.deepEqual(Object.fromEntries(pack.teams.map((t) => [t.id, app(t)])), Object.fromEntries(raw.map((k) => [id(k), lineOf(id(k))])));
  assert.equal(pack.teams.filter((t) => app(t) === LINE).length, 44);
  assert.deepEqual(raw.filter((k) => !k.equipments.some((e) => e.eqcategory === 'Equipment' && e.eqname.endsWith('*'))).map(id).sort(), UNMARKED);
});

test('kt21 equipment line: every item on the tab that has the Indirect rule is marked, and no mark stands elsewhere than at the end', () => {
  const items = raw.flatMap((k) => k.equipments.map((e) => ({ at: `${id(k)} ${e.eqid}`, ...e })));
  // The Warp Coven's Warpfire Discipline has Indirect too, but it is a psychic power (category Discipline), not a thing that is carried
  const indirect = items.filter((e) => e.eqcategory === 'Equipment' && /\bInd(irect)?\b/.test(e.eqdescription));
  assert.ok(indirect.length > 60);
  assert.deepEqual(indirect.filter((e) => !e.eqname.endsWith('*')).map((e) => e.at), []);
  assert.deepEqual(items.filter((e) => /\*(?!$)/.test(e.eqname)).map((e) => e.at), []);
});

test('kt21 equipment line: in the app it stands once, before the list; Kill Team 2018 and 2024 have none', () => {
  for (const t of pack.teams) {
    const [tab, list] = [EquipmentTab, EquipmentList].map((c) => draw(c, { edition: 'kt21', team: t, items: equipmentFor(t, pack), pack }));
    assert.equal(tab, above(t.id) + (lineOf(t.id) ? `<p class="p-2 m-0">${lineOf(t.id)}</p>${list}` : list), t.id);
  }
  for (const file of ['kt18-battlescribe', 'kt24-ktdash']) {
    const other = JSON.parse(read(`data/${file}.json`)) as DataPack;
    for (const t of other.teams) {
      const marked = { ...t, equipment: [...t.equipment, { id: 'x', name: 'Marked*', text: '', category: 'Equipment' }] } as AnyKillTeam;
      const [tab, list] = [EquipmentTab, EquipmentList].map((c) => draw(c, { edition: other.edition, team: marked, items: equipmentFor(marked, other), pack: other }));
      assert.equal(tab, list, `${file} ${t.id}`);
    }
  }
});
