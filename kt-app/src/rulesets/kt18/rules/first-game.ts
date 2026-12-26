// The one-page guide at the top of the KT18 Rules page. A shorter telling of the sections below it: they have the sources and the exceptions.
import type { RuleSection } from '../../types.ts';

export const FIRST_GAME: RuleSection = {
  id: 'first-game',
  title: 'Your First Game',
  icon: 'flag-checkered',
  hint: 'One page to start playing with: the goal, a battle round, moving, shooting and fighting',
  kind: 'defs',
  note: 'For a first game you can leave out scouting, killzone rules and the advanced terrain rules. All of it, in order: [Mission Sequence|sequence].',
  items: [
    {
      key: 'first-goal',
      name: 'The goal',
      text: [
        'Do what the [mission|missions] asks, mostly by holding [objectives].',
        'Taking out the whole enemy team only wins if the mission says so.',
      ],
    },
    {
      key: 'first-round',
      name: 'A battle round',
      text: [
        '**1.** Everyone rolls 2D6: the highest has the [initiative|phase-initiative] and goes first.',
        '**2.** One player [moves|movement] all their models, then the other.',
        '**3.** The same for [psychic powers|psychic].',
        '**4.** Take turns [shooting] with one model each.',
        '**5.** Take turns [fighting|fight] with one model each.',
        '**6.** [Morale|morale] for both.',
      ],
    },
    {
      key: 'first-move',
      name: 'Moving: each model does one',
      grid: {
        head: ['Move', 'How far', 'Then'],
        rows: [
          ['[Normal|move-normal]', 'Its Move', 'Shoots as usual'],
          ['[Advance|move-advance]', 'Move + D6"', 'Only shoots Assault weapons'],
          ['[Ready|move-ready]', 'Not at all', 'Shoots before the others'],
          ['[Charge|move-charge]', '2D6" at a target within 12"', 'Fights first, no shooting'],
          ['[Fall Back|move-fall-back]', 'Its Move, away from an enemy', 'No shooting'],
        ],
      },
    },
    {
      key: 'first-target',
      name: 'Can I shoot them?',
      text: [
        '**1.** Can the shooter [see|visible] any part of the model? If not, no.',
        '**2.** Is it within the weapon\'s Range? If not, no.',
        '**3.** Is an enemy within 1" of the shooter? Then it can only fire a [Pistol|wt-pistol], at the closest enemy, and not even that if it charged or was charged this round.',
        '**4.** Is the model within 1" of one of your other models? Then no, unless the shooter fires a Pistol as in step 3.',
        'Otherwise yes, at -1 to hit if it is partly hidden ([obscured]) and -1 if it is over half the Range away.',
      ],
    },
    {
      key: 'first-shoot',
      name: 'Shooting',
      text: [
        '**1.** [Hit|hit-roll]: a D6 for each attack, the shooter\'s BS or more.',
        '**2.** [Wound|wound-roll]: 4+ if Strength equals Toughness, easier if higher, harder if lower.',
        '**3.** [Save|saving-throw]: the target\'s Sv or more stops it, after the weapon\'s AP.',
        '**4.** What gets through does its Damage.',
      ],
    },
    {
      key: 'first-fight',
      name: 'Fighting',
      text: [
        'Models that charged go first, then take turns with everyone within 1" of an enemy.',
        'Move up to 3" closer, then hit on the WS, wound, save and damage as for shooting.',
      ],
    },
    {
      key: 'first-injury',
      name: 'At 0 wounds',
      text: [
        'Roll a D6 for each point of Damage and take the highest: 3 or less is a [flesh wound|flesh-wound], 4 or more is [out of action|out-of-action].',
        'A flesh wound leaves it on 1 wound, with -1 to hit from then on.',
      ],
    },
    {
      key: 'first-forget',
      name: 'Easy to forget',
      text: [
        '[Tactics] cost CP, and you get [CP|cp] every battle round: use them.',
        'Models you charge can [react]: fire Overwatch or step back 3".',
        'Models with a flesh wound take a [Nerve test|nerve-test] in the Morale phase.',
      ],
    },
  ],
};
