// Sources: KT24 Core Book pp. 40-55 and 113, Core Rules update log (Nov '26), Universal Equipment with its update log (Nov '26), killzone rules for Tomb World.
import type { RuleSection } from '../../types.ts';

export const ACTIONS: RuleSection[] = [
  {
    id: 'actions',
    title: 'Universal Actions',
    icon: 'running',
    hint: 'What every operative can do, what it costs and when it is not allowed',
    kind: 'actions',
    intro: 'Each at most once per [activation]. No cost ever drops below 0AP. An action that can\'t be completed is undone and costs nothing.',
    items: [
      {
        key: 'action-reposition',
        name: 'Reposition',
        cost: '1AP',
        text: [
          '[Move|moving] up to the Move stat, staying out of enemy [control range|control-range]. If another friendly is already in an enemy\'s, it can pass through that one, but not end there.',
          'It can\'t do this with an enemy in control range, or in the same activation as [Fall Back|action-fall-back] or [Charge|action-charge].',
        ],
      },
      {
        key: 'action-dash',
        name: 'Dash',
        cost: '1AP',
        text: ['A [Reposition|action-reposition] of up to 3", without climbing (dropping and jumping are fine).', 'Not with an enemy in control range, or combined with [Charge|action-charge].'],
      },
      {
        key: 'action-fall-back',
        name: 'Fall Back',
        cost: '2AP',
        text: [
          'A [Reposition|action-reposition] that can go through enemy control range, but not end in it.',
          'Only with an enemy in control range. Not combined with Reposition or [Charge|action-charge].',
        ],
      },
      {
        key: 'action-charge',
        name: 'Charge',
        cost: '1AP',
        text: [
          'A [Reposition|action-reposition] of up to Move +2" that can enter enemy control range and must end in it.',
          'It can\'t leave an enemy\'s control range again, unless another friendly is in it.',
          'Not on [Conceal|order-conceal], with an enemy already in control range, or combined with Reposition, [Dash|action-dash] or [Fall Back|action-fall-back].',
        ],
      },
      {
        key: 'action-shoot',
        name: 'Shoot',
        cost: '1AP',
        text: ['See [Shooting|shoot-sequence].', 'Not with an enemy in control range, or on [Conceal|order-conceal] (unless [Silent|wr-silent]).'],
      },
      {
        key: 'action-fight',
        name: 'Fight',
        cost: '1AP',
        text: ['See [Fighting|fight-sequence]. Needs an enemy in [control range|control-range].'],
      },
      {
        key: 'action-pick-up',
        name: 'Pick Up Marker',
        cost: '1AP',
        text: ['Carry a [marker|markers] the operative controls, if a rule allows it for that marker. One at a time.', 'Not with an enemy in control range.'],
      },
      {
        key: 'action-place-marker',
        name: 'Place Marker',
        cost: '1AP',
        text: [
          'Put the carried marker down in control range. Not combined with [Pick Up Marker|action-pick-up].',
          'An [incapacitated] carrier must do this for 0AP before it\'s removed, whatever would stop it.',
        ],
      },
      {
        key: 'action-types',
        name: 'Other Actions',
        cost: 'varies',
        text: [
          '**Unique actions** are on datacards and some [equipment], **mission actions** come from the mission, killzone or equipment.',
          'An action treated as another one (e.g. as Fight) counts as that one for every limit.',
        ],
      },
    ],
  },
  {
    id: 'weapon-rules',
    title: 'Weapon Rules',
    icon: 'crosshairs',
    hint: 'Accurate to Torrent: what the rules on weapon profiles do',
    kind: 'table',
    intro: 'Having the same rule twice does nothing extra: choose which x to use. The weapon\'s user picks the order of several rules.',
    note: 'Other weapon rules are explained with the [kill team|page:factions].',
    items: [
      { key: 'wr-accurate', name: 'Accurate x', text: ['Keep up to x attack dice as normal successes instead of rolling them.', 'Several Accurate rules can count together as Accurate 2.'] },
      { key: 'wr-balanced', name: 'Balanced', text: ['Re-roll one attack dice.'] },
      {
        key: 'wr-blast',
        name: 'Blast x',
        text: [
          'Then shoot every other operative [visible] to and within x of the first target, friendly ones too. Separate rolls.',
          'Their order doesn\'t protect them, nor do your own operatives close to them.',
          'They are in [cover] or [obscured] exactly if the first target was, and get the better [cover save|terrain-vantage-effects] if it did.',
        ],
      },
      { key: 'wr-brutal', name: 'Brutal', text: ['Only crits can block.'] },
      { key: 'wr-ceaseless', name: 'Ceaseless', text: ['Re-roll any attack dice showing one number of your choice.'] },
      {
        key: 'wr-devastating',
        name: 'Devastating x',
        text: [
          'Each crit you retain deals x damage at once, and is still resolved later.',
          '**With a distance** (e.g. 1" Devastating x): also to everyone visible to and that close to the target, friendly ones too.',
          'Rules that ignore or reduce the damage of a dice don\'t work on it.',
        ],
      },
      {
        key: 'wr-heavy',
        name: 'Heavy',
        text: [
          'An operative can\'t use this weapon in an activation or [counteraction|counteract] in which it has moved, and can\'t move in one in which it has used it.',
          '**Heavy (x only):** the move x is allowed.',
        ],
      },
      { key: 'wr-hot', name: 'Hot', text: ['After use, roll a D6. Below the weapon\'s Hit (as changed, e.g. by being [injured]), the user takes twice the result as damage.', 'One roll per action.'] },
      { key: 'wr-lethal', name: 'Lethal x+', text: ['Successes of x or higher are [crits|critical-success].'] },
      { key: 'wr-limited', name: 'Limited x', text: ['Each operative can use it in x actions per battle.'] },
      { key: 'wr-piercing', name: 'Piercing x', text: ['The defender has x fewer [defence dice|defence-dice].', '**Piercing Crits x:** only if you retain a crit.'] },
      { key: 'wr-punishing', name: 'Punishing', text: ['If you retain a crit, also keep one fail as a normal success.'] },
      { key: 'wr-range', name: 'Range x', text: ['Targets must be within x of the shooter.'] },
      { key: 'wr-relentless', name: 'Relentless', text: ['Re-roll any or all attack dice.'] },
      {
        key: 'wr-rending',
        name: 'Rending',
        text: ['If you retain a crit, make one normal success a crit too, but not one from [Accurate|wr-accurate] or [Punishing|wr-punishing].'],
      },
      { key: 'wr-saturate', name: 'Saturate', text: ['No [cover saves|cover-save].'] },
      {
        key: 'wr-seek',
        name: 'Seek',
        text: ['Terrain gives no [cover] when you pick a target, but it keeps its [cover save|cover-save].', '**Seek Light:** only [Light|terrain-light] terrain is ignored.'],
      },
      {
        key: 'wr-severe',
        name: 'Severe',
        text: ['If you retain no crits, make one normal success a crit. It sets off [Devastating|wr-devastating] and [Piercing Crits|wr-piercing], not [Punishing|wr-punishing] or [Rending|wr-rending].'],
      },
      { key: 'wr-shock', name: 'Shock', text: ['Your first strike with a crit in a sequence also discards an unresolved normal success of the opponent (a crit if there are none).'] },
      { key: 'wr-silent', name: 'Silent', text: ['Can [Shoot|action-shoot] on a [Conceal|order-conceal] order.'] },
      { key: 'wr-stun', name: 'Stun', text: ['If you retain a crit, the target has 1 less [APL|apl] until the end of its next activation.'] },
      {
        key: 'wr-torrent',
        name: 'Torrent x',
        text: [
          'Then shoot any other [valid targets|valid-target] within x of the first one that aren\'t in control range of your operatives. Separate rolls.',
          'Check cover, obscured and [Range|wr-range] for each.',
        ],
      },
    ],
  },
  {
    id: 'equipment',
    title: 'Universal Equipment',
    icon: 'toolbox',
    hint: 'Options any team can take, where they are set up and their actions',
    kind: 'table',
    items: [
      {
        key: 'eq-selecting',
        name: 'Selecting equipment',
        text: ['Up to **4 options** per battle, each once, from this list and your [kill team|page:factions]. "2x" is two items for one option.'],
      },
      {
        key: 'eq-setup',
        name: 'Setting it up',
        text: [
          'Wholly within your territory. Barricades and razor wire: on the killzone floor, over 2" from other equipment terrain, access points and [Accessible|terrain-accessible] terrain (doors).',
          'Some [killzones] have limits of their own.',
        ],
      },
      {
        key: 'eq-ammo-cache',
        name: '1x Ammo Cache',
        text: [
          'Marker. **Ammo Resupply (0AP)**, once per turning point, controlling your own one: until the next turning point, re-roll one attack dice whenever this operative shoots with a datacard weapon.',
          'Not with an enemy in control range.',
        ],
      },
      {
        key: 'eq-breaching-charge',
        name: 'Breaching Charge',
        addOn: 'cq',
        text: ['Once per battle, [Breach|kz-tomb-breach-action] as if "breach marker" was on the datacard.'],
      },
      {
        key: 'eq-comms-device',
        name: '1x Comms Device',
        text: ['Marker. An operative controlling your own one has 3" more range on its SUPPORT rules.'],
      },
      {
        key: 'eq-explosive-grenades',
        name: 'Explosive Grenades',
        text: ['Pick two, the same or different. Each is one use for the whole team.'],
        grid: {
          head: ['Grenade', 'Atk', 'Hit', 'Dmg', 'Rules'],
          rows: [
            ['Frag', '4', '4+', '2/4', '[Range 6"|wr-range], [Blast 2"|wr-blast], [Saturate|wr-saturate]'],
            ['Krak', '4', '4+', '4/5', 'Range 6", [Piercing 1|wr-piercing], Saturate'],
          ],
        },
      },
      {
        key: 'eq-heavy-barricade',
        name: '1x Heavy Barricade',
        text: ['[Heavy|terrain-heavy]. Wholly within 4" of your drop zone instead of your territory.'],
      },
      {
        key: 'eq-ladders',
        name: '2x Ladders',
        text: [
          '[Insignificant|terrain-insignificant], [Exposed|terrain-exposed].',
          'Upright against terrain at least 2" tall, over 2" from other equipment terrain and 1" from doors and access points.',
          'Once per action, [climbing|move-climb] that terrain counts as 1", with the ladder in control range for the whole climb. Also to a level over 3" up.',
        ],
      },
      {
        key: 'eq-light-barricades',
        name: '2x Light Barricades',
        text: ['[Light|terrain-light], feet [Insignificant|terrain-insignificant] and [Exposed|terrain-exposed].'],
      },
      {
        key: 'eq-mines',
        name: '1x Mines',
        text: [
          'Marker, over 2" from Accessible terrain, access points and other markers.',
          'Removed the first time it\'s in any operative\'s [control range|control-range]: that one takes D3+3 damage (a D3 is a D6 halved, rounding up).',
        ],
      },
      {
        key: 'eq-portable-barricade',
        name: '1x Portable Barricade',
        text: [
          'Terrain like a [light barricade|eq-light-barricades]. Gives [cover] only when connected to its inside and if the shield intervenes. Save is then 1 better (2+ at best).',
        ],
      },
      {
        key: 'eq-move-with-barricade',
        name: 'Move With Barricade',
        cost: '1AP',
        text: [
          'Connected to the inside of a portable barricade: [Reposition|action-reposition] with it, up to Move -2". No climbing, dropping, jumping or FLY-like rules.',
          'If it can\'t be set up connected again with the usual [distances|eq-setup] to terrain, it\'s gone.',
        ],
      },
      {
        key: 'eq-razor-wire',
        name: '1x Razor Wire',
        text: ['[Exposed|terrain-exposed]. Crossing over it within 1" of it costs 1" extra.'],
      },
      {
        key: 'eq-utility-grenades',
        name: 'Utility Grenades',
        text: ['Pick two like [explosive ones|eq-explosive-grenades]: [smoke|eq-smoke-grenade] or [stun|eq-stun-grenade]. Neither can be thrown with an enemy in control range.'],
      },
      {
        key: 'eq-smoke-grenade',
        name: 'Smoke Grenade',
        cost: '1AP',
        text: [
          'Place its marker within 6", [visible] or on Vantage terrain of a visible feature. Smoke fills 1" around it and everything above.',
          'An operative wholly in it is [obscured] to those over 2" away, and they to it. Shooting it from there, [Piercing|wr-piercing] (Crits) 2 becomes 1.',
          'Next Ready step, roll a D3: gone after that many activations, or when that turning point ends.',
        ],
      },
      {
        key: 'eq-stun-grenade',
        name: 'Stun Grenade',
        cost: '1AP',
        text: [
          'A D6 for one [visible] enemy within 6" and every other operative within 1" of it, yours too. On a 3+ (2+ if a [valid target|valid-target] for the thrower) 1 less [APL|apl], as with [Stun|wr-stun].',
        ],
      },
    ],
  },
];
