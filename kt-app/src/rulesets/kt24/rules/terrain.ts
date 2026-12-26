// Sources: Core Book p56-77 with the core rules, universal equipment and Tomb World update logs (to December 2026), the Tomb World, Armageddon and Compound Siege booklets, the 2026 Tournament Companion (Hivesprawl), and the Typhon, Shadowhunt and Blood and Zeal mission packs.
import type { RuleSection } from '../../types.ts';

export const TERRAIN: RuleSection[] = [
  {
    id: 'terrain',
    title: 'Terrain & Moving Over It',
    icon: 'mountain',
    hint: 'Heavy, Light, Vantage and the other types; climbing, dropping and jumping',
    kind: 'defs',
    intro: 'Each part of a terrain feature has its own type, or several.',
    items: [
      { key: 'terrain-heavy', name: 'Heavy', text: ['Gives [cover] close to the target, [obscured] further away.'] },
      { key: 'terrain-light', name: 'Light', text: ['Gives [cover], never obscures.'] },
      {
        key: 'terrain-blocking',
        name: 'Blocking',
        text: [
          'Gaps nobody can see through. [Intervening] like the terrain around them.',
          'If an operative\'s base is partly under such a gap, the gap is intervening only where a line crosses it before reaching the base.',
        ],
      },
      { key: 'terrain-exposed', name: 'Exposed', text: ['Ladders, chains, very open parts: never [intervening], so no cover or obscured.'] },
      {
        key: 'terrain-insignificant',
        name: 'Insignificant',
        text: ['Tiny parts, low rubble: ignored for [climbing|move-climb] and [dropping|move-drop], move straight across.'],
      },
      {
        key: 'terrain-accessible',
        name: 'Accessible',
        text: [
          'Doors and the like: moving through costs 1" extra. Only the centre of the base has to fit.',
          'Doors in Volkus, Armageddon and Hivesprawl are ignored for [control range|control-range]: enemies can [Fight|action-fight] through one, but not shoot, as they aren\'t [visible].',
        ],
      },
      { key: 'terrain-barred', name: 'Barred', text: ['Windows: only seen through if viewer or viewed is horizontally within 1".'] },
      {
        key: 'terrain-vantage',
        name: 'Vantage',
        text: [
          'Upper levels operatives can stand on. Also [Light|terrain-light].',
          'To get around something on it, part of the base can go over the edge.',
        ],
      },
      {
        key: 'terrain-vantage-effects',
        name: 'Shooting from Vantage',
        text: [
          'Target on [Engage|order-engage]: [Accurate 1|wr-accurate] if at least 2" lower, Accurate 2 if at least 4" lower.',
          'Target on [Conceal|order-conceal], at least 2" lower: Light terrain is no cover when picking it.',
          'It keeps its [cover save|cover-save], and can make it a crit or take a second one (unless the attacker chooses to use only [Seek Light|wr-seek]).',
          '**Shooting up** at it: a rampart above the targeting line and in the target\'s control range is [intervening].',
        ],
      },
      {
        key: 'terrain-ceiling',
        name: 'Ceiling',
        text: ['Round bases up to 50mm and 60x35mm ovals can move underneath, however tall the miniature is.'],
      },
      {
        key: 'move-climb',
        name: 'Climbing',
        text: [
          'Terrain must be [visible], within 1" horizontally and 3" vertically. A climb can go on to other terrain in the same reach.',
          'Up over the highest point to cross, ramparts included. At least 2" per climb.',
          'Add up the vertical distance of the action, then round up: 2" and 1.5" cost 4".',
          'Cheaper with a [ladder|eq-ladders].',
        ],
      },
      {
        key: 'move-drop',
        name: 'Dropping',
        text: [
          'Move across until the base is clear of the edge, then down.',
          'The first 2" of dropping in an action are free, in total: a 4" drop costs 2".',
        ],
      },
      {
        key: 'move-jump',
        name: 'Jumping',
        text: [
          'Off [Vantage terrain|terrain-vantage] more than 2" above the floor: up to 4" straight across gaps and anything lower, paid like any move. Then drop or climb.',
          'Climb a rampart at that edge first.',
          'Landing on a feature, ignore a height difference up to 1", rampart included.',
        ],
      },
    ],
  },
  {
    id: 'close-quarters',
    title: 'Close Quarters',
    icon: 'door-closed',
    hint: 'Gallowdark and Tomb World: walls, hatchways, Guard and Hatchway Fight',
    kind: 'defs',
    addOn: 'cq',
    intro: 'Shared by [Gallowdark|kz-gallowdark] and [Tomb World|kz-tomb-world].',
    items: [
      {
        key: 'cq-walls',
        name: 'Walls',
        text: [
          '[Heavy|terrain-heavy]. No seeing over or through them. No moving either, whatever other rules say.',
          'Measure around them by the shortest route, except to areas such as the centre or a drop zone.',
        ],
      },
      {
        key: 'cq-wall-cover',
        name: 'Cover at walls',
        text: [
          'Only corners and ends are [intervening], and not once the active operative has passed them: any part of its base beyond the line of that wall\'s side.',
          'Details that stick out aren\'t corners.',
        ],
      },
      {
        key: 'cq-hatchway',
        name: 'Hatchways',
        text: [
          'Start closed, and are [walls|cq-walls] then.',
          'Open: the access point is [Accessible|terrain-accessible], [Insignificant|terrain-insignificant] and [Exposed|terrain-exposed].',
        ],
      },
      {
        key: 'action-operate-hatch',
        name: 'Operate Hatch',
        cost: '1AP',
        text: [
          'Mission action: open or close a hatchway, access point in [control range|control-range]. Not with an enemy in control range.',
          'Possible partway through a [Reposition|action-reposition] or [Dash|action-dash]. That move ends if opening puts the operative in an enemy\'s control range, unless a rule lets it move there.',
          'Can\'t close it while an enemy has the access point in control range.',
        ],
      },
      {
        key: 'cq-condensed',
        name: 'Condensed environment',
        text: ['[Blast|wr-blast], [Torrent|wr-torrent] and [Devastating|wr-devastating] with a distance also have [Lethal 5+|wr-lethal].'],
      },
      {
        key: 'action-guard',
        name: 'Guard',
        cost: '1AP',
        text: [
          'Go [on guard|cq-on-guard]. Counts as [Shoot|action-shoot], so not both in one activation.',
          'Needs [Engage|order-engage] and no enemy in control range. Not while counteracting. [Heavy|wr-heavy] weapons don\'t prevent it.',
          'If a rule says an operative must Shoot with a certain weapon, it can still go on guard. If it then Shoots when interrupting, it must use that weapon.',
          'Some operatives can perform two Shoot actions, but pay extra AP to use the same weapon for both. Guard still costs them 1AP. When interrupting, they can use that weapon again only if they had the extra AP left in their activation.',
          'Ends when the operative does any action, moves, is set up or changes order, or the next turning point starts.',
          'Also when an enemy ends an action in its control range and you don\'t interrupt.',
        ],
      },
      {
        key: 'cq-on-guard',
        name: 'On guard: interrupting',
        text: [
          'Once per enemy activation, after an action of that enemy: one friendly on guard can [Shoot|action-shoot], [Fight|action-fight] or [Hatchway Fight|cq-hatchway-fight] for free, against any enemy.',
          'It then can\'t [counteract] this turning point.',
          'Not during a counteraction.',
          '[Firefight ploys|ploys] work, rules for "this operative\'s activation" don\'t.',
        ],
      },
      {
        key: 'cq-point-blank',
        name: 'Point-blank shot',
        text: [
          'Interrupting with an enemy in control range, it can Shoot, but only that enemy, valid target or not. Hit is 1 worse.',
          'It can\'t retaliate for the rest of that activation.',
        ],
      },
      {
        key: 'cq-hatchway-fight',
        name: 'Hatchway Fight',
        cost: '1AP',
        text: [
          'A [Fight|action-fight] through an open hatchway or breach point that the base touches, against an enemy on the other side within 2" of it.',
          'The two are in each other\'s control range for it. Not with an enemy in control range.',
        ],
      },
    ],
  },
  {
    id: 'killzones',
    title: 'Killzones',
    icon: 'map',
    hint: 'Volkus, Bheta-Decima, Gallowdark, Tomb World and others: what is special',
    kind: 'defs',
    folded: true,
    items: [
      {
        key: 'kz-setup',
        name: 'Setting up',
        text: [
          'Board 30" x 22", unless stated otherwise.',
          'No map: don\'t mirror it. Several features at each drop zone\'s edge, some Heavy, little Vantage.',
        ],
      },
      {
        key: 'kz-volkus',
        name: 'Volkus',
        text: [
          'Stronghold parts under 2" high are ignored for [control range|control-range].',
          'For [intervening], the large ruins\' upper level is as high as the strongholds\' first.',
          'Top level of stronghold B: one operative per player, on one side, never in the middle.',
          'If an operative\'s base is too big for that top level, it must still move (or be set up) onto it as far as possible, or it can\'t complete that move. Then put it to one side and treat it as being there, whatever the usual rules for bases say. When it matters, for example for control range, visibility or a distance, hold it there, as far onto the level as possible.',
          'No base can stand over the small pieces of terrain at the edge of a stronghold\'s upper levels.',
        ],
        grid: {
          head: ['Part', 'Type'],
          rows: [
            ['Upper levels', '[Ceiling|terrain-ceiling], [Vantage|terrain-vantage]'],
            ['Doors', '[Accessible|terrain-accessible], [Heavy|terrain-heavy]'],
            ['Fire steps', 'Vantage, [Insignificant|terrain-insignificant], [Exposed|terrain-exposed]'],
            ['Vent, gaps in floors, door viewpoints', '[Blocking|terrain-blocking]'],
            ['Stronghold A: barrels', 'Blocking, Heavy'],
            ['A: small broken ramparts', 'Insignificant, Exposed'],
            ['Stronghold B: gap in the lower level', 'Accessible'],
            ['Large ruin: unbroken windows', '[Barred|terrain-barred], Heavy'],
            ['Large ruin: upper rampart; light rubble', '[Light|terrain-light]'],
            ['Everything else', 'Heavy'],
          ],
        },
      },
      {
        key: 'kz-volkus-strongholds',
        name: 'Volkus: in a stronghold',
        text: [
          '[Condensed environment|cq-condensed] (Lethal 5+ for Blast and the like) applies to targets wholly within one and on a fire step or the killzone floor.',
          'Retaliating from wholly within one against an attacker who isn\'t: resolve the first attack dice.',
        ],
      },
      {
        key: 'kz-volkus-door-fight',
        name: 'Volkus: Door Fight',
        cost: '1AP',
        text: ['A [Hatchway Fight|cq-hatchway-fight], but through a door, and only against an enemy on the killzone floor.'],
      },
      {
        key: 'kz-bheta-decima',
        name: 'Bheta-Decima',
        text: [
          'Gantry floors and the condenser\'s roof are [Accessible|terrain-accessible] and [Vantage|terrain-vantage], its battlements [Light|terrain-light], its inner ledge [Insignificant|terrain-insignificant] and [Exposed|terrain-exposed], the rest [Heavy|terrain-heavy].',
          'No base can touch the hazardous area.',
          '[Equipment] can go on Vantage terrain, also within 2" of Accessible terrain.',
          'Gantries whose floors touch each other count as one piece of terrain.',
        ],
      },
      {
        key: 'kz-bheta-targeting',
        name: 'Bheta-Decima: restricted targeting',
        text: [
          'Both on the floor: no [valid target|valid-target] across 4" of hazardous area.',
          'One on the floor, one on Vantage: none if a gantry, or the space below it, is between them. Ignore gantries that either is on or in.',
        ],
      },
      {
        key: 'kz-gallowdark',
        name: 'Gallowdark',
        addOn: 'cq',
        text: [
          '[Hatches|cq-hatchway] are fully shut or fully open. An open one is still a [wall|cq-walls], the gap below it [Blocking|terrain-blocking].',
          'Operatives in its way: take them off, turn it, put them back as close as possible, still in the control range of the same enemies.',
        ],
      },
      {
        key: 'kz-tomb-world',
        name: 'Tomb World',
        addOn: 'cq',
        text: [
          'An open [hatch|cq-hatchway] leaves the killzone.',
          'Sarcophagus and debris are [Light|terrain-light].',
          'A **room** is completely enclosed by walls and killzone edges.',
        ],
      },
      {
        key: 'kz-tomb-breach-action',
        name: 'Tomb World: Breach',
        cost: '2AP',
        addOn: 'cq',
        text: [
          'Mission action: open a breach point for good, access point in control range. Not with an enemy in control range.',
          'Closed they are [walls|cq-walls], open like an open [hatchway|cq-hatchway].',
          '1AP less with "breach marker", "grenadier" or "mine" on the datacard, or a [Piercing (Crits) 2|wr-piercing] weapon without Blast or Torrent, but not in an activation with Charge or Shoot.',
          'D6 for each operative on the other side with the access point in control range: 4 is 2 damage, 5-6 is 3, both also [Stun|wr-stun].',
        ],
      },
      {
        key: 'kz-tomb-teleport-pads',
        name: 'Tomb World: teleport pads',
        addOn: 'cq',
        text: [
          '[Exposed|terrain-exposed], [Insignificant|terrain-insignificant], [Vantage|terrain-vantage]. One operative at a time, not also touching the floor.',
          'The one on it and those touching it are in each other\'s [control range|control-range]. No equipment terrain within 2".',
          'From turning point 2, once per activation: [Reposition|action-reposition], [Charge|action-charge] or [Fall Back|action-fall-back] from a pad to the other one instead of moving. The action\'s other conditions apply.',
          'Anyone on the other pad swaps places.',
          'If that is an enemy, its own player sets it up.',
          'If a rule says an operative can\'t end a move closer to something, such as an enemy or a drop zone, it can\'t do so by teleporting either.',
        ],
      },
      {
        key: 'kz-armageddon',
        name: 'Armageddon',
        text: [
          'Upper levels are [Vantage|terrain-vantage] and equally high for [intervening], the ruin\'s also [Ceiling|terrain-ceiling].',
          'Bunker windows and gaps are [Blocking|terrain-blocking], the ruin\'s window above the fan [Barred|terrain-barred].',
          'Light wrecks and debris are [Light|terrain-light], the rest [Heavy|terrain-heavy].',
          'No [equipment] terrain or markers from set-up within 2" of a bunker\'s entrance or windows.',
          'The lowest part of the rampart on a bunker\'s roof is also [Insignificant|terrain-insignificant].',
          '**Searchlight:** while an operative on a bunker\'s roof touches the inside of the rampart, visibility to or from it can be checked to or from the searchlight instead. It is never [obscured], and nobody is obscured from it. A base over 32mm has this only if it touches both low parts of the rampart and no other operative there has it.',
        ],
      },
      {
        key: 'kz-armageddon-bunker',
        name: 'Armageddon: in a bunker',
        text: [
          'An operative can enter at the end of a Reposition, Dash or Fall Back, and can leave at the start of any action in which it moves. It can\'t do both in the same activation or counteraction.',
          'It goes in from, and comes out at, a place where the entrance is in its control range or it touches the inside of the rampart.',
          'If there is no room for it at such a place, it can\'t come out, and that action is cancelled.',
          'Each window has room for one, four in all, with bases up to 50mm or 60x35mm. Nobody can enter with enemies inside. An operative inside can use a move to change to another free window, but rules like FLY don\'t work there.',
          'An operative that doesn\'t fit under its window is put to one side and treated as being there. A marker the size of its base shows the place, to measure distances from.',
          'Visibility to or from it can be checked to or from the open part of its window, but whether something is [intervening] still goes by the bases. Distances to or from it, control range included, go by the window\'s alcove if that is closer. There is no visibility or control range between it and the roof.',
          'If it gets a [cover save|cover-save], it can keep one more, or make one a crit. This doesn\'t add to the better cover save against a shot from [Vantage|terrain-vantage-effects] terrain. Retaliating through a window, it resolves first.',
        ],
      },
      {
        key: 'kz-armageddon-fight',
        name: 'Armageddon: Bunker Fight',
        cost: '1AP',
        text: ['A [Fight|action-fight] between an operative in a bunker and one outside on the killzone floor. From outside, the entrance must be in your control range. From inside, the enemy must be within 2" of the entrance. It can\'t be done with an enemy in control range.'],
      },
      {
        key: 'kz-hivesprawl',
        name: 'Hivesprawl',
        text: [
          '**Electrified** (generator shrine, shock array): climbing it inflicts D3+1 damage.',
          '**Obscuring** (shock array): [obscured] if it is wholly [intervening]. No cover.',
          'Ruins: upper levels [Vantage|terrain-vantage] and [Ceiling|terrain-ceiling], floor gaps [Blocking|terrain-blocking], broken ramparts [Insignificant|terrain-insignificant] and [Exposed|terrain-exposed].',
          'Upper ramparts, corners and barricades are [Light|terrain-light], pipes and wires Ceiling, the rest [Heavy|terrain-heavy].',
        ],
      },
      {
        key: 'kz-compound',
        name: 'Compound Siege (Volkus)',
        text: [
          'Stockades and bunkers are [Heavy|terrain-heavy], windows work as if [Barred|terrain-barred]. Climbing one always counts as 4".',
          'To see over one, viewer or viewed must be at least 2" above its bottom.',
          'In cover from one and shot from the other side, a target ignores [Piercing|wr-piercing]. Blast, Torrent and Devastating stay on its side.',
          'Fighting through a window, the retaliating operative resolves first.',
          'None of this applies through an open breach point.',
          'Inside a bunker you can [Guard|action-guard], but only against enemies outside it.',
        ],
      },
      {
        key: 'kz-compound-open',
        name: 'Compound Siege: breach points',
        text: [
          '**Open Stockade Door (1AP)**: only a stockade with a door, from inside, breach point in control range.',
          'Or Shoot or Fight the removable part, hitting on 2+: 8 wounds, Save 4+, 4 defence dice. It ignores each damage of 3 or less from shooting, 5 or less from fighting.',
          'Open for good, then [Accessible|terrain-accessible].',
        ],
      },
      {
        key: 'kz-descent',
        name: 'Descent (Shadowhunt)',
        text: [
          'Two small boards, one with [Close Quarters|close-quarters] rules, linked by **Entryway markers**.',
          'With one in control range, an operative can climb through for 3" of its move. It comes out with the matching marker in control range, or as close as possible, and not in an enemy\'s control range unless the action allows that (as Charge does).',
          'With one in control range, it can also [Shoot|action-shoot] an enemy at the matching marker, ignoring Range, cover and obscured, but not an enemy with one of yours in its control range.',
          'A target on the close quarters board is shot with [Lethal 5+|cq-condensed] for Blast and the like, even from the other board.',
          'Rules like FLY can\'t take an operative from one board to the other.',
        ],
      },
    ],
  },
];
