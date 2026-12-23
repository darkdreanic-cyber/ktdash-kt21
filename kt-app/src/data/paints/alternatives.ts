// Stand-ins for a paint: the closest Citadel paint first, then the closest ones of other makers. A Citadel paint gets other makers' only.
import { jobOf, similarPaints, type Paint, type PaintType } from '../../core/paint.ts';
import { RANGES, paintById, paintNamed, rangeOf } from './index.ts';

const listed = (id: string): Paint => paintById(id) ?? (() => { throw new Error(`Unknown paint "${id}"`); })();

/** What each maker sells as its black wash, as Nuln Oil is Citadel's. Their colours are stored as brown-greys, so colour alone matches them to browns. */
export const BLACK_WASHES: Paint[] = [
  'vallejo-model:black-wash-model-wash', 'vallejo-game:black-wash', 'army-painter:dark-tone', 'army-painter:dark-tone-warpaints', 'pro-acryl:black-wash',
  'green-stuff-world:atramentum-black-wash-ink', 'two-thin-coats:oblivion-black-wash', 'ttcombat:black-wash', 'citadel:old-badab-black-wash',
].map(listed);

/** One-coat blacks, as Black Templar is Citadel's. */
export const ONE_COAT_BLACKS: Paint[] = ['ak:black-quick-gen', 'army-painter:grim-black-speedpaint'].map(listed);

const NULN_OIL = listed('citadel:nuln-oil');
const BLACK_TEMPLAR = listed('citadel:black-templar');
/** Black washes by name: their other makers' stand-ins are black washes too. */
const LIKE_NULN_OIL = [...BLACK_WASHES, NULN_OIL, listed('citadel:nuln-oil-gloss')];

const namedFor = (why: string) => (paint: Paint): Alternative => ({ paints: [paint], why });
const blackWash = namedFor('Both are their maker\'s black wash');
const oneCoatBlack = namedFor('Both are their maker\'s one-coat black');
const texture = namedFor('The texture paint Citadel sells in its place');

/** For a Citadel texture paint no longer sold: the one sold in its place. Citadel has no other black crackle paint. */
const TEXTURES = new Map(([
  ['citadel:astrogranite-debris', 'citadel:astrogranite'], ['citadel:stirland-battlemire', 'citadel:stirland-mud'],
  ['citadel:armageddon-dunes', 'citadel:armageddon-dust'], ['citadel:mordant-earth'],
] as [string, string?][]).map(([old, now]): [string, Alternative[]] => [listed(old).id, now ? [texture(listed(now))] : []]));

export interface Alternative {
  /** One paint, or the ones to mix. */
  paints: Paint[];
  /** The parts of a mix, "1:1". */
  ratio?: string;
  /** CIEDE2000; missing where the stand-in is named, by a painter or for the reason in `why`, not picked by colour. */
  distance?: number;
  /** Why it was named, in a short sentence. */
  why?: string;
  /** An opaque paint in place of a wash: it only does that job thinned. */
  thin?: true;
}

/** What NRM Paint uses in place of Vallejo Model Color: `Vallejo paint: Citadel paint, or a mix | parts`. */
const NRM_LIST = `
Ivory: Screaming Skull + White Scar | 1:1
Red Leather: Doombull Brown + Khorne Red | 1:1
English Uniform: XV-88
Vermilion: Evil Sunz Scarlet
Buff: Screaming Skull
Basalt Grey: Mechanicus Standard Grey
Intermediate Blue: Dawnstone
French Mirage Blue: Dawnstone + Incubi Darkness | 2:1
Amaranth Red: Troll Slayer Orange
Dark Sea Blue: Incubi Darkness
Deep Green: Warpstone Glow
Light Green: Warpstone Glow + Moot Green | 1:1
Emerald: Sotek Green
Golden Olive: Elysian Green
Lemon Yellow: Yriel Yellow
Yellow Green: Yriel Yellow + Moot Green | 2:1
Silver Grey: Ulthuan Grey
Tan Yellow: Karak Stone + Ratskin Flesh | 1:1
Yellow Ochre: Balor Brown
Orange Brown: Squig Orange
Royal Purple: Naggaroth Night
Purple: Xereus Purple
Ice Yellow: Dorn Yellow
Pink: Fulgrim Pink
Cavalry Brown: Doombull Brown
Golden Yellow: Averland Sunset + Yriel Yellow + Dorn Yellow | 1:1:1
Dark Sea Grey: Celestra Grey + Administratum Grey | 1:1
Gold Brown: Averland Sunset + XV-88 | 2:1
Olive Green: Skarsnik Green
Basic Skin Tone: Screaming Skull + White Scar + Kislev Flesh | 1:1:2
Blue Violet: Xereus Purple + Temple Guard Blue | 1:1
Camouflage Middle Brown: Dryad Bark + Mournfang Brown | 1:1
Pale Blue: Ionrach Skin + Incubi Darkness | 4:1
Dark Sand: Ushabti Bone + Zandri Dust | 1:1
Lime Green: Moot Green
Japanese Uniform: Balor Brown
Camouflage Black Brown: Dryad Bark + Abaddon Black | 3:1`;

export const NRM_STAND_INS = new Map(NRM_LIST.trim().split('\n').map((line): [string, Alternative] => {
  const [, name, mix, ratio] = line.match(/^(.+?): (.+?)(?: \| (.+))?$/)!;
  const named = (text: string) => paintNamed(text) ?? (() => { throw new Error(`Unknown paint "${text}"`); })();
  return [named(`Vallejo MC: ${name}`).id, { paints: mix.split(' + ').map(named), ...(ratio && { ratio }) }];
}));

const found = new Map<string, Alternative[]>();

/** The closest Citadel paint, or the one a painter named, and the closest of two or three other ranges. For a Citadel paint: other ranges only. */
export function alternatives(paint: Paint): Alternative[] {
  const known = found.get(paint.id);
  if (known) return known;
  const best = RANGES.filter((r) => r.id !== paint.range).flatMap((r) => similarPaints(paint, r.paints, 1)).filter((m) => m.sameJob)
    .sort((a, b) => a.distance - b.distance).map((m): Alternative => ({ paints: [m.paint], distance: m.distance }));
  const isCitadel = (a: Alternative) => a.paints[0].range === 'citadel';
  // Not for Citadel's own washes: `best` has no Citadel paint for them, and an opaque pot of their colour is no stand-in when the other makers have washes
  const citadel = NRM_STAND_INS.get(paint.id) ?? (paint.range === 'citadel' ? undefined
    : BLACK_WASHES.includes(paint) ? blackWash(NULN_OIL) : ONE_COAT_BLACKS.includes(paint) ? oneCoatBlack(BLACK_TEMPLAR) : thinned(paint, best.find(isCitadel)));
  const count = citadel ? 2 : 3;
  const others = LIKE_NULN_OIL.includes(paint)
    ? similarPaints(paint, BLACK_WASHES.filter((p) => p.range !== paint.range), count).map((m) => blackWash(m.paint))
    : best.filter((a) => !isCitadel(a)).slice(0, count);
  const list = [...(citadel ? [citadel] : paint.retired && paint.range === 'citadel' ? inOwnRange(paint) : []), ...others];
  found.set(paint.id, list);
  return list;
}

/** No stand-in for a wash, even thinned: a Dry paint is a thick paste, the others are no paint to brush into a recess. */
const NO_WASH: ReadonlySet<PaintType> = new Set(['Dry', 'Spray', 'Primer', 'Technical']);

/** For another maker's wash. Citadel has no wash in some colours, white for one: then a paint of that colour, to be thinned, is the better stand-in. */
function thinned(paint: Paint, wash?: Alternative): Alternative | undefined {
  if (jobOf(paint) !== 'wash' || (wash?.distance ?? 99) < 12) return wash;
  const [match] = similarPaints(paint, rangeOf('citadel').paints.filter((p) => jobOf(p) === 'paint' && !NO_WASH.has(p.type)), 1);
  return match && match.distance < 6 ? { paints: [match.paint], distance: match.distance, thin: true } : wash;
}

/** For a paint no longer sold: its maker's closest one that is, or the one named for it. */
function inOwnRange(paint: Paint): Alternative[] {
  const named = TEXTURES.get(paint.id) ?? (BLACK_WASHES.includes(paint) ? [blackWash(NULN_OIL)] : undefined);
  if (named) return named;
  return similarPaints(paint, rangeOf(paint.range).paints, 1).map((m) => ({ paints: [m.paint], distance: m.distance }));
}
