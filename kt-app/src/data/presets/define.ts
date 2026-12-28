// How a preset is written. Paints are named as in recipes: "Macragge Blue" is Citadel, "Macragge Blue (Air)" its Air version
// (also Dry, Spray, and Old for paints sold before 2012), "Pro Acryl: Rich Gold" another range. A step is
// "paint | technique | note"; several techniques, or paints that are mixed, are joined with " + ". Technique and note can be left out.
//
//   preset('Ultramarines', ['space-marines.ultramarines'], { kind: 'white-dwarf', title: 'White Dwarf 467 (August 2021), p. 62' }, [
//     ['primary: blue armour', ['Macragge Blue | Basecoat', 'Nuln Oil | Recess Shade | in the recesses only'], 'Two thin coats.'],
//     ['Eye lenses', ['Mephiston Red']],
//   ]),
//
// A name or a source that changes keeps its old id, as the last argument: preset('Goffs', [...], { ..., title: '..., pp. 30-32' }, [...], 'goffs-white-dwarf-454-may-2020-pp-30-31')
import { slug } from '../../core/ids.ts';
import { TECHNIQUES, ZONES, type PaintStep, type Preset, type SchemeSource, type Technique } from '../../core/paint.ts';
import { paintNamed } from '../paints/index.ts';

/** The painters whose own guides are used (see NOTICE.md). */
export const ELMINIATURISTA: SchemeSource = { kind: 'elminiaturista', title: 'Elminiaturista' };
export const NRM_PAINT: SchemeSource = { kind: 'nrm', title: 'NRM Paint' };

/** A zone: its name, the steps in order and, if any, notes. "primary", "cloth: robes" and so on give it a standard name. */
export type ZoneText = [name: string, steps: string[], notes?: string];

function readStep(text: string): Omit<PaintStep, 'id'> {
  const [names, techniques, ...note] = text.split('|').map((s) => s.trim());
  const [paintId, ...mix] = names.split(' + ').map((name) => {
    const paint = paintNamed(name);
    if (!paint) throw new Error(`Unknown paint "${name}"`);
    return paint.id;
  });
  const tags = techniques ? techniques.split(' + ') : [];
  const odd = tags.find((t) => !TECHNIQUES.includes(t as Technique));
  if (odd) throw new Error(`Unknown technique "${odd}" for ${names}`);
  return { paintId, ...(mix.length && { mix }), techniques: tags as Technique[], note: note.join(' | ') };
}

function zoneName(text: string): string {
  const [, key, part] = text.match(/^([a-z]+)(?:: (.+))?$/) ?? [];
  const standard = ZONES[key as keyof typeof ZONES] as string | undefined;
  if (!standard) return text;
  return part ? `${standard} (${part.replace(/ \((.*?)\)/g, ', $1')})` : standard;
}

/** `name` is what the card shows; it and the source make the id, so two schemes for the same army need different sources.
 *  `was` is the id the recipe had before its name or source changed: its photo, MODEL_GUIDES and every saved copy go by that id. */
export function preset(name: string, keys: string[], source: SchemeSource, zones: ZoneText[], was?: string): Preset {
  try {
    return {
      id: was ?? slug(`${name} ${source.kind === 'standard' ? '' : source.title}`), name, for: keys, source,
      zones: zones.map(([zone, steps, notes]) => ({ name: zoneName(zone), steps: steps.map(readStep), notes: notes ?? '' })),
    };
  } catch (e) {
    throw new Error(`Preset "${name}": ${(e as Error).message}`, { cause: e });
  }
}
