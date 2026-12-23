// Written by hand from FLOWS.los in ../js/rules.js, word for word. The old check asks the same questions about the fire cone for both
// orders and then goes on by the order; a RuleCheck can't look back, so here each order has its own three.
import type { CheckQuestion, RuleCheck } from '../../types.ts';

/** Is it obscured? `clear` is where to go when it isn't. */
const fireCone = (order: 'engage' | 'conceal', clear: string): Record<string, CheckQuestion> => ({
  [`cone-${order}`]: {
    short: 'Heavy terrain in the fire cone?',
    q: 'Draw a fire cone from any part of the shooter\'s base to every part of the target\'s base. Does [heavy terrain|terrain-heavy] cross it?',
    answers: [{ label: 'No', next: clear }, { label: 'Yes', next: `far-${order}` }],
  },
  [`far-${order}`]: {
    short: 'Target more than {circle|2"} from it?',
    q: 'Is the target more than {circle|2"} from a point where the fire cone crosses that terrain?',
    help: 'Measure from the bases to the terrain\'s centre line.',
    answers: [{ label: 'No', next: clear }, { label: 'Yes', next: `near-${order}` }],
  },
  [`near-${order}`]: {
    short: 'Shooter within {triangle|1"} of it?',
    q: 'Is the shooter within {triangle|1"} of that point?',
    help: 'Terrain within {triangle|1"} of the shooter doesn\'t obscure.',
    answers: [{ label: 'Yes', next: clear }, { label: 'No', next: 'r-obscured' }],
  },
});

export const LINE_OF_SIGHT_CHECK: RuleCheck = {
  start: 'visible',
  nodes: {
    visible: {
      short: 'Visible?',
      q: 'Can the shooter\'s head see any part of the target\'s model (not its base)?',
      answers: [{ label: 'Yes', next: 'order' }, { label: 'No', next: 'r-not-visible' }],
    },
    order: {
      short: 'Order',
      q: 'What [order|orders] does the target have?',
      answers: [{ label: 'Engage', next: 'cone-engage' }, { label: 'Conceal', next: 'cone-conceal' }],
    },
    ...fireCone('engage', 'r-target-engage'),
    ...fireCone('conceal', 'apart'),
    apart: {
      short: 'More than {circle|2"} apart?',
      q: 'Not [obscured]. Are the shooter and the target more than {circle|2"} apart?',
      answers: [{ label: 'No', next: 'r-target-conceal' }, { label: 'Yes', next: 'incover' }],
    },
    incover: {
      short: 'Target within {triangle|1"} of cover?',
      q: 'Is the target within {triangle|1"} of terrain or another operative that a cover line crosses?',
      answers: [{ label: 'Yes', next: 'r-cover' }, { label: 'No', next: 'r-target-conceal' }],
    },
    'r-not-visible': { result: 'no', title: 'Not visible', text: 'It can\'t be selected as a target.' },
    'r-obscured': { result: 'no', title: 'Obscured', text: 'It can\'t be selected as a target.' },
    'r-cover': { result: 'no', title: 'In cover on a Conceal order', text: 'It can\'t be selected as a target.' },
    'r-target-engage': {
      result: 'yes',
      title: 'Valid target',
      text: 'It can be shot. If it is in [cover], one defence dice is retained as a normal save without rolling.',
    },
    'r-target-conceal': { result: 'yes', title: 'Valid target', text: 'It can be shot.' },
  },
};
