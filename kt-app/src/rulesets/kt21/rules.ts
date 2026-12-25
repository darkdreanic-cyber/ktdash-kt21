// The KT21 Rules page: one file per group of sections in rules/, written by scripts/import/kt21-rules.ts.
import type { RuleBook, RuleSection } from '../types.ts';
import { ACTIONS } from './rules/actions.ts';
import { CORE } from './rules/core.ts';
import { EXTRAS } from './rules/extras.ts';
import { FIRST_GAME } from './rules/first-game.ts';
import { KILLZONES } from './rules/killzones.ts';
import { MISSIONS } from './rules/missions.ts';
import { TERRAIN } from './rules/terrain.ts';

/**
 * The sections that are off until ticked (Lawrence, 24 December 2026), so that a newcomer gets a shorter page. Each is an add-on of
 * its own with the id of its section, which is also the end of its key in the browser (SCHEMA.md): never rename one.
 */
export const KT21_EXTRAS = ['sentries', 'killzone-register', 'jungle', 'spec-ops', 'allied-games', 'house-rules'];
const extra = (s: RuleSection): RuleSection => (KT21_EXTRAS.includes(s.id) ? { ...s, addOn: s.id } : s);
const SECTIONS = [...FIRST_GAME, ...CORE, ...ACTIONS, ...TERRAIN, ...MISSIONS, ...KILLZONES, ...EXTRAS].map(extra);

export const KT21_RULES: RuleBook = {
  sections: SECTIONS,
  addOns: [
    { id: 'itd', label: 'Into the Dark rules', badge: 'ITD', hint: 'What changes in the Gallowdark killzone', underExtras: true },
    ...SECTIONS.filter((s) => KT21_EXTRAS.includes(s.id)).map((s) => ({ id: s.id, label: s.title, hint: s.hint, underExtras: true as const, startsOff: true as const })),
  ],
  extrasNote: 'Into the Dark is on until you untick it.',
  source: 'From **The Kill Team \'21 Reference** (v1.1) and its **Into the Dark add-on** (v1.2), summaries of the Kill Team 2021 rules, updated with the '
    + 'Core Rules update 2.1 and the Q2 2024 Balance Dataslate; the community Critical Ops, Spec Ops quick reference, Allied Games and house rules sheets; '
    + 'the terrain keys of the Turning Point Tactics and CYRAC map packs; **L.O.S. rules for humans** (BoldlyRolling); and White Dwarf 476 (Sentries), '
    + '478 (Killzone Register) and 495 (Jungle Warfare). You need the official rules to play.',
};
