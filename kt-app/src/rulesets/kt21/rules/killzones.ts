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
          'Ramshackle walls [Heavy|terrain-heavy], with [Light|terrain-light], [Traversable|terrain-traversable] battlements; platform a [Vantage Point|terrain-vantage]. Barricades Light, Traversable. Oil pump Heavy, platform a Vantage Point. Doors and hatches: agree before the battle whether operatives can move through them (the book doesn\'t say).',
          'Scrap piles are [Light|terrain-light] and can\'t be climbed. Within {triangle|1"} of one: Scramble Over (1AP, a [Move|action-move] that may cross but not end in [engagement range]) or Charge Over (1AP, a [Charge|action-charge]; [Dash|action-dash] still allowed), moving as if [FLY|rule-fly] with unlimited Movement, over no other terrain, to end within {triangle|1"} of the pile. Not from within [engagement range].',
        ],
      },
      {
        key: 'kz-chalnath',
        name: 'Chalnath',
        text: [
          'Ruined buildings [Heavy|terrain-heavy] and [Scalable|terrain-scalable], roof a [Punishing Vantage Point|kr-punishing]; ruined walls Heavy; doors and hatches can be moved through.',
        ],
      },
      {
        key: 'kz-nachmund',
        name: 'Nachmund',
        text: [
          'Furnace [Heavy|terrain-heavy], its top a [Vantage Point|terrain-vantage], its ladders Heavy and [Scalable|terrain-scalable]. Regulator Heavy, its platform a Vantage Point. Ramparts on both are [Light|terrain-light] and [Traversable|terrain-traversable]. Crane, reservoirs and smog stacks Heavy; pipes and vents Light and Traversable.',
          'Exhaust vents: smoke reaches {circle|2"} out from the vent, with no limit upwards. An operative is not [visible] if a cover line goes into the smoke and out again; inside it, it is in [cover]. Close Vent (1AP, within {triangle|1"}, not within [engagement range]) stops it for the rest of the battle.',
          'Smog stacks: at the start of each Turning Point, a stack that isn\'t smoking starts on a 5+. Operatives within {square|3"} of a smoking stack have 1 less DF. Shut Off Stack (1AP, within {triangle|1"}, not within engagement range) stops it for the rest of the battle.',
          'Ground hatches: operatives can move across them as if they weren\'t there, but can\'t be set up on them or end a move on them.',
          'The power relay substation is Light and Traversable. Salvage Power Core (1AP, within {triangle|1"} of its power cores, not within engagement range): roll a D6. On a 3+ you gain 1 CP, and that substation has no more to give.',
        ],
      },
      {
        key: 'kz-moroch',
        name: 'Moroch',
        text: [
          'Everything here is [Heavy|terrain-heavy] unless a line below says otherwise.',
          '**Landing pad:** its roof is a [Vantage Point|terrain-vantage]. Climbing on or dropping off counts as {circle|2"}. Its steps are [Light|terrain-light], and climbing them costs no height; their handrails are [Insignificant|terrain-insignificant].',
          '**Hab-bunker:** its roof is a Vantage Point. Agree before the battle whether operatives can move through its doors (the book doesn\'t say).',
          '**Auspex shrine:** its base is Insignificant, and its pipe is Light and [Traversable|terrain-traversable].',
          '**Vox-antenna:** its platform is a Vantage Point that holds only one operative. Its ladder is Heavy and [Scalable|terrain-scalable], and its handrails are Insignificant.',
          '**Stockades:** climbing over one costs 2{circle|2"} ({circle|2"} up and {circle|2"} down). They don\'t [obscure|obscured] if the base of the shooter or of the target is higher than their top. They are [Defendable|kr-defendable].',
        ],
      },
      {
        key: 'kz-bheta-decima',
        name: 'Bheta-Decima',
        text: [
          '**Hazardous area:** no part of an operative\'s base can touch it. An operative with [FLY|rule-fly] can cross it, also with two moves together (such as a [Dash|action-dash] and a [Normal Move|action-move]), but its base can\'t touch it at the start or at the end.',
          '**Gantries:** their floors are Vantage Points and their pillars are [Heavy|terrain-heavy]. An operative can start a [climb|terrain-climb] to a floor when its base is within {triangle|1"} of that floor, measured across, at any height: it need not be near a pillar. It can also move up or down through a floor as if it weren\'t there, but must end where it can be placed. Gantries whose floors touch each other count as one terrain feature.',
          '**Furnace:** its roof is a Vantage Point, the battlements on the roof are [Light|terrain-light] and [Traversable|terrain-traversable], and all the rest is Heavy and [Scalable|terrain-scalable]. An operative can move up or down through the roof as through a gantry floor, but not through the battlements. From a gantry floor it can start a climb to the roof as it would to a gantry; from the killzone floor it must climb the furnace itself.',
          'Restricted line of sight, both on the killzone floor: the target is not [visible] if a cover line crosses 2{circle|2"} of a hazardous area.',
          'Between a [Vantage Point|terrain-vantage] and the killzone floor: the target is not visible if a cover line goes into and out of the footprint of a gantry that neither operative is on.',
          'Vantage Point to Vantage Point: neither applies.',
          'Operatives a ploy sets up outside the drop zone (e.g. Sneaky Git) must be wholly within 2{circle|2"} of it.',
          'Barricades can be set up on [Vantage Points|terrain-vantage] here.',
          'On this killzone\'s mission maps, objective markers on terrain go on its Vantage Points, not underneath them.',
          'Distances to areas of this killzone, such as its centre or a drop zone, are measured across only: height doesn\'t count.',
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
      {
        key: 'kr-volatile',
        name: 'Volatile',
        text: [
          'Before the battle, agree a distance from it, such as {triangle|1"} for a barrel or up to {square|3"} for machinery. A shooting attack against an operative within that distance gains [Lethal 5+|rule-lethal]. If the weapon already has Lethal x, x improves by 1 instead (5+ becomes 4+).',
        ],
      },
      {
        key: 'kr-punishing',
        name: 'Punishing Vantage',
        text: [
          'It is a [Vantage Point|terrain-vantage]. When an operative on it shoots at a target that is not in [cover], it can retain one attack dice as a normal hit without rolling it. When an operative on it is shot at while in cover and at least 2{circle|2"} higher than the shooter, it can retain one extra dice as a normal save from cover.',
        ],
      },
      { key: 'kr-inaccessible', name: 'Inaccessible', text: ['No set-up on it; no moving over or through it without [FLY|rule-fly].'] },
      { key: 'kr-dense', name: 'Dense', text: ['A cover line crossing two or more makes the target [obscured].'] },
      { key: 'kr-inspiring', name: 'Inspiring', text: ['Within {triangle|1"} of it: ignore each lost wound on a 5+.'] },
      { key: 'kr-fortified', name: 'Fortified', text: ['In [cover] from it: re-roll one defence dice.'] },
      {
        key: 'kr-protection',
        name: 'Protection',
        text: [
          'Before the battle, agree which area it protects: standing on it, or being within a set distance, such as {square|3"}. An operative in that area has a 4+ [invulnerable save|rule-invuln] against shooting.',
        ],
      },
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
        text: [
          'When an operative is activated within {triangle|1"} of this terrain, or moves within {triangle|1"} of it, roll a D6: 1-2 nothing, 3-4 it suffers 1 mortal wound, 5-6 it suffers 3. Roll only once in each activation.',
          'If the terrain has an area with clear edges that operatives can stand on, such as a pool, you can agree before the battle to use that area in place of {triangle|1"}: then roll when an operative is activated with its base touching the area, or moves so that its base touches it.',
        ],
      },
      {
        key: 'kr-gun-emplacement',
        name: 'Gun Emplacement',
        text: [
          'Before the battle, agree which area counts as in it. When an operative in it makes a shooting attack ([Overwatch|action-overwatch] included), it can re-roll one attack dice if it hasn\'t moved and won\'t move in the current activation.',
        ],
      },
      {
        key: 'kr-defendable',
        name: 'Defendable',
        text: ['On [Engage|order-engage], charged by an enemy whose every cover line to it crosses this: it fights as the attacker.'],
      },
      { key: 'kr-ingress', name: 'Ingress / Door', text: ['Move through it as if it weren\'t there.'] },
      { key: 'kr-strategic', name: 'Strategic', text: ['Control it: +1 CP when generating Command Points.'] },
      { key: 'kr-scalable', name: 'Scalable', text: ['As the [Scalable|terrain-scalable] rule under Terrain.'] },
    ],
  },
];
