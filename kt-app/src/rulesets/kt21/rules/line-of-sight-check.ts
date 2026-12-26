// Written by hand from FLOWS.los in ../js/rules.js, word for word. The old check asks the same questions about the fire cone for both
// orders and then goes on by the order; a RuleCheck can't look back, so here each order has its own three.
import type { CheckQuestion, RuleCheck } from '../../types.ts';

/** Is it obscured? `clear` is where to go when it isn't. */
const fireCone = (order: 'engage' | 'conceal', clear: string): Record<string, CheckQuestion> => ({
  [`cone-${order}`]: {
    short: 'Heavy terrain in the fire cone?',
    q: 'Draw a fire cone from any part of the shooter\'s base to every part of the target\'s base. Does [heavy terrain|terrain-heavy] cross it?',
    help: 'The lines of the cone are the cover lines. One that passes over terrain doesn\'t cross it. If the target is on a [Vantage Point|terrain-vantage], leave out its floor and the parts of it lower than the target. Into the Dark: count a [wall|terrain-wall] only where the cone crosses its end or corner. If the whole cone crosses a wall, the target can\'t be shot.',
    answers: [{ label: 'No', next: clear }, { label: 'Yes', next: `far-${order}` }],
  },
  [`far-${order}`]: {
    short: 'Crossed more than {circle|2"} from the target?',
    q: 'Does the fire cone cross heavy terrain at any point more than {circle|2"} from the target?',
    help: 'Any point counts, not only the nearest, on every piece of heavy terrain.',
    answers: [{ label: 'No', next: clear }, { label: 'Yes', next: `near-${order}` }],
  },
  [`near-${order}`]: {
    short: 'All of that within {triangle|1"} of the shooter?',
    q: 'Is every such point within {triangle|1"} of the shooter?',
    help: 'Only the parts within {triangle|1"} of the shooter don\'t obscure.',
    answers: [{ label: 'Yes', next: clear }, { label: 'No', next: 'r-obscured' }],
  },
});

export const LINE_OF_SIGHT_CHECK: RuleCheck = {
  start: 'visible',
  nodes: {
    visible: {
      short: 'Visible?',
      q: 'Can the shooter\'s head see any part of the target\'s model (not its base)?',
      help: 'The shooter needs an [Engage|order-engage] order and no enemy within its [engagement range], unless a rule says otherwise.',
      answers: [{ label: 'Yes', next: 'friendly' }, { label: 'No', next: 'r-not-visible' }],
    },
    friendly: {
      short: 'One of yours within {triangle|1"} of it?',
      q: 'Is any of your operatives, the shooter included, within [engagement range] of the target?',
      help: 'Within {triangle|1"}, and one of the two can see the other. A rule that lets the shooter shoot while within engagement range says whom it can target.',
      answers: [{ label: 'No', next: 'order' }, { label: 'Yes', next: 'r-friendly' }],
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
      q: 'Is the target within {triangle|1"} of a point where a cover line crosses terrain or another operative\'s base?',
      help: '[Heavy|terrain-heavy] or [light|terrain-light] terrain. Another operative counts only if it is itself in line of sight. A target on a [Vantage Point|terrain-vantage] can\'t use its floor or the parts of it lower than itself.',
      answers: [{ label: 'Yes', next: 'r-cover' }, { label: 'No', next: 'r-target-conceal' }],
    },
    'r-not-visible': { result: 'no', title: 'Not visible', text: 'It can\'t be selected as a target.' },
    'r-friendly': { result: 'no', title: 'Too close to one of yours', text: 'It can\'t be selected as a target.' },
    'r-obscured': { result: 'no', title: 'Obscured', text: 'It can\'t be selected as a target.' },
    'r-cover': {
      result: 'no',
      title: 'In cover on a Conceal order',
      text: 'It can\'t be selected as a target, unless you shoot from a [Vantage Point|terrain-vantage] and its rule applies, or with an [Indirect|rule-indirect] weapon.',
    },
    'r-target-engage': {
      result: 'yes',
      title: 'Valid target',
      text: 'It can be shot. If it is in [cover], one defence dice is retained as a normal save without rolling.',
    },
    'r-target-conceal': { result: 'yes', title: 'Valid target', text: 'It can be shot.' },
  },
};
