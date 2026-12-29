// The choices made on the Settings page, kept in this browser per edition.
import { useSyncExternalStore } from 'react';
import { create } from 'zustand';
import { settingsFrom, type SettingKey, type Settings } from '../core/settings.ts';
import { asTextSize, type TextSize } from '../core/textSize.ts';
import { EDITIONS, type Edition } from '../core/types.ts';
import { ruleset } from '../rulesets/index.ts';

type Saved = Partial<Record<Edition, Partial<Record<SettingKey, unknown>>>>;

const KEY = 'kt-app.settings';
const NAME = 'ktdash21.username'; // the KT21 pages use it too (../js/local-api.js), so a name is set once
/** The switch of the old Rules page (../js/rules.js) for an expansion, by the app's own key for it. Only ever read. */
const OLD_ADD_ON: Partial<Record<string, string>> = { 'kt-app.rules.kt21.itd': 'ktdash21.rules.itd' };

function read(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}
function write(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* storage unavailable: until the page is left */
  }
}

function cleaned(x: unknown): Saved {
  const all = (x && typeof x === 'object' ? x : {}) as Record<string, unknown>;
  return Object.fromEntries(EDITIONS.filter((e) => all[e] && typeof all[e] === 'object').map((e) => [e, all[e]]));
}
function stored(): Saved {
  try {
    return cleaned(JSON.parse(read(KEY) ?? '{}'));
  } catch {
    return {};
  }
}

interface SettingsStore {
  saved: Saved;
  playerName: string;
}
const useStore = create<SettingsStore>(() => ({ saved: stored(), playerName: read(NAME)?.trim() ?? '' }));

// ---------- swatches as raised tiles, in Painting: for every edition, so not among the settings above ----------

const TILES = 'kt-app.paint.tiles';
let tiles = read(TILES) !== '0';
const drawnWith = new Set<() => void>();
const tilesNow = () => tiles;
const watchTiles = (on: () => void) => { drawnWith.add(on); return () => { drawnWith.delete(on); }; };
function setTiles(on: boolean): void {
  tiles = on;
  for (const draw of drawnWith) draw();
}
// Not in the store above: that one draws a page in a test with what it held at the start
export const useTiles = (): boolean => useSyncExternalStore(watchTiles, tilesNow, tilesNow);
export function showTiles(on: boolean): void {
  write(TILES, on ? '1' : '0');
  setTiles(on);
}

// ---------- the size of the letters, for every edition and this device only: not in the backup file ----------

const TEXT_SIZE = 'kt-app.text-size';
let textChoice = asTextSize(read(TEXT_SIZE));
const sizedWith = new Set<() => void>();
export const textSize = (): TextSize => textChoice;
export const watchTextSize = (on: () => void) => { sizedWith.add(on); return () => { sizedWith.delete(on); }; };
function setTextChoice(size: TextSize): void {
  textChoice = size;
  for (const draw of sizedWith) draw();
}
export const useTextSize = (): TextSize => useSyncExternalStore(watchTextSize, textSize, textSize);
export function chooseTextSize(size: TextSize): void {
  write(TEXT_SIZE, size);
  setTextChoice(size);
}

// Changed in another tab. The tests, which run without a page, have no such event.
const page = globalThis as { addEventListener?: (type: 'storage', on: (e: { key: string | null }) => void) => void };
page.addEventListener?.('storage', ({ key }) => {
  if (key === KEY || key === null) useStore.setState({ saved: stored() });
  if (key === NAME || key === null) useStore.setState({ playerName: read(NAME)?.trim() ?? '' });
  if (key === TILES || key === null) setTiles(read(TILES) !== '0');
  if (key === TEXT_SIZE || key === null) setTextChoice(asTextSize(read(TEXT_SIZE)));
});

export function useSettings(edition: Edition): Settings {
  const saved = useStore((s) => s.saved[edition]);
  return settingsFrom(ruleset(edition).settings, saved);
}

export function setSetting(edition: Edition, key: SettingKey, value: unknown): void {
  const saved = stored(); // another tab may have changed others
  saved[edition] = { ...saved[edition], [key]: value };
  write(KEY, JSON.stringify(saved));
  useStore.setState({ saved });
}

export const usePlayerName = (): string => useStore((s) => s.playerName);

export function setPlayerName(name: string): void {
  const playerName = name.trim().slice(0, 40);
  write(NAME, playerName);
  useStore.setState({ playerName });
}

/** For the backup file. */
export const exportSettings = () => ({ editions: stored(), playerName: useStore.getState().playerName });

export function restoreSettings(x: { editions?: unknown; playerName?: unknown } | undefined): void {
  if (!x) return; // a backup from before there were settings
  const saved = { ...stored(), ...cleaned(x.editions) };
  write(KEY, JSON.stringify(saved));
  useStore.setState({ saved });
  if (typeof x.playerName === 'string' && x.playerName) setPlayerName(x.playerName);
}

// ---------- expansions on the Rules page ----------

const addOnKey = (edition: Edition, id: string) => `kt-app.rules.${edition}.${id}`;
/** Shown until switched off, or hidden until switched on when it starts off. Until that is chosen here, what was chosen on the old page holds. */
export function addOnShown(edition: Edition, id: string): boolean {
  const key = addOnKey(edition, id);
  const old = OLD_ADD_ON[key];
  const kept = read(key) ?? (old ? read(old) : null);
  return ruleset(edition).rules.addOns.find((a) => a.id === id)?.startsOff ? kept === '1' : kept !== '0';
}
export const showAddOn = (edition: Edition, id: string, show: boolean): void => write(addOnKey(edition, id), show ? '1' : '0');
