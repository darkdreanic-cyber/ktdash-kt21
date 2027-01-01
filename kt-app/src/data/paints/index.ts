// All paint ranges together, and finding a paint by the way recipes write it.
import { slug } from '../../core/ids.ts';
import type { Paint, PaintRangeId, PaintType } from '../../core/paint.ts';
import { AK } from './ak.ts';
import { ARMY_PAINTER } from './army-painter.ts';
import { CITADEL } from './citadel.ts';
import type { PaintRange } from './define.ts';
import { FANTASY_GAMES } from './fantasy-games.ts';
import { GREEN_STUFF_WORLD } from './green-stuff-world.ts';
import { INKS_OILS } from './inks-oils.ts';
import { INSTANT_COLOURS } from './instant-colours.ts';
import { IONIC } from './ionic.ts';
import { METAL_ALCHEMY } from './metal-alchemy.ts';
import { P3 } from './p3.ts';
import { PRO_ACRYL } from './pro-acryl.ts';
import { SCALECOLOR } from './scalecolor.ts';
import { TONE_PRO } from './tone-pro.ts';
import { TTCOMBAT } from './ttcombat.ts';
import { TWO_THIN_COATS } from './two-thin-coats.ts';
import { VALLEJO_AIR } from './vallejo-air.ts';
import { VALLEJO_GAME } from './vallejo-game.ts';
import { VALLEJO_MODEL } from './vallejo-model.ts';

export const RANGES: PaintRange[] = [
  CITADEL, AK, VALLEJO_MODEL, VALLEJO_GAME, VALLEJO_AIR, ARMY_PAINTER, TONE_PRO, PRO_ACRYL, SCALECOLOR, METAL_ALCHEMY, INSTANT_COLOURS, FANTASY_GAMES,
  GREEN_STUFF_WORLD, TWO_THIN_COATS, P3, IONIC, TTCOMBAT, INKS_OILS,
];

/** What the row of ranges calls each: the maker first (WP-116). Not `short`: recipes name their paints by that ("AK: White", see paintNamed). */
export const RANGE_NAMES: Record<PaintRangeId, string> = {
  citadel: 'Games Workshop Citadel', ak: 'AK Interactive 3rd Gen', 'vallejo-model': 'Vallejo Model Color', 'vallejo-game': 'Vallejo Game Color', 'vallejo-air': 'Vallejo Air',
  'army-painter': 'The Army Painter', 'tone-pro': 'Games Workshop Tone Pro', 'pro-acryl': 'Monument Hobbies Pro Acryl', scalecolor: 'Scale75 Scalecolor',
  'metal-alchemy': 'Scale75 Metal & Alchemy', 'instant-colours': 'Scale75 Instant Colours', 'fantasy-games': 'Scale75 Fantasy & Games', 'green-stuff-world': 'Green Stuff World',
  'two-thin-coats': 'Trans Atlantis Games Two Thin Coats', p3: 'Steamforged Games P3', ionic: 'AMMO by Mig and Big Child Creatives Ionic', ttcombat: 'TTCombat Washes',
  'inks-oils': 'Several makers: Inks, Oils & Pigments',
};

export const PAINTS: Paint[] = RANGES.flatMap((r) => r.paints);

const BY_ID = new Map(PAINTS.map((p) => [p.id, p]));

export function paintById(id: string): Paint | undefined {
  return BY_ID.get(id);
}

export function rangeOf(id: PaintRangeId): PaintRange {
  return RANGES.find((r) => r.id === id)!;
}

/** The type/finish filter of the paint picker. */
export const FINISHES: { id: string; label: string; types?: PaintType[] }[] = [
  { id: 'base', label: 'Base', types: ['Base'] },
  { id: 'layer', label: 'Layer', types: ['Layer'] },
  { id: 'tone', label: 'Tone', types: ['Tone'] },
  { id: 'matte', label: 'Matte', types: ['Matte', 'Fluorescent'] },
  { id: 'metallic', label: 'Metallic' },
  { id: 'shade', label: 'Shade / Wash', types: ['Shade', 'Glaze', 'Transparent'] },
  { id: 'contrast', label: 'Contrast / Instant', types: ['Contrast', 'Instant'] },
  { id: 'dry', label: 'Dry', types: ['Dry'] },
  { id: 'air', label: 'Air', types: ['Air'] },
  { id: 'technical', label: 'Technical', types: ['Technical'] },
  { id: 'primer', label: 'Primer / Spray', types: ['Primer', 'Spray'] },
  { id: 'classic', label: 'Classic (before 2012)', types: ['Classic'] },
];

export function hasFinish(p: Paint, finish: string): boolean {
  return finish === 'metallic' ? !!p.metallic : !!FINISHES.find((f) => f.id === finish)?.types?.includes(p.type);
}

const PREFIXES: Record<string, string> = { air: 'air-', dry: 'dry-', spray: 'spray-', old: 'old-', amp: 'amp-' };

/**
 * A paint as recipes write it: "Macragge Blue" (Citadel), "Macragge Blue (Air)" (also Dry, Spray, and Old for the paints
 * sold before 2012), "Pro Acryl: Rich Gold", "AK: Basalt Grey" or "Vallejo MC: Ice Yellow".
 */
export function paintNamed(text: string): Paint | undefined {
  const [, rangeName, rest] = text.match(/^(?:([^:]+): )?(.+)$/) ?? [];
  const range = rangeName ? RANGES.find((r) => [r.label, r.short].includes(rangeName)) : CITADEL;
  const [, name, kind] = rest?.match(/^(.+?)(?: \((Air|Dry|Spray|Old|AMP)\))?$/) ?? [];
  if (!range || !name) return undefined;
  // Citadel's ids have the kind in front, those of other ranges behind
  return paintById(`${range.id}:${slug(rest)}`) ?? paintById(`${range.id}:${kind ? PREFIXES[kind.toLowerCase()] : ''}${slug(name)}`);
}
