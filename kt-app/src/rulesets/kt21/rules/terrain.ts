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
      { key: 'terrain-traversable', name: 'Traversable', text: ['Costs {circle|2"} to move through.'] },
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
      { key: 'terrain-climb', name: 'Climb', text: ['Within {triangle|1"} of climbable part of terrain. Round vertical distance UP to nearest {circle|2"}.'] },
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
      { key: 'terrain-jump', name: 'Jump', text: ['Between two terrain features up to {square|3"} apart horizontally and {circle|2"} vertically. No roll needed.'] },
      {
        key: 'terrain-wall',
        name: 'Wall',
        addOn: 'itd',
        text: [
          '[Heavy|terrain-heavy], but provides obscuring or [cover] only when the cover line crosses the end or corner of the wall.',
          'Cannot be moved over or through, regardless of other rules. Measure around it, except to areas such as the killzone centre or drop zones.',
        ],
      },
      {
        key: 'terrain-hatchway',
        name: 'Hatchway',
        addOn: 'itd',
        text: ['Is a [Wall|terrain-wall] when the hatch is closed.', 'Access point is [Accessible|terrain-accessible] when the hatch is open.'],
      },
      {
        key: 'terrain-accessible',
        name: 'Accessible',
        addOn: 'itd',
        text: ['Move through a [Wall|terrain-wall] up to {triangle|1"} adjacent.', 'Part of the base must move through the accessible feature.'],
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
      { key: 'itd-tac-ops', name: 'Tac Ops to swap', text: ['Seize Ground for Seize Access Point, and Secure Vantage for Secure Unexplored Rooms.'] },
      { key: 'itd-barricades', name: 'Barricades', text: ['Can be set up only in your territory, and must be {circle|2"} from access points and from other barricades.'] },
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
      { key: 'itd-terrain', name: 'New terrain', text: ['[Wall|terrain-wall], [Hatchway|terrain-hatchway] and [Accessible|terrain-accessible].'] },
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
