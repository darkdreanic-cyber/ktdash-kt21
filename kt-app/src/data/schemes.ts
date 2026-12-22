// Colour schemes and the factions they are for: names, and the presets that suit a choice of faction.
import { CUSTOM, SYSTEM_LABEL, paintsOf, parseSelector, selectorKey, type ColourScheme, type GameSystem, type PaintFaction, type PaintRangeId, type Preset, type Subfaction } from '../core/paint.ts';
import { FACTIONS_40K } from './factions-40k.ts';
import { FACTIONS_KILLTEAM } from './factions-killteam.ts';
import { paintById } from './paints/index.ts';

export const FACTIONS: Record<GameSystem, PaintFaction[]> = { '40k': FACTIONS_40K, killteam: FACTIONS_KILLTEAM };

export function factionOf(system: GameSystem, id: string | undefined): PaintFaction | undefined {
  return FACTIONS[system].find((f) => f.id === id);
}

export function subfactionOf(faction: PaintFaction | undefined, id: string | undefined): Subfaction | undefined {
  return faction?.subfactions.find((s) => s.id === id);
}

/** What a faction's parts are called, for labels. */
export function partWord(system: GameSystem): string {
  return system === '40k' ? 'Subfaction' : 'Kill Team';
}

/** "Space Marines", "Space Marines: Ultramarines", or your own name for a custom one. */
export function placeName(s: Pick<ColourScheme, 'system' | 'factionId' | 'subfactionId' | 'customName'>): string {
  const faction = factionOf(s.system, s.factionId);
  if (!faction) return SYSTEM_LABEL[s.system];
  const part = s.subfactionId === CUSTOM ? s.customName || 'Custom' : subfactionOf(faction, s.subfactionId)?.name;
  return part && part !== faction.name ? `${faction.name}: ${part}` : faction.name;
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

const isUnder = (key: string, above: string): boolean => key === above || key.startsWith(`${above}.`);

/** The presets for a choice of faction, those made for exactly that first. A preset is listed once. */
export function presetGroups(all: Preset[], system: GameSystem, factionId?: string, subfactionId?: string): PresetGroup[] {
  const faction = factionOf(system, factionId);
  if (!faction) return [];
  const listed = new Set<string>();
  // Those for the whole faction first, then in the order of its list (the well-known chapters before their successors)
  const parts = [selectorKey(system, faction.id), ...faction.subfactions.map((s) => selectorKey(system, faction.id, s.id))];
  const rank = new Map(all.map((p) => [p.id, Math.min(...p.for.map((k) => parts.indexOf(k)).filter((i) => i >= 0), parts.length)]));
  const group = (kind: PresetGroup['kind'], title: string, wanted: (key: string) => boolean): PresetGroup => {
    const presets = all.filter((p) => !listed.has(p.id) && p.for.some(wanted)).sort((a, b) => rank.get(a.id)! - rank.get(b.id)! || a.name.localeCompare(b.name));
    for (const p of presets) listed.add(p.id);
    return { kind, title, presets };
  };
  const here = selectorKey(system, factionId);
  if (!subfactionId) return [group('exact', faction.name, (k) => isUnder(k, here))].filter((g) => g.presets.length);
  const part = subfactionOf(faction, subfactionId);
  return [
    ...(part ? [group('exact', part.name, (k) => k === selectorKey(system, factionId, subfactionId))] : []),
    group('faction', `All ${faction.name}`, (k) => k === here),
    ...(part?.like ?? []).map((like) => {
      const at = parseSelector(like);
      const [f, s] = [factionOf(at.system, at.factionId), subfactionOf(factionOf(at.system, at.factionId), at.subfactionId)];
      return group('like', `${SYSTEM_LABEL[at.system]}: ${s?.name ?? f?.name}`, (k) => isUnder(k, like));
    }),
    group('other', `Other ${faction.name}`, (k) => isUnder(k, here)),
  ].filter((g) => g.presets.length);
}

/** Where a scheme made from a preset belongs: the chosen faction, else the one the preset is for. */
export function placeFor(preset: Preset, system: GameSystem, factionId?: string, subfactionId?: string, customName?: string): Pick<ColourScheme, 'system' | 'factionId' | 'subfactionId' | 'customName'> {
  if (subfactionId) return { system, factionId, subfactionId, ...(subfactionId === CUSTOM && customName && { customName }) };
  const here = selectorKey(system, factionId);
  return parseSelector(preset.for.find((k) => isUnder(k, here)) ?? here);
}
