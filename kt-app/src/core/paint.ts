// Paints, colour schemes and the presets they start from. Colour schemes belong to no edition: the same model is painted
// the same way whichever rules it is used with.
import { difference, lab } from './colour.ts';
import { nowIso, uid } from './ids.ts';

export const SCHEME_SCHEMA_VERSION = 3;

export type PaintRangeId =
  | 'citadel' | 'ak' | 'vallejo-model' | 'vallejo-game' | 'vallejo-air' | 'army-painter' | 'tone-pro' | 'pro-acryl' | 'scalecolor' | 'metal-alchemy'
  | 'instant-colours' | 'fantasy-games' | 'green-stuff-world' | 'inks-oils' | 'two-thin-coats' | 'p3' | 'ionic' | 'ttcombat';

export type PaintType =
  | 'Base' | 'Layer' | 'Tone' | 'Matte' | 'Metallic' | 'Shade' | 'Glaze' | 'Contrast' | 'Instant' | 'Transparent' | 'Dry' | 'Air' | 'Technical'
  | 'Fluorescent' | 'Primer' | 'Spray' | 'Classic';

export interface Paint {
  /** `<range>:<name>`; saved schemes refer to it, so it must not change. */
  id: string;
  name: string;
  brand: string;
  range: PaintRangeId;
  type: PaintType;
  hex: string;
  /** Of a shade or one-coat paint: how light it is on raised areas and how dark where it gathers. */
  tones?: [light: string, dark: string];
  metallic?: true;
  /** No longer in the maker's shop. */
  retired?: true;
}

/** Technique tags for the steps of a recipe. */
export const TECHNIQUES = [
  'Undercoat', 'Basecoat', 'Wash', 'Recess Shade', 'Layer', 'Edge Highlight', 'Drybrush', 'Glaze', 'Contrast', 'Slapchop', 'Airbrush', 'Wet Blend', 'Stipple',
  'Texture', 'Effect', 'Varnish',
] as const;
export type Technique = (typeof TECHNIQUES)[number];

/** Tags of before, and what each is read as. A tag is stored as this text, in saved schemes, backups and scheme files, so an entry here is
 *  never removed. To rename or split a tag, add its old text here, raise SCHEME_SCHEMA_VERSION (with a step in migrations.ts) and add a
 *  database version in db.ts: the screens read the stored schemes as they are. */
export const OLD_TECHNIQUES: ReadonlyMap<unknown, Technique> = new Map([
  ['Wash / Recess Shade', 'Wash'],
  ['Contrast / Slapchop', 'Contrast'],
]);

/** The tags of a stored step, in the order they were saved: a recipe may name them in another order than the list. An old tag is read as
 *  the new one; a tag twice, or a text that is no tag, is dropped. */
export function readTechniques(raw: unknown): Technique[] {
  if (!Array.isArray(raw)) return [];
  return [...new Set(raw.map((t: unknown) => OLD_TECHNIQUES.get(t) ?? t))].filter((t): t is Technique => TECHNIQUES.includes(t as Technique));
}

/** The usual parts of a miniature: what a new scheme starts with. */
export const ZONES = {
  primary: 'Primary Armour',
  secondary: 'Secondary / Trim',
  accent: 'Accent / Details',
  cloth: 'Cloth / Undersuit',
  metal: 'Weapon / Metallics',
  shade: 'Shade / Wash',
  highlight: 'Highlight',
  basing: 'Basing',
} as const;
export type StandardZone = keyof typeof ZONES;

export interface PaintStep {
  id: string;
  paintId: string;
  /** Other paints mixed into it; the note says how much of each. */
  mix?: string[];
  techniques: Technique[];
  note: string;
}

export interface SchemeZone {
  id: string;
  name: string;
  steps: PaintStep[];
  /** Recipe notes: thinning, mixes, brush or airbrush tips, order. */
  notes: string;
}

/** The kinds of recipe, and what the filter calls them. The last two are painters whose guides name their own paints. */
export const SOURCE_KINDS = {
  'white-dwarf': 'White Dwarf', book: 'Books', guide: 'Citadel Guides', elminiaturista: 'Elminiaturista', nrm: 'NRM Paint', standard: 'Usual Colours',
} as const;
export type SourceKind = keyof typeof SOURCE_KINDS;

export interface SchemeSource {
  /** Where the recipe is from; "standard" are the usual colours, not a recipe from a book. */
  kind: SourceKind;
  title: string;
}

export interface ColourScheme {
  id: string;
  schemaVersion: number;
  name: string;
  factionId?: string;
  /** A subfaction or kill team, or CUSTOM. */
  subfactionId?: string;
  /** The name of your own subfaction, when `subfactionId` is CUSTOM. */
  customName?: string;
  zones: SchemeZone[];
  presetId?: string;
  source?: SchemeSource;
  createdAt: string;
  updatedAt: string;
}

/** The "Custom / Homebrew" choice, in every faction. */
export const CUSTOM = 'custom';

export interface Subfaction {
  id: string;
  name: string;
  killTeam?: true;
  /** Kill teams: selector keys whose schemes suit them too, and the other way round. */
  like?: string[];
}

export interface PaintFaction {
  id: string;
  name: string;
  /** Imperium, Chaos, Xenos */
  group: string;
  subfactions: Subfaction[];
}

export interface PresetZone { name: string; steps: Omit<PaintStep, 'id'>[]; notes: string }

export interface Preset {
  id: string;
  name: string;
  /** Selector keys it is for: "space-marines.ultramarines", or "necrons" for the whole faction. */
  for: string[];
  source: SchemeSource;
  zones: PresetZone[];
}

/** Where a scheme belongs: a faction, a part of it, or your own part. */
export type Place = Pick<ColourScheme, 'factionId' | 'subfactionId' | 'customName'>;

/** `faction.subfaction`, as far as it is chosen. Used in addresses and in the presets. */
export function selectorKey(factionId?: string, subfactionId?: string): string {
  return [factionId, factionId && subfactionId].filter(Boolean).join('.');
}

/** Also reads the addresses from when 40k armies and kill teams were apart: "40k.orks.goffs", "killteam.grey-knights.grey-knights". */
export function parseSelector(key: string | undefined): { factionId?: string; subfactionId?: string } {
  const [factionId, subfactionId] = (key ?? '').replace(/^(40k|killteam)(\.|$)/, '').split('.');
  return { factionId: factionId || undefined, subfactionId: subfactionId && subfactionId !== factionId ? subfactionId : undefined };
}

export function newStep(paintId: string, techniques: Technique[] = [], note = '', mix?: string[]): PaintStep {
  return { id: uid('step'), paintId, ...(mix?.length && { mix }), techniques, note };
}

/** The paints of a step: the one it is named after, then those mixed in. */
export function paintsOf(s: Pick<PaintStep, 'paintId' | 'mix'>): string[] {
  return [s.paintId, ...(s.mix ?? [])];
}

/** A step with the paint at one place (0 is the one it is named after) changed, added behind the last, or without `paintId` left out. */
export function withPaint(s: PaintStep, at: number, paintId?: string): PaintStep {
  const paints = paintsOf(s);
  paints.splice(at, 1, ...(paintId ? [paintId] : []));
  const [first, ...mix] = new Set(paints);
  if (!first) return s;
  const { mix: _, ...rest } = s;
  return { ...rest, paintId: first, ...(mix.length > 0 && { mix }) };
}

export function newZone(name: string): SchemeZone {
  return { id: uid('zone'), name, steps: [], notes: '' };
}

/** An empty scheme with the default zones, or a copy of a preset. */
export function newScheme(at: Place, name: string, preset?: Preset): ColourScheme {
  const now = nowIso();
  return {
    id: uid('scheme'), schemaVersion: SCHEME_SCHEMA_VERSION, name, ...at,
    zones: preset
      ? preset.zones.map((z) => ({ ...newZone(z.name), notes: z.notes, steps: z.steps.map((s) => newStep(s.paintId, [...s.techniques], s.note, s.mix && [...s.mix])) }))
      : Object.values(ZONES).map(newZone),
    ...(preset && { presetId: preset.id, source: preset.source }),
    createdAt: now, updatedAt: now,
  };
}

/** The technique a paint is made for, for a step that was just added. */
export function suggestTechnique(p: Paint, first: boolean): Technique {
  const own: Partial<Record<PaintType, Technique>> = {
    Primer: 'Undercoat', Spray: 'Undercoat', Shade: 'Wash', Contrast: 'Contrast', Instant: 'Contrast', Dry: 'Drybrush', Glaze: 'Glaze',
    Transparent: 'Glaze', Technical: 'Effect', Air: 'Airbrush',
  };
  return own[p.type] ?? (first ? 'Basecoat' : 'Layer');
}

/** Move an item one place; the same list when it is already at that end. */
export function moved<T extends { id: string }>(list: T[], id: string, by: -1 | 1): T[] {
  const at = list.findIndex((x) => x.id === id);
  const to = at + by;
  if (at < 0 || to < 0 || to >= list.length) return list;
  const next = [...list];
  [next[at], next[to]] = [next[to], next[at]];
  return next;
}

export function changed<T extends { id: string }>(list: T[], id: string, fn: (x: T) => T): T[] {
  return list.map((x) => (x.id === id ? fn(x) : x));
}

/** Each paint of a scheme once, in order of use, with the zones it is used in. */
export function palette(zones: { name: string; steps: Pick<PaintStep, 'paintId' | 'mix'>[] }[]): { paintId: string; zones: string[] }[] {
  const uses = new Map<string, string[]>();
  for (const z of zones) {
    for (const id of z.steps.flatMap(paintsOf)) {
      const names = uses.get(id) ?? [];
      if (!names.includes(z.name)) names.push(z.name);
      uses.set(id, names);
    }
  }
  return [...uses].map(([paintId, names]) => ({ paintId, zones: names }));
}

/** Paints that do the same job: a wash is no stand-in for a base paint, nor a gold for a yellow. */
type Job = 'metallic' | 'wash' | 'effect' | 'paint';

export function jobOf(p: Paint): Job {
  if (p.metallic) return 'metallic';
  if (['Shade', 'Glaze', 'Contrast', 'Instant', 'Transparent'].includes(p.type)) return 'wash';
  return p.type === 'Technical' ? 'effect' : 'paint';
}

export interface Match {
  paint: Paint;
  /** CIEDE2000 */
  distance: number;
  sameJob: boolean;
}

/** The paints most like one, best first; those that do the same job come before those that don't. */
export function similarPaints(to: Paint, among: Paint[], count = 8): Match[] {
  const target = lab(to.hex);
  const job = jobOf(to);
  return among
    .filter((p) => p.id !== to.id && !p.retired && jobOf(p) !== 'effect')
    .map((paint) => ({ paint, distance: difference(target, lab(paint.hex)), sameJob: jobOf(paint) === job }))
    .sort((a, b) => Number(b.sameJob) - Number(a.sameJob) || a.distance - b.distance)
    .slice(0, count);
}

export function matchWord(distance: number): string {
  return distance < 2.5 ? 'Nearly the same' : distance < 6 ? 'Close' : distance < 12 ? 'Similar' : 'Different';
}
