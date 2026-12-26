// Written by scripts/import/kt21-rules.ts from ../js/rules.js, the old Rules page. Don't edit it: correct js/rules.js and run the script again.
import type { RuleSection } from '../../types.ts';

export const ACTIONS: RuleSection[] = [
  {
    id: 'actions',
    title: 'Actions',
    icon: 'running',
    hint: 'What each action costs and does',
    kind: 'actions',
    intro: 'An operative can\'t perform the same action twice in one activation, except [Pass|action-pass], or when a rule says it can. A free action counts too.',
    items: [
      {
        key: 'action-move',
        name: 'Normal Move',
        cost: '1AP',
        text: [
          'Move up to your Move, in straight lines; a stretch shorter than {triangle|1"} counts as {triangle|1"}. You can\'t move through other operatives.',
          'Not after [Fall Back|action-fall-back] or [Charge|action-charge], and not if within [engagement range]. You can\'t enter an enemy\'s engagement range, unless another of yours is already within it, and then you can\'t end there.',
        ],
      },
      {
        key: 'action-charge',
        name: 'Charge',
        cost: '1AP',
        text: [
          'Move up to your Move +{circle|2"}. Must finish within [engagement range]. If you come within range of an enemy that none of your others is engaging, you must finish within range of that enemy.',
          'Not after [Move|action-move], [Fall Back|action-fall-back] or [Dash|action-dash], not if on a [Conceal|order-conceal] order and not if already within [engagement range] (if a rule allows that, it can leave engagement range but must end within it again).',
        ],
      },
      {
        key: 'action-fall-back',
        name: 'Fall Back',
        cost: '2AP',
        text: [
          'Move up to its Movement. Must start within [engagement range]. It can pass through the engagement range of enemies on the way, but must finish outside the engagement range of every enemy.',
          'Not after [Move|action-move] or [Charge|action-charge].',
        ],
      },
      { key: 'action-dash', name: 'Dash', cost: '1AP', text: ['Move up to {square|3"}.', 'Not after [Charge|action-charge] and not within [engagement range].'] },
      {
        key: 'action-pick-up',
        name: 'Pick Up',
        cost: '1AP',
        text: [
          'Pick up a marker or token you [control|objective-control] within {triangle|1"}, if a rule says it can be picked up. One at a time. Drop it within {triangle|1"}, in a spot [visible] to the operative, at any point in your activation, for free; it is also dropped if the operative is removed. If there is no such spot, put it in the closest one the operative can see.',
          'Not within [engagement range].',
        ],
      },
      {
        key: 'action-shoot',
        name: 'Shoot',
        cost: '1AP',
        text: [
          'It can\'t Shoot while on a [Conceal|order-conceal] order, or while within [engagement range] of an enemy, unless a rule, such as [Silent|rule-silent], says it can.',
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
          'Attacker first, take turns to use one hit. **Strike:** do its damage. **Parry:** discard one enemy hit; a normal hit can only cancel a normal hit, a critical hit cancels either. Stop when no hits are left or one of the two is incapacitated.',
        ],
      },
      { key: 'action-pass', name: 'Pass', cost: '1AP', text: ['Can be repeated in the same activation.'] },
      {
        key: 'action-overwatch',
        name: 'Overwatch',
        cost: 'if no ready operatives',
        text: [
          'When it is your turn to activate but none of your operatives is ready, and your opponent still has some to activate, one of your operatives can make a shooting attack with its BS worsened by 1. It must be on an [Engage|order-engage] order and not within [engagement range] of an enemy. Each operative can do this once per Turning Point.',
        ],
      },
      {
        key: 'action-guard',
        name: 'Guard',
        cost: '1AP',
        addOn: 'itd',
        text: [
          'Only on an [Engage|order-engage] order and not within [engagement range]. Counts as a [Shoot|action-shoot] action, so you can\'t do both. Once in each enemy activation, after the enemy operative performs an action, one operative on guard can interrupt with [Overwatch|action-overwatch], a free [Fight|action-fight] or point-blank overwatch.',
          'Point-blank overwatch is an [Overwatch|action-overwatch] made while within [engagement range] of an enemy, and that enemy is the target. For the rest of the interrupted enemy\'s activation, your operative rolls no dice if it is in a combat: it can still be attacked, but it can\'t strike or parry.',
          '**Guard** ends when the operative makes a guard attack (one of the three above) or performs any action but [Pass|action-pass], when an enemy ends an action within [engagement range] of it and it makes no guard attack in answer, when its order changes to [Conceal|order-conceal], or at the end of the Turning Point. An operative that interrupts but can\'t complete a guard attack, for example because it has no valid target, stays on guard.',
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
        text: [
          'Open or close a [Hatchway|terrain-hatchway] whose access point is within {triangle|1"}. Not within [engagement range], and you can\'t close it while an enemy is within {triangle|1"} of the access point.',
          'Can be used during a [Move|action-move] or [Dash|action-dash]; if opening it puts you within engagement range, that move ends, unless a rule such as [FLY|rule-fly] lets it go on.',
        ],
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
      { key: 'rule-brutal', name: 'Brutal', text: ['Opponent can only parry with critical hits.'] },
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
      { key: 'rule-lethal', name: 'Lethal x+', text: ['Inflict critical hits with x+ instead of 6+.'] },
      {
        key: 'rule-limited',
        name: 'Limited',
        text: [
          'Can only be used once per battle, in one action. Extra attacks from a special rule of the weapon (e.g. [Blast|rule-blast]) are part of that use. A rule that repeats the attack can use it again; a second Shoot or Fight action can\'t, unless a card gives the weapon more uses.',
        ],
      },
      { key: 'rule-mwx', name: 'MWx', text: ['For each critical hit retained do x mortal wounds to target.'] },
      { key: 'rule-no-cover', name: 'No Cover', text: ['Target can\'t retain autosuccess for [cover], must roll all defence dice.'] },
      { key: 'rule-px', name: 'Px', text: ['Weapon gains [APx|rule-apx] rule if you retain a critical hit, where x is your weapon\'s Px.'] },
      {
        key: 'rule-reap',
        name: 'Reap x',
        text: [
          'For each successful strike with a critical hit, inflict [MWx|rule-mwx] on each other enemy visible to the bearer and within {triangle|1"} of the bearer or the target.',
        ],
      },
      { key: 'rule-relentless', name: 'Relentless', text: ['Can re-roll any or all attack dice.'] },
      { key: 'rule-rending', name: 'Rending', text: ['If you retain any critical hits retain 1 normal hit as a critical hit too.'] },
      { key: 'rule-rng', name: 'Rng x', text: ['Range limit of the weapon.'] },
      { key: 'rule-silent', name: 'Silent', text: ['Can [Shoot|action-shoot] this weapon while on a [Conceal|order-conceal] order.'] },
      {
        key: 'rule-splash',
        name: 'Splash x',
        text: ['For each critical hit inflict [MWx|rule-mwx] to the target and any other operative visible to the target and within {circle|2"} of it.'],
        extra: { addOn: 'itd', text: ['Attacks gain [Lethal 5+|rule-lethal].'] },
      },
      { key: 'rule-stun-shoot', name: 'Stun (shoot)', text: ['For each critical hit subtract 1 from APL of target (max 1 per operative).'] },
      {
        key: 'rule-stun-fight',
        name: 'Stun (fight)',
        text: ['1st strike with a critical hit: discard 1 normal hit of the enemy. 2nd strike with a critical hit: subtract 1 from APL of target.'],
      },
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
