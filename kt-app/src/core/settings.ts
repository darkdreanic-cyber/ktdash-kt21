// What someone can set per edition on the Settings page. Each ruleset lists the ones that fit its rules (RulesetAdapter.settings).

export interface Settings {
  portraits: boolean;
  /** The type of an operative as the title of its card, its own name below. */
  typeFirst: boolean;
  /** Gives new operatives a random name. */
  randomNames: boolean;
  numbers: boolean;
  /** KT24: Lethal 5+ for Blast and the like, as in a condensed environment. */
  closeQuarters: boolean;
  /** KT24: the Dashboard shows the stats an injured operative has. */
  injuries: boolean;
  /** KT18: of a new roster. */
  pointsLimit: number;
  /** KT18: battle rounds; 6 stands for variable length. */
  rounds: number;
  startVp: number;
  startCp: number;
  autoCp: boolean;
}

export type SettingKey = keyof Settings;
export type SettingGroup = 'display' | 'game' | 'dashboard';

export interface SettingDef<K extends SettingKey = SettingKey> {
  key: K;
  group: SettingGroup;
  title: string;
  about: string;
  /** With icons they are buttons, without a list to choose from. */
  options: { value: Settings[K]; label: string; icon?: string }[];
  /** Until something else is chosen. */
  initial: Settings[K];
}
/** Any one setting, with values of its own kind. */
export type AnySetting = { [K in SettingKey]: SettingDef<K> }[SettingKey];

/** What applies where an edition has no such setting. */
const NONE: Settings = {
  portraits: true, typeFirst: false, randomNames: false, numbers: false, closeQuarters: false, injuries: false,
  pointsLimit: 100, rounds: 6, startVp: 0, startCp: 0, autoCp: true,
};

/** The settings in force: what was saved, as far as the edition offers it, else how each one starts. */
export function settingsFrom(defs: readonly AnySetting[], saved: Partial<Record<SettingKey, unknown>> = {}): Settings {
  const out: Record<string, unknown> = { ...NONE };
  for (const d of defs) out[d.key] = (d.options as { value: unknown }[]).some((o) => o.value === saved[d.key]) ? saved[d.key] : d.initial;
  return out as unknown as Settings;
}

/** 0 to `max`, for a list. */
export const upTo = (max: number) => Array.from({ length: max + 1 }, (_, value) => ({ value, label: String(value) }));

export const yesNo = (yes: string, no: string, icons: [string, string] = ['check', 'times']) => [
  { value: true, label: yes, icon: icons[0] }, { value: false, label: no, icon: icons[1] },
];

/** The same in every edition. */
export const DISPLAY_SETTINGS: AnySetting[] = [
  {
    key: 'portraits', group: 'display', title: 'Portraits', initial: true,
    about: 'Shows the pictures of operatives and rosters.', options: yesNo('Show', 'Hide', ['far id-card', 'list']),
  },
  {
    key: 'typeFirst', group: 'display', title: 'Operative Name/Type', initial: false,
    about: 'What comes first on the cards of operatives you gave a name.',
    options: [{ value: false, label: 'Show Name First', icon: 'far id-card' }, { value: true, label: 'Show Type First', icon: 'list' }],
  },
  {
    key: 'randomNames', group: 'display', title: 'Auto-Generate Operative Names', initial: false,
    about: 'Gives each operative you add a random name that fits its kill team.', options: yesNo('Auto-Generate', 'Use Type'),
  },
  {
    key: 'numbers', group: 'display', title: 'Operative Numbers', initial: false,
    about: 'Numbers the operatives in the roster and on the Dashboard, to tell the same ones apart.', options: yesNo('Show', 'Hide', ['list-ol', 'bars']),
  },
];
