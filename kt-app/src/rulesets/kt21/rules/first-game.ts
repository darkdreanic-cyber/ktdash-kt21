// Written by scripts/import/kt21-rules.ts from ../js/rules.js, the old Rules page. Don't edit it: correct js/rules.js and run the script again.
import type { RuleSection } from '../../types.ts';

export const FIRST_GAME: RuleSection[] = [
  {
    id: 'first-game',
    title: 'Your First Game',
    icon: 'flag-checkered',
    hint: 'The short version: goal, turns, shooting and fighting',
    kind: 'defs',
    note: 'For a first game you can leave out Tac Ops, equipment and scouting. All of it, in order: [Matched Play Sequence|sequence].',
    items: [
      {
        key: 'first-goal',
        name: 'The goal',
        text: [
          'Have the most **victory points** after four [Turning Points|turning-points].',
          'You score by doing what the mission asks, mostly holding [objective markers|objective-control], and your Tac Ops.',
        ],
      },
      {
        key: 'first-turn',
        name: 'A Turning Point',
        text: [
          '**1.** Ready all operatives and roll for [initiative|phase-initiative]. In the first Turning Point don\'t roll: the Attacker decides who goes first.',
          '**2.** Both gain 1 CP, then use [Strategic Ploys|phase-strategy].',
          '**3.** Take turns [activating|phase-firefight] one operative until all have gone.',
        ],
      },
      {
        key: 'first-activation',
        name: 'Your operative\'s turn',
        text: [
          'Choose its order (in the first Turning Point it keeps the one it was set up with), then spend its APL on different [actions].',
          '[Move|action-move] (1AP): up to its Move.',
          '[Dash|action-dash] (1AP): up to {square|3"}.',
          '[Charge|action-charge] (1AP): Move +{circle|2"} into an enemy, on Engage.',
          '[Shoot|action-shoot] (1AP): on Engage, no enemy within {triangle|1"}.',
          '[Fight|action-fight] (1AP): an enemy within {triangle|1"}.',
          '[Fall Back|action-fall-back] (2AP): away from an enemy.',
        ],
      },
      {
        key: 'first-order',
        name: 'Engage or Conceal?',
        text: [
          '[Engage|order-engage] to shoot or charge. It can be shot back at, even in cover.',
          '[Conceal|order-conceal] to move up or hide. It can\'t be shot in cover, but can\'t shoot or charge.',
        ],
      },
      {
        key: 'first-target',
        name: 'Can I shoot them?',
        text: [
          '**1.** Can the shooter\'s head [see|visible] any part of the model? If not, no.',
          '**2.** Is one of yours within {triangle|1"} of it? Then no.',
          '**3.** Is there heavy terrain in between, near neither of you ([obscured])? Then no.',
          '**4.** Is it on Conceal **and** in [cover]? Then no.',
          'Otherwise yes. Not sure? [Step through the check|line-of-sight].',
        ],
      },
      {
        key: 'first-shoot',
        name: 'Shooting',
        text: [
          '**1.** Roll the weapon\'s A in dice. Its BS or more is a hit, a 6 is a critical hit.',
          '**2.** The defender rolls its DF in dice against its SV. In cover, one is a save without rolling.',
          '**3.** Each save cancels a hit; a critical hit takes a critical save or two normal ones.',
          '**4.** Hits that are left do damage: the first number of D, or the second for a critical hit.',
        ],
      },
      {
        key: 'first-fight',
        name: 'Fighting',
        text: [
          '**1.** Both roll their melee weapon\'s A in dice against its WS.',
          '**2.** Attacker first, take turns using one hit: **strike** for damage, or **parry** one of theirs (only a critical hit can parry a critical hit).',
          '**3.** Go on until all are used or one of the two is out.',
        ],
      },
      {
        key: 'first-forget',
        name: 'Easy to forget',
        text: [
          'Ploys cost CP, and you get CP every Turning Point: use them.',
          '[Command Re-roll|command-reroll]: 1 CP to re-roll one dice.',
          'Below half its wounds an operative is [injured]: slower and a worse shot.',
          'All of yours done, some of theirs not? You can [Overwatch|action-overwatch].',
        ],
      },
    ],
  },
];
