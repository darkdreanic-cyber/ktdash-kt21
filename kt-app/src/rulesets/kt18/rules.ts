import type { RuleSection } from '../types.ts';

// Short summaries written for this app. Check your own rulebook for exact wording and FAQs.
export const KT18_RULES: RuleSection[] = [
  {
    id: 'roster',
    title: 'Rosters',
    items: [
      { term: 'Command Roster', text: 'Up to 20 models from one faction. Before each mission you pick a kill team from it within the points limit.' },
      { term: 'Points', text: 'Matched games usually use 100 points; Elites and Commanders games use larger limits. Model and wargear costs add up.' },
      { term: 'Specialists', text: 'One Leader is required. Up to three other models can be specialists, and each specialism can appear only once. Commanders sit outside this limit.' },
      { term: 'Levels', text: 'In campaigns specialists gain levels 1–4, each unlocking an ability from their specialism tree.' },
    ],
  },
  {
    id: 'sequence',
    title: 'Battle round',
    items: [
      { term: 'Initiative', text: 'Players roll off (2D6) and act in initiative order for the rest of the round. Each battle-forged kill team gains 1 CP.' },
      { term: 'Movement', text: 'Players alternate moving one model. Options: normal move (M), advance (M+D6, no shooting or charging), charge (declare within 12", 2D6 move), fall back, or Ready instead of moving.' },
      { term: 'Psychic', text: 'Psykers test with 2D6 against the power\'s warp charge; the opponent may try to deny.' },
      { term: 'Shooting', text: 'Readied models shoot first, alternating in initiative order, then everyone else alternates.' },
      { term: 'Fight', text: 'Models that charged fight first, then the rest alternate. Pile in and consolidate up to 3".' },
      { term: 'Morale', text: 'Check whether each kill team is broken, remove shaken tokens, then take nerve tests.' },
    ],
  },
  {
    id: 'shooting',
    title: 'Hitting, wounding and saving',
    items: [
      { term: 'Hit roll', text: 'Roll equal or above BS/WS. -1 at long range (over half range), -1 if the target is obscured, -1 per flesh wound on the attacker, -1 if the attacker\'s kill team is broken. A natural 1 always misses.' },
      { term: 'Overwatch', text: 'A charged model may fire at the charger; it only hits on 6s.' },
      { term: 'Wound roll', text: 'S ≥ 2×T: 2+. S > T: 3+. S = T: 4+. S < T: 5+. S ≤ half T: 6+.' },
      { term: 'Saves', text: 'Add the weapon\'s AP to the save roll target. Invulnerable saves ignore AP. Mortal wounds skip saves.' },
    ],
  },
  {
    id: 'injury',
    title: 'Injury and flesh wounds',
    items: [
      { term: 'Injury roll', text: 'When a model loses its last wound, roll a D6 for each point of damage of that attack and keep the highest. Add 1 per flesh wound the model already has; subtract 1 if a shooting attack targeted an obscured model.' },
      { term: 'Result', text: '3 or less: flesh wound (the model returns to 1 wound). 4+: out of action. A model with three flesh wounds that would take another goes out of action.' },
      { term: 'Flesh wounds', text: 'Each one gives -1 to the model\'s hit rolls.' },
    ],
  },
  {
    id: 'morale',
    title: 'Morale',
    items: [
      { term: 'Broken', text: 'If every model has a flesh wound, is shaken or is out of action, the team is broken. If more than half do, roll 2D6: above the highest Leadership among models that are not shaken means broken. Broken teams stay broken.' },
      { term: 'Nerve tests', text: 'Each model with a flesh wound (every model if the team is broken) rolls a D6, worse with nearby casualties and better with nearby unshaken friends. Above its Leadership, it becomes shaken. A natural 1 always passes.' },
      { term: 'Shaken', text: 'Shaken models can\'t act and don\'t count for objectives until the token is removed in the next Morale phase.' },
    ],
  },
  {
    id: 'cp',
    title: 'Command points and tactics',
    items: [
      { term: 'Gaining CP', text: 'Battle-forged teams gain 1 CP each battle round. In round 1, a team below the largest kill team\'s points may gain extra CP (1 per 10 points of difference).' },
      { term: 'Tactics', text: 'Spend CP on generic, faction and specialist tactics. Each tactic can usually be used once per phase.' },
    ],
  },
];

export const KT18_SPECIALISMS = ['Leader', 'Combat', 'Comms', 'Demolitions', 'Heavy', 'Medic', 'Scout', 'Sniper', 'Veteran', 'Zealot'];
