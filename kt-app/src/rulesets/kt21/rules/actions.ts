// Written by scripts/import/kt21-rules.ts from ../js/rules.js, the old Rules page. Don't edit it: correct js/rules.js and run the script again.
import type { RuleSection } from '../../types.ts';

export const ACTIONS: RuleSection[] = [
  {
    id: 'actions',
    title: 'Actions',
    icon: 'running',
    hint: 'What each action costs and does',
    kind: 'actions',
    note: 'Cannot repeat the same action in one activation.',
    items: [
      {
        key: 'action-move',
        name: 'Normal Move',
        cost: '1AP',
        text: [
          'Move up to move characteristic.',
          'Not after [Fall Back|action-fall-back] or [Charge|action-charge], and not within [engagement range] (within {triangle|1"} of enemy operative).',
        ],
      },
      {
        key: 'action-charge',
        name: 'Charge',
        cost: '1AP',
        text: [
          'Move up to move characteristic +{circle|2"}. Must finish within [engagement range].',
          'Not after [Move|action-move], [Fall Back|action-fall-back] or [Dash|action-dash], not if on a [Conceal|order-conceal] order and not if already within [engagement range] (if a rule allows that, it can leave engagement range but must end within it again).',
        ],
      },
      {
        key: 'action-fall-back',
        name: 'Fall Back',
        cost: '2AP',
        text: ['Move up to move characteristic. Must start within and finish outside of [engagement range].', 'Not after [Move|action-move] or [Charge|action-charge].'],
      },
      { key: 'action-dash', name: 'Dash', cost: '1AP', text: ['Move up to {square|3"}.', 'Not after [Charge|action-charge] and not within [engagement range].'] },
      { key: 'action-pick-up', name: 'Pick Up', cost: '1AP', text: ['Remove objective marker from the killzone to carry it.', 'Not within [engagement range].'] },
      {
        key: 'action-shoot',
        name: 'Shoot',
        cost: '1AP',
        text: [
          'Not on a [Conceal|order-conceal] order, not within [engagement range].',
          'Attacker rolls **A**ttack dice, compares against **BS**.',
          'Defender rolls **DF** dice, compares against **SV**.',
          'Apply unsaved hits as **D**amage to defender.',
        ],
      },
      {
        key: 'action-fight',
        name: 'Fight',
        cost: '1AP',
        text: [
          'Must be within [engagement range].',
          'Improve **WS** by 1 for each friendly operative within {triangle|1"} of the enemy operative and not within {triangle|1"} of any other enemy.',
          'Both players roll **A**ttack dice, compare against **WS**.',
          'Alternate either **Strike** or **Parry** until no more hits to resolve or an operative is incapacitated, attacker goes first.',
        ],
      },
      { key: 'action-pass', name: 'Pass', cost: '1AP', text: ['Can be repeated in the same activation.'] },
      {
        key: 'action-overwatch',
        name: 'Overwatch',
        cost: 'if no ready operatives',
        text: ['Perform a shooting attack, but worsen BS by 1.', 'Only on [Engage|order-engage] order and not within [engagement range].'],
      },
      {
        key: 'action-guard',
        name: 'Guard',
        cost: '1AP',
        addOn: 'itd',
        text: [
          'After an enemy action, interrupt with [Overwatch|action-overwatch], [Fight|action-fight] or point-blank overwatch.',
          'Point-blank overwatch is an [Overwatch|action-overwatch] within [engagement range], but the operative loses the ability to fight in combat for the remainder of the enemy activation.',
          '**Guard** ends when an enemy is within [engagement range], the order changes to [Conceal|order-conceal] or at the end of the Turning Point.',
        ],
      },
      {
        key: 'action-hatchway-fight',
        name: 'Hatchway Fight',
        cost: '1AP',
        addOn: 'itd',
        text: [
          '[Fight|action-fight] when not within [engagement range].',
          'Base must touch the access point.',
          'Enemy on the other side of and within {circle|2"} of the access point; it counts as within engagement range for the combat.',
        ],
      },
      {
        key: 'action-operate-hatch',
        name: 'Operate Hatch',
        cost: '1AP',
        addOn: 'itd',
        text: ['Open or close a [Hatchway|terrain-hatchway] within {triangle|1"}.', 'Can be used during a [Move|action-move] or [Dash|action-dash].'],
      },
    ],
  },
  {
    id: 'special-rules',
    title: 'Weapon Special Rules',
    icon: 'crosshairs',
    hint: 'What the special rules of weapons do',
    kind: 'table',
    items: [
      { key: 'rule-apx', name: 'APx', text: ['Remove x defence dice from target before roll. Two AP values don\'t add up: the attacker picks one.'] },
      {
        key: 'rule-barrage',
        name: 'Barrage',
        text: ['Target can retain the autosuccess for [cover] only if terrain hides any part of its base from directly above. Valid targets are chosen as usual.'],
      },
      { key: 'rule-balanced', name: 'Balanced', text: ['Can re-roll one attack dice.'] },
      {
        key: 'rule-blast',
        name: 'Blast x',
        text: ['Then attack every other operative visible to and within x of the target; they can\'t be in [cover]. No [Overwatch|action-overwatch].'],
        extra: { addOn: 'itd', text: ['Attacks gain [Lethal 5+|rule-lethal].'] },
      },
      { key: 'rule-brutal', name: 'Brutal', text: ['Opponent can only parry with crits.'] },
      { key: 'rule-ceaseless', name: 'Ceaseless', text: ['Can re-roll any or all results of 1.'] },
      {
        key: 'rule-fly',
        name: 'Fly',
        text: [
          'Can cross terrain, gaps and other operatives in any kind of move, not only a [Normal Move|action-move]. Height has no cost and no limit: only the horizontal distance counts. Must end where that move allows, never on another operative.',
        ],
      },
      { key: 'rule-fusillade', name: 'Fusillade', text: ['Distribute the attack dice between valid targets within {circle|2"} of original target.'] },
      {
        key: 'rule-heavy',
        name: 'Heavy',
        text: ['Cannot [Shoot|action-shoot] in same activation as [Move|action-move], [Charge|action-charge] or [Fall Back|action-fall-back].'],
      },
      { key: 'rule-hot', name: 'Hot', text: ['For each discarded attack dice result of 1 inflict 3 mortal wounds to the bearer.'] },
      {
        key: 'rule-indirect',
        name: 'Indirect',
        text: ['Ignores [cover] when selecting valid targets. Must still be visible and not [obscured].'],
        extra: { addOn: 'itd', text: ['Optional, [Rng|rule-rng] {square|3"} when used.'] },
      },
      {
        key: 'rule-invuln',
        name: 'Inv. Save x+',
        text: ['Can use x+ instead of normal Sv. While you do, changes to Sv don\'t count and [APx|rule-apx] removes no defence dice.'],
      },
      { key: 'rule-lethal', name: 'Lethal x+', text: ['Inflict crits with x+ instead of 6+.'] },
      {
        key: 'rule-limited',
        name: 'Limited',
        text: [
          'Can only be used once per battle, in one action. Extra attacks from a special rule of the weapon (e.g. [Blast|rule-blast]) are part of that use. A rule that repeats the attack can use it again; a second Shoot or Fight action can\'t, unless a card gives the weapon more uses.',
        ],
      },
      { key: 'rule-mwx', name: 'MWx', text: ['For each critical hit retained do x mortal wounds to target.'] },
      { key: 'rule-no-cover', name: 'No Cover', text: ['Target can\'t retain autosuccess for [cover], must roll all defence dice.'] },
      { key: 'rule-px', name: 'Px', text: ['Weapon gains [APx|rule-apx] rule if you retain a crit, where x is your weapon\'s Px.'] },
      {
        key: 'rule-reap',
        name: 'Reap x',
        text: ['For each successful crit strike, inflict [MWx|rule-mwx] on each other enemy visible to the bearer and within {triangle|1"} of the bearer or the target.'],
      },
      { key: 'rule-relentless', name: 'Relentless', text: ['Can re-roll any or all attack dice.'] },
      { key: 'rule-rending', name: 'Rending', text: ['If you retain any crits retain 1 normal hit as crit too.'] },
      { key: 'rule-rng', name: 'Rng x', text: ['Range limit of the weapon.'] },
      { key: 'rule-silent', name: 'Silent', text: ['Can [Shoot|action-shoot] this weapon while on a [Conceal|order-conceal] order.'] },
      {
        key: 'rule-splash',
        name: 'Splash x',
        text: ['For each crit inflict [MWx|rule-mwx] to the target and any other operative visible to the target and within {circle|2"} of it.'],
        extra: { addOn: 'itd', text: ['Attacks gain [Lethal 5+|rule-lethal].'] },
      },
      { key: 'rule-stun-shoot', name: 'Stun (shoot)', text: ['For each crit subtract 1 from APL of target (max 1 per operative).'] },
      { key: 'rule-stun-fight', name: 'Stun (fight)', text: ['1st crit strike: discard 1 normal hit of the enemy. 2nd crit strike: subtract 1 from APL of target.'] },
      {
        key: 'rule-torrent',
        name: 'Torrent x',
        text: ['Then you can attack other valid targets, each within x of the original target and of all the others you attack.'],
        extra: { addOn: 'itd', text: ['Attacks gain [Lethal 5+|rule-lethal].'] },
      },
      { key: 'rule-unwieldy', name: 'Unwieldy', text: ['Shooting costs +1 AP, no [Overwatch|action-overwatch].'] },
    ],
  },
];
