// The one-page guide at the top of the KT24 Rules page. A shorter telling of the sections below it: they have the sources and the exceptions.
import type { RuleSection } from '../../types.ts';

export const FIRST_GAME: RuleSection = {
  id: 'first-game',
  title: 'Your First Game',
  icon: 'flag-checkered',
  hint: 'One page to start playing with: the goal, a turn, orders, shooting and fighting',
  kind: 'defs',
  note: 'For a first game you can leave out tac ops, equipment and initiative cards. All of it, in order: [Battle Sequence|sequence].',
  items: [
    {
      key: 'first-goal',
      name: 'The goal',
      text: [
        'Have the most **victory points** after four [turning points|turning-point] (rounds).',
        'You score by holding [objectives|markers], doing your [tac op|op-tac] and taking out [enemies|op-kill].',
      ],
    },
    {
      key: 'first-turn',
      name: 'A turning point',
      text: [
        '**1.** Roll off: the winner decides who has [initiative] (goes first).',
        '**2.** Both gain [CP|cp] (command points, which pay for ploys) and ready all operatives.',
        '**3.** Take turns using [strategy ploys|ploys], or pass.',
        '**4.** Take turns [activating|activation] one operative until all have gone.',
      ],
    },
    {
      key: 'first-activation',
      name: 'Your operative\'s turn',
      text: ['Choose its order, then spend action points (AP) on different [actions]. Its [APL|apl] is how many AP it can spend each activation.'],
      grid: {
        head: ['Action', 'AP', 'What it does'],
        rows: [
          ['[Reposition|action-reposition]', '1', 'Move up to its Move'],
          ['[Dash|action-dash]', '1', 'Move up to 3"'],
          ['[Charge|action-charge]', '1', 'Move +2" into an enemy; Engage only'],
          ['[Shoot|action-shoot]', '1', 'Engage only, no enemy next to it'],
          ['[Fight|action-fight]', '1', 'An enemy within 1"'],
          ['[Fall Back|action-fall-back]', '2', 'Move away from an enemy'],
        ],
      },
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
        '**1.** Can your operative\'s head [see|visible] any part of the miniature, within the weapon\'s [Range|wr-range] if it has one? If not, no.',
        '**2.** Is one of yours within 1" of it? Then no.',
        '**3.** Is it on Conceal **and** in [cover]? Then no. In cover means: terrain is between you and within 1" of it, and you are more than 2" away.',
        'Otherwise yes. Not sure? [Step through the check|targeting].',
      ],
    },
    {
      key: 'first-shoot',
      name: 'Shooting',
      text: [
        '**1.** Roll the weapon\'s Atk in dice. Its Hit or more is a success, a 6 is a crit.',
        '**2.** The defender rolls three dice against its Save. In cover, one is a success without rolling.',
        '**3.** Each save cancels a hit; a crit takes a crit or [two saves|critical-success].',
        '**4.** Hits that are left do [damage]: the first number, or the second for a crit.',
      ],
    },
    {
      key: 'first-fight',
      name: 'Fighting',
      text: [
        '**1.** Both roll their melee weapon\'s Atk in dice.',
        '**2.** Attacker first, take turns using one success: **strike** for damage, or **block** one of theirs.',
        '**3.** Go on until all are used or one of the two is out.',
      ],
    },
    {
      key: 'first-forget',
      name: 'Easy to forget',
      text: [
        '[Ploys] cost CP, and you get CP every turning point: use them.',
        '[Command Re-roll|command-reroll]: 1CP to re-roll one dice.',
        'Below half its wounds an operative is [injured]: it is slower, and it shoots and fights worse.',
        '[Counteract]: all of yours done, some of theirs not? One of yours on Engage may do one more 1AP action for free, moving no more than 2".',
      ],
    },
  ],
};
