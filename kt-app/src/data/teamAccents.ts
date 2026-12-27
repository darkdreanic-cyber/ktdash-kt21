// The kill teams whose pages wear a colour of their own, as their rules do in the books. Every other team keeps the site's orange.
import type { Edition } from '../core/types.ts';

export interface Accent {
  /** Of bars, buttons, lines and small text; needs a contrast of 4.5 on every ground of the app. */
  colour: string;
  /** Of the words on it: 4.5 too. */
  ink: string;
}

/** By edition and team id. tests/team-accents.test.ts checks both the ids and the contrast. */
export const TEAM_ACCENTS: Partial<Record<Edition, Record<string, Accent>>> = {
  kt24: {
    'AEL-EXO': { colour: '#00b0a8', ink: '#202020' }, // Exodite Dragon Masters: measured in the publisher's file of their team rules
  },
};

export const teamAccent = (edition: Edition, teamId: string | undefined): Accent | undefined => (teamId ? TEAM_ACCENTS[edition]?.[teamId] : undefined);
