// WP-148, Kill Team 2024: what an import does with the rules left off the borrowed Death Korps cards, and that it stops at a place that has
// changed instead of putting the old correction on top. The cards themselves are held by kt24-borrowed.test.ts.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { putRight, type ModelFix } from '../scripts/import/models.ts';
import { readKt24Models, withRightKt24Models } from '../scripts/import/kt24-models.ts';
import { withRightTexts } from '../scripts/import/texts.ts';
import type { DataPack, Kt24Operative, RuleText, Weapon, Kt24WeaponProfile } from '../src/core/types.ts';

const pack = JSON.parse(readFileSync(new URL('../../data/kt24-ktdash.json', import.meta.url), 'utf8')) as DataPack;
const op = (p: DataPack, id: string) => p.teams.flatMap((t) => t.operatives as Kt24Operative[]).find((o) => o.id === id)!;
const rule = (p: DataPack, id: string, end: string) => op(p, id).abilities.find((a) => a.id.endsWith(end))!;
/** The published pack with one thing changed, as a newer source might bring it, through both lists. */
const imported = (change: (p: DataPack) => void) => { const p = structuredClone(pack); change(p); return withRightKt24Models(withRightTexts(p)); };

test('kt24 left off: Relay Orders and Veteran Guardsman go, as the source writes them and as we published them; a changed rule stops the import', () => {
  const rows = readKt24Models().filter((f) => f.to === null && f.at.includes('/abilities/'));
  assert.deepEqual(rows.map((f) => (f.from as RuleText).name), ['Relay Orders', 'Veteran Guardsman']);
  assert.match((rows[0].from as RuleText).text, /friendly DEATH KORPS/);
  assert.match((rows[0].or as RuleText).text, /friendly INQUISITORIAL AGENT/);
  const put = (r: RuleText, id: string) => imported((p) => { op(p, id).abilities.unshift(structuredClone(r)); });
  for (const [i, id] of ['IMP-INQ-DKK24-VOX', 'IMP-INQ-DKK24-VET'].entries()) {
    assert.deepEqual(op(pack, id).abilities.map((a) => a.name), [['Signal'], ['Bionics']][i]);
    for (const old of [rows[i].from, rows[i].or ?? rows[i].from] as RuleText[]) assert.deepEqual(put(old, id), pack);
    assert.throws(() => put({ ...(rows[i].from as RuleText), text: 'It can do something here.' }, id), /neither the old nor the right value/);
  }
  // Their own kill team keeps both
  assert.deepEqual([rule(pack, 'IMP-DKK-VOX', '-A-RO').name, rule(pack, 'IMP-DKK-VET', '-A-VG').name], ['Relay Orders', 'Veteran Guardsman']);
});

test('kt24 left off: a list that holds the old word and the right one stops the import', () => {
  const row: ModelFix = { at: 'keywords/OLD', what: 'a word', from: 'OLD', to: 'NEW', seen: 'x' };
  const list = (...keywords: string[]) => { const x = { keywords }; putRight(x, [row], 'list'); return x.keywords; };
  assert.deepEqual([list('A', 'OLD'), list('A', 'NEW')], [['A', 'NEW'], ['A', 'NEW']]);
  assert.throws(() => list('OLD', 'NEW'), /list: 1 do not fit[^]*the list holds "OLD" and "NEW"/);
  assert.throws(() => imported((p) => { (op(p, 'IMP-INQ-INB24-VJ').weapons as Weapon<Kt24WeaponProfile>[]).find((w) => w.id.endsWith('-GD'))!.profiles[0].wr.push('Lethal 5+'); }), /Gheistskull Detonator[^]*holds "Lethal 5\+" and "Lethal 4\+"/);
});

test('kt24 left off: Spot with another distance and Detonate with other words stop the import', () => {
  const spot = (from: string, to: string) => imported((p) => { const r = rule(p, 'IMP-INQ-AES24-REV', '-SPT'); assert.ok(r.text.includes(from)); r.text = r.text.replace(from, to); });
  const now = 'INQUISITORIAL AGENT operative is shooting';
  assert.deepEqual(spot(now, 'EXACTION SQUAD operative within 3" of this operative is shooting'), pack);
  assert.throws(() => spot(now, 'EXACTION SQUAD operative within 4" of this operative is shooting'), /AES24-REV-SPT\/text says neither/);
  const end = / In a killzone that uses[^]*$/;
  const det = (to: string) => imported((p) => { const r = rule(p, 'IMP-DKK-SAP', '-A-DET'); assert.match(r.text, end); r.text = r.text.replace(end, () => to); });
  assert.deepEqual(det(''), pack);
  assert.throws(() => det(' Inside close quarters this weapon is Lethal 5+.'), /Sapper: Detonate[^]*neither the old nor the right value/);
});
