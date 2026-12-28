// How large the letters of the app are: as the phone has them, or as chosen on the Settings page. A factor on the browser's usual size.

export type TextSize = 'phone' | 'normal' | 'large' | 'extra';

export const TEXT_SIZES: { value: TextSize; label: string }[] = [
  { value: 'phone', label: 'Same as Device' }, { value: 'normal', label: 'Normal' }, { value: 'large', label: 'Large' }, { value: 'extra', label: 'Extra Large' },
];

/** What counts until something is chosen. The one place that turns following the device on or off for everyone. */
export const START: TextSize = 'normal';

/** The body text of an iPhone or iPad at the usual step of its Text Size, in px. A Mac has 13 and counts as usual too: never below 1. */
const USUAL = 17;
/** The largest ordinary step (23 px). The accessibility sizes above it end here as well: the pages are made to hold up to this. */
const MOST = 1.35;

export const asTextSize = (x: unknown): TextSize => TEXT_SIZES.find((s) => s.value === x)?.value ?? START;

/** `body`: the px of the device's own body text, undefined where the browser does not tell. */
export function textScale(choice: TextSize, body: number | undefined): number {
  if (choice === 'large') return 1.2;
  if (choice === 'extra') return MOST;
  if (choice === 'normal' || !body) return 1;
  return Math.min(MOST, Math.max(1, Math.round((body / USUAL) * 100) / 100));
}
