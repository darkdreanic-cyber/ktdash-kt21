// Sources: Approved Ops 2024 cards; Approved Ops 2025 cards (KTbay DIY copy of Oct 2025, checked against the update log); Approved Ops and mission pack update logs (to Nov 2026); 2026 tournament companion; Core Book pp. 83-110; mission packs; Hivestorm; Nemesis Operatives; Tomb World; White Dwarf 508; Lite Rules.
import type { RuleSection } from '../../types.ts';

export const OPS: RuleSection[] = [
  {
    id: 'scoring',
    title: 'Scoring',
    icon: 'trophy',
    hint: 'Crit, tac, kill and primary op, kill grades, end of the battle',
    kind: 'defs',
    intro: 'Each player scores up to **21VP**: 6 from each of three ops and 3 from the primary op.',
    items: [
      {
        key: 'op-crit',
        name: 'Crit Op',
        text: ['One [crit op|crit-ops] for both players.'],
      },
      {
        key: 'op-tac',
        name: 'Tac Op',
        text: ['One [tac op|tac-ops] each, picked in secret from an archetype of your kill team.'],
      },
      {
        key: 'op-primary',
        name: 'Primary Op',
        text: [
          'In turning point 1, as a [STRATEGIC GAMBIT|strategic-gambit], secretly pick crit, tac or kill op.',
          'After the battle, that op gives half its VP again, rounded up.',
        ],
      },
      {
        key: 'op-kill',
        name: 'Kill Op',
        text: [
          '**1VP** at once for each new grade you reach as enemy operatives are [incapacitated].',
          '**1VP** at the end of turning point 4 if your grade is higher than your opponent\'s.',
        ],
        grid: {
          caption: 'Find the row for the number of operatives the enemy started with. Each number is how many of them must be incapacitated for you to reach that grade.',
          head: ['Enemy team', 'Grade 1', '2', '3', '4', '5'],
          rows: [
            ['5', '1', '2', '3', '4', '5'],
            ['6', '1', '2', '4', '5', '6'],
            ['7', '1', '3', '4', '6', '7'],
            ['8', '2', '3', '5', '6', '8'],
            ['9', '2', '4', '5', '7', '9'],
            ['10', '2', '4', '6', '8', '10'],
            ['11', '2', '4', '7', '9', '11'],
            ['12', '2', '5', '7', '10', '12'],
            ['13', '3', '5', '8', '10', '13'],
            ['14', '3', '6', '8', '11', '14'],
          ],
        },
      },
      {
        key: 'op-ignored',
        name: 'Operatives That Don\'t Count',
        text: [
          'Operatives marked Expendable, and others their rules exclude, don\'t count for the kill op: not as kills, and not in the number the enemy started with.',
          'They give nothing for [Confirm Kill|tac-confirm-kill], [Overrun|tac-overrun], [Champion|tac-champion], [Sweep & Clear|tac-sweep-clear], [Dominate|tac-dominate], [Martyrs|tac-martyrs], [Rout|tac-rout] and [Steal Intelligence|tac-steal-intelligence].',
        ],
      },
      {
        key: 'op-end',
        name: 'End of the Battle',
        text: [
          'If one side has nobody left, the other plays the remaining turning points and keeps scoring.',
          'Equal VP is a **draw**, without tie-breaker.',
        ],
      },
      {
        key: 'op-tournament',
        name: 'Tournaments',
        text: [
          'All play the same crit op in a round.',
          'Ranking: record, then opponents\' records, then VP from primary ops.',
        ],
      },
    ],
  },
  {
    id: 'crit-ops',
    title: 'Crit Ops',
    icon: 'bullseye',
    hint: 'The crit ops of 2024 and 2025: mission actions and scoring',
    kind: 'defs',
    draw: 'Crit Op',
    intro:
      '**TP** is turning point, **End TP2-4** the end of each. Mission actions cost **1AP**, on an [objective marker|markers] the operative controls; not in TP1 or enemy [control range|control-range].',
    note: 'No year: in both packs. The Draw buttons use the 2025 pack.',
    items: [
      {
        key: 'crit-secure',
        name: 'Secure',
        text: [
          '**Secure**: the marker is secured by you, even when you leave, until the enemy secures it.',
          '**End TP2-4**: **1VP** if you have secured any marker, **1VP** if more than your opponent.',
        ],
      },
      {
        key: 'crit-loot',
        name: 'Loot',
        text: [
          '**Loot**: **1VP** at once. Each marker once per TP, by either team.',
          'Max 2VP per TP.',
        ],
      },
      {
        key: 'crit-transmission',
        name: 'Transmission',
        text: [
          '**Initiate Transmission**: the marker transmits until the next TP starts.',
          '**End TP2-4**: **1VP** if you control any transmitting marker, **1VP** if more of them than the enemy, whoever started them.',
        ],
      },
      {
        key: 'crit-orb',
        name: 'Orb (2025)',
        text: [
          'The centre marker starts with the Orb.',
          '**Move Orb**, on the marker that has it: from the centre to either player\'s marker, or from there back to the centre.',
          '**End TP2-4**: **1VP** for each marker you control without the Orb.',
        ],
      },
      {
        key: 'crit-stake-claim',
        name: 'Stake Claim (2025)',
        text: [
          'Start of each Gambit step from TP2, initiative first: both must name a marker they haven\'t named yet, and claim they will control it, or no enemy will contest it, when the TP ends.',
          '**End TP2-4**: **1VP** if you control more markers than the enemy, **1VP** if your claim came true.',
        ],
      },
      {
        key: 'crit-energy-cells',
        name: 'Energy Cells (2025)',
        text: [
          'Markers can be [picked up|action-pick-up]: for 2AP more in TP2, 1AP more in TP3, the normal cost in TP4. While it costs extra it can\'t be free or cheaper.',
          'A rule that removes the carrier and sets it up again can\'t place it more than 6" away.',
          '**End TP2-4**: **1VP** if you control more markers than the enemy.',
          'End of the battle: **1VP** for each one carried.',
        ],
      },
      {
        key: 'crit-download',
        name: 'Download (2025)',
        text: [
          '**Download**, from TP3: the centre marker or your opponent\'s, each once per battle by either team. **1VP** at once, **2VP** in TP4.',
          '**End TP2-4**: **1VP** if you control more markers than the enemy, leaving out downloaded ones.',
        ],
      },
      {
        key: 'crit-data',
        name: 'Data (2025)',
        text: [
          '**Compile Data**: the marker gains 1 Data point, only one per TP from either team.',
          '**Send Data**, only in TP4: take all points off the marker, whoever compiled them, for **1VP** each.',
          '**End TP2-3**: **1VP** if you compiled more often in that TP than the enemy.',
        ],
      },
      {
        key: 'crit-reboot',
        name: 'Reboot (2025)',
        text: [
          'Start of each Gambit step: both secretly pick a marker, then reveal. If both picked the same marker, it is inert this TP. If they picked different ones, the third marker is.',
          '**Reboot (2AP)**: the marker is no longer inert.',
          '**End TP2-4**: **1VP** for each marker you control that isn\'t inert.',
        ],
      },
      {
        key: 'crit-upload',
        name: 'Upload (2024)',
        noDraw: true,
        text: [
          '**Upload**: take your opponent\'s Upload points off the marker and add one of yours. It gets none if it gained one of yours this TP, or if you have already scored from it.',
          '**End TP2-4**: take your points off any markers you like, controlled or not, for **1VP** each. Each marker pays you once per battle.',
        ],
      },
      {
        key: 'crit-intel',
        name: 'Intel (2024)',
        noDraw: true,
        text: [
          '**Compile Intel**: the marker gains 1 Intel point, only one per TP from either team.',
          'From TP2, a marker with a point can be [picked up|action-pick-up], and then gains no more.',
          '**End TP4**: each marker you control or carry gives its points in **VP**.',
        ],
      },
      {
        key: 'crit-extraction',
        name: 'Extraction (2024)',
        noDraw: true,
        text: [
          '**Search**, each marker once per battle: at once **1VP** for the first and the third, **2VP** for the second.',
          'The third becomes the extraction marker and can be [picked up|action-pick-up]. Its carrier has Hit 1 worse and can\'t Charge or Dash. A rule that removes the carrier and sets it up again can\'t place it more than 6" away.',
          '**End TP2-4**: **1VP** if you control the extraction marker, **2VP** in TP4.',
        ],
      },
      {
        key: 'crit-sabotage',
        name: 'Sabotage (2024)',
        noDraw: true,
        text: [
          '**Sabotage**: the marker wholly within enemy territory, once per TP. **1VP** at once.',
          '**End TP2-4**: **1VP** if you control the one in your own territory and it wasn\'t sabotaged this TP, **1VP** if you control the one on the centreline.',
          'Max 2VP per TP.',
        ],
      },
      {
        key: 'crit-power-surge',
        name: 'Power Surge (2024)',
        noDraw: true,
        text: [
          'Each TP from TP2, another marker surges. Picking it is a [STRATEGIC GAMBIT|strategic-gambit] that can\'t be passed: first by the player without initiative, then in turns.',
          '**Reroute Power**: the surged marker, once per TP by either team. **1VP** at once.',
          '**End TP2-4**: **1VP** if you control the surged marker, **1VP** if you control more markers than the enemy.',
          'Max 2VP per TP.',
        ],
      },
      {
        key: 'crit-coordinates',
        name: 'Coordinates (2024)',
        noDraw: true,
        text: [
          '**Input Coordinates**: the marker gains one of your Objective points, once per TP for each team.',
          '**End TP4**, for each marker: **1VP** if it has any of your points (**2VP** if wholly within enemy territory), **1VP** if it has more of yours than your opponent\'s.',
        ],
      },
    ],
  },
  {
    id: 'tac-ops',
    title: 'Tac Ops',
    icon: 'user-secret',
    hint: 'Secret missions by archetype: when to reveal them, how they score',
    kind: 'defs',
    folded: true,
    intro:
      'Max 2VP per turning point (**TP**) unless stated. **End TP2-4** is the end of each. Mission actions cost **1AP**; not in TP1 or enemy [control range|control-range]. Your tac op stays secret until you first use its action, gambit, marker or token, or score from it. A few say when to reveal them instead (**Reveal**).',
    items: [
      {
        key: 'tac-plant-devices',
        name: 'Infiltration: Plant Devices (2025)',
        text: [
          '**Plant Device**: an objective marker the operative controls gains your Device token (one at most).',
          '**End TP2-4**: **1VP** if your opponent\'s marker has one, **1VP** per other marker with one that an enemy contests.',
        ],
      },
      {
        key: 'tac-steal-intelligence',
        name: 'Infiltration: Steal Intelligence (2025)',
        text: [
          'Each incapacitated enemy leaves an Intelligence marker in its control range.',
          'Yours can [pick them up|action-pick-up], and carry two, or one and another marker.',
          '**End TP2-4**: **1VP** if any of yours carries one. End of the battle: **1VP** for each one carried, up to the 6VP an op can give.',
        ],
      },
      {
        key: 'tac-track-enemy',
        name: 'Infiltration: Track Enemy (2025)',
        text: [
          '**End TP2-4**: an enemy is tracked if one of your operatives is within 6" of it and it is a [valid target|valid-target] for that operative. Your operative must be on Conceal, must not be a valid target for that same enemy, and must not be in any enemy\'s control range.',
          'One tracked enemy gives **1VP** (**2VP** in TP4), two or more give **2VP**.',
        ],
      },
      {
        key: 'tac-surveillance',
        name: 'Infiltration: Surveillance (2024)',
        text: [
          '**Surveillance**: not on Engage, wholly within enemy territory, with a [valid target|valid-target]. **1VP** for the first each TP.',
          '**End TP2-4**: **1VP** if one that did it this TP is on Conceal.',
        ],
      },
      {
        key: 'tac-implant',
        name: 'Infiltration: Implant (2024)',
        text: [
          'From TP2, your operatives can implant enemies. Each enemy can be implanted once.',
          '**Fight**: when you would use a success, implant the enemy instead of striking or blocking, and discard that dice. This doesn\'t work while retaliating.',
          '**Shoot**: if the target is within 6", a success can implant it instead of doing its damage. This doesn\'t work with a weapon whose Dmg is 0.',
          'First enemy you implant each TP: **1VP**.',
          '**End TP2-4**: **1VP** if any implanted enemy is still in the killzone.',
        ],
      },
      {
        key: 'tac-wiretap',
        name: 'Infiltration: Wiretap (2024)',
        text: [
          '**Wiretap**, once per TP: place your marker in control range until the next Ready step. Not if set up this activation.',
          'First enemy action each TP that starts or ends within 2" of it: **1VP**.',
          '**End TP2-4**: **1VP** if an enemy on Engage is within 2" of it.',
        ],
      },
      {
        key: 'tac-flank',
        name: 'Recon: Flank (2025)',
        text: [
          '**Reveal**: as a [STRATEGIC GAMBIT|strategic-gambit]; it scores from then on.',
          'A line between the middles of both players\' edges makes two flanks. An operative contests one while wholly within it and its opponent\'s territory; the higher total [APL|apl] controls it.',
          '**End TP2-4**: **1VP** per flank you control, in TP4 **2VP** for one you also controlled at the end of TP3.',
        ],
      },
      {
        key: 'tac-retrieval',
        name: 'Recon: Retrieval (2025)',
        text: [
          '**Retrieve**: search an objective marker the operative controls, once each. **1VP**, no limit per TP.',
          'It then carries your Retrieval marker; not while carrying any. Yours can [pick up|action-pick-up] dropped ones.',
          'End of the battle: **1VP** per one carried.',
        ],
      },
      {
        key: 'tac-scout-enemy',
        name: 'Recon: Scout Enemy Movement (2025)',
        text: [
          '**Scout**, not on Engage: monitor a [ready] enemy, visible and more than 6" away, until the next Ready step.',
          '**End TP2-4**: **1VP** per monitored enemy visible to any of yours.',
        ],
      },
      {
        key: 'tac-confirm-kill',
        name: 'Recon: Confirm Kill (2024)',
        text: [
          'Each incapacitated enemy leaves a Confirm Kill marker in its control range.',
          '**End TP2-4**: an operative controlling one can remove it (two at most) for **1VP** (victim\'s Wounds stat 12+: **2VP**). Not with an enemy contesting it or in control range.',
        ],
      },
      {
        key: 'tac-recover-items',
        name: 'Recon: Recover Items (2024)',
        text: [
          '**Reveal**: as set-up starts, before equipment.',
          'Your opponent places an Item marker on the centreline and one within 2" of your territory, you one more than 6" from it. All over 2" from other markers.',
          'Yours can [pick them up|action-pick-up] from TP2.',
          '**End TP4**: **2VP** per one you control that was ever picked up, no limit.',
        ],
      },
      {
        key: 'tac-plant-beacons',
        name: 'Recon: Plant Beacons (2024)',
        text: [
          '**Plant Beacon**: place a marker in control range, over 4" from your drop zone and 6" from your other Beacons, no part under Vantage terrain. Not if set up this activation.',
          'First each TP wholly within your territory: **1VP**. First wholly within enemy territory: **1VP**.',
        ],
        extra: { addOn: 'cq', text: ['Ignore walls for the 6".'] },
      },
      {
        key: 'tac-envoy',
        name: 'Security: Envoy (2025)',
        text: [
          'From TP2, a [STRATEGIC GAMBIT|strategic-gambit] makes one of yours the envoy until the next Ready step. Never the same twice, nor one that [doesn\'t count|op-ignored].',
          '**End TP2-4**: **1VP** if wholly within enemy territory and in no enemy\'s control range, **2VP** if it also lost no wounds this TP.',
        ],
      },
      {
        key: 'tac-martyrs',
        name: 'Security: Martyrs (2025)',
        text: [
          'Each operative you lose while it contests an objective marker, whatever the cause, leaves your Martyr token on it.',
          '**End TP2-4**: remove any from markers you contest for **1VP** each, **2VP** if you control it.',
        ],
      },
      {
        key: 'tac-plant-banner',
        name: 'Security: Plant Banner (2025)',
        text: [
          '**Plant Banner**, once per battle: place your marker in control range, wholly within enemy territory, over 5" from neutral edges. Both sides can [pick it up|action-pick-up].',
          '**End TP2-4**, if not carried: **1VP** if you control it wholly within enemy territory, **2VP** if uncontested.',
        ],
      },
      {
        key: 'tac-contain',
        name: 'Security: Contain (2024)',
        text: ['**End TP2-4**: **1VP** if no enemy is wholly within your territory, **1VP** if none is wholly within 6" of your drop zone.'],
      },
      {
        key: 'tac-take-ground',
        name: 'Security: Take Ground (2024)',
        text: [
          '**End TP2-4**: **1VP** per feature with [Heavy|terrain-heavy] terrain you control in enemy territory. [Volkus|kz-volkus] instead: **2VP** for a stronghold, **1VP** per ruin.',
          'To see who controls a feature, add up the [APL|apl] of each side\'s operatives that contest it: the higher total controls it. Operatives contest a stronghold only if they are wholly within it. They contest any other feature if it is in their control range, or if they are underneath its Vantage terrain.',
        ],
        extra: { addOn: 'cq', text: ['[Gallowdark|kz-gallowdark] instead: 1VP per access point you control on the centreline or in enemy territory.'] },
      },
      {
        key: 'tac-secure-centre',
        name: 'Security: Secure Centre (2024)',
        text: ['**End TP2-4**: **1VP** if yours within 3" of the centre have more total [APL|apl] than the enemy\'s, **1VP** if the same goes for the rest of the centreline.'],
      },
      {
        key: 'tac-dominate',
        name: 'Seek & Destroy: Dominate (2025)',
        text: [
          'An operative gains 1 Dominate token per enemy it incapacitates (Wounds stat 13+: 2 tokens).',
          '**End TP3-4**: **1VP** per token you remove from yours in the killzone, max 3VP per TP.',
        ],
      },
      {
        key: 'tac-rout',
        name: 'Seek & Destroy: Rout (2025)',
        text: ['Each enemy incapacitated by one of yours within 6" of the enemy drop zone: **1VP** (Wounds stat 12+: **2VP**).'],
      },
      {
        key: 'tac-sweep-clear',
        name: 'Seek & Destroy: Sweep & Clear (2025)',
        text: [
          'An enemy incapacitated while contesting an objective marker leaves it **swept** until the next Ready step (also reveals this).',
          '**Clear**: an objective marker the operative controls is **cleared** this TP.',
          '**End TP2-4**: **1VP** if the centre marker or your opponent\'s is cleared and uncontested, **2VP** if swept too. **1VP** if you control a swept one.',
        ],
      },
      {
        key: 'tac-overrun',
        name: 'Seek & Destroy: Overrun (2024)',
        text: [
          'From TP2, first enemy each TP incapacitated by one of yours wholly within enemy territory: **1VP**.',
          '**End TP2-4**: **1VP** if those that did it this TP and are still wholly there have 3+ total [APL|apl].',
        ],
      },
      {
        key: 'tac-storm-objectives',
        name: 'Seek & Destroy: Storm Objectives (2024)',
        text: [
          'At the end of its activation, an operative storms an objective marker it controls, uncontested, if the enemy controlled it at the start or it is wholly within enemy territory.',
          'First stormed each TP from TP2: **1VP**.',
          '**End TP2-4**: **1VP** if you control a marker stormed this TP.',
        ],
      },
      {
        key: 'tac-champion',
        name: 'Seek & Destroy: Champion (2024)',
        text: [
          'From TP2, a [STRATEGIC GAMBIT|strategic-gambit] makes one of yours the champion for the TP.',
          'Each enemy it incapacitates: **1VP** (Wounds stat 12+: **2VP**).',
        ],
      },
    ],
  },
  {
    id: 'joint-ops',
    title: 'Joint Ops & NPOs',
    icon: 'robot',
    hint: 'Solo and co-operative play: how non-player operatives think and act',
    kind: 'defs',
    folded: true,
    intro: 'Solo or co-operative play against non-player operatives (NPOs). The mission gives the total Wounds to pick them from. In the missions of the Core Book and of the [Volkus Compound|game-compound] they can also have [universal equipment|equipment], such as light barricades or an ammo cache: set it up as seems right. Most other packs give them none.',
    items: [
      {
        key: 'npo-team',
        name: 'The Players\' Side',
        text: [
          'One kill team, however many play: split it, or each take half of a team (round up).',
          'If the two halves come from different kill teams, a rule that names a keyword works only on operatives with that keyword, so the rules of one half may not work on the other.',
          'Together you are one player, with one lot of CP, [equipment|eq-selecting] and [ploys].',
        ],
      },
      {
        key: 'npo-initiative',
        name: 'Initiative & Gambits',
        text: [
          'NPOs always take [initiative] if they win the roll-off. In most newer packs the players have it in turning point 1.',
          'They have no CP and pass in the Gambit step, unless the mission says otherwise.',
        ],
      },
      {
        key: 'npo-activation',
        name: 'Activating NPOs',
        text: [
          'NPOs take turns with the players. When more than one NPO is ready, pick which one activates like this, going to the next line only if there is still a tie:',
          '1. One that can Fight or Shoot. If several can, the most threatening of them.',
          '2. One that isn\'t in cover from a player operative.',
          '3. The one closest to a player operative.',
          'It performs the first possible action of its behaviour\'s list each time. If it can do none of them, it is expended. NPOs also [counteract] that way, or pass.',
        ],
        extra: { addOn: 'cq', text: ['They [operate hatchways|action-operate-hatch] when their behaviour needs it.'] },
      },
      {
        key: 'npo-threat',
        name: 'Threat Principle',
        text: [
          'Decide for an NPO what is worst for you. The lists here and under [Activating NPOs|npo-activation] are a guide: if another choice would be worse for you, take that one. If you can\'t decide, pick at random.',
          '**Shoot**: if it has several valid targets, go down this list until one is left: 1. It isn\'t obscured. 2. It isn\'t in cover. 3. It has an objective marker in its control range. 4. It is the closest. 5. It is wounded (has lost any wounds). 6. It is ready.',
          '**Fight**: the same with this list: 1. It is wounded. 2. It has an objective marker in its control range. 3. It is ready.',
          'Newer mission packs have lists of their own: use those.',
          '**Move** to cover with a valid target. If there are several such places, pick by the best target, as for Shoot.',
        ],
      },
      {
        key: 'npo-brawler',
        name: 'Behaviour: Brawler',
        text: [
          'Engage if it can Fight or Charge, otherwise Conceal.',
          '1. **Fight**. 2. **Charge** the closest, by the shortest route possible. 3. **Reposition** and 4. **Dash** towards the closest, into cover if possible.',
          'An NPO called Heavy can perform two Fight actions in its activation.',
        ],
      },
      {
        key: 'npo-marksman',
        name: 'Behaviour: Marksman',
        text: [
          'Engage if it can Shoot, otherwise Conceal.',
          '1. **Fall Back** into cover. 2. **Shoot**. 3. **Reposition** and 4. **Dash** into cover. Each move goes where it has a valid target that isn\'t [obscured], or else where it can see an objective marker. If the NPO\'s own card has another list, use that.',
          'An NPO called Heavy can perform two Shoot actions in its activation.',
        ],
      },
      {
        key: 'npo-cards',
        name: 'NPO Activation Cards',
        text: ['Some packs use 13 cards instead: on each NPO turn draw one, even if all NPOs are expended, and do what the mission\'s table says, as far as possible. If none of it can be done, that turn is skipped. The turning point still ends once all player operatives and NPOs are expended. No [counteract]. Reshuffle in each Ready step, and when you must draw and the deck is empty.'],
      },
      {
        key: 'npo-adversary',
        name: 'Adversary Ops',
        text: [
          'Two players fight each other with NPOs in between.',
          'NPOs act first in the Gambit step. One activates after the last player has; if several are ready, roll off to decide which. They don\'t [counteract].',
          'An NPO goes for the closest player operative it could act against (roll off if equal). That player\'s opponent controls it.',
          'In Typhon and Shadowhunt it goes for the closest one it can see, and for the closest of all only if it sees none.',
          'In Typhon, NPOs do nothing until they are damaged, shot at, or see a player operative within 5" of their objective marker.',
          'In Typhon and Tomb World, NPOs give no VP by being incapacitated or incapacitating.',
        ],
      },
    ],
  },
  {
    id: 'other-games',
    title: 'Other Ways to Play',
    icon: 'users',
    hint: 'Beginner, multiplayer, nemesis and story mission packs in brief',
    kind: 'table',
    folded: true,
    items: [
      {
        key: 'game-preliminary',
        name: 'Preliminary Ops',
        text: ['The Core Book\'s starter version: [kill op|op-kill] and [Secure|crit-secure], [Loot|crit-loot] or [Transmission|crit-transmission]. No tac op, primary op or scouting.'],
      },
      {
        key: 'game-lite',
        name: 'Lite Rules',
        text: ['Free rules for a first game, without obscured, terrain types, Vantage, climbing, jumping, assists or equipment.'],
      },
      {
        key: 'game-multiplayer',
        name: 'Multiplayer Ops',
        text: [
          'Three or four players on two joined boards. A D6 each gives the player order, instead of initiative.',
          'End of turning points 2-4: **2VP** for the most enemies incapacitated in that turning point, **1VP** for the second most (Wounds 12+ counts as two). Plus a crit op, max 3VP per turning point.',
        ],
      },
      {
        key: 'game-blood-zeal',
        name: 'Blood and Zeal',
        text: ['Two card decks on top of another mission. At the end **1VP** for more used Blood cards than your opponent, **1VP** for more Zeal cards. The shrine statue is [Heavy|terrain-heavy] terrain that is controlled like a marker.'],
      },
      {
        key: 'game-airborne',
        name: 'Hivestorm',
        text: ['Airborne Assault: six missions in [Volkus|kz-volkus] between Offence and Defence. In four of them Offence drops in from above. The Great Gun Fires: Transmission under fire from one board edge.'],
      },
      {
        key: 'game-compound',
        name: 'Volkus Compound',
        text: ['Attack or defend a [walled compound|kz-compound], against a player or NPOs. Wipe out the other team, or control the marker in the compound after four turning points. If nobody does, the higher [kill grade|op-kill] wins, and equal grades are a draw.'],
      },
      {
        key: 'game-typhon',
        name: 'Typhon',
        text: ['Six [Joint Ops|joint-ops] missions against Tyranids in Volkus, with an event card each Strategy phase; also [Adversary Ops|npo-adversary].'],
      },
      {
        key: 'game-tomb-world',
        name: 'Tomb World',
        addOn: 'cq',
        text: [
          'Joint Ops with a **threat level** from 0 to 15: the higher it is, the more NPOs arrive.',
          'It goes up by 1 when one of yours shoots (unless the weapon is [Silent|wr-silent]), fights (unless that incapacitates the NPO and no other enemy can see your operative) or damages an NPO with any other action, and each time an NPO shoots or fights.',
          'When one of yours performs [Operate Hatch|action-operate-hatch], roll a D6: on a 4+ it goes up by 1. When one of yours performs [Breach|kz-tomb-breach-action], it goes up by 1, and by 1 more on a 4+.',
          'While the threat level is 0, the players automatically have initiative, and all NPOs are expended and can\'t be readied. Once it is no longer 0, all NPOs are readied.',
          'In the Gambit step of each turning point after the first, more NPOs arrive: 1 if the threat level is then 1 to 5, 2 if it is 6 to 10, 3 if it is 11 to 15. The mission pack says which ones and where, and advises no more than 10 NPOs in the killzone at once.',
          'Also [Adversary Ops|npo-adversary].',
        ],
      },
      {
        key: 'game-shadowhunt',
        name: 'Shadowhunt',
        text: ['Three Joint Ops and three Adversary Ops missions on the two boards of the [Descent killzone|kz-descent].'],
      },
      {
        key: 'game-devlan',
        name: 'Terror on Devlan',
        text: ['Nine linked Joint Ops missions against the Red Terror and its brood, run by [activation cards|npo-cards]. Also for two players.'],
      },
      {
        key: 'game-sniper',
        name: 'Deadly Sniper',
        text: ['Three linked Joint Ops missions in Volkus. A sniper on the stronghold can shoot instead of an NPO activating; nobody is obscured from it.'],
      },
      {
        key: 'game-shrine-world',
        name: 'Shrine World',
        text: ['White Dwarf 508: three linked Joint Ops missions against cultists, about a relic.'],
      },
      {
        key: 'game-nemesis',
        name: 'Nemesis Operatives',
        text: [
          'A walker or monster you build yourself. Of 10 operatives, 7 can join a small one, 5 a medium one, 3 a large one.',
          'It activates twice per turning point, the second time once all other friendlies are expended. In the whole turning point it can spend 5AP and move 12" at most.',
          'One more defence dice unless injured, never on Conceal in the Firefight phase, no equipment actions or weapons, no mission actions except Operate Hatch and Breach.',
        ],
      },
      {
        key: 'game-nemesis-ops',
        name: 'Nemesis Ops',
        text: ['Four missions for two players with a nemesis operative each, without tac, kill or primary op. You score the mission\'s own goals and, at the end of the battle, **2VP** if the enemy\'s nemesis is incapacitated or **1VP** if it is only injured. Also four Joint Ops missions.'],
      },
      {
        key: 'game-ambull',
        name: 'Ambull',
        text: ['One Joint Ops and one two-player mission, in which an Ambull and two Borewyrm Infestations act by a deck of their own.'],
      },
      {
        key: 'game-archivist',
        name: 'The Archivist',
        text: ['Joint Ops: the Archivist helps you fetch a marker from a vault, but may turn on you. Two players: bid secretly to control it.'],
      },
      {
        key: 'game-titus',
        name: 'Lieutenant Titus',
        text: ['Simplified one-off for 1-3 players: three Space Marines against waves of Tyranids.'],
      },
    ],
  },
];
