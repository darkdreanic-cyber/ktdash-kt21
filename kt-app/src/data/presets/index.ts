// All preset colour schemes. To add some, put them in one of these files or in a new one listed here.
import type { Preset } from '../../core/paint.ts';
import { AELDARI_PRESETS } from './aeldari.ts';
import { CHAOS_PRESETS } from './chaos.ts';
import { GUIDE_CHAOS_PRESETS } from './guides-chaos.ts';
import { GUIDE_IMPERIUM_PRESETS } from './guides-imperium.ts';
import { GUIDE_SPACE_MARINE_PRESETS } from './guides-space-marines.ts';
import { GUIDE_XENOS_PRESETS } from './guides-xenos.ts';
import { IMPERIUM_PRESETS } from './imperium.ts';
import { KILLTEAM_CHAOS_XENOS_PRESETS } from './killteam-chaos-xenos.ts';
import { KILLTEAM_IMPERIUM_PRESETS } from './killteam-imperium.ts';
import { NECRON_TYRANID_CULT_PRESETS } from './necrons-tyranids-cults.ts';
import { ORK_TAU_VOTANN_PRESETS } from './orks-tau-votann.ts';
import { SPACE_MARINE_PRESETS_2 } from './space-marines-2.ts';
import { SPACE_MARINE_PRESETS } from './space-marines.ts';
import { WHITE_DWARF_525_527_PRESETS } from './white-dwarf-525-527.ts';

export const PRESETS: Preset[] = [
  ...SPACE_MARINE_PRESETS, ...SPACE_MARINE_PRESETS_2, ...IMPERIUM_PRESETS, ...CHAOS_PRESETS, ...AELDARI_PRESETS, ...ORK_TAU_VOTANN_PRESETS,
  ...NECRON_TYRANID_CULT_PRESETS, ...KILLTEAM_IMPERIUM_PRESETS, ...KILLTEAM_CHAOS_XENOS_PRESETS, ...WHITE_DWARF_525_527_PRESETS,
  ...GUIDE_SPACE_MARINE_PRESETS, ...GUIDE_IMPERIUM_PRESETS, ...GUIDE_CHAOS_PRESETS, ...GUIDE_XENOS_PRESETS,
];
