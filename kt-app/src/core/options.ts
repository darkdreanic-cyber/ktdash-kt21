// The choices on an operative's datacard (`options`, Kill Team 2024), and the ids of them that a roster or a game has stored.
// What is stored is never rewritten when a pack changes. An id that no option of the card has any more is left alone and counts for
// nothing. Where two options became one, the one that stays names the other's id in `was`, so that whoever had chosen it still has it.
import type { OperativeOption } from './types.ts';

type Option = Pick<OperativeOption, 'id' | 'was'>;

/** Whether the stored ids hold this option, by its own id or by one it had besides. */
export const optionTaken = (o: Option, ids: string[]): boolean => ids.includes(o.id) || !!o.was?.some((id) => ids.includes(id));

/** The stored ids after a tap on this option. Every other id stays as it is. */
export const toggleOption = (o: Option, ids: string[]): string[] =>
  optionTaken(o, ids) ? ids.filter((id) => id !== o.id && !o.was?.includes(id)) : [...ids, o.id];
