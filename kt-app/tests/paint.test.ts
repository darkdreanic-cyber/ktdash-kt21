import { test } from 'node:test';
import assert from 'node:assert/strict';
import { colourFamily, difference, inkOn, lab } from '../src/core/colour.ts';
import { migrateScheme } from '../src/core/migrations.ts';
import { TECHNIQUES, ZONES, moved, newScheme, palette, parseSelector, selectorKey, similarPaints, type ColourScheme, type GameSystem } from '../src/core/paint.ts';
import { PAINTS, RANGES, hasFinish, paintById, paintNamed } from '../src/data/paints/index.ts';
import { PRESETS } from '../src/data/presets/index.ts';
import { FACTIONS, factionOf, placeFor, placeName, presetGroups, rangesIn, subfactionOf } from '../src/data/schemes.ts';

const known = (key: string): boolean => {
  const { system, factionId, subfactionId } = parseSelector(key);
  const faction = factionOf(system, factionId);
  return !!faction && (!subfactionId || !!subfactionOf(faction, subfactionId)) && key === selectorKey(system, factionId, subfactionId);
};
const twice = (list: string[]) => list.filter((x, i) => list.indexOf(x) !== i);

test('colour: CIEDE2000 gives the published test values', () => {
  const pairs: [number[], number[], number][] = [
    [[50, 2.6772, -79.7751], [50, 0, -82.7485], 2.0425],
    [[50, 2.5, 0], [73, 25, -18], 27.1492],
    [[2.0776, 0.0795, -1.135], [0.9033, -0.0636, -0.5514], 0.9082],
  ];
  for (const [a, b, d] of pairs) assert.ok(Math.abs(difference(a as [number, number, number], b as [number, number, number]) - d) < 1e-4);
  assert.equal(difference(lab('#1f3d7b'), lab('#1f3d7b')), 0);
});

test('colour: families and readable text', () => {
  assert.match(colourFamily('#1f3d7b'), /blue/);
  assert.match(colourFamily('#c9a227', true), /gold/);
  assert.match(colourFamily('#ae3d71'), /pink/);
  assert.match(colourFamily('#d94d29'), /orange/);
  assert.equal(inkOn('#FFFFFF'), '#000');
  assert.equal(inkOn('#101010'), '#FFF');
});

test('paints: seven ranges, complete and without repeats', () => {
  assert.equal(RANGES.length, 7);
  assert.deepEqual(twice(PAINTS.map((p) => p.id)), []);
  for (const p of PAINTS) {
    assert.match(p.hex, /^#[0-9a-f]{6}$/i, p.id);
    assert.ok(p.name && p.brand && p.type, p.id);
  }
  for (const r of RANGES) assert.ok(r.paints.length > 20 && r.paints.every((p) => p.range === r.id), r.id);
});

test('paints: found by the way recipes write them', () => {
  assert.equal(paintNamed('Macragge Blue')?.id, 'citadel:macragge-blue');
  assert.equal(paintNamed('Macragge Blue (Air)')?.type, 'Air');
  assert.equal(paintNamed('Pro Acryl: Rich Gold')?.range, 'pro-acryl');
  assert.equal(paintNamed('Bleached Bone (Old)')?.retired, true);
  assert.equal(paintNamed('Macrage Blue'), undefined);
  assert.ok(hasFinish(paintNamed('Retributor Armour')!, 'metallic'));
  assert.equal(paintNamed('Air Caste Thinner (Air)')?.type, 'Technical');
});

test('similar paints: the closest first, a gold for a gold, none that is no longer sold', () => {
  const gold = paintNamed('Retributor Armour')!;
  for (const r of RANGES.filter((x) => x.paints.some((p) => p.metallic))) {
    const found = similarPaints(gold, r.paints, 3);
    assert.ok(found[0].paint.metallic, r.id);
    assert.ok(found.every((m) => !m.paint.retired && m.paint.id !== gold.id));
    assert.ok(found.filter((m) => m.sameJob).every((m, i, all) => i === 0 || all[i - 1].distance <= m.distance));
  }
});

test('factions: ids are unique, "like" leads somewhere', () => {
  for (const system of Object.keys(FACTIONS) as GameSystem[]) {
    assert.deepEqual(twice(FACTIONS[system].map((f) => f.id)), []);
    for (const f of FACTIONS[system]) {
      assert.deepEqual(twice(f.subfactions.map((s) => s.id)), [], f.id);
      for (const s of f.subfactions) for (const key of s.like ?? []) assert.ok(known(key), `${f.id}.${s.id}: ${key}`);
    }
  }
});

test('presets: real places, paints and techniques', () => {
  assert.deepEqual(twice(PRESETS.map((p) => p.id)), []);
  for (const p of PRESETS) {
    assert.ok(p.for.length && p.source.title, p.id);
    for (const key of p.for) assert.ok(known(key), `${p.id}: ${key}`);
    assert.ok(p.zones.length > 1, p.id);
    assert.deepEqual(twice(p.zones.map((z) => z.name)), [], p.id);
    for (const z of p.zones) {
      assert.ok(z.steps.length || z.notes, `${p.id}: ${z.name}`);
      for (const s of z.steps) {
        assert.ok(paintById(s.paintId), `${p.id}: ${s.paintId}`);
        assert.ok(s.techniques.every((t) => TECHNIQUES.includes(t)), p.id);
      }
    }
  }
});

test('presets: every faction has at least one, its own first', () => {
  for (const system of Object.keys(FACTIONS) as GameSystem[]) {
    for (const f of FACTIONS[system]) assert.ok(presetGroups(PRESETS, system, f.id).length, `${system}.${f.id}`);
  }
  const groups = presetGroups(PRESETS, '40k', 'space-marines', 'ultramarines');
  assert.equal(groups[0].title, 'Ultramarines');
  const ids = groups.flatMap((g) => g.presets.map((p) => p.id));
  assert.deepEqual(twice(ids), []);
  assert.deepEqual(presetGroups(PRESETS, '40k'), []);
});

test('schemes: a new one has the usual zones, a preset is copied with its notes', () => {
  const empty = newScheme({ system: 'killteam' }, 'Mine');
  assert.deepEqual(empty.zones.map((z) => z.name), Object.values(ZONES));
  const preset = presetGroups(PRESETS, '40k', 'space-marines', 'ultramarines')[0].presets[0];
  const s = newScheme(placeFor(preset, '40k', 'space-marines', 'ultramarines'), preset.name, preset);
  assert.equal(placeName(s), 'Space Marines: Ultramarines');
  assert.deepEqual(s.zones.map((z) => [z.name, z.notes, z.steps.map((x) => x.paintId)]), preset.zones.map((z) => [z.name, z.notes, z.steps.map((x) => x.paintId)]));
  assert.deepEqual(s.source, preset.source);
  s.zones[0].steps[0].techniques.push('Varnish');
  assert.ok(!preset.zones[0].steps[0].techniques.includes('Varnish'), 'changing a scheme leaves the preset as it was');
  assert.ok(rangesIn(s).length);
  assert.equal(placeName({ system: '40k', factionId: 'orks', subfactionId: 'custom', customName: 'Da Rusty Gitz' }), 'Orks: Da Rusty Gitz');
  assert.equal(placeName({ system: 'killteam' }), 'Kill Team');
  // Without a chosen subfaction, a loaded preset goes where it belongs
  assert.deepEqual(placeFor(preset, '40k', 'space-marines'), { system: '40k', factionId: 'space-marines', subfactionId: 'ultramarines' });
});

test('schemes: moving a zone, and the palette in order of use', () => {
  const list = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];
  assert.deepEqual(moved(list, 'c', -1).map((x) => x.id), ['a', 'c', 'b']);
  assert.equal(moved(list, 'a', -1), list);
  assert.equal(moved(list, 'c', 1), list);
  assert.deepEqual(palette([{ name: 'A', steps: [{ paintId: 'x' }, { paintId: 'y' }] }, { name: 'B', steps: [{ paintId: 'x' }] }]), [
    { paintId: 'x', zones: ['A', 'B'] }, { paintId: 'y', zones: ['A'] },
  ]);
});

test('schemes: files are checked, and gaps in them filled', () => {
  const whole = newScheme({ system: '40k', factionId: 'orks' }, 'Orks');
  assert.deepEqual(migrateScheme(whole), whole);
  const rough = { schemaVersion: 1, name: 'Rough', system: 'killteam', zones: [{ name: 'Skin', steps: [{ paintId: 'citadel:nuln-oil', techniques: ['Glaze', 'Magic'] }, null, {}] }, {}] };
  const s = migrateScheme(rough as unknown as ColourScheme);
  assert.ok(s.id && s.updatedAt);
  assert.deepEqual(s.zones.map((z) => [z.name, z.notes, z.steps.length]), [['Skin', '', 1], ['Zone', '', 0]]);
  assert.deepEqual(s.zones[0].steps[0].techniques, ['Glaze']);
  const odd = { ...whole, source: 'White Dwarf 467', customName: 7, zones: [{ id: '1', name: 'A' }, { id: '1', name: 'B' }] };
  const fixed = migrateScheme(odd as unknown as ColourScheme);
  assert.ok(!('source' in fixed) && !('customName' in fixed));
  assert.deepEqual(fixed.zones.map((z) => z.id), ['1', '1-2']);
  assert.throws(() => migrateScheme({ name: 'x', system: '40k' } as unknown as ColourScheme));
  assert.throws(() => migrateScheme({ ...whole, system: 'aos' } as unknown as ColourScheme));
  assert.throws(() => migrateScheme({ ...whole, schemaVersion: 99 }));
});
