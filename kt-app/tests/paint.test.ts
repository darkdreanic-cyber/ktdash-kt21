import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { colourFamily, difference, inkOn, lab } from '../src/core/colour.ts';
import { migrateScheme } from '../src/core/migrations.ts';
import { TECHNIQUES, ZONES, jobOf, moved, newScheme, newStep, paintsOf, palette, parseSelector, selectorKey, similarPaints, withPaint, type ColourScheme } from '../src/core/paint.ts';
import { BLACK_WASHES, NRM_STAND_INS, ONE_COAT_BLACKS, alternatives } from '../src/data/paints/alternatives.ts';
import { PAINTS, RANGES, hasFinish, paintById, paintNamed } from '../src/data/paints/index.ts';
import { PRESETS } from '../src/data/presets/index.ts';
import { ARMY_SCHEMES, GUIDES, MODEL_GUIDES, TOPICS, zonesOn } from '../src/data/presets/models.ts';
import { photoOf } from '../src/data/presets/photos.ts';
import { FACTIONS, factionOf, partsByName, placeFor, placeName, presetGroups, rangesIn, subfactionOf } from '../src/data/schemes.ts';

const known = (key: string): boolean => {
  const { factionId, subfactionId } = parseSelector(key);
  const faction = factionOf(factionId);
  return !!faction && (!subfactionId || !!subfactionOf(faction, subfactionId)) && key === selectorKey(factionId, subfactionId);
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
  assert.match(colourFamily(paintNamed('Khorne Red')!.hex), /red/);
  assert.equal(inkOn('#FFFFFF'), '#000');
  assert.equal(inkOn('#101010'), '#FFF');
});

test('paints: eighteen ranges, complete and without repeats', () => {
  assert.equal(RANGES.length, 18);
  assert.deepEqual(twice(PAINTS.map((p) => p.id)), []);
  for (const p of PAINTS) {
    assert.match(p.hex, /^#[0-9a-f]{6}$/i, p.id);
    assert.ok(p.name && p.brand && p.type, p.id);
    const [light, dark] = (p.tones ?? [p.hex, p.hex]).map((h) => lab(h)[0]);
    const main = lab(p.hex)[0];
    assert.ok(light >= main && main >= dark, `${p.id}: from light to dark`);
  }
  for (const r of RANGES) assert.ok(r.paints.length >= 12 && r.paints.every((p) => p.range === r.id), r.id);
});

test('paints: shades and one-coat paints have a light and a dark tone', () => {
  for (const name of ['Agrax Earthshade', 'Blood Angels Red', 'Army Painter: Fire Drake (Speedpaint)', 'Vallejo GC: Velvet Red (Xpress)']) assert.ok(paintNamed(name)?.tones, name);
  assert.equal(paintNamed('Macragge Blue')?.tones, undefined);
  assert.equal(paintNamed('Instant: Zucchini Skin'), undefined); // renamed, but keeps the id saved schemes use
  assert.equal(PAINTS.find((p) => p.name === 'Zucchini Skin')?.id, 'instant-colours:zucchini-green');
});

test('paints: found by the way recipes write them', () => {
  assert.equal(paintNamed('Macragge Blue')?.id, 'citadel:macragge-blue');
  assert.equal(paintNamed('Macragge Blue (Air)')?.type, 'Air');
  assert.equal(paintNamed('Pro Acryl: Rich Gold')?.range, 'pro-acryl');
  assert.equal(paintNamed('Bleached Bone (Old)')?.retired, true);
  assert.equal(paintNamed('Macrage Blue'), undefined);
  assert.ok(hasFinish(paintNamed('Retributor Armour')!, 'metallic'));
  assert.equal(paintNamed('Air Caste Thinner (Air)')?.type, 'Technical');
  assert.equal(paintNamed('AK: White')?.range, 'ak');
  assert.equal(paintNamed('Vallejo MC: Ice Yellow')?.name, 'Ice Yellow');
  assert.equal(paintNamed('Army Painter: Rough Iron (Air)')?.range, 'army-painter');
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

test('paints: the pot, the air and the spray version of a Citadel paint look alike', () => {
  const pots = new Map(PAINTS.filter((p) => p.range === 'citadel' && /^(Base|Layer)$/.test(p.type)).map((p) => [p.name, p]));
  for (const p of PAINTS) {
    const pot = p.range === 'citadel' && /^(Air|Spray)$/.test(p.type) && pots.get(p.name);
    if (pot) assert.ok(difference(lab(p.hex), lab(pot.hex)) < 6, `${p.name} (${p.type}) ${p.hex}, pot ${pot.hex}`);
  }
});

test('alternatives: white ink gets a white paint, not a tinted wash', () => {
  for (const p of PAINTS.filter((p) => jobOf(p) === 'wash' && p.hex === '#ffffff')) assert.ok(alternatives(p)[0].distance! < 6, p.name);
});

test('alternatives: a wash stands in for a wash, and an opaque paint only when marked to be thinned', () => {
  for (const p of PAINTS.filter((x) => jobOf(x) === 'wash')) {
    const list = alternatives(p);
    for (const a of list) assert.ok(a.thin === true || a.paints.every((x) => jobOf(x) === 'wash'), `${p.id}: ${a.paints[0].id}`);
    // Citadel's own shades and one-coat paints that are sold now: the washes of three other makers, nothing to thin
    if (p.range === 'citadel' && !p.retired) {
      assert.equal(list.length, 3, p.id);
      assert.ok(list.every((a) => !a.thin && a.paints.every((x) => x.range !== 'citadel')), p.id);
    }
  }
  assert.ok(alternatives(paintNamed('Nuln Oil')!).every((a) => a.paints[0].name !== 'Stormvermin Fur'));
  // Another maker's wash in a colour Citadel has no wash for: the Citadel paint, thinned, and only that one
  const [pink, ...rest] = alternatives(paintById('ak:purple-ink')!);
  assert.deepEqual([pink.paints[0].name, pink.thin], ['Fulgrim Pink', true]);
  assert.ok(rest.every((a) => !a.thin));
  // Nothing that can't be thinned into a wash
  for (const p of PAINTS) for (const a of alternatives(p)) if (a.thin) assert.ok(!['Dry', 'Spray', 'Primer', 'Technical'].includes(a.paints[0].type), `${p.id}: ${a.paints[0].id}`);
  for (const p of PAINTS) for (const a of alternatives(p)) if (a.thin) assert.ok(jobOf(p) === 'wash' && p.range !== 'citadel' && a.paints[0].range === 'citadel', p.id);
});

test('alternatives: a Citadel paint first, then other makers, and NRM\'s own stand-ins', () => {
  for (const p of PAINTS) {
    const list = alternatives(p);
    if (jobOf(p) !== 'effect') assert.ok(list.length >= 2, p.id);
    if (p.range !== 'citadel' && jobOf(p) !== 'effect') assert.equal(list[0].paints[0].range, 'citadel', p.id);
    assert.ok(list.every((a) => a.paints.every((x) => x.id !== p.id && !x.retired)), p.id);
  }
  assert.deepEqual(alternatives(paintNamed('Vallejo MC: Ivory')!)[0].paints.map((p) => p.name), ['Screaming Skull', 'White Scar']);
  assert.ok(NRM_STAND_INS.size > 30);
});

/** The ids of the stand-ins for a paint: Citadel's, or those of other makers. */
const standIns = (id: string, from: 'citadel' | 'others') =>
  alternatives(paintById(id)!).filter((a) => (a.paints[0].range === 'citadel') === (from === 'citadel')).map((a) => a.paints[0].id);

test('alternatives: a black wash gets Nuln Oil first, a one-coat black gets Black Templar', () => {
  for (const [to, ids] of [
    ['citadel:nuln-oil', BLACK_WASHES.map((p) => p.id)],
    ['citadel:black-templar', ONE_COAT_BLACKS.map((p) => p.id)],
  ] as const) {
    for (const id of ids) {
      const [first] = alternatives(paintById(id)!);
      assert.deepEqual([first.paints.map((p) => p.id), first.thin], [[to], undefined], id);
    }
  }
  assert.equal(BLACK_WASHES.length, 9);
  assert.equal(ONE_COAT_BLACKS.length, 2);
  assert.ok([...BLACK_WASHES, ...ONE_COAT_BLACKS].every((p) => jobOf(p) === 'wash'));
});

test('alternatives: the other makers\' stand-ins for a black wash are the closest black washes still sold', () => {
  for (const p of [...BLACK_WASHES, paintById('citadel:nuln-oil')!, paintById('citadel:nuln-oil-gloss')!]) {
    const near = (x: typeof p) => difference(lab(p.hex), lab(x.hex));
    const closest = BLACK_WASHES.filter((x) => !x.retired && x.range !== p.range && x.range !== 'citadel').sort((a, b) => near(a) - near(b));
    const found = standIns(p.id, 'others');
    assert.deepEqual(found, closest.slice(0, p.range === 'citadel' ? 3 : 2).map((x) => x.id), p.id);
    assert.deepEqual(twice(found.map((id) => paintById(id)!.range)), [], p.id);
  }
});

const TEXTURES = [
  ['citadel:astrogranite-debris', ['citadel:astrogranite']],
  ['citadel:stirland-battlemire', ['citadel:stirland-mud']],
  ['citadel:armageddon-dunes', ['citadel:armageddon-dust']],
  ['citadel:mordant-earth', []],
] as const;

test('alternatives: a texture paint no longer sold gets the one sold in its place, or nothing', () => {
  for (const [id, to] of TEXTURES) {
    assert.deepEqual(standIns(id, 'citadel'), to, id);
    assert.deepEqual(standIns(id, 'others'), [], id);
  }
});

test('alternatives: a stand-in from a table says why, and gives no colour difference', () => {
  const told = [
    ...BLACK_WASHES.flatMap((p) => alternatives(p)),
    ...ONE_COAT_BLACKS.map((p) => alternatives(p)[0]),
    ...['citadel:nuln-oil', 'citadel:nuln-oil-gloss'].flatMap((id) => alternatives(paintById(id)!).filter((a) => a.paints[0].range !== 'citadel')),
    ...TEXTURES.flatMap(([id]) => alternatives(paintById(id)!)),
  ];
  for (const a of told) assert.ok(a.why && a.distance === undefined && !a.thin, a.paints[0].id);
});

test('mixes: paints are changed, added and left out', () => {
  const s = newStep('a', ['Layer'], '2:1', ['b']);
  assert.deepEqual(paintsOf(s), ['a', 'b']);
  assert.deepEqual(paintsOf(withPaint(s, 1, 'c')), ['a', 'c']);
  assert.deepEqual(paintsOf(withPaint(s, 2, 'c')), ['a', 'b', 'c']);
  assert.deepEqual(paintsOf(withPaint(s, 1, 'a')), ['a']);
  const one = withPaint(s, 0);
  assert.equal(one.paintId, 'b');
  assert.ok(!('mix' in one));
  assert.equal(withPaint(one, 0), one, 'the last paint stays');
  assert.deepEqual(palette([{ name: 'A', steps: [s] }]).map((p) => p.paintId), ['a', 'b']);
});

test('factions: ids are unique, "like" leads somewhere', () => {
  assert.deepEqual(twice(FACTIONS.map((f) => f.id)), []);
  for (const f of FACTIONS) {
    assert.deepEqual(twice(f.subfactions.map((s) => s.id)), [], f.id);
    assert.deepEqual(twice(f.subfactions.map((s) => s.name)), [], f.id);
    for (const s of f.subfactions) {
      assert.notEqual(s.id, f.id, 'a kill team named like its faction is the faction itself');
      for (const key of s.like ?? []) assert.ok(known(key), `${f.id}.${s.id}: ${key}`);
    }
  }
});

test('factions: subfactions and kill teams are listed by name', () => {
  const names = (id: string) => partsByName(factionOf(id)!).map((s) => s.name);
  assert.deepEqual(names('grey-knights').slice(0, 3), ['Blades of Victory', 'Exactors', 'Prescient Brethren']);
  assert.deepEqual(names('adepta-sororitas').slice(0, 3), ['Celestian Insidiants', 'Ecclesiarchy', 'Novitiates']);
  assert.ok(names('tau-empire').indexOf("Dal'yth Sept") < names('tau-empire').indexOf("D'yanoi Sept"));
});

test('factions: addresses from when 40k armies and kill teams were apart still work', () => {
  const at = (key?: string) => selectorKey(...(Object.values(parseSelector(key)) as [string?, string?]));
  assert.equal(at('orks.goffs'), 'orks.goffs');
  assert.equal(at('40k.orks.goffs'), 'orks.goffs');
  assert.equal(at('killteam.orks.kommandos'), 'orks.kommandos');
  assert.equal(at('killteam.grey-knights.grey-knights'), 'grey-knights');
  for (const nowhere of [undefined, '', '40k', 'killteam']) assert.equal(at(nowhere), '');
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
  for (const f of FACTIONS) assert.ok(presetGroups(PRESETS, f.id).length, f.id);
  const groups = presetGroups(PRESETS, 'space-marines', 'ultramarines');
  assert.equal(groups[0].title, 'Ultramarines');
  const ids = groups.flatMap((g) => g.presets.map((p) => p.id));
  assert.deepEqual(twice(ids), []);
  assert.deepEqual(presetGroups(PRESETS), []);
  // A kill team has the schemes of an army like it, and that army those of the kill team
  const titles = (...at: [string, string]) => presetGroups(PRESETS, ...at).map((g) => g.title);
  assert.ok(titles('space-marines', 'titus').includes('Ultramarines'));
  assert.ok(titles('chaos-space-marines', 'cultists-and-traitor-guard').includes('Blooded'));
});

test('presets: army schemes and model guides are apart, and no army loses its schemes to the guides', () => {
  assert.equal(ARMY_SCHEMES.length + GUIDES.length, PRESETS.length);
  for (const id of MODEL_GUIDES) assert.ok(PRESETS.some((p) => p.id === id), id);
  for (const f of FACTIONS) assert.ok(presetGroups(ARMY_SCHEMES, f.id).length, f.id);
  // Of the subfactions with any recipe, only these have nothing but painters' guides
  const parts = new Set(PRESETS.flatMap((p) => p.for).filter((k) => k.includes('.')));
  assert.deepEqual([...parts].filter((k) => !ARMY_SCHEMES.some((p) => p.for.includes(k))).sort(), [
    'astra-militarum.warpdivers', 'chaos-space-marines.creations-of-bile', 'death-guard.the-ferrymen', 'space-marines.celestial-lions',
  ]);
});

test('guides: found by part and effect', () => {
  const on = (topic: string) => GUIDES.filter((p) => zonesOn(p, TOPICS.find((t) => t.id === topic)!).length).map((p) => p.name);
  for (const t of TOPICS) assert.ok(on(t.id).length > 20, t.id);
  assert.ok(on('power').includes('Commissar with power sword'));
  assert.deepEqual(zonesOn({ ...GUIDES[0], zones: [
    { name: 'Thruster glow', steps: GUIDES[0].zones[0].steps, notes: '' }, { name: 'Basing (rocks with fire)', steps: GUIDES[0].zones[0].steps, notes: '' },
  ] }, TOPICS.find((t) => t.id === 'wear')!), [], '"thruster" is not rust');
});

test('presets: the example photos are there, and none without its preset', () => {
  const files = readdirSync(new URL('../../img/painting', import.meta.url)).map((f) => f.replace(/\.webp$/, ''));
  assert.deepEqual(files.sort(), PRESETS.filter((p) => photoOf(p.id)).map((p) => p.id).sort());
});

test('schemes: a new one has the usual zones, a preset is copied with its notes', () => {
  const empty = newScheme({}, 'Mine');
  assert.deepEqual(empty.zones.map((z) => z.name), Object.values(ZONES));
  const preset = presetGroups(PRESETS, 'space-marines', 'ultramarines')[0].presets[0];
  const s = newScheme(placeFor(preset, 'space-marines', 'ultramarines'), preset.name, preset);
  assert.equal(placeName(s), 'Space Marines: Ultramarines');
  assert.deepEqual(s.zones.map((z) => [z.name, z.notes, z.steps.map((x) => x.paintId)]), preset.zones.map((z) => [z.name, z.notes, z.steps.map((x) => x.paintId)]));
  assert.deepEqual(s.source, preset.source);
  s.zones[0].steps[0].techniques.push('Varnish');
  assert.ok(!preset.zones[0].steps[0].techniques.includes('Varnish'), 'changing a scheme leaves the preset as it was');
  assert.ok(rangesIn(s).length);
  assert.equal(placeName({ factionId: 'orks', subfactionId: 'custom', customName: 'Da Rusty Gitz' }), 'Orks: Da Rusty Gitz');
  assert.equal(placeName({}), 'No faction');
  // Without a chosen subfaction, a loaded preset goes where it belongs
  const kasrkin = PRESETS.find((p) => p.name.startsWith('Kasrkin') && p.for[0] === 'astra-militarum.cadian-shock-troops')!;
  assert.equal(placeName(placeFor(kasrkin, 'astra-militarum')), 'Astra Militarum: Kasrkin');
  assert.deepEqual(placeFor(preset, 'space-marines'), { factionId: 'space-marines', subfactionId: 'ultramarines' });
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
  const whole = newScheme({ factionId: 'orks' }, 'Orks');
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
  assert.throws(() => migrateScheme({ name: 'x' } as unknown as ColourScheme));
  assert.throws(() => migrateScheme({ ...whole, schemaVersion: 1, system: 'aos' } as unknown as ColourScheme));
  assert.throws(() => migrateScheme({ ...whole, schemaVersion: 99 }));
});

test('schemes: those saved for a 40k army or a kill team keep their place', () => {
  const now = newScheme({ factionId: 'orks', subfactionId: 'kommandos' }, 'Sneaky');
  const old = (system: string, factionId?: string, subfactionId?: string) =>
    migrateScheme({ ...now, schemaVersion: 1, system, factionId, subfactionId } as unknown as ColourScheme);
  assert.deepEqual(old('killteam', 'orks', 'kommandos'), now);
  assert.equal(placeName(old('40k', 'orks', 'goffs')), 'Orks: Goffs');
  assert.equal(placeName(old('killteam', 'death-guard', 'death-guard')), 'Death Guard');
  assert.equal(placeName({ ...old('killteam', 'orks', 'custom'), customName: 'Da Rusty Gitz' }), 'Orks: Da Rusty Gitz');
  assert.equal(placeName(old('killteam')), 'No faction');
  assert.ok(!('subfactionId' in old('killteam', 'death-guard', 'death-guard')) && !('system' in old('40k')));
});
