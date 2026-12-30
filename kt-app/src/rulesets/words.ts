// The word a visitor reads for one figure of a team: "model" in Kill Team 2018, "operative" in 2021 and 2024.
import type { Edition } from '../core/types.ts';
import { ruleset } from './index.ts';

/** All its forms, so that a screen writes `${w.ops}` and never the word itself. */
export interface FigureWords { op: 'operative' | 'model'; ops: string; anOp: string; Op: string; Ops: string }

const forms = (op: FigureWords['op'], Op: string, anOp: string): FigureWords => ({ op, ops: `${op}s`, anOp, Op, Ops: `${Op}s` });
const WORDS = { operative: forms('operative', 'Operative', 'an operative'), model: forms('model', 'Model', 'a model') };

export const figureWords = (edition: Edition): FigureWords => WORDS[ruleset(edition).figure];
