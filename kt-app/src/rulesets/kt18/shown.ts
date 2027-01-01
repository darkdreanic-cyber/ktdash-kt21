// KT18 datacards: a value that its page prints as something other than a number.

/**
 * A value as its page prints it: `text` ("-D3", "D3", "*", "-") while `n` is the number it stands for, which is the most its die can give,
 * or 0 for a mark. Any other number was typed by a player into his own card, and shows in its place. The program counts with `n` alone.
 */
export function asPrinted(n: number, text?: string): string {
  return text && n === Number(text.match(/\d+$/)?.[0] ?? 0) ? text : String(n);
}
