// Sources: Kill Team Core Manual (2018) with its errata and designers' commentary of August 2019, Kill Team: Elites (Reserves), Commanders and Arena.
import type { RuleSection } from '../../types.ts';

export const BATTLE: RuleSection[] = [
  {
    id: 'sequence',
    title: 'Mission Sequence',
    icon: 'list-ol',
    hint: 'From picking a mission over scouting and deployment to victory',
    kind: 'steps',
    intro: 'Matched play; the mission can change any of it.',
    items: [
      {
        key: 'step-mission',
        name: 'Choose the mission',
        text: ['Agree or [roll off|mission-choice].'],
      },
      {
        key: 'step-teams',
        name: 'Choose kill teams',
        text: [
          'Reveal secretly chosen Faction keywords together.',
          'Then pick a [Battle-forged|battle-forged] kill team from your [command roster|roster].',
        ],
      },
      {
        key: 'step-battlefield',
        name: 'Set up the battlefield',
        text: [
          'One 30" x 22" board for two players, two for three or four.',
          'Place terrain (see [advanced rules|terrain]) and [objective markers|objectives].',
          'In a [killzone|killzones], roll on its environment table.',
        ],
      },
      {
        key: 'step-scouting',
        name: 'Scouting phase',
        text: ['Only if the mission uses it: everyone picks a [strategy|scouting].'],
      },
      {
        key: 'step-deploy',
        name: 'Deployment',
        text: [
          'Everyone rolls 2D6: the higher, the more **strategic advantage**. Players who tie roll again.',
          'Most advantage picks a zone first.',
          'Least sets up first: one model each in turn, wholly within your zone.',
        ],
        extra: { addOn: 'elites', text: ['Some models can wait in [Reserve|elites-reserves].'] },
      },
      {
        key: 'step-battle',
        name: 'Play battle rounds',
        text: ['Every [battle round|battle-round] starts with new [Command Points|cp].'],
      },
      {
        key: 'step-end',
        name: 'End of the battle',
        text: [
          'After a fixed number of rounds, or **variable length**: play on after round 4 with a 3+, after round 5 with a 4+. Round 6 is the last.',
          'Rolled by the player with the most strategic advantage; outside matched play by the attacker.',
        ],
      },
      {
        key: 'step-victory',
        name: 'Victory',
        text: [
          'As the [mission|missions] says, mostly by victory points. If it names no tie-break: lower [Force|team-force], then a draw.',
          'Wiping out the enemy only wins if the mission says so.',
        ],
      },
    ],
  },
  {
    id: 'battle-round',
    title: 'Battle Round',
    icon: 'sync-alt',
    hint: 'The six phases and who acts when',
    kind: 'phases',
    items: [
      {
        key: 'phase-initiative',
        name: 'Initiative Phase',
        text: ['Everyone rolls 2D6. Players who tie roll again. The highest has the **initiative** and goes first in every phase; the others follow in order.'],
      },
      {
        key: 'phase-movement',
        name: 'Movement Phase',
        text: ['One player [moves|movement] **all** their models, then the next.'],
      },
      {
        key: 'phase-psychic',
        name: 'Psychic Phase',
        text: ['One player after the other [manifests powers|psychic-manifest].'],
      },
      {
        key: 'phase-shooting',
        name: 'Shooting Phase',
        text: ['Players [shoot|shoot-order] with one model each in turn, [Readied|move-ready] ones first.'],
      },
      {
        key: 'phase-fight',
        name: 'Fight Phase',
        text: ['Players [fight|fight-order] with one model each in turn, those that [charged|move-charge] first.'],
      },
      {
        key: 'phase-morale',
        name: 'Morale Phase',
        text: ['One player after the other: is the kill team [broken]? Then [Nerve tests|nerve-test].'],
      },
    ],
  },
  {
    id: 'movement',
    title: 'Movement Phase',
    icon: 'running',
    hint: 'Ways to move, charges and Reactions, climbing and FLY',
    kind: 'defs',
    intro: 'Each model does one of these: normal move, Advance, Fall Back, Ready or charge.',
    items: [
      {
        key: 'move-basics',
        name: 'Moving',
        text: [
          'Measure the part of the base that travels furthest, or of the model if it has no base. Even a pivot is a move.',
          'Not across models or their bases, nor off the battlefield. Over terrain, not through it.',
          'End on a surface the model can stand on.',
        ],
      },
      {
        key: 'move-enemies',
        name: 'Within 1" of enemies',
        text: [
          'Normal moves and Advances can\'t come this close; it takes a [charge|move-charge].',
          'With an enemy this close, now or when the phase began, a model can only stay put (not [Ready|move-ready]) or [Fall Back|move-fall-back].',
        ],
      },
      {
        key: 'move-normal',
        name: 'Normal move',
        text: ['Up to the Move characteristic.'],
      },
      {
        key: 'move-advance',
        name: 'Advance',
        text: [
          'Move characteristic + D6".',
          'This round no charge or Retreat; shooting and [Overwatch|react-overwatch] only with [Assault|wt-assault] weapons.',
        ],
      },
      {
        key: 'move-fall-back',
        name: 'Fall Back',
        text: [
          'If the model started the phase within 1" of an enemy; not if an enemy ended a charge within 1" of it this phase.',
          'Up to the Move characteristic, ending more than 1" from all enemies. It may pass close to them, not across.',
          'No [Reactions|react] this phase. Can\'t shoot this round without [FLY|move-fly].',
        ],
      },
      {
        key: 'move-ready',
        name: 'Ready',
        text: [
          'Instead of moving or pivoting: the model [shoots early|shoot-order].',
          'Any move, for whatever reason, ends it.',
        ],
      },
      {
        key: 'move-charge',
        name: 'Charge',
        text: [
          '**1.** Name one or more targets within 12", visible or not.',
          '**2.** They can [React|react]. If they belong to several opponents, those opponents react one after the other, in initiative order.',
          '**3.** Roll 2D6 and move up to that far, ending within 1" of at least one target, but never within 1" of an enemy you didn\'t name.',
          'Enemies within 1" at the end have been **charged**.',
          'One attempt per phase. Failed or not: no Reactions, no shooting this round.',
        ],
      },
      {
        key: 'move-charge-failed',
        name: 'Failed charge',
        text: [
          'No target in reach: stay put, or go as close to one as the roll allows, not within 1" of any enemy. If no target is left on the battlefield, it can\'t move.',
          'The model hasn\'t charged.',
        ],
      },
      {
        key: 'react',
        name: 'React',
        text: [
          'A target with no enemy within 1" can fire [Overwatch|react-overwatch] **or** [Retreat|react-retreat].',
          'Once the charger is out of action, the remaining Reactions are lost.',
        ],
      },
      {
        key: 'react-overwatch',
        name: 'Overwatch',
        text: [
          'A [shooting attack|shooting] at the charger before it moves. The charger must be in Range and [visible] when the charge is declared. Only a **6** hits, whatever the BS and modifiers.',
          'Possible against every charge. It uses up neither the model\'s move nor its shooting.',
        ],
        extra: { addOn: 'arena', text: ['In ultra-close confines also [point-blank|arena-overwatch], for 1 CP.'] },
      },
      {
        key: 'react-retreat',
        name: 'Retreat',
        text: [
          'Only if the model hasn\'t moved or tried to charge this phase. It can still Retreat if it fired Overwatch at an earlier charge.',
          'Up to 3", ending further from the charger and more than 1" from other enemies. The charge goes on.',
          'Afterwards no move and no Reaction. Can\'t shoot this round without [FLY|move-fly].',
        ],
      },
      {
        key: 'move-climb',
        name: 'Climb',
        text: [
          'Height counts towards the move, up and down. Needs a wall, pillar, ladder or the like.',
          'No stopping halfway: only if the move reaches a surface to stand on.',
          'Overhangs of less than 1" can be passed.',
          'Leaping and jumping down: see [advanced rules|terrain].',
        ],
      },
      {
        key: 'move-fly',
        name: 'FLY',
        text: [
          'Crosses models and terrain as if they weren\'t there, except [impassable terrain|terrain-impassable]. Height is free.',
          'Must end on a surface it can stand on, not on a model.',
          'Can shoot after a Fall Back or Retreat.',
        ],
      },
    ],
  },
  {
    id: 'psychic',
    title: 'Psychic Phase',
    icon: 'brain',
    hint: 'Manifesting powers, Perils of the Warp and Deny the Witch',
    kind: 'defs',
    items: [
      {
        key: 'psychic-manifest',
        name: 'Manifesting powers',
        text: [
          'Each player uses **one** psyker per battle round.',
          'For each power: [Psychic test|psychic-test], enemies may [Deny|deny], effect. Then the next.',
          'Each power once per round. The datasheet says which powers, and how many it can try.',
        ],
      },
      {
        key: 'psychic-test',
        name: 'Psychic test',
        text: ['2D6: works on the **warp charge** or more. Double 1 or double 6: [Perils|perils].'],
      },
      {
        key: 'perils',
        name: 'Perils of the Warp',
        text: [
          'The psyker suffers D3 [mortal wounds|mortal-wounds].',
          '[Out of action|out-of-action]: the power fails and every model within 3" suffers D3 mortal wounds.',
          'Otherwise the power still works if the test was high enough.',
        ],
      },
      {
        key: 'deny',
        name: 'Deny the Witch',
        text: [
          'One enemy psyker within 24" rolls 2D6 and must beat the test result.',
          'One attempt per power, whoever makes it. The datasheet says how many a psyker has per round.',
        ],
      },
      {
        key: 'psybolt',
        name: 'Psybolt (warp charge 5)',
        text: [
          'Closest visible enemy within 18": 1 [mortal wound|mortal-wounds], D3 if the test was 11+.',
          'Every psyker knows it, unless its datasheet says otherwise.',
        ],
      },
    ],
  },
  {
    id: 'shooting',
    title: 'Shooting Phase',
    icon: 'crosshairs',
    hint: 'Who shoots when, targets, visibility and the attack sequence',
    kind: 'defs',
    check: {
      start: 'state',
      tally: 'Hit roll modifier',
      nodes: {
        state: {
          short: 'Shaken or already shot?',
          q: 'Is the shooter [shaken], or has it shot this phase?',
          answers: [
            { label: 'No', next: 'moved' },
            { label: 'Yes', next: 'r-out' },
          ],
        },
        moved: {
          short: 'Movement phase',
          q: 'What did it do in the Movement phase?',
          help: 'A pivot or arriving as [reinforcements] is a normal move.',
          answers: [
            { label: 'Stayed or Readied', next: 'engaged' },
            { label: 'Normal move', next: 'heavy' },
            { label: 'Advanced', next: 'assault' },
            { label: 'Fell Back or Retreated', next: 'fly' },
            { label: 'Tried to charge', next: 'r-charged' },
          ],
        },
        fly: {
          short: 'FLY?',
          q: 'Can it [FLY|move-fly]?',
          answers: [
            { label: 'Yes', next: 'heavy' },
            { label: 'No', next: 'r-back' },
          ],
        },
        assault: {
          short: 'Assault weapon?',
          q: 'Firing an [Assault|wt-assault] weapon?',
          answers: [
            { label: 'Yes', next: 'engaged', add: -1 },
            { label: 'No', next: 'r-advanced' },
          ],
        },
        heavy: {
          short: 'Heavy weapon?',
          q: 'Firing a [Heavy|wt-heavy] weapon?',
          answers: [
            { label: 'No', next: 'engaged' },
            { label: 'Yes', next: 'engaged', add: -1 },
          ],
        },
        engaged: {
          short: 'Enemy within 1"?',
          q: 'Is an enemy within 1" of the shooter?',
          help: 'If it was charged this round: no Pistols, even if the charger is gone.',
          answers: [
            { label: 'No', next: 'range' },
            { label: 'Yes', next: 'pistol' },
          ],
        },
        pistol: {
          short: 'Pistol at the closest?',
          q: 'Is it firing a [Pistol|wt-pistol] at the closest enemy, and has nobody charged it this round?',
          answers: [
            { label: 'Yes', next: 'pistol-visible' },
            { label: 'No', next: 'r-engaged' },
          ],
        },
        'pistol-visible': {
          short: 'Visible?',
          q: 'Is that enemy [visible]?',
          answers: [
            { label: 'Yes', next: 'obscured-by' },
            { label: 'No', next: 'r-hidden' },
          ],
        },
        range: {
          short: 'In range?',
          q: 'Is the target within the weapon\'s Range?',
          answers: [
            { label: 'Yes', next: 'seen' },
            { label: 'No', next: 'r-range' },
          ],
        },
        seen: {
          short: 'Visible?',
          q: 'Is the target [visible]?',
          answers: [
            { label: 'Yes', next: 'friends' },
            { label: 'No', next: 'r-hidden' },
          ],
        },
        friends: {
          short: 'Your model within 1" of it?',
          q: 'Is one of your models within 1" of the target?',
          answers: [
            { label: 'No', next: 'long' },
            { label: 'Yes', next: 'r-friends' },
          ],
        },
        long: {
          short: 'Long range?',
          q: 'Is the target at [long range|long-range]?',
          help: 'No for [Grenades|wt-grenade] and weapons that ignore it.',
          answers: [
            { label: 'No', next: 'obscured-by' },
            { label: 'Yes', next: 'obscured-by', add: -1 },
          ],
        },
        'obscured-by': {
          short: 'Obscured?',
          q: 'Is the target [obscured]?',
          answers: [
            { label: 'No', next: 'wounds' },
            { label: 'Yes', next: 'wounds', add: -1 },
          ],
        },
        wounds: {
          short: 'Shooter\'s flesh wounds',
          q: 'How many [flesh wounds|flesh-wound] does the shooter have?',
          answers: [
            { label: '0', next: 'team' },
            { label: '1', next: 'team', add: -1 },
            { label: '2', next: 'team', add: -2 },
            { label: '3', next: 'team', add: -3 },
          ],
        },
        team: {
          short: 'Kill team broken?',
          q: 'Is your kill team [broken]?',
          answers: [
            { label: 'No', next: 'r-shoot' },
            { label: 'Yes', next: 'r-shoot', add: -1 },
          ],
        },
        'r-shoot': {
          result: 'yes',
          title: 'Can shoot',
          text: 'Add the modifiers of abilities, Tactics and the [killzone|killzones], then make the [hit roll|hit-roll].',
        },
        'r-out': { result: 'no', title: 'Can\'t shoot', text: 'Pick another model.' },
        'r-charged': { result: 'no', title: 'Can\'t shoot', text: 'Any [charge attempt|move-charge] rules it out, even with Pistols.' },
        'r-back': { result: 'no', title: 'Can\'t shoot', text: 'Only models that can FLY could now.' },
        'r-advanced': { result: 'no', title: 'Can\'t shoot this weapon', text: 'Only Assault weapons after an [Advance|move-advance].' },
        'r-engaged': { result: 'no', title: 'Can\'t shoot', text: 'Only a [Pistol|wt-pistol] could.' },
        'r-range': { result: 'no', title: 'Out of range', text: 'Pick another target or weapon.' },
        'r-hidden': { result: 'no', title: 'Not visible', text: 'Only weapons that say so ignore this.' },
        'r-friends': { result: 'no', title: 'Too close to your own', text: 'Pick another [target|shoot-target].' },
      },
    },
    items: [
      {
        key: 'shoot-order',
        name: 'Shooting order',
        text: [
          '**Ready, Fire!**: in initiative order, shoot with one [Readied|move-ready] model each or pass, until all pass in a row.',
          '**Fire at Will**: the same with all others that can shoot and haven\'t yet.',
        ],
      },
      {
        key: 'shoot-weapons',
        name: 'Which weapons',
        text: [
          'One of these: **all** weapons other than Pistols and Grenades, **all** [Pistols|wt-pistol], or **one** [Grenade|wt-grenade].',
          'Fire one after the other; each can have its own targets.',
        ],
      },
      {
        key: 'shoot-attacks',
        name: 'Number of attacks',
        text: ['The number after the weapon\'s type. Roll a random one (D3, D6) before choosing targets.'],
      },
      {
        key: 'shoot-target',
        name: 'Choosing targets',
        text: [
          'Within Range, [visible], and not within 1" of your own models.',
          '**Splitting**: a weapon can divide its attacks between a first target and others within 2" of that one, if it could target those too. Declare it before rolling to hit. The two halves of a combi-weapon share one first target in the same way.',
        ],
      },
      {
        key: 'visible',
        name: 'Visible',
        text: ['Any part of the target can be seen from any part of the shooter.'],
        extra: { addOn: 'arena', text: ['Walls change what is [visible and obscured|arena-walls].'] },
      },
      {
        key: 'obscured',
        name: 'Obscured',
        text: [
          'Terrain or a model, even a friend, hides any part of the target\'s main body from the shooter\'s best point of view: **-1 to hit**.',
          'Limbs and heads count; bases, weapons and aerials don\'t.',
          'Can also lower the [Injury roll|injury-roll].',
        ],
      },
      {
        key: 'long-range',
        name: 'Long range',
        text: ['Further away than half the weapon\'s Range: **-1 to hit**. Not for [Grenades|wt-grenade].'],
      },
      {
        key: 'hit-roll',
        name: 'Hit roll',
        text: ['D6 with all modifiers: hits on the BS or more. An unmodified 6 always hits, an unmodified 1 always misses.'],
        grid: {
          head: ['Shooting', 'To hit'],
          rows: [
            ['Target at [long range|long-range]', '-1'],
            ['Target [obscured]', '-1'],
            ['Each [flesh wound|flesh-wound] on the shooter', '-1'],
            ['Shooter\'s kill team [broken]', '-1'],
            ['[Heavy|wt-heavy] weapon after moving', '-1'],
            ['[Assault|wt-assault] weapon after Advancing', '-1'],
          ],
        },
      },
      {
        key: 'wound-roll',
        name: 'Wound roll',
        text: ['Strength against Toughness. An unmodified 6 always wounds, an unmodified 1 never.'],
        grid: {
          head: ['Strength is', 'Wounds on'],
          rows: [
            ['Twice the Toughness or more', '2+'],
            ['Higher', '3+'],
            ['Equal', '4+'],
            ['Lower', '5+'],
            ['Half the Toughness or less', '6+'],
          ],
        },
      },
      {
        key: 'saving-throw',
        name: 'Saving throw',
        text: [
          'D6 modified by the weapon\'s AP: the Save characteristic or more stops the attack. An unmodified 1 always fails.',
          '**Invulnerable save**: you may use it in place of the normal save, never in addition to it. AP doesn\'t change it, and nothing else does unless it says so. A model with several uses only one of them.',
        ],
      },
      {
        key: 'damage',
        name: 'Damage',
        text: [
          'A failed save costs as many wounds as the weapon\'s Damage. Random Damage: one attack at a time.',
          'At 0 wounds, the remaining attacks and [mortal wounds|mortal-wounds] on that model are lost, and an [Injury roll|injury-roll] follows.',
        ],
      },
      {
        key: 'mortal-wounds',
        name: 'Mortal wounds',
        text: [
          '1 wound each, without a wound roll or any save.',
          'One caused by a wound roll (sniper rifles) is dealt before the save.',
        ],
      },
    ],
  },
  {
    id: 'weapon-types',
    title: 'Weapon Types',
    icon: 'bomb',
    hint: 'Assault, Heavy, Rapid Fire, Grenade and Pistol',
    kind: 'table',
    items: [
      {
        key: 'wt-assault',
        name: 'Assault',
        text: ['Can be fired after an [Advance|move-advance], at -1 to hit.'],
      },
      {
        key: 'wt-heavy',
        name: 'Heavy',
        text: ['-1 to hit if the model moved in the Movement phase.'],
      },
      {
        key: 'wt-rapid-fire',
        name: 'Rapid Fire',
        text: ['Twice the attacks if **all** its targets are within half Range.'],
      },
      {
        key: 'wt-grenade',
        name: 'Grenade',
        text: ['One model of your kill team per phase, which fires nothing else.'],
      },
      {
        key: 'wt-pistol',
        name: 'Pistol',
        text: [
          'Can be fired with an enemy within 1", but only at the closest one (your choice if two are equally close); your own models near it don\'t matter.',
          'Not if the model was charged this battle round.',
        ],
      },
    ],
  },
];
