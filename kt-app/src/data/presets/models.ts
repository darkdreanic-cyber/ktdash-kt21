// Which presets are painting guides for one model (Painting Guides on the Painting page) and which are the colours of an army
// (Factions), and the parts and effects the guides can be looked up by.
import type { Preset, PresetZone } from '../../core/paint.ts';
import { PRESETS } from './index.ts';

/** Guides for one character, vehicle or unit. The painters' own guides (Elminiaturista, NRM Paint) always are. */
export const MODEL_GUIDES: ReadonlySet<string> = new Set([
  'howling-griffons-apothecary-how-to-paint-citadel-miniatures-space-marines-p-610',
  'captain-white-dwarf-419-june-2017-pp-142-143',
  'librarian-white-dwarf-420-july-2017-pp-120-123',
  'librarian-display-eavy-metal-recipe-sheet-librarian',
  'chaplain-sons-of-ultramar-painting-guide-pp-77-79',
  'chaplain-on-bike-display-eavy-metal-recipe-sheet-primaris-chaplain-on-bike',
  'apothecary-sons-of-ultramar-painting-guide-pp-72-73',
  'techmarine-sons-of-ultramar-painting-guide-pp-91-93',
  'saint-celestine-white-dwarf-414-january-2017-pp-146-149',
  'forge-world-metalica-kataphron-breachers-white-dwarf-463-april-2021-pp-20-21',
  'forge-world-ryza-fulgurite-electro-priests-crusaders-of-the-machine-god-cult-mechanicus-painting-guide-pp-91-93',
  'armageddon-steel-legion-tanks-white-dwarf-519-december-2025-p-102',
  'commissar-how-to-paint-citadel-miniatures-astra-militarum-pp-173-247',
  'astra-militarum-tanks-jungle-camouflage-how-to-paint-citadel-miniatures-astra-militarum-pp-1088-1182',
  'eversor-assassin-battle-ready-codex-imperial-agents-10th-edition-pp-69-70',
  'vindicare-assassin-white-dwarf-440-march-2019-pp-102-103',
  'the-inexorable-pallid-hand-champion-white-dwarf-423-october-2017-pp-124-125',
  'emperors-children-fulgrim-white-dwarf-511-april-2025-pp-38-39',
  'khorne-flesh-hounds-white-dwarf-449-december-2019-p-67',
  'tzeentch-lord-of-change-white-dwarf-415-february-2017-pp-101-103',
  'nurgle-beast-of-nurgle-white-dwarf-426-january-2018-pp-138-140',
  'nurgle-great-unclean-one-display-eavy-metal-recipe-sheet-great-unclean-one',
  'ulthwe-wraithknight-white-dwarf-402-june-2013-p-120',
  'iyanden-farseer-white-dwarf-488-may-2023-p-7',
  'alaitoc-hemlock-wraithfighter-how-to-paint-citadel-miniatures-eldar-p-151',
  'yme-loc-hemlock-wraithfighter-how-to-paint-citadel-miniatures-eldar-p-152',
  'the-yncarne-white-dwarf-442-may-2019-pp-58-59',
  'maugan-ra-white-dwarf-483-december-2022-pp-88-89',
  'midnight-sorrow-starweaver-warriors-of-the-laughing-god-harlequins-painting-guide-pp-84-85',
  'midnight-sorrow-death-jester-white-dwarf-weekly-56-21-february-2015-pp-59-64',
  'veiled-path-starweaver-warhammer-visions-14-pp-198-199',
  'frozen-stars-starweaver-warriors-of-the-laughing-god-harlequins-painting-guide-pp-126-127',
  'dreaming-shadow-starweaver-warhammer-visions-14-pp-202-203',
  'haemonculus-warhammer-visions-9-pp-212-213',
  'succubus-warhammer-visions-9-pp-214-215',
  'archon-of-the-poisoned-tongue-white-dwarf-weekly-36-4-october-2014-pp-53-58',
  'flayed-skull-raider-raiders-of-commorragh-dark-eldar-painting-guide-p-83',
  'prophets-of-flesh-raider-raiders-of-commorragh-dark-eldar-painting-guide-pp-103-106',
  'flash-gitz-how-to-paint-citadel-miniatures-orks-2014-pp-451-518',
  'evil-sunz-wazdakka-gutsmek-white-dwarf-524-may-2026-pp-94-95',
  'evil-sunz-boomdakka-snazzwagon-white-dwarf-524-may-2026-pp-96-99',
  'deathskulls-big-mek-white-dwarf-483-december-2022-p-65',
  'squighogs-display-white-dwarf-478-july-2022-p-8',
  'necron-vehicles-and-ctan-white-dwarf-403-july-2013-pp-126-127',
  'purestrain-genestealers-how-to-paint-citadel-miniatures-genestealer-cults-p-13',
  'patriarch-how-to-paint-citadel-miniatures-genestealer-cults-pp-18-19',
  'evil-sunz-warboss-white-dwarf-527-august-2026-p-126',
  'genestealer-cults-mining-vehicle-white-dwarf-526-july-2026-p-35',
  'imperial-fists-apothecary-biologis-white-dwarf-526-july-2026-p-124',
  'knight-defender-deep-red-armour-white-dwarf-526-july-2026-p-97',
  'legio-honorum-warlord-titan-white-dwarf-525-june-2026-pp-118-119',
  'ork-mega-mekaknight-white-dwarf-525-june-2026-pp-120-121',
  'sanguinary-guard-lightning-blade-white-dwarf-526-july-2026-p-94',
  'warsmith-kravek-morne-white-dwarf-526-july-2026-p-124',
]);

export const isGuide = (p: Preset): boolean => p.source.kind === 'elminiaturista' || p.source.kind === 'nrm' || MODEL_GUIDES.has(p.id);

/** The colours of an army, a subfaction or a kill team. */
export const ARMY_SCHEMES = PRESETS.filter((p) => !isGuide(p));
/** How one model was painted. */
export const GUIDES = PRESETS.filter(isGuide);

export interface Topic {
  id: string;
  label: string;
  icon: string;
  /** Finds the zones of a guide that show it, by their names. */
  zone: RegExp;
}

const BASE = /^bas(e|ing)\b/i;

export const TOPICS: Topic[] = [
  {
    id: 'power', label: 'Power Weapons & Lightning', icon: 'bolt',
    zone: /\bpower (sword|weapon|axe|fist|maul|mace|spear|blade|claw|field)|lightning|crackl|\b(glow(ing)?|molten|energy|electric)\b.*\b(sword|blade|axe|claw|mace|spear|hammer)/i,
  },
  { id: 'glow', label: 'Plasma, Fire & Glow', icon: 'fire', zone: /plasma|glow|\bflames?\b|\bfire|lava|molten|energy|muzzle|spectral|torch|\blights?\b|lamps?\b|candle|lantern|electric/i },
  { id: 'faces', label: 'Faces & Skin', icon: 'user', zone: /\bfaces?\b|\bskin\b|\bflesh\b|\bhair\b|beard|\blips?\b|tattoo|\bscars?\b/i },
  { id: 'eyes', label: 'Eyes, Lenses & Gems', icon: 'eye', zone: /\beyes?\b|\blens(es)?\b|\bgems?\b|jewel|crystal|goggles|glasses|visor|\borb\b/i },
  { id: 'armour', label: 'Armour', icon: 'shield-alt', zone: /armour|carapace|shoulder pad|helmet/i },
  { id: 'metal', label: 'Metals & Weapons', icon: 'tools', zone: /metal|gold|silver|steel|bronze|brass|copper|chrome|\bgun\b|bolter|sword|\baxe\b|blade/i },
  { id: 'cloth', label: 'Cloth, Leather & Fur', icon: 'tshirt', zone: /\bcloth|robe|cloak|cape\b|tabard|coat\b|trousers|uniform|loincloth|banner|leather|\bstraps?\b|\bbelts?\b|pouch|\bfur\b|pelt|feather|\bwings?\b|sash|boots/i },
  { id: 'relics', label: 'Bone, Skulls & Parchment', icon: 'skull', zone: /parchment|purity|\bseals?\b|\bbones?\b|skull|\bhorns?\b|scroll|\bbooks?\b|\bteeth\b|\bclaws?\b/i },
  { id: 'wear', label: 'Rust, Damage & Blood', icon: 'tint', zone: /\brust|scratch|\bchips?\b|damage|weathering|\bdirt\b|\bblood\b(?! (red|vials?|tube|canister))|streaks|wounds?\b/i },
  { id: 'bases', label: 'Bases', icon: 'mountain', zone: BASE },
];

/** The zones of a guide that show a topic. Fire or rust on the base is found under Bases only. */
export function zonesOn(p: Preset, topic: Topic): PresetZone[] {
  return p.zones.filter((z) => z.steps.length && (topic.id === 'bases' || !BASE.test(z.name)) && topic.zone.test(z.name));
}
