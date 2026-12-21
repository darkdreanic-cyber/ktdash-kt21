import type { AnyKillTeam, Edition } from '../core/types.ts';
import type { RulesetAdapter } from './types.ts';
import { kt18 } from './kt18/index.ts';
import { kt21 } from './kt21/index.ts';
import { kt24 } from './kt24/index.ts';

const REGISTRY = { kt18, kt21, kt24 } as const;

/** Look up the adapter for an edition. Callers pass the matching team type. */
export function ruleset(edition: Edition): RulesetAdapter<AnyKillTeam> {
  return REGISTRY[edition] as unknown as RulesetAdapter<AnyKillTeam>;
}

export { kt18, kt21, kt24 };
export type { RulesetAdapter, RuleSection, CostLine, VpCategory } from './types.ts';
