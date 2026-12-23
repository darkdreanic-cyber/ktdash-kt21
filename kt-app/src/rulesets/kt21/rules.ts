// The KT21 Rules page: one file per group of sections in rules/, written by scripts/import/kt21-rules.ts.
import type { RuleBook } from '../types.ts';
import { ACTIONS } from './rules/actions.ts';
import { CORE } from './rules/core.ts';
import { EXTRAS } from './rules/extras.ts';
import { FIRST_GAME } from './rules/first-game.ts';
import { KILLZONES } from './rules/killzones.ts';
import { MISSIONS } from './rules/missions.ts';
import { TERRAIN } from './rules/terrain.ts';

export const KT21_RULES: RuleBook = {
  sections: [...FIRST_GAME, ...CORE, ...ACTIONS, ...TERRAIN, ...MISSIONS, ...KILLZONES, ...EXTRAS],
  addOns: [{ id: 'itd', label: 'Into the Dark rules', badge: 'ITD', hint: 'Show the Into the Dark (Gallowdark) rules' }],
  source: 'From **The Kill Team \'21 Reference** (v1.1) and its **Into the Dark add-on** (v1.2), summaries of the Kill Team 2021 rules, updated with the '
    + 'Core Rules update 2.1 and the Q2 2024 Balance Dataslate; the community Critical Ops, Spec Ops quick reference, Allied Games and house rules sheets; '
    + 'the terrain keys of the Turning Point Tactics and CYRAC map packs; **L.O.S. rules for humans** (BoldlyRolling); and White Dwarf 476 (Sentries), '
    + '478 (Killzone Register) and 495 (Jungle Warfare). You need the official rules to play.',
};
