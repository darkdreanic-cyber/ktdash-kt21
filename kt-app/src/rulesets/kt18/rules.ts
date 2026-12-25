// The KT18 Rules page: one file per group of sections in rules/.
import type { RuleBook } from '../types.ts';
import { BATTLE } from './rules/battle.ts';
import { COMBAT } from './rules/combat.ts';
import { FIRST_GAME } from './rules/first-game.ts';
import { MISSIONS } from './rules/missions.ts';
import { TEAM } from './rules/team.ts';

export const KT18_RULES: RuleBook = {
  sections: [FIRST_GAME, ...BATTLE, ...COMBAT, ...TEAM, ...MISSIONS],
  addOns: [
    { id: 'elites', label: 'Elites rules', badge: 'Elites', hint: 'Show the rules of Kill Team: Elites', underExtras: true },
    { id: 'commanders', label: 'Commanders rules', badge: 'Cmd', hint: 'Show the rules of Kill Team: Commanders', underExtras: true },
    { id: 'arena', label: 'Arena rules', badge: 'Arena', hint: 'Show the rules of Kill Team: Arena', underExtras: true },
  ],
  extrasNote: 'All of these are on until you untick them.',
  source: 'Short summaries written for this app from the **Kill Team Core Manual** (2018), **Elites**, **Commanders**, **Arena**, **Rogue Trader**, the '
    + '**Kill Team Annual 2019**, **Pariah Nexus** and smaller expansions, with the errata and designers\' commentary of August 2019. You need the official rules to play, and they take precedence.',
};

export const KT18_SPECIALISMS = ['Leader', 'Combat', 'Comms', 'Demolitions', 'Heavy', 'Medic', 'Scout', 'Sniper', 'Veteran', 'Zealot'];
