// Sources: KT24 Core Book pp. 36-75 and 110-112, Core Rules update log (Nov '26), Approved Ops 2024 cards and update log (Nov '26), Core Reference Sheet v1.11 (sequence since Approved Ops 2025).
import type { RuleSection } from '../../types.ts';

export const CORE: RuleSection[] = [
  {
    id: 'sequence',
    title: 'Battle Sequence',
    icon: 'list-ol',
    hint: 'A game with the Approved Ops pack from choosing teams to the winner',
    kind: 'steps',
    note: 'The order since Approved Ops 2025. In the 2024 pack, [scouting] takes the place of the initiative cards.',
    items: [
      { key: 'seq-kill-teams', name: 'Select kill teams' },
      { key: 'seq-killzone', name: 'Set up the killzone', text: ['Agree on the [type|terrain] of every terrain part.'] },
      { key: 'seq-crit-op', name: 'Determine the crit op', text: ['Then set up the objective [markers] on the killzone floor (or higher up in [Bheta-Decima|kz-bheta-decima]).'] },
      {
        key: 'seq-drop-zones',
        name: 'Roll off for drop zones',
        text: ['The winner decides who has [initiative] during set-up. Whoever has it picks a drop zone, the other gets the Re-roll [initiative card|initiative-cards].'],
      },
      { key: 'seq-operatives', name: 'Select operatives', text: ['In secret, then reveal together.'] },
      { key: 'seq-equipment', name: 'Select equipment', text: ['The same way, see [Selecting equipment|eq-selecting].'] },
      { key: 'seq-command-points', name: 'Gain 2CP' },
      { key: 'seq-tac-op', name: 'Select a tac op', text: ['See [Tac Op|op-tac].'] },
      { key: 'seq-setup-equipment', name: 'Set up equipment', text: ['Alternate placing one item (not one option) each, initiative first.'] },
      {
        key: 'seq-setup-operatives',
        name: 'Set up operatives',
        text: ['Alternate placing a third of your team (rounding up), initiative first. Wholly within your drop zone, on [Conceal|order-conceal].'],
      },
      { key: 'seq-battle', name: 'Play four turning points', text: ['Choose your [primary op|op-primary] in the first.'] },
      { key: 'seq-end', name: 'End the battle', text: ['Reveal the [primary ops|op-primary]. Most VP wins, see [End of the Battle|op-end].'] },
    ],
  },
  {
    id: 'turning-point',
    title: 'Turning Point',
    icon: 'sync-alt',
    hint: 'The Strategy phase, the Firefight phase and what ends with them',
    kind: 'phases',
    items: [
      {
        key: 'phase-strategy',
        name: 'Strategy Phase',
        text: [
          '**1. Initiative:** roll off for [initiative].',
          '**2. Ready:** gain [CP|cp] and [ready] all operatives.',
          '**3. Gambit:** initiative first, alternate [gambits|strategic-gambit] or passes until both pass in a row.',
        ],
      },
      {
        key: 'phase-firefight',
        name: 'Firefight Phase',
        text: [
          'Initiative first, alternate [activating|activation] one ready operative.',
          'Out of ready operatives: you can [counteract] between enemy activations.',
          'Ends when everyone is expended.',
        ],
      },
      {
        key: 'phase-end',
        name: 'End of the Turning Point',
        text: ['Score the [ops|scoring].'],
      },
    ],
  },
  {
    id: 'activations',
    title: 'Initiative, Activations & Orders',
    icon: 'stopwatch',
    hint: 'Who goes first, gambits, what an activation is, Engage, Conceal and counteracting',
    kind: 'defs',
    items: [
      {
        key: 'initiative',
        name: 'Initiative',
        text: [
          'The winner of the [roll-off], after any [cards|initiative-cards], **decides** who has it until the next one.',
          'A tie in the Initiative step isn\'t re-rolled: whoever lacked initiative last turning point (in the first: during set-up) decides.',
          'Whoever has it goes first, and picks the order of rules that happen at the same time.',
        ],
      },
      {
        key: 'initiative-cards',
        name: 'Initiative Cards',
        text: [
          'Each works once, on your own roll.',
          '**Re-roll:** the one from the [drop zone roll-off|seq-drop-zones]; works from turning point 1 on.',
          '**+/-1, +/-2, +/-3:** for the loser of the roll-off in turning point 1, 2 and 3, to use in a later one.',
          'Kill team rules that change the roll go first. Then, loser first, alternate playing or passing until both pass in a row.',
        ],
      },
      {
        key: 'scouting',
        name: 'Scouting (2024 Pack Only)',
        text: [
          'After set-up, both secretly pick one. Initiative resolves first.',
          '**Equip:** one more [equipment|eq-selecting] option.',
          '**Ploy:** one strategy [ploy|ploys] costs 0CP in the first Strategy phase.',
          '**Reposition:** one operative in your drop zone makes a free [Reposition|action-reposition], ending wholly within 3" of it.',
          'Replaces the first initiative roll: Equip wins against Ploy, Ploy against Reposition, Reposition against Equip. On a tie, whoever lacked initiative in set-up decides.',
        ],
      },
      {
        key: 'ready',
        name: 'Ready & Expended',
        text: ['Only ready operatives (light side of the order token up) can be activated. Afterwards they are expended: dark side up.'],
      },
      {
        key: 'strategic-gambit',
        name: 'Strategic Gambits',
        text: ['Every strategy [ploy|ploys], and some ops and kill team rules. Each once per turning point per player, in the Gambit step.'],
      },
      {
        key: 'activation',
        name: 'Activation',
        text: [
          '**1.** Choose its order: [Engage|order-engage] or [Conceal|order-conceal]. It stays until its next activation.',
          '**2.** Spend AP on different [actions], up to its [APL|apl]. Choose them one by one; doing nothing is fine.',
          '**3.** It is [expended|ready].',
          'If several rules work as an operative is activated, use them in this order: first those for when it "would be" activated, then those for when it "is" activated, starting with the ones that inflict damage.',
        ],
      },
      {
        key: 'order-engage',
        name: 'Engage',
        text: ['No limits on [actions]; can [counteract].', 'A [valid target|valid-target] even in [cover].'],
      },
      {
        key: 'order-conceal',
        name: 'Conceal',
        text: [
          'No [Shoot|action-shoot] (unless [Silent|wr-silent]), [Charge|action-charge] or [counteract]. [Fight|action-fight] and retaliate as usual.',
          'Not a [valid target|valid-target] in [cover].',
        ],
      },
      {
        key: 'counteract',
        name: 'Counteract',
        text: [
          'When it is your turn but all your operatives are expended and your opponent still has ready ones, you may choose one of your expended operatives on an [Engage|order-engage] order. It performs one 1AP action (cost after changes) for [free|free-action], but not [Guard|action-guard].',
          'Each operative can do this once per turning point. It is optional. Either way, your opponent activates next.',
          'It is not an activation, so the operative can repeat an action.',
          'While counteracting it can\'t move more than 2" (extra distance for terrain counts), or be set up again more than 2" away, whatever other rules say.',
        ],
      },
    ],
  },
  {
    id: 'principles',
    title: 'Key Principles',
    icon: 'ruler',
    hint: 'Measuring, control range, moving, re-rolls, stats, markers and which rule wins',
    kind: 'defs',
    items: [
      {
        key: 'distances',
        name: 'Distances',
        text: [
          'Between the closest parts; for operatives, of their bases.',
          'To an area of the killzone (drop zone, territory, centre): only horizontally.',
          'A carried [marker|markers] is as far away as its carrier.',
        ],
      },
      {
        key: 'within',
        name: 'Within & Wholly Within',
        text: [
          '**Within:** some of it is no further away. **Wholly within:** all of it is.',
          'An operative counts as wholly within any distance of itself.',
        ],
      },
      {
        key: 'control-range',
        name: 'Control Range',
        text: [
          'Everything an operative can [see|visible] within 1" of it.',
          'Mutual between operatives: it\'s enough if one sees the other.',
          'Some [doors|terrain-accessible] are ignored for this.',
        ],
      },
      {
        key: 'moving',
        name: 'Moving',
        text: [
          'In straight lines, each rounded up to a full inch.',
          'Through friendly operatives, not through enemies or terrain (unless [Accessible|terrain-accessible]). [Climb|move-climb], [jump|move-jump] and [drop|move-drop] to get over it.',
          'End, or be set up, on the killzone floor or [Vantage|terrain-vantage] terrain, not on another base or over the killzone edge.',
          'An operative can\'t stop partway through a climb, a drop or a jump. If it can\'t reach a place where it can stand, it can\'t begin that move.',
        ],
      },
      {
        key: 'roll-off',
        name: 'Roll-off',
        text: ['Each player rolls a D6, highest wins. Re-roll ties, except in the [Initiative step|initiative].'],
      },
      {
        key: 're-rolls',
        name: 'Re-rolls',
        text: [
          'No dice is ever re-rolled twice, not even by the other player\'s rule. The new result counts.',
          'Before retaining or discarding. See each result before you use another re-roll.',
          'Both can re-roll, as in a [fight|fight-sequence]: alternate one dice or a pass, initiative first.',
          'Not possible for dice retained without rolling, e.g. a [cover save|cover-save].',
        ],
      },
      {
        key: 'precedence',
        name: 'Precedence',
        text: [
          'When rules conflict, the first of these settles it:',
          '**1.** It says it takes precedence.',
          '**2.** The online designer\'s commentary.',
          '**3.** It isn\'t from the core book.',
          '**4.** It says "cannot".',
          '**5.** The active operative\'s player decides.',
          '**6.** The player with [initiative] decides.',
        ],
      },
      {
        key: 'apl',
        name: 'APL & Stat Changes',
        text: [
          'APL: AP to spend per [activation], and weight in controlling [markers]. At most 1 above or below normal.',
          'If it drops mid-activation, the new APL is the limit; AP already spent are fine.',
          '"Until the end of its next activation" during its own: the rest of this one and all of the next.',
          'If a stat of an operative or a weapon is changed during an action, the change counts once that action is over. A changed [weapon rule|weapon-rules] counts at once.',
        ],
      },
      {
        key: 'free-action',
        name: 'Free Actions',
        text: [
          'Cost no AP, but the action\'s conditions still apply.',
          'Count as performed, so no repeat in the same activation. One made outside its activation doesn\'t count for that.',
        ],
      },
      {
        key: 'markers',
        name: 'Markers',
        text: [
          'Objective markers are 40mm wide, all others 20mm. Operatives can stand on them.',
          'Operatives contest markers in their [control range]. The side with more total [APL|apl] contesting one controls it.',
          'Control never changes during an action.',
          'Only the carrier controls a [carried|action-pick-up] marker.',
        ],
      },
    ],
  },
  {
    id: 'targeting',
    title: 'Line of Sight & Cover',
    icon: 'eye',
    hint: 'Who can be shot: visible, cover, obscured, with a check to step through',
    kind: 'defs',
    check: {
      start: 'visible',
      nodes: {
        visible: {
          short: 'Visible',
          q: 'Can the shooter see any part of the target?',
          help: 'From its head to the miniature, see [Visible].',
          answers: [{ label: 'Yes', next: 'range' }, { label: 'No', next: 'no-visible' }],
        },
        range: {
          short: 'In range',
          q: 'Is it in range?',
          help: 'No limit without [Range|wr-range]. [Bheta-Decima|kz-bheta-targeting] also restricts targets.',
          answers: [{ label: 'Yes, or no limit', next: 'friendlies' }, { label: 'No', next: 'no-range' }],
        },
        friendlies: {
          short: 'My operatives close to it',
          q: 'Is any of the shooter\'s side in its control range?',
          answers: [{ label: 'No', next: 'order' }, { label: 'Yes', next: 'no-friendlies' }],
        },
        order: {
          short: 'Its order',
          q: 'What is its order?',
          answers: [{ label: 'Engage', next: 'cover-engage' }, { label: 'Conceal', next: 'cover-conceal' }],
        },
        'cover-engage': {
          short: 'In cover',
          q: 'Is it in [cover]?',
          answers: [{ label: 'Yes', next: 'obscured-cover' }, { label: 'No', next: 'obscured-open' }],
        },
        'cover-conceal': {
          short: 'In cover',
          q: 'Is it in [cover]?',
          answers: [{ label: 'Yes', next: 'ignored' }, { label: 'No', next: 'obscured-open' }],
        },
        ignored: {
          short: 'Cover ignored',
          q: 'Can the shooter ignore all of that cover?',
          help: '[Seek|wr-seek]: any terrain. Seek Light, or [Vantage|terrain-vantage-effects] at least 2" above the target: only Light terrain.',
          answers: [
            { label: 'No', next: 'no-cover' },
            { label: 'Yes, Seek (Light)', next: 'obscured-cover' },
            { label: 'Yes, from Vantage', next: 'obscured-vantage' },
          ],
        },
        'obscured-open': {
          short: 'Obscured',
          q: 'Is it [obscured]?',
          answers: [{ label: 'No', next: 'yes-open' }, { label: 'Yes', next: 'yes-obscured' }],
        },
        'obscured-cover': {
          short: 'Obscured',
          q: 'Is it [obscured] too?',
          answers: [
            { label: 'No', next: 'yes-cover' },
            { label: 'Yes, by something else', next: 'yes-both' },
            { label: 'Yes, only by the one giving cover', next: 'yes-choice' },
          ],
        },
        'obscured-vantage': {
          short: 'Obscured',
          q: 'Is it [obscured] too?',
          answers: [
            { label: 'No', next: 'yes-vantage' },
            { label: 'Yes, by something else', next: 'yes-vantage-both' },
            { label: 'Yes, only by the one giving cover', next: 'yes-vantage-choice' },
          ],
        },
        'yes-open': { result: 'yes', title: 'Valid target', text: 'No cover save.' },
        'yes-obscured': { result: 'yes', title: 'Valid target, obscured', text: 'One success less and no crits. No cover save.' },
        'yes-cover': { result: 'yes', title: 'Valid target, in cover', text: 'The defender gets a [cover save|cover-save].' },
        'yes-both': { result: 'yes', title: 'Valid target, in cover and obscured', text: 'One success less and no crits, and a [cover save|cover-save].' },
        'yes-choice': { result: 'yes', title: 'Valid target, in cover or obscured', text: 'The defender picks one: a [cover save|cover-save], or [obscured].' },
        'yes-vantage': { result: 'yes', title: 'Valid target, better cover save', text: 'The [cover save|cover-save] can be a crit, or two normal ones.' },
        'yes-vantage-both': {
          result: 'yes',
          title: 'Valid target, better cover save and obscured',
          text: 'One success less and no crits. The [cover save|cover-save] can be a crit, or two normal ones.',
        },
        'yes-vantage-choice': {
          result: 'yes',
          title: 'Valid target, better cover save or obscured',
          text: 'The defender picks one: [obscured], or a [cover save|cover-save] that can be a crit, or two normal ones.',
        },
        'no-visible': { result: 'no', title: 'Not a valid target', text: 'It can\'t be seen.' },
        'no-range': { result: 'no', title: 'Not a valid target', text: 'It\'s too far away.' },
        'no-friendlies': { result: 'no', title: 'Can\'t be selected', text: 'Your own operative is too close to it.' },
        'no-cover': { result: 'no', title: 'Not a valid target', text: 'It hides in cover on [Conceal|order-conceal].' },
      },
    },
    items: [
      {
        key: 'valid-target',
        name: 'Valid Target',
        text: [
          'On [Engage|order-engage]: [visible]. On [Conceal|order-conceal]: visible and not in [cover].',
          'To [shoot|action-shoot] it, also none of your operatives in its [control range].',
        ],
      },
      {
        key: 'visible',
        name: 'Visible',
        text: [
          'A free line, 1mm thick, from the operative\'s head to any part of the target. Look from behind the miniature.',
          'Ignore bases: they can\'t be targeted and don\'t block sight.',
          '[Blocking|terrain-blocking] gaps and [Barred|terrain-barred] windows limit it.',
        ],
      },
      {
        key: 'intervening',
        name: 'Intervening',
        text: [
          'Between the two operatives. If unclear, the shooter\'s player draws lines from one point of its base to all of the facing side of the target\'s base.',
          'Crossed by any line: intervening. By all: wholly intervening.',
          'Look from above, but draw the lines in 3D at different heights.',
        ],
      },
      {
        key: 'cover',
        name: 'In Cover',
        text: ['[Intervening] terrain in the target\'s [control range]. Never while the two are within 2" of each other.', 'Gives a [cover save|cover-save].'],
      },
      {
        key: 'obscured',
        name: 'Obscured',
        text: [
          '[Intervening] [Heavy|terrain-heavy] terrain over 1" away from both operatives (closer parts don\'t count, the rest of the feature does), or [smoke|eq-smoke-grenade].',
          'The attacker discards one success and can\'t have crits, whatever the rule: they count as normal.',
          'One feature never gives both cover and obscured: the defender picks.',
          'If the shooter or the target stands on a feature\'s [Vantage|terrain-vantage] terrain, that feature doesn\'t obscure the target. The fire steps of a [Volkus|kz-volkus] stronghold are the exception: from there, or against a target there, the rest of the stronghold still can.',
        ],
      },
    ],
  },
  {
    id: 'attacks',
    title: 'Shooting & Fighting',
    icon: 'dice',
    hint: 'Both sequences step by step, dice, saves, blocking, strikes and damage',
    kind: 'defs',
    items: [
      {
        key: 'shoot-sequence',
        name: 'Shooting',
        text: [
          '**1. Weapon:** choose a ranged one and take its Atk in dice.',
          '**2. Target:** choose a [valid target|valid-target].',
          '**3. Attack:** [roll|attack-dice] and retain successes, fewer if [obscured].',
          '**4. Defence:** the defender takes [three dice|defence-dice], keeps a [cover save|cover-save] if in cover and rolls the rest.',
          '**5. Block:** defence successes [cancel|critical-success] attack successes.',
          '**6. Damage:** the rest inflict [damage] all at once.',
          'Remove incapacitated operatives after the whole action.',
        ],
      },
      {
        key: 'attack-dice',
        name: 'Attack Dice',
        text: ['The weapon\'s Hit or more is a success. A 1 never is, a 6 always.'],
      },
      {
        key: 'defence-dice',
        name: 'Defence Dice',
        text: ['Always **three**, fewer against [Piercing|wr-piercing]. The target\'s Save or more is a success, 1 and 6 as for attack dice.'],
      },
      {
        key: 'cover-save',
        name: 'Cover Save',
        text: [
          'Target in [cover]: the defender can keep one defence dice unrolled as a normal success.',
          'Better when shot from [Vantage|terrain-vantage-effects].',
        ],
      },
      {
        key: 'fight-sequence',
        name: 'Fighting',
        text: [
          '**1. Enemy:** choose one in [control range]. It retaliates (rules for "fighting" don\'t cover that). If a rule says it can\'t retaliate, you can still fight it, but it gets no attack dice.',
          '**2. Weapons:** both choose a melee one and take its Atk in dice.',
          '**3. Attack:** both [roll|attack-dice] and retain successes. [Assists|fight-assist] improve Hit.',
          '**4. Resolve:** attacker first, alternate using one success until none are left.',
          '**Strike:** inflict its [damage]. **Block:** [cancel|critical-success] an unresolved enemy success (allowed with none left).',
          'Ends when either is [incapacitated].',
        ],
      },
      {
        key: 'critical-success',
        name: 'Crits & Blocking',
        text: ['Every 6 is a critical success, with [Lethal|wr-lethal] also lower ones.'],
        grid: {
          head: ['Use', 'Shooting: blocks', 'Fighting: blocks'],
          rows: [
            ['1 normal', '1 normal', '1 normal'],
            ['2 normal', '1 crit', '-'],
            ['1 crit', '1 of either', '1 of either'],
          ],
        },
      },
      {
        key: 'fight-assist',
        name: 'Assist',
        text: ['For both players: each other friendly in the enemy fighter\'s [control range] improves your Hit by 1, unless another enemy has it in control range.'],
      },
      {
        key: 'damage',
        name: 'Damage',
        text: [
          'Dmg 3/4: 3 for each normal success, 4 for each crit.',
          'If a rule ignores or reduces the damage of one dice when shot, the defender picks which.',
        ],
      },
    ],
  },
  {
    id: 'wounds',
    title: 'Wounds & Command Points',
    icon: 'heartbeat',
    hint: 'Injured, incapacitated, CP, ploys and Command Re-roll',
    kind: 'defs',
    items: [
      {
        key: 'injured',
        name: 'Injured',
        text: ['While below half its starting wounds (exactly half is fine): Move 2" less, Hit of all its weapons 1 worse.', 'No change ever takes Move below 4".'],
      },
      {
        key: 'incapacitated',
        name: 'Incapacitated',
        text: [
          'At 0 wounds an operative is incapacitated, then removed from the killzone. Rules that this sets off are used in this order:',
          '**1.** Rules for when it "would be" incapacitated. If one of these saves it, stop here.',
          '**2.** Rules for when it "is" incapacitated, including those of the operative that did it.',
          '**3.** Rules for "before" it is removed.',
          'Within a step, its own player picks the order of its rules. They can give it one [free action|free-action] at most, besides [Place Marker|action-place-marker]. Healing during that action doesn\'t save it.',
        ],
      },
      {
        key: 'cp',
        name: 'Command Points',
        text: ['Gain 1CP in each Ready step; from turning point 2, 2CP if you don\'t have [initiative].', 'Unspent CP are kept.'],
      },
      {
        key: 'ploys',
        name: 'Ploys',
        text: [
          '1CP unless stated otherwise, each once per turning point.',
          '**Strategy ploys** are [gambits|strategic-gambit] and usually last for the turning point.',
          '**Firefight ploys** only work in the Firefight phase, when they say.',
        ],
      },
      {
        key: 'command-reroll',
        name: 'Command Re-roll',
        cost: '1CP',
        text: ['Everyone\'s firefight [ploy|ploys]: [re-roll|re-rolls] one of your attack or defence dice. More than once per turning point is fine.'],
      },
    ],
  },
  {
    id: 'tokens',
    title: 'Tokens',
    icon: 'coins',
    hint: 'What the tokens and markers of the token sheet stand for',
    kind: 'tokens',
    items: [
      { key: 'tok-engage', name: 'Engage', img: ['kt24/engage'], text: ['[Order|order-engage], [ready or expended|ready].'] },
      { key: 'tok-conceal', name: 'Conceal', img: ['kt24/conceal'], text: ['[Order|order-conceal], [ready or expended|ready].'] },
      { key: 'tok-injured', name: 'Injured', img: ['kt24/injured'], text: ['Below half [wounds|injured].'] },
      { key: 'tok-guard', name: 'Guard', img: ['kt24/guard'], addOn: 'cq', text: ['On [guard|action-guard].'] },
      { key: 'tok-apl', name: 'APL +1 / -1', img: ['kt24/apl'], text: ['Changed [APL|apl], e.g. by [Stun|wr-stun].'] },
      { key: 'tok-generic', name: 'Generic', img: ['kt24/generic'], text: ['Effects without a token of their own.'] },
      { key: 'tok-initiative', name: 'Initiative', img: ['kt24/initiative'], text: ['Who has [initiative].'] },
      { key: 'tok-objective', name: 'Objectives', img: ['kt24/objective'], text: ['The 40mm [markers].'] },
      { key: 'tok-recon', name: 'Recon, Security', img: ['kt24/recon', 'kt24/security'], text: ['[Tac op|tac-ops] markers.'] },
      { key: 'tok-seek-destroy', name: 'Seek & Destroy, Infiltration', img: ['kt24/seek-destroy', 'kt24/infiltration'], text: ['[Tac op|tac-ops] markers.'] },
      { key: 'tok-grenades', name: 'Frag, krak, stun', img: ['kt24/frag', 'kt24/krak', 'kt24/stun'], text: ['[Grenades|equipment] left to use.'] },
      { key: 'tok-smoke', name: 'Smoke', img: ['kt24/smoke'], text: ['Centre of the [smoke|eq-smoke-grenade].'] },
      { key: 'tok-ammo', name: 'Ammo cache', img: ['kt24/ammo'], text: ['[Equipment|eq-ammo-cache].'] },
      { key: 'tok-comms', name: 'Comms device', img: ['kt24/comms'], text: ['[Equipment|eq-comms-device].'] },
      { key: 'tok-mine', name: 'Mines', img: ['kt24/mine'], text: ['[Equipment|eq-mines].'] },
    ],
  },
];
