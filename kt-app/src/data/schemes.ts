// Colour schemes and the factions they are for: names, and the presets that suit a choice of faction.
import { CUSTOM, paintsOf, parseSelector, selectorKey, type ColourScheme, type PaintFaction, type PaintRangeId, type Place, type Preset, type Subfaction } from '../core/paint.ts';
import { FACTIONS } from './factions.ts';
import { paintById } from './paints/index.ts';

export { FACTIONS };

export function factionOf(id: string | undefined): PaintFaction | undefined {
  return FACTIONS.find((f) => f.id === id);
}

export function subfactionOf(faction: PaintFaction | undefined, id: string | undefined): Subfaction | undefined {
  return faction?.subfactions.find((s) => s.id === id);
}

/** A faction's subfactions and kill teams by name, for lists; an apostrophe doesn't count (Dal'yth before D'yanoi). */
export function partsByName(faction: PaintFaction): Subfaction[] {
  const word = (s: Subfaction) => s.name.replace(/'/g, '');
  return [...faction.subfactions].sort((a, b) => word(a).localeCompare(word(b)));
}

/** "Space Marines", "Space Marines: Ultramarines", or your own name for a custom one. */
export function placeName(s: Place): string {
  const faction = factionOf(s.factionId);
  if (!faction) return 'No faction';
  const part = s.subfactionId === CUSTOM ? s.customName || 'Custom' : subfactionOf(faction, s.subfactionId)?.name;
  return part ? `${faction.name}: ${part}` : faction.name;
}

/** The ranges a scheme's paints come from. */
export function rangesIn(s: Pick<ColourScheme, 'zones'>): PaintRangeId[] {
  return [...new Set(s.zones.flatMap((z) => z.steps.flatMap(paintsOf).map((id) => paintById(id)?.range)).filter((r) => r !== undefined))];
}

export interface PresetGroup {
  /** Made for exactly this choice, for its whole faction, for an army like it, or for another part of the faction. */
  kind: 'exact' | 'faction' | 'like' | 'other';
  title: string;
  presets: Preset[];
}

/** Is a place this one, or a part of it? */
export const isUnder = (key: string, above: string): boolean => key === above || key.startsWith(`${above}.`);

/** The kill teams that are like a place, to find their schemes from there too. */
const LIKED_BY = new Map<string, string[]>();
for (const f of FACTIONS) {
  for (const s of f.subfactions) for (const like of s.like ?? []) LIKED_BY.set(like, [...(LIKED_BY.get(like) ?? []), selectorKey(f.id, s.id)]);
}

/** The presets for a choice of faction, those made for exactly that first. A preset is listed once. */
export function presetGroups(all: Preset[], factionId?: string, subfactionId?: string): PresetGroup[] {
  const faction = factionOf(factionId);
  if (!faction) return [];
  const listed = new Set<string>();
  // Those for the whole faction first, then in the order of its list (the well-known chapters before their successors)
  const parts = [faction.id, ...faction.subfactions.map((s) => selectorKey(faction.id, s.id))];
  const rank = new Map(all.map((p) => [p.id, Math.min(...p.for.map((k) => parts.indexOf(k)).filter((i) => i >= 0), parts.length)]));
  const group = (kind: PresetGroup['kind'], title: string, wanted: (key: string) => boolean): PresetGroup => {
    const presets = all.filter((p) => !listed.has(p.id) && p.for.some(wanted)).sort((a, b) => rank.get(a.id)! - rank.get(b.id)! || a.name.localeCompare(b.name));
    for (const p of presets) listed.add(p.id);
    return { kind, title, presets };
  };
  if (!subfactionId) return [group('exact', faction.name, (k) => isUnder(k, faction.id))].filter((g) => g.presets.length);
  const part = subfactionOf(faction, subfactionId);
  const here = selectorKey(faction.id, subfactionId);
  return [
    ...(part ? [group('exact', part.name, (k) => k === here)] : []),
    group('faction', `All ${faction.name}`, (k) => k === faction.id),
    ...(part ? [...(part.like ?? []), ...LIKED_BY.get(here) ?? []] : []).map((like) => {
      const at = parseSelector(like);
      const f = factionOf(at.factionId);
      return group('like', (subfactionOf(f, at.subfactionId) ?? f)!.name, (k) => isUnder(k, like));
    }),
    group('other', `Other ${faction.name}`, (k) => isUnder(k, faction.id)),
  ].filter((g) => g.presets.length);
}

/** Where a scheme made from a preset belongs: the chosen subfaction, else the one the preset is for (the one it is named after, if it is for several). */
export function placeFor(preset: Preset, factionId?: string, subfactionId?: string, customName?: string): Place {
  if (subfactionId) return { factionId, subfactionId, ...(subfactionId === CUSTOM && customName && { customName }) };
  const keys = preset.for.filter((k) => isUnder(k, factionId ?? ''));
  const named = keys.find((k) => {
    const part = subfactionOf(factionOf(factionId), parseSelector(k).subfactionId);
    return part && preset.name.includes(part.name);
  });
  return parseSelector(named ?? keys[0] ?? factionId);
}
