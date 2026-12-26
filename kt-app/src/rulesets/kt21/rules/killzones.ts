// Written by scripts/import/kt21-rules.ts from ../js/rules.js, the old Rules page. Don't edit it: correct js/rules.js and run the script again.
import type { RuleSection } from '../../types.ts';

export const KILLZONES: RuleSection[] = [
  {
    id: 'killzone-terrain',
    title: 'Killzone Terrain',
    icon: 'industry',
    hint: 'The terrain of Octarius, Chalnath, Nachmund and other killzones',
    kind: 'defs',
    intro: 'The killzones of the [Maps page|page:maps]; each community map has a Terrain key.',
    items: [
      {
        key: 'kz-octarius',
        name: 'Octarius',
        text: [
          'Ramshackle walls [Heavy|terrain-heavy] with [Light|terrain-light], [traversable|terrain-traversable] battlements, platform a [Vantage Point|terrain-vantage]; doors and hatches can be moved through. Barricades light, traversable. Oil pump heavy, platform a vantage point, tap [Insignificant|terrain-insignificant].',
          'Scrap piles are [Light|terrain-light] and can\'t be climbed. Within {triangle|1"} of one: Scramble Over (1AP, a [Move|action-move] that may cross but not end in [engagement range]) or Charge Over (1AP, a [Charge|action-charge]; [Dash|action-dash] still allowed), moving as if [FLY|rule-fly] with unlimited Movement, over no other terrain, to end within {triangle|1"} of the pile. Not from within [engagement range].',
        ],
      },
      {
        key: 'kz-chalnath',
        name: 'Chalnath',
        text: [
          'Ruined buildings [Heavy|terrain-heavy] and [Scalable|terrain-scalable], roof a [Vantage Point|terrain-vantage]; ruined walls heavy; doors and hatches can be moved through.',
        ],
      },
      {
        key: 'kz-nachmund',
        name: 'Nachmund',
        text: [
          'Furnace [Heavy|terrain-heavy], [Scalable|terrain-scalable], roof a [Vantage Point|terrain-vantage], ladders [Insignificant|terrain-insignificant]; regulator heavy, platform a vantage point with [Light|terrain-light] railings; crane, reservoirs, smog stacks heavy; pipes and vents light, [traversable|terrain-traversable].',
          'Exhaust vents: smoke {circle|2"} from their centre, unlimited height, hides what is beyond; inside it an operative is in [cover]. Close Vent (1AP, within {triangle|1"}, not within [engagement range]) stops it.',
        ],
      },
      {
        key: 'kz-moroch',
        name: 'Moroch',
        text: [
          'All [Heavy|terrain-heavy] but handrails and the antenna console ([Insignificant|terrain-insignificant]); roofs and platforms are [Vantage Points|terrain-vantage]; hab-bunker doors can be moved through. Landing pad is Low: climbing on or dropping off counts as {circle|2"}.',
        ],
      },
      {
        key: 'kz-bheta-decima',
        name: 'Bheta-Decima',
        text: [
          'Restricted line of sight, both on the killzone floor: the target is not [visible] if a cover line crosses 2{circle|2"} of a hazardous area.',
          'Between a [Vantage Point|terrain-vantage] and the killzone floor: not visible if a cover line goes into and out of the footprint of a gantry that neither operative is on.',
          'Vantage Point to Vantage Point: neither applies.',
          'Operatives a ploy sets up outside the drop zone (e.g. Sneaky Git) must be wholly within 2{circle|2"} of it.',
          'Barricades can be set up on [Vantage Points|terrain-vantage] here.',
        ],
      },
      {
        key: 'kz-cyrac',
        name: 'Gaps under terrain',
        text: [
          'Terrain raised a little off the floor, such as pipes: where it should give [cover], the small gap under it counts as part of it. Agree on it before the battle.',
        ],
      },
    ],
  },
  {
    id: 'killzone-register',
    title: 'Killzone Register',
    icon: 'cubes',
    hint: 'Traits for the terrain of your own killzones',
    kind: 'table',
    intro: 'Traits for your own killzones (White Dwarf 478); agree them before the battle. Your operatives control a part while within {triangle|1"} of it with the greater total APL.',
    items: [
      { key: 'kr-volatile', name: 'Volatile', text: ['Shots at operatives within a set distance of it gain [Lethal 5+|rule-lethal] (Lethal x improves by 1).'] },
      {
        key: 'kr-punishing',
        name: 'Punishing Vantage',
        text: [
          'A [Vantage Point|terrain-vantage]. Shooting from it at a target not in [cover]: retain one attack dice as a normal hit without rolling. On it, in cover and 2{circle|2"} higher than the shooter: one extra cover save.',
        ],
      },
      { key: 'kr-inaccessible', name: 'Inaccessible', text: ['No set-up on it; no moving over or through it without [FLY|rule-fly].'] },
      { key: 'kr-dense', name: 'Dense', text: ['A cover line crossing two or more makes the target [obscured].'] },
      { key: 'kr-inspiring', name: 'Inspiring', text: ['Within {triangle|1"} of it: ignore each lost wound on a 5+.'] },
      { key: 'kr-fortified', name: 'Fortified', text: ['In [cover] from it: re-roll one defence dice.'] },
      { key: 'kr-protection', name: 'Protection', text: ['Protected by it: 4+ [invulnerable save|rule-invuln] against shooting.'] },
      { key: 'kr-smoke-haze', name: 'Smoke Haze', text: ['Smoke {circle|2"} around it, unlimited height: [obscured] if every cover line crosses smoke.'] },
      { key: 'kr-noxious', name: 'Noxious', text: ['Within {square|3"} of it: [injured] (loses {circle|2"} Movement only if activated within {square|3"}).'] },
      {
        key: 'kr-inventory',
        name: 'Inventory',
        text: [
          'Search (1AP) while controlling it: equip one faction item of up to D3+1 EP, not one it has or a once-only item already selected. Once per feature per Turning Point.',
        ],
      },
      {
        key: 'kr-dangerous',
        name: 'Dangerous',
        text: ['First time in an activation it is activated or moves within {triangle|1"} of it: roll D6, 3-4 one mortal wound, 5-6 three.'],
      },
      { key: 'kr-gun-emplacement', name: 'Gun Emplacement', text: ['In it and not moving this activation: re-roll one attack dice when shooting.'] },
      {
        key: 'kr-defendable',
        name: 'Defendable',
        text: ['On [Engage|order-engage], charged by an enemy whose every cover line to it crosses this: it fights as the attacker.'],
      },
      { key: 'kr-ingress', name: 'Ingress / Door', text: ['Move through it as if it weren\'t there.'] },
      { key: 'kr-strategic', name: 'Strategic', text: ['Control it: +1 CP when generating Command Points.'] },
      { key: 'kr-scalable', name: 'Scalable', text: ['As [Scalable|terrain-scalable].'] },
    ],
  },
];
