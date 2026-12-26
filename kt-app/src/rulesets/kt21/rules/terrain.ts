// Written by scripts/import/kt21-rules.ts from ../js/rules.js, the old Rules page. Don't edit it: correct js/rules.js and run the script again.
import type { RuleSection } from '../../types.ts';

export const TERRAIN: RuleSection[] = [
  {
    id: 'terrain',
    title: 'Terrain',
    icon: 'mountain',
    hint: 'Types of terrain, and climbing, dropping and jumping',
    kind: 'defs',
    items: [
      { key: 'terrain-heavy', name: 'Heavy', text: ['Provides [cover], is obscuring.'] },
      { key: 'terrain-light', name: 'Light', text: ['Provides [cover].'] },
      {
        key: 'terrain-traversable',
        name: 'Traversable',
        text: ['Costs {circle|2"} to cross, and you can\'t end on top of it. On terrain, operatives can end a move only on a [Vantage Point|terrain-vantage].'],
      },
      { key: 'terrain-insignificant', name: 'Insignificant', text: ['No effects.'] },
      { key: 'terrain-barricades', name: 'Barricades', text: ['[Light|terrain-light], [traversable|terrain-traversable].'] },
      {
        key: 'terrain-vantage',
        name: 'Vantage Point',
        text: [
          'When you shoot from it, an enemy on [Conceal|order-conceal] counts as on [Engage|order-engage] if it is at least {circle|2"} lower and its [cover] comes only from [light terrain|terrain-light] or other operatives.',
          'When you are shot at on it, its floor and the parts of it lower than you neither give cover nor obscure.',
        ],
      },
      {
        key: 'terrain-climb',
        name: 'Climb',
        text: [
          'Within {triangle|1"} of climbable part of terrain. Round vertical distance UP to nearest {circle|2"}, then add the distance across. You can\'t stop partway, but can [Dash|action-dash] during it.',
        ],
      },
      {
        key: 'terrain-scalable',
        name: 'Scalable',
        text: ['Terrain over 2{circle|2"} tall: a last climbing increment under {circle|2"} is ignored instead of rounded up.'],
      },
      {
        key: 'terrain-drop',
        name: 'Drop',
        text: [
          'Within {triangle|1"} of the edge, landing no more than 3{circle|2"} lower. Round vertical distance DOWN to nearest {circle|2"}; can [Dash|action-dash] during it.',
        ],
      },
      {
        key: 'terrain-jump',
        name: 'Jump',
        text: [
          'From within {triangle|1"} of the edge, straight across a gap between two terrain features, up to {square|3"} horizontally and {circle|2"} vertically. Only the horizontal distance counts. No roll needed.',
        ],
      },
      {
        key: 'terrain-wall',
        name: 'Wall',
        addOn: 'itd',
        text: [
          '[Heavy|terrain-heavy]. You can\'t see through it, and an operative can\'t be targeted if every cover line to it crosses a wall. Gives [cover] or obscures only where a cover line crosses its end or corner.',
          'Cannot be moved over or through, regardless of other rules. Measure around it, except to areas such as the killzone centre or drop zones.',
        ],
      },
      {
        key: 'terrain-hatchway',
        name: 'Hatchway',
        addOn: 'itd',
        text: [
          'Is a [Wall|terrain-wall] when the hatch is closed.',
          'Starts the battle closed. When open, the access point is [Accessible|terrain-accessible], and the opened hatch itself still counts as a Wall.',
        ],
      },
      {
        key: 'terrain-accessible',
        name: 'Accessible',
        addOn: 'itd',
        text: [
          'Move through the opening and up to {triangle|1"} of the [wall|terrain-wall] beside it. You can\'t end in the opening.',
          'Part of the base must move through the accessible feature.',
        ],
      },
    ],
  },
  {
    id: 'into-the-dark',
    title: 'Into the Dark',
    icon: 'dungeon',
    hint: 'What changes in the Gallowdark killzone',
    kind: 'defs',
    addOn: 'itd',
    intro: 'Changes for games in the Gallowdark killzone (Into the Dark). Its terrain, actions and changed weapon rules are also shown in their sections above.',
    items: [
      {
        key: 'itd-tac-ops',
        name: 'Tac Ops to swap',
        text: [
          'Core Book Tac Ops: don\'t use Seize Ground, Hold the Line, Sabotage or Vantage. If you can\'t fill your six, take the missing cards from one other of your own archetypes. Only in matched play, and only if you have no other, take them from any one other archetype.',
          '[Critical Ops|critical-ops] cards: Seize Access Point replaces Seize Ground, and Secure Unexplored Rooms replaces Secure Vantage.',
        ],
      },
      { key: 'itd-barricades', name: 'Barricades', text: ['In close quarters they are [set up by rules of their own|step-barricades].'] },
      { key: 'itd-shooting', name: 'Shooting', text: ['[Shooting past large operatives|itd-large-operatives] costs an attack dice.'] },
      {
        key: 'itd-modified',
        name: 'Modified special rules',
        text: [
          '[Blast x|rule-blast], [Splash x|rule-splash] and [Torrent x|rule-torrent]: attacks gain [Lethal 5+|rule-lethal].',
          '[Indirect|rule-indirect]: optional, [Rng|rule-rng] {square|3"} when used.',
        ],
      },
      { key: 'itd-actions', name: 'New actions', text: ['[Guard|action-guard], [Hatchway Fight|action-hatchway-fight] and [Operate Hatch|action-operate-hatch].'] },
      {
        key: 'itd-terrain',
        name: 'New terrain',
        text: [
          '[Wall|terrain-wall], [Hatchway|terrain-hatchway] and [Accessible|terrain-accessible].',
          'Ancient Apparatus is [Heavy|terrain-heavy] and [Traversable|terrain-traversable]. Overhead pipes are [Insignificant|terrain-insignificant]. Broken pipes are [Light|terrain-light] and Traversable.',
        ],
      },
      {
        key: 'itd-setup-ploys',
        name: 'Set-up ploys',
        text: [
          'Ploys that set up operatives outside the drop zone (e.g. Sneaky Git): once per battle at the end of Scouting, such an operative (Wyrmblade Hiding: up to two Neophytes) wholly within your drop zone on a [Conceal|order-conceal] order makes a free [Move|action-move] and/or [Operate Hatch|action-operate-hatch]; its order can\'t change in Turning Point 1.',
        ],
      },
    ],
  },
];
