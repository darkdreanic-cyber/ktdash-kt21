// The KT24 Rules page: one file per group of sections in rules/.
import type { RuleBook } from '../types.ts';
import { ACTIONS } from './rules/actions.ts';
import { CORE } from './rules/core.ts';
import { FIRST_GAME } from './rules/first-game.ts';
import { OPS } from './rules/ops.ts';
import { TERRAIN } from './rules/terrain.ts';

export const KT24_RULES: RuleBook = {
  sections: [FIRST_GAME, ...CORE, ...ACTIONS, ...TERRAIN, ...OPS],
  addOns: [{ id: 'cq', label: 'Close quarters rules', badge: 'CQ', hint: 'Show the rules for Gallowdark and Tomb World', underExtras: true }],
  extrasNote: 'This is on until you untick it.',
  source: 'Short summaries written for this app from the **Kill Team Core Book** (2024) with the core rules, Approved Ops, universal equipment and mission pack '
    + 'updates of November 2026, the **Approved Ops 2024** cards, a fan-made copy of the **Approved Ops 2025** cards, and the dossiers and killzone booklets since. '
    + 'The Approved Ops 2026 cards are not in it. You need the official rules to play, and they take precedence.',
};
