// Sources: Kill Team Core Manual, Commanders, Elites, Arena, Rogue Trader and Pariah Nexus, with the errata and designers' commentary of August 2019.
import type { RuleSection } from '../../types.ts';

export const COMBAT: RuleSection[] = [
  {
    id: 'fight',
    title: 'Fight Phase',
    icon: 'fist-raised',
    hint: 'Who fights first, pile in, targets, close combat attacks, consolidate',
    kind: 'defs',
    items: [
      {
        key: 'fight-order',
        name: 'Fighting order',
        text: [
          '**Hammer of Wrath**: first all models that [charged|move-charge] this battle round.',
          '**Fight For Your Lives**: then all others that can fight.',
          'In both, one model each in initiative order. No passing while you have one left that can fight.',
          'Each model fights once.',
        ],
      },
      {
        key: 'fight-who',
        name: 'Who can fight',
        text: ['Models that charged or were charged this battle round, or have an enemy within 1".'],
      },
      {
        key: 'pile-in',
        name: '1. Pile in',
        text: ['Optional: up to 3", ending closer to the nearest enemy.'],
      },
      {
        key: 'fight-targets',
        name: '2. Choose targets',
        text: [
          '[Visible] enemies within 1".',
          'A model that charged only attacks enemies it [charged|move-charge] or that charged it. Piling in adds none.',
          'No target: its fight ends without [consolidating|consolidate].',
        ],
      },
      {
        key: 'fight-attacks',
        name: '3. Attack',
        text: [
          'As many dice as the Attacks characteristic. Split them between targets and melee weapons as you like, before rolling.',
          'Every model also has a **close combat weapon**: Strength User, AP 0, Damage 1.',
          '[Hit|hit-roll] on the Weapon Skill, with [modifiers of its own|fight-hit]; [long range|long-range] and [obscured] don\'t count.',
          'Then [wound|wound-roll], [save|saving-throw] and [damage] as in the Shooting phase.',
        ],
      },
      {
        key: 'consolidate',
        name: '4. Consolidate',
        text: ['Another move like the [pile-in], also towards an enemy it wasn\'t fighting.'],
      },
      {
        key: 'fight-hit',
        name: 'Close combat hit roll',
        grid: {
          head: ['Modifier', 'To hit'],
          rows: [
            ['Terrain keeps the two models from touching', '-1'],
            ['Each [flesh wound|flesh-wound] on the attacker', '-1'],
            ['Attacker\'s kill team [broken]', '-1'],
          ],
        },
      },
    ],
  },
  {
    id: 'injury',
    title: 'Damage & Injury',
    icon: 'heart-broken',
    hint: 'Injury rolls, flesh wounds, out of action',
    kind: 'defs',
    items: [
      {
        key: 'injury-roll',
        name: 'Injury roll',
        text: [
          'At 0 wounds roll a D6: **3 or less** is a [flesh wound|flesh-wound], **4+** is [out of action|out-of-action].',
          'One dice per point of Damage (random: the number rolled); the highest counts. A single one for [mortal wounds|mortal-wounds].',
          'An ability that ignores lost wounds doesn\'t remove dice; one that lowers the attack\'s Damage does.',
          'Rolled by the player whose model caused it. If none did, as with [dangerous terrain|terrain-dangerous], by the owner.',
        ],
      },
      {
        key: 'injury-modifiers',
        name: 'Injury roll modifiers',
        grid: {
          head: ['Injured model', 'Roll'],
          rows: [
            ['Each flesh wound it already has', '+1'],
            ['Shot or hit by a psychic power while [obscured], and within 1" of what is in the way', '-1'],
          ],
        },
      },
      {
        key: 'flesh-wound',
        name: 'Flesh wound',
        text: [
          'Back to 1 wound; mark a box on the datacard. With all three marked, the next one is [out of action|out-of-action].',
          'Each one: -1 to its hit rolls, +1 to later Injury rolls against it.',
          'With any, it takes a [Nerve test|nerve-test] every Morale phase.',
        ],
      },
      {
        key: 'out-of-action',
        name: 'Out of action',
        text: ['Take it off the battlefield. It still counts for [broken] and [Nerve tests|nerve-test].'],
      },
    ],
  },
  {
    id: 'morale',
    title: 'Morale Phase',
    icon: 'dizzy',
    hint: 'Broken kill teams, Nerve tests and shaken models',
    kind: 'defs',
    intro: 'In initiative order, each player: 1. checks if the kill team is broken, 2. removes Shaken tokens, 3. takes Nerve tests.',
    items: [
      {
        key: 'broken',
        name: 'Broken',
        text: [
          'Count models that have a [flesh wound|flesh-wound], are still [shaken] or are [out of action|out-of-action].',
          '**All**: broken. **More than half**: roll 2D6, broken if higher than the best Leadership among models neither shaken nor out of action.',
          'For the rest of the battle -1 to hit, and all models take [Nerve tests|nerve-test].',
        ],
      },
      {
        key: 'nerve-test',
        name: 'Nerve test',
        text: [
          'For each model with a flesh wound, or for all if the kill team is [broken].',
          'D6 with these modifiers: higher than its Leadership and it is [shaken]. An unmodified 1 always passes.',
          'One at a time, in any order: each failure makes the next ones harder.',
        ],
        grid: {
          head: ['Each other friendly model', 'Test'],
          rows: [
            ['Shaken or out of action', '+1'],
            ['Within 2" and not shaken', '-1'],
          ],
        },
      },
      {
        key: 'shaken',
        name: 'Shaken',
        text: [
          'Until your next Morale phase it can\'t do anything: no moves, Reactions, powers, attacks or Tactics.',
          'Doesn\'t control [objective markers|objectives]. Its abilities still work, auras too, unless they say otherwise.',
        ],
      },
    ],
  },
  {
    id: 'principles',
    title: 'Dice & Key Principles',
    icon: 'dice',
    hint: 'Measuring, roll-offs, re-rolls, modifiers, sequencing, auras, reinforcements',
    kind: 'defs',
    items: [
      {
        key: 'dice-measuring',
        name: 'Measuring',
        text: ['You can measure at any time, between the closest points of the bases (or of the model, if it has no base), diagonally if they are at different heights.', '"Within" a distance means that distance or less.'],
      },
      {
        key: 'dice-rolls',
        name: 'Dice',
        text: [
          'D3: half a D6. Halving rounds up and comes before modifiers.',
          '**Unmodified**: the number showing on the dice.',
          'Random Move, Attacks...: roll each time it is used.',
        ],
      },
      {
        key: 'roll-off',
        name: 'Roll-off',
        text: ['Everyone rolls a D6 (2D6 with three or more players). Highest wins. Players who tie roll again.'],
      },
      {
        key: 're-rolls',
        name: 'Re-rolls',
        text: ['Before modifiers, and never the same dice twice. Rolls of several dice (2D6) are re-rolled whole.'],
      },
      {
        key: 'dice-modifiers',
        name: 'Modifiers',
        text: [
          'All add up. Characteristics: multiply or divide first, then add or subtract.',
          'Strength, Toughness and Leadership never drop below 1.',
          'A characteristic of "-" never changes: with a WS of "-" a model can\'t make close combat attacks, with a BS of "-" it can\'t shoot.',
        ],
      },
      {
        key: 'dice-fast',
        name: 'Rolling together',
        text: ['Attacks alike in every way, target included, can be rolled at once. Save one by one.'],
      },
      {
        key: 'sequencing',
        name: 'Sequencing',
        text: [
          'Several rules at once: the player with the [initiative|phase-initiative] picks the order. While nobody has it, [roll off|roll-off].',
          '"Beginning" of a phase is before anyone\'s turn in it, "end" after everyone\'s.',
        ],
      },
      {
        key: 'aura',
        name: 'Aura',
        text: ['An ability that affects models within a distance. Its owner is in range too.'],
      },
      {
        key: 'reinforcements',
        name: 'Reinforcements',
        text: [
          'Models set up during the battle can\'t move further, Advance or charge that round. They count as having made a [normal move|move-normal].',
          'Not there when the battle ends: [out of action|out-of-action].',
        ],
        extra: {
          addOn: 'elites',
          text: ['Also for models from [Reserve|elites-reserves].'],
        },
      },
      {
        key: 'dice-disputes',
        name: 'When in doubt',
        text: [
          'Do what makes the most sense, or [roll off|roll-off] and the winner chooses.',
          'If a model won\'t stand safely, agree on its real place and put it somewhere safer.',
        ],
      },
    ],
  },
  {
    id: 'terrain',
    title: 'Terrain & Advanced Rules',
    icon: 'mountain',
    hint: 'Difficult and dangerous terrain, leaping, falling, jumping down',
    kind: 'defs',
    intro: 'Optional. Agree before the battle whether you use these rules, what each piece counts as, and which edges models can fall from.',
    items: [
      {
        key: 'terrain-difficult',
        name: 'Difficult terrain',
        text: [
          'Steep slopes, dense foliage, harmless pools, ice, rubble.',
          'Every 1" moved uses up 2", in all phases. Roll random distances first. No effect on models that can [FLY|move-fly].',
        ],
      },
      {
        key: 'terrain-dangerous',
        name: 'Dangerous terrain',
        text: [
          'Tar pits, toxic pools, predatory plants. Slows like [difficult terrain|terrain-difficult].',
          'A model that enters it, or starts a move in it, suffers a [mortal wound|mortal-wounds] on a D6 roll of 1.',
          'FLY: only if its move starts or ends there.',
        ],
      },
      {
        key: 'terrain-impassable',
        name: 'Impassable terrain',
        text: ['No model can enter or cross it, not even with FLY.'],
      },
      {
        key: 'terrain-leaping',
        name: 'Leaping',
        text: [
          'Leaps and [jumps|terrain-jumping] can be part of any kind of move, and their height is free. FLY ignores the limits.',
          '**Barriers**: onto one lower than 1.5", or over one that is also at most 1.5" deep. [Climb|move-climb] bigger ones.',
          '**Gaps** of less than 2": the whole base must reach the far side, less than 1" higher than before. If it lands 6" or more lower, it [jumps down|terrain-jumping].',
        ],
      },
      {
        key: 'terrain-jumping',
        name: 'Jumping down',
        text: [
          'From any edge it could fall from.',
          'Damage as for [falling], with one dice fewer.',
          'Not onto a model, nor within 1" of an enemy unless that is a target of its charge.',
        ],
      },
      {
        key: 'falling',
        name: 'Falling',
        text: [
          'A model within 1" of an edge is hit by an attack, wounded or not, or loses a wound in another way: D6 once that attacker is done with it.',
          'On a 1 it drops to the next level, by the shortest route.',
          '**Damage**: a D6 per full 3" of drop, each 5+ is a [mortal wound|mortal-wounds]. The same for a model it lands on.',
          'The faller\'s player makes both [Injury rolls|injury-roll], then puts it as near as possible, even within 1" of an enemy.',
        ],
      },
    ],
  },
  {
    id: 'killzones',
    title: 'Killzones',
    icon: 'city',
    hint: 'Choosing a killzone, environment tables, Rogue Trader and Pariah Nexus boards',
    kind: 'defs',
    folded: true,
    items: [
      {
        key: 'kz-choosing',
        name: 'Using a killzone',
        text: [
          'Agree on one after the mission, or [roll off|roll-off].',
          'Once the battlefield is set up, but before the [Scouting phase|scouting] and before any model is set up, one player rolls a D6 on its environment table. The result lasts all battle.',
          'Tactics made for a killzone only work there.',
          'The killzones of Rogue Trader, Arena and Pariah Nexus are [ultra-close confines|arena], with terrain as on the map in the book.',
        ],
        grid: {
          head: ['Killzone', 'Environment table'],
          rows: [
            ['Sector Imperialis', '[Below|kz-sector-imperialis]'],
            ['The Truehawk, Ministorum Shrine', 'Rogue Trader'],
            ['Generatorium, Catacombs, Armorium Stockpile, Garrison Vault', 'Arena'],
            ['Crypt of Cynosure, Translocum Chamber', 'Pariah Nexus, with narrative effects for any indoor mission'],
            ['Sectors Mechanicus, Munitorum, Fronteris and Sanctoris, Death World Forest, Wall of Martyrs', 'On the killzone\'s own card; Sector Sanctoris\'s also has a rule for its shrine wall'],
          ],
        },
      },
      {
        key: 'kz-sector-imperialis',
        name: 'Sector Imperialis',
        grid: {
          head: ['D6', 'Environment'],
          rows: [
            ['1', 'Nothing'],
            ['2', 'One more model per kill team can fire a [Grenade|wt-grenade] each round'],
            ['3', '-1 to hit in the Shooting phase'],
            ['4', 'Upper floors of ruins are [dangerous terrain|terrain-dangerous]'],
            ['5', '**Tunnels**. At the start of your turn in the Movement phase, a model that is not [shaken], is within 1" of a manhole and is more than 1" from all enemies can go into the tunnels: take it off the battlefield. At the end of your turn in the next round\'s Movement phase you can put it back within 1" of any manhole up to 24" from the first, more than 1" from all enemies. That counts as a [normal move|move-normal]. While below, it counts as [out of action|out-of-action] for [Nerve tests|nerve-test] and for whether your kill team is [broken]; if it is still there when the battle ends, it is out of action'],
            ['6', 'In a campaign the winner gains 1 Materiel ([resources])'],
          ],
        },
      },
      {
        key: 'kz-rogue-trader',
        name: 'Rogue Trader boards',
        text: [
          '**Remote Access** (1 CP): an Infantry model ends a normal move within 1" of a control panel and opens or closes any one door, a Comms specialist up to D3.',
          'Not if it is shaken or an enemy is within 1" of the panel.',
        ],
      },
      {
        key: 'kz-pariah',
        name: 'Pariah Nexus boards',
        text: [
          '**Doors**: Infantry can open one within 1" at any point of a normal move or Fall Back; take it off the board. An enemy within 1" behind it ends the move, without a charge.',
          'If an opened door leaves an enemy within 1" of your model, your model can still [Fall Back|move-fall-back] when you pick it to move that round, unless a different enemy charged it that phase.',
          '**Firing point**: +1 to hit when shooting from it, along its marked arc.',
          '**Pitfall**: stops movement like a wall. A model with FLY can cross it, but can\'t end a move in it. Doesn\'t block sight or measuring.',
          '**No Escape**: +1 to melee Injury rolls if a wall, door, pitfall or terrain is within 1" right behind the target.',
          '**Point-blank Overwatch** (1 CP) is different here: if your model could have reacted to a charge but didn\'t, it can fire [Overwatch|react-overwatch] at the charger once the charge has ended within 1" of it.',
          'What else changes: see [Pariah Nexus|exp-pariah]. The book has five more Tactics for indoor boards.',
        ],
      },
    ],
  },
  {
    id: 'tokens',
    title: 'Tokens',
    icon: 'coins',
    hint: 'What the Kill Team tokens mean',
    kind: 'tokens',
    intro: 'Optional reminders. The first six come off when the battle round ends.',
    items: [
      { key: 'tok-move', name: 'Move', img: ['kt18/move'], text: ['Has [moved|movement] this phase.'] },
      { key: 'tok-advance', name: 'Advance', img: ['kt18/advance'], text: ['Has [Advanced|move-advance].'] },
      { key: 'tok-charge', name: 'Charge', img: ['kt18/charge'], text: ['Has tried to [charge|move-charge].'] },
      { key: 'tok-fall-back', name: 'Fall Back', img: ['kt18/fall-back'], text: ['Has [Fallen Back|move-fall-back] or [Retreated|react-retreat].'] },
      { key: 'tok-ready', name: 'Ready', img: ['kt18/ready'], text: ['Is [Readied|move-ready].'] },
      { key: 'tok-shoot', name: 'Shoot', img: ['kt18/shoot'], text: ['Has [shot|shooting] this phase.'] },
      { key: 'tok-shaken', name: 'Shaken', img: ['kt18/shaken'], text: ['Is [shaken].'] },
      { key: 'tok-objective', name: 'Objective marker', img: ['kt18/objective'], text: ['Numbered [objective|objectives].'] },
      { key: 'tok-wound', name: 'Wound marker', addOn: 'commanders', img: ['kt18/wound'], text: ['Wounds a [Commander|commanders] has lost.'] },
      { key: 'tok-aura-tactic', name: 'Aura Tactic', addOn: 'commanders', img: ['kt18/aura-tactic'], text: ['This Commander\'s [Aura Tactic|cmd-tactics] is in effect.'] },
      { key: 'tok-psychic-power', name: 'Psychic power', addOn: 'commanders', img: ['kt18/psychic-power'], text: ['A lasting [psychic power|psychic] is on this model.'] },
    ],
  },
];
