/*
 * KTDash Offline: the Rules page. Its content comes from "The Kill Team '21 Reference" (v1.1) and
 * its "Into the Dark add-on" (v1.2), the two reference sheets in the Kill Team 2021 folder, with
 * the Core Rules update 2.1 and the Q2 2024 Balance Dataslate (Errata and FAQs folder), the
 * community sheets for Critical Ops, Spec Ops, Allied Games and house rules, the terrain keys of
 * the Turning Point Tactics and CYRAC map packs, "L.O.S. rules for humans" (BoldlyRolling), and
 * White Dwarf 476 (Sentries), 478 (Killzone Register) and 495 (Jungle Warfare).
 * The corrections made to the team data come from data/errata.js (window.KT21ERRATA).
 *
 * Text markup: {tri} {circle} {square} {pent} are the range symbols, **bold** is bold, and
 * [text|key] (or [key] when the text is the key) links to the rule with that key: clicking it
 * shows that rule in place.
 */
(function () {
	'use strict';

	var SYMBOLS = {
		tri: { svg: '<polygon points="12 3 22 20 2 20"/>', label: '1"', name: 'triangle' },
		circle: { svg: '<circle cx="12" cy="12" r="9"/>', label: '2"', name: 'circle' },
		square: { svg: '<rect x="3.5" y="3.5" width="17" height="17"/>', label: '3"', name: 'square' },
		pent: { svg: '<polygon points="12 2.5 21.5 9.4 17.9 20.5 6.1 20.5 2.5 9.4"/>', label: '6"', name: 'pentagon' }
	};

	var SECTIONS = [
		{
			id: 'sequence', title: 'Matched Play Sequence', icon: 'fa-list-ol', kind: 'steps',
			items: [
				{ key: 'step-mission', name: 'Determine mission' },
				{ key: 'step-briefing', name: 'Read mission briefing' },
				{ key: 'step-killzone', name: 'Determine killzone' },
				{ key: 'step-objectives', name: 'Set up objective markers' },
				{ key: 'step-setup-killzone', name: 'Set up the killzone' },
				{ key: 'step-drop-zone', name: 'Select drop zone', text: ['Roll off, winner decides who is ATTACKER, then DEFENDER selects drop zone.'] },
				{ key: 'step-kill-team', name: 'Select a kill team', text: ['Gain +2 CP if LEADER on team.'] },
				{ key: 'step-tac-ops', name: 'Select Tac Ops', text: ['Choose six cards of same archetype, then three times draw two and pick one.'] },
				{ key: 'step-equipment', name: 'Select equipment', text: ['Up to 10 points worth of equipment.'] },
				{ key: 'step-barricades', name: 'Set up barricades', text: ['Two [barricades|terrain-barricades] each, all within {pent} of drop zone. Alternate setting up, DEFENDER goes first.'],
					itd: ['[Barricades|itd-barricades] can be set up only in your territory, and must be {circle} from access points and from other barricades.'] },
				{ key: 'step-operatives', name: 'Set up operatives within drop zone', text: ['DEFENDER goes first, give all operatives an [order|orders].'] },
				{ key: 'step-scouting', name: 'Scouting', text: ['Reveal scouting dice simultaneously:', '1 die: set up additional [barricade|terrain-barricades].', '2 dice: change an [order|orders] during Turning Point 1.', '3 dice: one free [Dash|action-dash] action.'] },
				{ key: 'step-battle', name: 'Begin battle and play Turning Point 1', text: ['Decide initiative: 1>2, 2>3, 3>1 or attacker decides.'] },
				{ key: 'step-end', name: 'End battle' },
				{ key: 'step-victor', name: 'Determine victor', text: ['Player with most victory points wins.'] }
			]
		},
		{
			id: 'turning-points', title: 'Turning Points', icon: 'fa-sync-alt', kind: 'phases',
			note: '4 Turning Points per battle. * Skip for Turning Point 1.',
			items: [
				{ key: 'phase-initiative', name: 'Initiative Phase', text: ['Ready operatives.', 'Roll for initiative.*'] },
				{ key: 'phase-strategy', name: 'Strategy Phase', text: ['Gain +1 CP.', 'Play Strategic Ploys.', 'Target Reveal.'] },
				{ key: 'phase-firefight', name: 'Firefight Phase', text: ['Select ready operative.', 'Choose [order|orders].*', 'Perform [actions].'] }
			]
		},
		{
			id: 'distances', title: 'Distances', icon: 'fa-ruler', kind: 'distances',
			items: [
				{ key: 'dist-tri', name: '{tri}', text: ['1"'] },
				{ key: 'dist-circle', name: '{circle}', text: ['2"'] },
				{ key: 'dist-square', name: '{square}', text: ['3"'] },
				{ key: 'dist-pent', name: '{pent}', text: ['6"'] },
				{ key: 'engagement-range', name: 'Engagement range', text: ['Within {tri} of an enemy operative.'] }
			]
		},
		{
			id: 'orders', title: 'Orders', icon: 'fa-flag', kind: 'orders',
			items: [
				{ key: 'order-conceal', name: 'Conceal Order', icon: 'conceal', text: ["Can't [Charge|action-charge] and [Shoot|action-shoot].", "Can't be shot in [light cover|terrain-light]."] },
				{ key: 'order-engage', name: 'Engage Order', icon: 'engage', text: ['Can do any action.', 'Visible in [light cover|terrain-light].'] }
			]
		},
		{
			id: 'line-of-sight', title: 'Line of Sight', icon: 'fa-eye', kind: 'defs',
			items: [
				{ key: 'los-engage', name: 'Enemy on [Engage|order-engage] order', text: ['Can be shot if visible and not [obscured].'] },
				{ key: 'los-conceal', name: 'Enemy on [Conceal|order-conceal] order', text: ['Can be shot if visible, not [obscured] and not [in cover|cover].'] }
			]
		},
		{
			id: 'cover', title: 'Cover / Obscured', icon: 'fa-shield-alt', kind: 'defs',
			items: [
				{ key: 'cover', name: 'In cover', text: ['Operative within {tri} of terrain or other operative that cover line crosses.', 'Operatives not within {circle} of each other.', 'Another operative only gives cover if it is itself in the shooter\'s line of sight ([core errata|err-core]).'] },
				{ key: 'obscured', name: 'Obscured', text: ['Further than {circle} from [heavy terrain|terrain-heavy] that cover line crosses, and shooter not within {tri} of the terrain.'] },
				{ key: 'itd-large-operatives', name: 'Shooting past large operatives', itdOnly: true, text: ['Roll one less attack dice when shooting crosses operatives on [Engage|order-engage] order with a Wounds characteristic of 6 or more, unless in base contact.'] }
			]
		},
		{
			id: 'los-check', title: 'Line of Sight Check', icon: 'fa-question-circle', kind: 'flow',
			intro: 'Answer the questions to find out whether an operative can be shot.',
			note: 'Basic guidelines after "L.O.S. rules for humans" (\u00a9 2022 BoldlyRolling). Talk your intentions through with your opponent.',
			items: [
				{ key: 'los-check-tool', name: 'Can I shoot it?', flow: 'los', text: ['Visible: can the shooter\'s head see any part of the target. Obscured: heavy terrain in the fire cone, target more than {circle} from it and shooter not within {tri} of it. Cover on a Conceal order: more than {circle} apart and target within {tri} of terrain the cover line crosses. Line of sight, visible, obscured, cover, fire cone.'] }
			]
		},
		{
			id: 'wounds', title: 'Injured & Command Re-roll', icon: 'fa-dice-d6', kind: 'defs',
			items: [
				{ key: 'injured', name: 'Injured', text: ['Place injury token when wounds below 50%.', 'Worsen BS/WS by 1 and move characteristic by {circle}.'] },
				{ key: 'command-reroll', name: 'Command Re-roll (1 CP)', text: ['Re-roll attack or defence dice.'] }
			]
		},
		{
			id: 'actions', title: 'Actions', icon: 'fa-running', kind: 'actions',
			note: 'Cannot repeat the same action in one activation.',
			items: [
				{ key: 'action-move', name: 'Normal Move', ap: '1AP', text: ['Move up to move characteristic.', 'Not after [Fall Back|action-fall-back] or [Charge|action-charge], and not within [engagement range] (within {tri} of enemy operative).'] },
				{ key: 'action-charge', name: 'Charge', ap: '1AP', text: ['Move up to move characteristic +{circle}. Must finish within [engagement range].', 'Not after [Move|action-move], [Fall Back|action-fall-back] or [Dash|action-dash], not if on a [Conceal|order-conceal] order and not if already within [engagement range].', 'If a rule lets it Charge from within [engagement range], it can move out of it, but must finish within engagement range of an enemy ([core errata|err-core]).'] },
				{ key: 'action-fall-back', name: 'Fall Back', ap: '2AP', text: ['Move up to move characteristic. Must start within and finish outside of [engagement range].', 'Not after [Move|action-move] or [Charge|action-charge].'] },
				{ key: 'action-dash', name: 'Dash', ap: '1AP', text: ['Move up to {square}.', 'Not after [Charge|action-charge] and not within [engagement range].'] },
				{ key: 'action-pick-up', name: 'Pick Up', ap: '1AP', text: ['Remove objective marker from kill zone to carry it.', 'Not within [engagement range].'] },
				{ key: 'action-shoot', name: 'Shoot', ap: '1AP', text: ['Not on a [Conceal|order-conceal] order, not within [engagement range].', 'Attacker rolls **A**ttack dice, compares against **BS**.', 'Defender rolls **DF** dice, compares against **SV**.', 'Apply unsaved hits as **D**amage to defender.'] },
				{ key: 'action-fight', name: 'Fight', ap: '1AP', text: ['Must be within [engagement range].', 'Improve **WS** by 1 for each friendly operative within {tri} of the enemy operative and not within {tri} of any other enemy.', 'Both players roll **A**ttack dice, compare against **WS**.', 'Alternate either **Strike** or **Parry** until no more hits to resolve or an operative is incapacitated, attacker goes first.'] },
				{ key: 'action-pass', name: 'Pass', ap: '1AP', text: ['Can be repeated in the same activation.'] },
				{ key: 'action-overwatch', name: 'Overwatch', ap: 'if no ready operatives', text: ['Perform a shooting attack, but worsen BS by 1.', 'Only on [Engage|order-engage] order and not within [engagement range].'] },
				{ key: 'action-guard', name: 'Guard', ap: '1AP', itdOnly: true, text: ['After an enemy action, interrupt with [Overwatch|action-overwatch], [Fight|action-fight] or point-blank overwatch.', 'Point-blank overwatch is an [Overwatch|action-overwatch] within [engagement range], but the operative loses the ability to fight in combat for the remainder of the enemy activation.', '**Guard** ends when an enemy is within [engagement range], the order changes to [Conceal|order-conceal] or at the end of the Turning Point.'] },
				{ key: 'action-hatchway-fight', name: 'Hatchway Fight', ap: '1AP', itdOnly: true, text: ['[Fight|action-fight] when not within [engagement range].', 'Base must touch the access point.', 'Enemy on the other side of and within {circle} of the access point.', 'That enemy counts as within [engagement range] in all steps of the combat ([core errata|err-core]).'] },
				{ key: 'action-operate-hatch', name: 'Operate Hatch', ap: '1AP', itdOnly: true, text: ['Open or close a [Hatchway|terrain-hatchway] within {tri}.', 'Can be used during a [Move|action-move] or [Dash|action-dash].'] }
			]
		},
		{
			id: 'special-rules', title: 'Weapon Special Rules', icon: 'fa-crosshairs', kind: 'table',
			items: [
				{ key: 'rule-apx', name: 'APx', text: ['Remove x defence dice from target before roll.'] },
				{ key: 'rule-barrage', name: 'Barrage', text: ['Cover is measured from above.'] },
				{ key: 'rule-balanced', name: 'Balanced', text: ['Can re-roll one attack dice.'] },
				{ key: 'rule-blast', name: 'Blast x', text: ['After the attack on the target, attack (same profile) every other operative visible to and within x of the original target: they are valid targets and can\'t be in [cover]. No [Overwatch|action-overwatch].'], itd: ['Attacks gain [Lethal 5+|rule-lethal].'] },
				{ key: 'rule-brutal', name: 'Brutal', text: ['Opponent can only parry with crits.'] },
				{ key: 'rule-ceaseless', name: 'Ceaseless', text: ['Can re-roll any or all results of 1.'] },
				{ key: 'rule-fly', name: 'Fly', text: ['Can cross terrain and other operatives during a [Move|action-move] action without penalty.'] },
				{ key: 'rule-fusillade', name: 'Fusillade', text: ['Distribute the attack dice between valid targets within {circle} of original target.'] },
				{ key: 'rule-heavy', name: 'Heavy', text: ['Cannot [Shoot|action-shoot] in same activation as [Move|action-move], [Charge|action-charge] or [Fall Back|action-fall-back].'] },
				{ key: 'rule-hot', name: 'Hot', text: ['For each discarded attack dice result of 1 inflict 3 mortal wounds to the bearer.'] },
				{ key: 'rule-indirect', name: 'Indirect', text: ['Ignores [cover] when selecting valid targets. Must still be visible and not [obscured].'], itd: ['Optional, [Rng|rule-rng] {square} when used.'] },
				{ key: 'rule-invuln', name: 'Inv. Save x+', text: ['Can use x+ instead of normal Sv. Cannot be modified by any [APx|rule-apx] rules.'] },
				{ key: 'rule-lethal', name: 'Lethal x+', text: ['Inflict crits with x+ instead of 6+.'] },
				{ key: 'rule-limited', name: 'Limited', text: ['Can only be used once per battle.'] },
				{ key: 'rule-mwx', name: 'MWx', text: ['For each critical hit retained do x mortal wounds to target.'] },
				{ key: 'rule-no-cover', name: 'No Cover', text: ["Target can't retain autosuccess for [cover], must roll all defence dice."] },
				{ key: 'rule-px', name: 'Px', text: ["Weapon gains [APx|rule-apx] rule if you retain a crit, where x is your weapon's Px."] },
				{ key: 'rule-reap', name: 'Reap x', text: ['For each successful crit strike, inflict [MWx|rule-mwx] on each other enemy within {tri} of target.'] },
				{ key: 'rule-relentless', name: 'Relentless', text: ['Can re-roll any or all attack dice.'] },
				{ key: 'rule-rending', name: 'Rending', text: ['If you retain any crits retain 1 normal hit as crit too.'] },
				{ key: 'rule-rng', name: 'Rng x', text: ['Range limit of the weapon.'] },
				{ key: 'rule-silent', name: 'Silent', text: ['Can [Shoot|action-shoot] this weapon while on a [Conceal|order-conceal] order.'] },
				{ key: 'rule-splash', name: 'Splash x', text: ['For each crit inflict [MWx|rule-mwx] to the target and any other operative within {circle} of the target.'], itd: ['Attacks gain [Lethal 5+|rule-lethal].'] },
				{ key: 'rule-stun-shoot', name: 'Stun (shoot)', text: ['For each crit subtract 1 from APL of target (max 1 per operative).'] },
				{ key: 'rule-stun-fight', name: 'Stun (fight)', text: ['1st crit: discard 1 normal hit of the enemy. 2nd crit: subtract 1 from APL of target.'] },
				{ key: 'rule-torrent', name: 'Torrent x', text: ['Make additional attacks against enemy operatives within x of the previous target.'], itd: ['Attacks gain [Lethal 5+|rule-lethal].'] },
				{ key: 'rule-unwieldy', name: 'Unwieldy', text: ['Shooting costs +1 AP, no [Overwatch|action-overwatch].'] }
			]
		},
		{
			id: 'terrain', title: 'Terrain', icon: 'fa-mountain', kind: 'defs',
			items: [
				{ key: 'terrain-heavy', name: 'Heavy', text: ['Provides [cover], is obscuring.'] },
				{ key: 'terrain-light', name: 'Light', text: ['Provides [cover].'] },
				{ key: 'terrain-traversable', name: 'Traversable', text: ['Costs {circle} to move through.'] },
				{ key: 'terrain-insignificant', name: 'Insignificant', text: ['No effects.'] },
				{ key: 'terrain-barricades', name: 'Barricades', text: ['[Light|terrain-light], [traversable|terrain-traversable].'] },
				{ key: 'terrain-vantage', name: 'Vantage Point', text: ['Enemy operatives in [light cover|terrain-light] are treated as having an [Engage|order-engage] order.'] },
				{ key: 'terrain-climb', name: 'Climb', text: ['Within {tri} of climbable part of terrain. Round vertical distance UP to nearest {circle}.'] },
				{ key: 'terrain-scalable', name: 'Scalable', text: ['Terrain more than 2{circle} tall: when climbing it, a last increment of less than {circle} is ignored instead of rounded up ([core errata|err-core]).'] },
				{ key: 'terrain-drop', name: 'Drop', text: ['Within {tri} of the edge, landing no more than 3{circle} lower.', 'Vertical distance counts toward the move, in increments of {circle} rounded DOWN (less than {circle} is ignored). Can [Dash|action-dash] during a drop ([core errata|err-core]).'] },
				{ key: 'terrain-jump', name: 'Jump', text: ['Move between two terrain features, within {square} horizontally and {circle} vertically.', 'Jump tests pass automatically, no roll ([Balance Dataslate|bd-core]).'] },
				{ key: 'terrain-wall', name: 'Wall', itdOnly: true, text: ['[Heavy|terrain-heavy], but provides obscuring or [cover] only when the cover line crosses the end or corner of the wall.', 'Cannot be moved over or through, regardless of other rules.', 'Measure distances around walls, but through them to areas of the killzone (its centre, drop zones; not objective markers or tokens) ([core errata|err-core]).'] },
				{ key: 'terrain-hatchway', name: 'Hatchway', itdOnly: true, text: ['Is a [Wall|terrain-wall] when the hatch is closed.', 'Access point is [Accessible|terrain-accessible] when the hatch is open.'] },
				{ key: 'terrain-accessible', name: 'Accessible', itdOnly: true, text: ['Move through a [Wall|terrain-wall] up to {tri} adjacent.', 'Part of the base must move through the accessible feature.'] }
			]
		},
		{
			id: 'into-the-dark', title: 'Into the Dark', icon: 'fa-dungeon', kind: 'defs', itdOnly: true,
			intro: 'Changes for games in the Gallowdark killzone (Into the Dark). Its terrain, actions and changed weapon rules are also shown in their sections above.',
			items: [
				{ key: 'itd-tac-ops', name: 'Tac Ops to swap', text: ['Seize Ground for Seize Access Point, and Secure Vantage for Secure Unexplored Rooms.'] },
				{ key: 'itd-barricades', name: 'Barricades', text: ['Can be set up only in your territory, and must be {circle} from access points and from other barricades.'] },
				{ key: 'itd-shooting', name: 'Shooting', text: ['[Shooting past large operatives|itd-large-operatives] costs an attack dice.'] },
				{ key: 'itd-modified', name: 'Modified special rules', text: ['[Blast x|rule-blast], [Splash x|rule-splash] and [Torrent x|rule-torrent]: attacks gain [Lethal 5+|rule-lethal].', '[Indirect|rule-indirect]: optional, [Rng|rule-rng] {square} when used.'] },
				{ key: 'itd-actions', name: 'New actions', text: ['[Guard|action-guard], [Hatchway Fight|action-hatchway-fight] and [Operate Hatch|action-operate-hatch].'] },
				{ key: 'itd-terrain', name: 'New terrain', text: ['[Wall|terrain-wall], [Hatchway|terrain-hatchway] and [Accessible|terrain-accessible].'] }
			]
		},
		{
			id: 'dataslate', title: 'Balance Dataslate & Errata', icon: 'fa-balance-scale', kind: 'defs',
			intro: 'The latest official changes: the Q2 2024 Balance Dataslate (the last one for Kill Team 2021) and the Core Rules update 2.1. Team changes are already in the kill team pages.',
			items: [
				{ key: 'bd-core', name: 'Core rules (Balance Dataslate)', text: ['No more than two operatives can be activated in a row in a Turning Point before the opponent has had a turn to activate a ready operative or [Overwatch|action-overwatch].', 'Movement can\'t be modified to less than 2{circle}, even when [injured].', '[Jump|terrain-jump] tests pass automatically.'] },
				{ key: 'bd-equipment', name: 'Indirect equipment', text: ['Each equipment with the [Indirect|rule-indirect] rule (e.g. dynamite, krak grenade, fusion grenade) can be selected only once per battle. An operative that already has one (e.g. the Assault Grenadier Pathfinder) counts as that selection.'] },
				{ key: 'bd-bheta-decima', name: 'Killzone: Bheta-Decima', text: ['Restricted line of sight: the target is not visible (instead of [obscured]).', 'Operatives set up outside the drop zone by a Tactical Ploy (e.g. Sneaky Git, Dimensional Translocation) must be wholly within 2{circle} of your drop zone.'] },
				{ key: 'bd-army-lists', name: 'Replaced army lists', text: ['For balance, especially in tournaments: Hunter Clade replaces Forge World, Warpcoven replaces Thousand Sons, Void-Dancer Troupe replaces Troupe.'] },
				{ key: 'bd-critops', name: 'Critical Operations 2022', text: ['Up to 16 VP from the mission objective (instead of 12) and 24 VP in total (instead of 20).', 'Each objective marker can be looted up to four times (instead of three), see [Loot|co-loot].'] },
				{ key: 'err-core', name: 'Core rules update 2.1', text: ['During activations, control of objective markers and tokens is checked at the start and end of each action.', 'Bases or parts of the shooter\'s own miniature that block its view of the target are ignored.', 'Also changed: [cover], [Charge|action-charge], [Blast|rule-blast], [Drop|terrain-drop] and the new [Scalable|terrain-scalable] trait.'] },
				{ key: 'err-itd', name: 'Into the Dark errata', itdOnly: true, text: ['[Wall|terrain-wall] distances and [Hatchway Fight|action-hatchway-fight] changed.', 'Close Quarters: ploys that set up operatives outside the drop zone (e.g. Sneaky Git, Dimensional Translocation) are used once per battle at the end of the Scouting step instead: an operative with the ploy\'s keyword, wholly within your drop zone and on a [Conceal|order-conceal] order, makes a free [Normal Move|action-move] and/or [Operate Hatch|action-operate-hatch], and its order can\'t change in Turning Point 1 (Wyrmblade Hiding: up to two Neophytes).'] }
			]
		},
		errataSection(),
		{
			id: 'critical-ops', title: 'Critical Operations', icon: 'fa-trophy', kind: 'steps',
			intro: 'Matched play with the Critical Ops card pack (community game sequence v1.0, 06/06/2023). Map cards and killzone layouts are on the Maps page; its Random tab picks a Critical Ops game.',
			items: [
				{ key: 'co-mission', name: 'Determine mission and map', text: ['Pick or roll a map card and a mission: A [Loot|co-loot], B [Secure|co-secure] or C [Capture|co-capture].'] },
				{ key: 'co-killzone', name: 'Set up objective markers and killzone', text: ['Objective markers as on the map card. Set up the terrain and agree the traits of each feature and its parts.'] },
				{ key: 'co-attacker', name: 'Determine attacker and defender', text: ['Roll off: the winner decides who is attacker. The defender selects a drop zone.'] },
				{ key: 'co-kill-team', name: 'Select a kill team', text: ['From your matched roster, then reveal it. Each player gains 3CP, with or without a LEADER.'] },
				{ key: 'co-tac-ops', name: 'Select Tac Ops', text: ['Secretly select three: up to one faction Tac Op, the rest from one archetype. Reveal each when it says; the archetype stays secret until then.'] },
				{ key: 'co-equipment', name: 'Select equipment', text: ['Up to 10 points, assigned and revealed.'] },
				{ key: 'co-barricades', name: 'Set up barricades', text: ['Defender first, alternate until two each: within {pent} of your drop zone, more than {circle} from other barricades, not on terrain (unless [Insignificant|terrain-insignificant]).'] },
				{ key: 'co-operatives', name: 'Set up operatives', text: ['Split them into three groups as evenly as possible; declare any set-up outside the drop zone now.', 'Defender first, alternate a group at a time, wholly within the drop zone, each with an [order|orders].'] },
				{ key: 'co-scouting', name: 'Scouting', text: ['Secretly pick Fortify, Infiltrate or Recon (cards or dice), reveal together; the attacker resolves first.', 'Fortify: the extra [barricade|terrain-barricades] can go on a [Vantage Point|terrain-vantage]. Recon: the free [Dash|action-dash] can use [FLY|rule-fly].'] },
				{ key: 'co-battle', name: 'Play the battle', text: ['Initiative in Turning Point 1: Fortify beats Infiltrate, Infiltrate beats Recon, Recon beats Fortify; the same pick: the attacker decides.'] },
				{ key: 'co-end', name: 'End the battle', text: ['After four Turning Points, even if one side has no operatives left. Most VP wins; a tie is a draw.'] }
			],
			note: 'Scoring: up to 4 VP a Turning Point and 12 in total from the mission, up to 2 VP from each Tac Op (6), 2 VP for a Battle Ready painted roster: 20 VP at most. [Balance Dataslate|bd-critops]: 16 from the mission, 24 in total.'
		},
		{
			id: 'critops-missions', title: 'Critical Ops Missions', icon: 'fa-bullseye', kind: 'actions',
			items: [
				{ key: 'co-loot', name: 'A \u00b7 Loot', ap: '1AP', text: ['Mission action: while controlling an objective marker not looted this Turning Point; it is then looted this Turning Point. Each objective marker can be looted three times per battle (four: [Balance Dataslate|bd-critops]).', 'Score 1 VP each time a friendly operative performs Loot.'] },
				{ key: 'co-secure', name: 'B \u00b7 Secure', ap: '1AP', text: ['Mission action: while controlling an objective marker; it is secured by your kill team until the enemy secures it.', 'At the end of each Turning Point, score 1 VP for each objective marker your kill team has secured.'] },
				{ key: 'co-capture', name: 'C \u00b7 Capture', ap: '', text: ['At the end of each Turning Point (before scoring), each objective marker your operatives control is captured by your kill team. It stays yours even with no friendly operative within {circle} of it, until enemy operatives control it.', 'At the end of each Turning Point, score 1 VP for each objective marker your kill team has captured.'] }
			]
		},
		{
			id: 'sentries', title: 'Sentries', icon: 'fa-user-secret', kind: 'defs',
			intro: 'Critical Operations: Sentries (White Dwarf 476, also in the Kill Team Annual 2022), for any killzone: a lone intruder sneaks past two sentries before the battle. Roll a D6 for the mission (1 to 6 below); the maps are on the Maps page (Annual 2022: Sentries Critical Operations).',
			items: [
				{ key: 'sen-setup', name: 'Set-up', text: ['Set Up Operatives step: the defender sets up two sentries on an [Engage|order-engage] order and the attacker one intruder on a [Conceal|order-conceal] order, wholly within their drop zones (no set-up elsewhere).', 'Scouting step: no scouting options; play sentry patrol rounds instead (a Sentry phase, then an Intruder phase). No VP can be scored during a sentry patrol.'] },
				{ key: 'sen-sentry-phase', name: 'Sentry phase', text: ['For each sentry in turn, both players roll off: on a tie the sentry performs a [Pass|action-pass]; otherwise the higher roller makes a [Normal Move|action-move] with it of up to D6 \u00d7 {tri}.'] },
				{ key: 'sen-intruder-phase', name: 'Intruder phase', text: ['The attacker activates the intruder as in the Firefight phase: it keeps its [Conceal|order-conceal] order and can only [Dash|action-dash], [Normal Move|action-move], [Pass|action-pass] or perform mission actions (not Tac Op ones). Then a new round begins.'] },
				{ key: 'sen-alarm', name: 'Raising the alarm', text: ['The intruder is in a sentry\'s line of sight (visible, not [obscured], not in [cover]), or visible to and within {square} of a sentry, or within {pent} of the defender\'s drop zone; or the attacker begins the assault; or as the mission says.', 'The patrol ends after that action. Set up the other operatives as normal (no set-up elsewhere) and begin the battle: roll off for initiative in Turning Point 1, where intruder and sentries can change their order when activated.'] },
				{ key: 'sen-approach', name: '1 \u00b7 Secure the Approach', text: ['Alarm also with three active objective markers.', 'Secure Approach (1AP): while controlling a non-active objective marker; it is active for the rest of the battle.', 'End of each Turning Point: 1 VP per active objective marker your operatives control (4 VP at most a Turning Point).'] },
				{ key: 'sen-capture', name: '2 \u00b7 Advance Capture', text: ['Alarm also when an intruder has performed Secure Asset three times.', 'Alpha: after drop zones are selected, the defender then the attacker each pick a different objective marker as their Alpha and move it {circle} straight towards their own killzone edge.', 'Secure Asset (1AP): while controlling an objective marker, move it up to {circle} straight towards your killzone edge (each marker once per Intruder phase and once per Turning Point). Claim Asset (1AP, not during a patrol): it is claimed by your kill team until the next Turning Point or until the enemy claims it.', 'End of each Turning Point and of the battle: 1 VP for claiming one or more markers, 1 VP for claiming more than your opponent, 1 VP for claiming their Alpha.'] },
				{ key: 'sen-data-core', name: '3 \u00b7 Spike Data-Core', text: ['Alarm also when an intruder performs Breach Defence Layer.', 'Access Terminal (1AP): while controlling an objective marker not accessed this Turning Point; it is accessed this Turning Point. Breach Defence Layer (1AP, attacker\'s operatives): while controlling an objective marker when there is no alpha terminal; it is the alpha terminal for the battle.', '1 VP each time a friendly operative performs Access Terminal, 2 VP at the alpha terminal.'] },
				{ key: 'sen-priorities', name: '4 \u00b7 Designated Priorities', text: ['Alarm also with three designated objective markers, or an intruder within 2{circle} of the defender\'s drop zone (instead of {pent}).', 'Designate Key Asset (1AP, intruder in the Intruder phase): while controlling a non-designated objective marker; it is designated for the battle. End of the first Initiative phase: the defender designates markers up to three, the others are removed.', 'End of each Turning Point and of the battle: 1 VP per objective marker your operatives control.'] },
				{ key: 'sen-supplies', name: '5 \u00b7 Secure Supplies', text: ['Sabotage Supplies (1AP, attacker\'s operatives): while controlling a non-sabotaged objective marker; it is sabotaged for the battle.', 'Secure Supplies (1AP, 2AP if sabotaged): while controlling an objective marker not secured this Turning Point; it is secured this Turning Point.', '1 VP each time a friendly operative performs Secure Supplies (4 VP at most a Turning Point).'] },
				{ key: 'sen-transmission', name: '6 \u00b7 Initiate Transmission', text: ['Alarm also when an intruder performs Amplify Transmission once or Initiate Transmission twice.', 'Initiate Transmission (1AP): while controlling an objective marker not transmitting for your kill team; it transmits for your kill team for the battle (it can transmit for both). Amplify Transmission (1AP): while controlling a non-amplified objective marker, if fewer than two are amplified; it is amplified for the battle.', 'End of each Turning Point: 1 VP per marker your operatives control that transmits for your kill team, 2 VP if amplified (4 VP at most a Turning Point).'] }
			]
		},
		{
			id: 'killzone-terrain', title: 'Killzone Terrain', icon: 'fa-industry', kind: 'defs',
			intro: 'The killzones of the map packs on the Maps page, where each map has a Terrain key. From the Turning Point Tactics pack; the CYRAC notes are that pack\'s own rules.',
			items: [
				{ key: 'kz-octarius', name: 'Octarius', text: ['Ramshackle walls and barricades: [Light|terrain-light], [traversable|terrain-traversable]; walls have doors (move through) and hatches (climb or drop through). Oil pump: [Heavy|terrain-heavy], tap [Insignificant|terrain-insignificant].', 'Scrap piles: light and can\'t be climbed over: use [Scramble Over|kz-scramble-over] or [Charge Over|kz-charge-over].'] },
				{ key: 'kz-scramble-over', name: 'Scramble Over (1AP)', text: ['Within {tri} of a scrap pile: a [Normal Move|action-move] as if it can [FLY|rule-fly] with unlimited Movement, ending within {tri} of the scrap pile, crossing no other terrain. It can pass through but not end within [engagement range].', 'Not from within engagement range, nor in an activation with a [Fall Back|action-fall-back] or [Charge|action-charge].'] },
				{ key: 'kz-charge-over', name: 'Charge Over (1AP)', text: ['Within {tri} of a scrap pile: a [Charge|action-charge] as if it can [FLY|rule-fly] with unlimited Movement, ending within {tri} of the scrap pile, crossing no other terrain.', 'Not on a [Conceal|order-conceal] order or from within engagement range, nor in an activation with a [Normal Move|action-move] or [Fall Back|action-fall-back].'] },
				{ key: 'kz-chalnath', name: 'Chalnath', text: ['Ruined buildings: [Heavy|terrain-heavy] and [Scalable|terrain-scalable], roof a [Vantage Point|terrain-vantage] (2{circle} of climbing instead of 3{circle}). Ruined walls: heavy, scalable.', 'Doors: move through as if not there (end wholly on one side). Hatches: climb or drop through.'] },
				{ key: 'kz-nachmund', name: 'Nachmund', text: ['Ferratonic furnace: [Heavy|terrain-heavy], [Scalable|terrain-scalable], roof a [Vantage Point|terrain-vantage], ladders [Insignificant|terrain-insignificant]. Thermic plasma regulator: heavy, platform a vantage point with [Light|terrain-light] railings. Crane, fuel reservoirs, smog stacks: heavy. Pipes: light, [traversable|terrain-traversable].', 'Exhaust vents: light, traversable, smoke {circle} around them to any height: not visible if a cover line crosses into and out of it; inside it an operative is visible and in [cover]. Close Vent (1AP, within {tri}, not within [engagement range]) ends the smoke.'] },
				{ key: 'kz-moroch', name: 'Moroch', text: ['Fronteris landing pad: [Heavy|terrain-heavy], top a [Vantage Point|terrain-vantage], step handrails [Insignificant|terrain-insignificant]; it is Low: climbing onto or dropping from it counts as {circle}, so a drop from it costs nothing.', 'Auspex shrine, Fronteris stockades: heavy. STC hab-bunker: heavy, roof a vantage point, doors to move through. Vox-antenna: heavy, platform a vantage point, console and ladder handrails insignificant.'] },
				{ key: 'kz-gallowdark', name: 'Gallowdark', itdOnly: true, text: ['[Walls|terrain-wall] and [Hatchways|terrain-hatchway] with [Operate Hatch|action-operate-hatch]: see Into the Dark. The Turning Point Tactics Close Quarters maps name each wall piece (A1 to A4 long walls, B1 to B3 short walls).'] },
				{ key: 'kz-cyrac', name: 'CYRAC layouts', text: ['Written for the 2024 rules. Hatches: climb straight up from under them, drop when on top. Doors, doorways and stockade gates: accessible.', 'WTC terrain: windows give visibility but can\'t be crossed; gaps at the sides and bottom of walls block visibility. Nachmund: gaps under pipes, fuel reservoirs and smog stacks block visibility; vent smoke 2" from the vent\'s edge, Close Vent within 1".', 'Moroch: steps cost 1" to climb and no move can end on them. Optional Exposed rule: operatives on the vox-antenna\'s platform are valid targets whatever their order.'] }
			]
		},
		{
			id: 'killzone-register', title: 'Killzone Register', icon: 'fa-cubes', kind: 'table',
			intro: 'More terrain traits for building your own killzones (White Dwarf 478, Creating a Killzone), alongside [Heavy|terrain-heavy], [Light|terrain-light], [Insignificant|terrain-insignificant], [Traversable|terrain-traversable] and [Vantage Point|terrain-vantage]. Give them to whole features or only to parts, and agree all traits before the battle. A part is controlled by your operatives while within {tri} of it and their total APL within {tri} of it is greater than the enemy\'s.',
			items: [
				{ key: 'kr-volatile', name: 'Volatile', text: ['Shooting attacks against operatives within a set distance of it gain [Lethal 5+|rule-lethal] (or Lethal x improves by 1). E.g. {tri} for a fuel barrel, {square} for promethium machinery.'] },
				{ key: 'kr-punishing', name: 'Punishing Vantage Point', text: ['A [Vantage Point|terrain-vantage]. Shooting from it at a target not in [cover]: retain one attack dice as a normal hit without rolling. Shot at while on it, in cover and at least 2{circle} higher than the shooter: retain one more cover save. For high points, e.g. over 2{circle}.'] },
				{ key: 'kr-inaccessible', name: 'Inaccessible', text: ['Operatives can\'t be set up on it, nor move over or through it unless they can [FLY|rule-fly]. Wrecks, chasms, lava flows.'] },
				{ key: 'kr-dense', name: 'Dense', text: ['If a cover line to the target crosses more than one Dense feature, the target is [obscured]. Woods.'] },
				{ key: 'kr-inspiring', name: 'Inspiring', text: ['An operative within {tri} of it ignores each lost wound on a 5+. Statues, banners, relics.'] },
				{ key: 'kr-fortified', name: 'Fortified', text: ['A friendly operative in [cover] from it can re-roll one defence dice. Defence lines, bunkers.'] },
				{ key: 'kr-protection', name: 'Protection', text: ['A friendly operative protected by it (on it, or within a set distance, e.g. {square}) has a 4+ [invulnerable save|rule-invuln] against shooting. Altars, shield generators.'] },
				{ key: 'kr-smoke-haze', name: 'Smoke Haze', text: ['Smoke {circle} around it horizontally, unlimited height: an operative is [obscured] if every cover line to it crosses smoke. Chimneys, vents, burning wrecks.'] },
				{ key: 'kr-noxious', name: 'Noxious', text: ['An operative within {square} of it is [injured] (it only loses {circle} of Movement if activated within {square} of it). Toxic or Nurgle-tainted terrain.'] },
				{ key: 'kr-scalable', name: 'Scalable', text: ['When climbing it, a last increment of less than {circle} is ignored instead of rounded up ([core rule|terrain-scalable]). Terrain over 2{circle} tall, ladders.'] },
				{ key: 'kr-inventory', name: 'Inventory', text: ['Search (1AP), while controlling it: roll D3+1 and equip the operative with faction equipment it can take of up to that many points (not one it has, nor a once-only item already used). Once per feature per Turning Point.'] },
				{ key: 'kr-dangerous', name: 'Dangerous', text: ['The first time in an activation an operative is activated or moves within {tri} of it, roll a D6: 1-2 nothing, 3-4 1 mortal wound, 5-6 3 mortal wounds. Plasma coils, toxic pools (then: base touching).'] },
				{ key: 'kr-gun-emplacement', name: 'Gun Emplacement', text: ['A friendly operative in it that hasn\'t moved and won\'t move this activation can re-roll one attack dice when shooting, [Overwatch|action-overwatch] included.'] },
				{ key: 'kr-defendable', name: 'Defendable', text: ['In combat, a defender on an [Engage|order-engage] order counts as the attacker, if the active operative [charged|action-charge] this activation and can draw no cover line to it without crossing this feature. Barricades.'] },
				{ key: 'kr-ingress', name: 'Ingress / Door', text: ['Move through it as if it weren\'t there, even if too big to fit; end wholly on one side. Doors, windows.'] },
				{ key: 'kr-strategic', name: 'Strategic', text: ['In the Generate Command Points step, gain 1 extra CP if your operatives control it.'] },
				{ key: 'kr-wall-of-martyrs', name: 'Example: Wall of Martyrs', text: ['Trench lines: floor [Insignificant|terrain-insignificant], the rest Fortified, [Heavy|terrain-heavy], [Traversable|terrain-traversable]; the gun emplacement trench is also a Gun Emplacement (in the trench, within {tri} of the embrasure). Bunker: roof a [Vantage Point|terrain-vantage] with Fortified, heavy, traversable ramparts. Supply dump: [Light|terrain-light], Inventory, traversable.'] },
				{ key: 'kr-reactor-compound', name: 'Example: Reactor Compound', text: ['Industrial chimney: heavy, Smoke Haze. Thermic plasma conduit: light, traversable, exposed coils Dangerous. Industrial structure: upper levels Vantage Points, light and traversable ramparts, Scalable ladders (no cover), heavy and Scalable machine. Haemotrope reactor: heavy, Volatile within {circle}.'] }
			]
		},
		{
			id: 'jungle', title: 'Jungle Warfare', icon: 'fa-leaf', kind: 'defs', draw: 'Jungle card',
			intro: 'Six Jungle cards for games on death worlds (White Dwarf 495). Before the game, roll off: the winner draws a card (or rolls a D6); it affects both players for the whole game.',
			items: [
				{ key: 'jg-brainleaf', name: '1 \u00b7 Catachan Brainleaf', text: ['An operative that ends its activation without a [Charge|action-charge], [Fall Back|action-fall-back] or [Normal Move|action-move] gains a Brainleaf token. Next Turning Point it can\'t be activated until all friendly operatives without one have been; remove the token when it is activated.'] },
				{ key: 'jg-devil', name: '2 \u00b7 Catachan Devil', text: ['At the start of each Firefight phase, the player with initiative rolls a D6: the Devil attacks at the start of that activation (2: the second of the Turning Point), or the last one if that comes first. The attacked operative rolls a D6: 1-2 nothing, 3-5 D3+2 mortal wounds, 6 D6+2 mortal wounds.'] },
				{ key: 'jg-spiker', name: '3 \u00b7 Spiker', text: ['An operative gains a Spiker token after it makes a shooting attack. Shooting at an enemy with a Spiker token gives the ranged weapons [MW1|rule-mwx]; remove the target\'s token after the attack.'] },
				{ key: 'jg-traps', name: '4 \u00b7 Hidden Traps', text: ['An operative that makes a [Normal Move|action-move] and a [Dash|action-dash] in one activation rolls a D6 after the second move: on a 3+ it suffers 1 mortal wound.'] },
				{ key: 'jg-creepers', name: '5 \u00b7 Hanging Creepers', text: ['An operative that ends its activation within {circle} of an objective marker rolls a D6: on a 3+, its APL counts as 1 less for controlling that marker until its next activation (not a modifier).'] },
				{ key: 'jg-ptera', name: '6 \u00b7 Ptera-squirrel', text: ['While an operative is within {square} of an objective marker, worsen the BS and WS of its weapons by 1 (not cumulative with being [injured]).'] },
				{ key: 'jg-variants', name: 'Other ways to play', nodraw: true, text: ['Each player draws a card and both apply; or each keeps theirs hidden and plays it when they choose (it then affects both).', 'In a campaign, one menace per week or round; in a narrative game only one side may suffer them; or draw a card when an objective marker is claimed, on a 5+.'] }
			]
		},
		{
			id: 'spec-ops', title: 'Spec Ops Campaign', icon: 'fa-medal', kind: 'steps',
			intro: 'Campaign checklist from the Spec Ops Quick Reference Sheet (Spec Ops: Core Book p.110). Casualty and recovery tests, battle honours and scars are on the Dashboard (After the Battle).',
			items: [
				{ key: 'so-before', name: 'Before a match', text: ['You may remove an operative or a strategic asset from your dataslate.', 'Buy requisitions that can be bought before a game.', 'First game, or a Spec Op completed last game: select a new Spec Op and add it to your dataslate.'] },
				{ key: 'so-play', name: 'Play the match', text: ['Narrative play mission sequence (Core Book p.116). If you completed the previous operation of your Spec Op last battle, play its next one.', 'A kill team with a LEADER adds 2CP. Compare the Battle Honours of deployed operatives plus strategic assets: for every two the lower total is behind, that player picks +1CP or two more equipment points.', 'Track XP: an operative gains 1XP each time it incapacitates an enemy, completes a mission action (not Operate Hatch) or scores VP for controlling an objective marker, or completes a Tac Op condition.'] },
				{ key: 'so-update', name: 'Update dataslates (step 16)', text: ['Casualty tests for incapacitated operatives (p.102); a failed one gives a Battle Scar.', 'Tally XP: a new rank gains a Battle Honour (p.99); an incapacitated operative earns at most 3XP from the battle.', 'Recovery tests to remove Battle Scars (p.103).', 'Complete Spec Op operations, gain 1 Requisition point (5 at most) and buy requisitions usable now or after a game.'] },
				{ key: 'so-after', name: 'After a match', text: ['Buy requisitions that can be bought after a game.', 'You may abandon an unfinished Spec Op.'] }
			]
		},
		{
			id: 'allied-games', title: 'Allied Games (4 players)', icon: 'fa-users', kind: 'defs',
			intro: 'Two allied teams of two players, with the Kill Team Annual 2022 multiplayer rules (p.9). Community rules v1.0, 23/12/2022.',
			items: [
				{ key: 'ag-teams', name: 'Teams', text: ['Two players a side (by faction, by experience or at random): players 1A and 1B, 2A and 2B.'] },
				{ key: 'ag-mission', name: 'Mission and killzone', text: ['Roll a D3 on Table 2 (Annual 2022 p.8) for the mission; set up the killzone as on Annual p.9.'] },
				{ key: 'ag-order', name: 'Player order', text: ['Everyone rolls a D6: the team with the higher total has the initiative (re-roll ties); the higher die on each team is its team leader (re-roll ties).', 'Order: leader of the team with initiative, other team\'s leader, then the other player of each team in the same order. E.g. 1A 5, 1B 6, 2A 3, 2B 2: 1B, 2A, 1A, 2B.'] },
				{ key: 'ag-drop-zones', name: 'Drop zones', text: ['In player order: the first player picks a drop zone and sets up; the second picks one not adjacent to it; the third one adjacent to the first player\'s; the fourth takes the last.'] },
				{ key: 'ag-scoring', name: 'Victory points', text: ['Each team shares one VP pool. No Tac Ops: each player can score up to 18 VP from the mission objective (instead of 12).'] },
				{ key: 'ag-turns', name: 'Scouting and turns', text: ['No Scouting step; Turning Point 1 uses the player order.', 'Activate in player order. In later Turning Points both players of each team roll a D6, the higher team total has the initiative, and the other player of each team becomes its leader.'] },
				{ key: 'ag-ploys', name: 'Ploys and CP', text: ['Allied operatives can never be targets of your Strategic or Tactical Ploys. Each player has their own CP pool and spends only their own CP.'] }
			]
		},
		{
			id: 'house-rules', title: 'House Rules', icon: 'fa-home', kind: 'defs',
			intro: 'Optional house rules from the KT21 House Rules sheet (v1.0, 31/05/2023), not official rules: agree them before playing.',
			items: [
				{ key: 'hr-tac-ops', name: 'Tac Ops', text: ['Select your six Tac Ops from every archetype your fire teams have (not just one), plus faction Tac Ops.'] },
				{ key: 'hr-dataslate', name: 'Dataslate', text: ['Up to 24 operatives on a dataslate (instead of 20).'] },
				{ key: 'hr-scoring', name: 'Scoring', text: ['No 2 VP for a Battle Ready painted roster, so 18 VP at most.'] }
			]
		}
	].filter(Boolean);

	// The corrections build.py made to the archived team data (data/errata.json), grouped by team
	function errataSection() {
		var list = window.KT21ERRATA;
		if (!list || !list.length) {
			return null;
		}
		var teams = {};
		var order = [];
		list.forEach(function (c) {
			c.teams.forEach(function (t) {
				if (!teams[t.key]) {
					teams[t.key] = { name: t.name, lines: [] };
					order.push(t.key);
				}
				// drop a "Team name: " start that only repeats the heading (Kommandos for Kommandoz...)
				var s = c.summary;
				var m = s.match(/^([^:]{2,60}): /);
				var letters = function (x) { return x.toLowerCase().replace(/[^a-z]/g, ''); };
				if (m && letters(m[1]).indexOf(letters(t.name).slice(0, 5)) === 0) {
					s = s.charAt(m[0].length).toUpperCase() + s.slice(m[0].length + 1);
				}
				teams[t.key].lines.push(s + (c.source === 'typo' ? '' : ' (' + c.source + ')'));
			});
		});
		order.sort(function (a, b) { return teams[a].name < teams[b].name ? -1 : 1; });
		return {
			id: 'team-errata', title: 'Team Errata', icon: 'fa-clipboard-check', kind: 'defs',
			intro: 'The kill team data comes from the archived KTDash, which already had most errata and Balance Dataslate changes. Checked against the Kill Team 2021 errata and FAQ documents, these ' + list.length + ' corrections were missing and are made in this app:',
			items: order.map(function (key) {
				var p = key.split('/');
				return { key: 'errata-' + key.replace('/', '-').toLowerCase(), name: teams[key].name, text: teams[key].lines,
					href: 'killteam.html?fa=' + encodeURIComponent(p[0]) + '&kt=' + encodeURIComponent(p[1]) };
			})
		};
	}

	var ITD_KEY = 'ktdash21.rules.itd';
	var byKey = {};
	var sectionOf = {};
	SECTIONS.forEach(function (s) {
		s.items.forEach(function (it) {
			byKey[it.key] = it;
			sectionOf[it.key] = s;
		});
	});
	// links that name a section rather than one rule
	var SECTION_LINKS = { orders: 'orders', actions: 'actions' };

	function esc(s) {
		return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
	}

	function symbol(name) {
		var s = SYMBOLS[name];
		return '<span class="rsym rsym-' + name + '" title="' + esc(s.label + ' (' + s.name + ')') + '" tabindex="0" role="img" aria-label="' + esc(s.label) + '">' +
			'<svg class="ktsym" viewBox="0 0 24 24">' + s.svg + '</svg></span>';
	}

	function plain(s) {
		return String(s).replace(/\{(tri|circle|square|pent)\}/g, function (m, n) { return SYMBOLS[n].label; })
			.replace(/\*\*/g, '').replace(/\[([^\]|]+)\|[^\]]+\]/g, '$1').replace(/\[([^\]]+)\]/g, '$1');
	}

	function markup(s) {
		var out = esc(s);
		out = out.replace(/\{(tri|circle|square|pent)\}/g, function (m, n) { return symbol(n); });
		out = out.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
		out = out.replace(/\[([^\]|]+)(?:\|([^\]]+))?\]/g, function (m, text, key) {
			key = key || text.toLowerCase().replace(/\s+/g, '-');
			if (!byKey[key] && !SECTION_LINKS[key]) {
				if (window.console) {
					console.warn('rules.js: no rule for the link', key);
				}
				return text;
			}
			return '<a href="#' + esc(key) + '" class="rterm" data-term="' + esc(key) + '">' + text + '</a>';
		});
		return out;
	}

	function lines(texts) {
		return (texts || []).map(function (t) { return '<li>' + markup(t) + '</li>'; }).join('');
	}

	function itdLines(it) {
		if (!it.itd) {
			return '';
		}
		return '<div class="ritd-note"><span class="rbadge-itd" title="Into the Dark">ITD</span>' +
			it.itd.map(markup).join(' ') + '</div>';
	}

	function searchText(it) {
		return [plain(it.name)].concat((it.text || []).map(plain)).concat((it.itd || []).map(plain)).join(' ').toLowerCase();
	}

	function itemAttrs(it, cls) {
		return ' id="' + esc(it.key) + '" class="ritem ' + cls + (it.itdOnly ? ' ritd-only' : '') + (it.nodraw ? ' rnodraw' : '') +
			'" data-search="' + esc(searchText(it)) + '"';
	}

	function badge(it) {
		return it.itdOnly ? ' <span class="rbadge-itd" title="Into the Dark">ITD</span>' : '';
	}

	var ORDER_ICONS = {
		conceal: '<svg viewBox="0 0 40 34" class="rorder-icon"><polygon points="2 2 38 2 20 32" /><circle cx="20" cy="13" r="6" /><rect x="16" y="17" width="8" height="5" /></svg>',
		engage: '<svg viewBox="0 0 40 34" class="rorder-icon"><polygon points="2 2 38 2 20 32" /><circle cx="20" cy="13" r="6.5" fill="none" stroke-width="2.4" /><path d="M20 3.5v5M20 17.5v5M10.5 13h5M24.5 13h5" stroke-width="2.4" /></svg>'
	};

	function renderSection(s) {
		var body = '';
		if (s.intro) {
			body += '<p class="rintro">' + markup(s.intro) + '</p>';
		}
		if (s.draw) {
			body += '<div class="rdraw noprint">' +
				'<button type="button" class="btn btn-sm rdraw-btn" data-n="1"><i class="fas fa-dice fa-fw"></i> Draw a ' + esc(s.draw) + '</button> ' +
				'<button type="button" class="btn btn-secondary btn-sm rdraw-btn" data-n="2">Draw two</button> ' +
				'<span class="rdraw-result" role="status"></span></div>';
		}
		if (s.kind === 'steps') {
			body += '<ol class="rsteps">' + s.items.map(function (it) {
				return '<li' + itemAttrs(it, 'rstep') + '><span class="rname">' + markup(it.name) + '</span>' +
					(it.text ? '<ul class="rtext">' + lines(it.text) + '</ul>' : '') +
					(it.itd ? itdLines(it) : '') + '</li>';
			}).join('') + '</ol>';
		} else if (s.kind === 'phases') {
			body += '<div class="rphases">' + s.items.map(function (it) {
				return '<div' + itemAttrs(it, 'rphase') + '><div class="rphase-name">' + markup(it.name) + '</div><ul class="rtext">' + lines(it.text) + '</ul></div>';
			}).join('<div class="rphase-arrow" aria-hidden="true"><i class="fas fa-chevron-right"></i></div>') + '</div>';
		} else if (s.kind === 'distances') {
			body += '<div class="rdistances">' + s.items.map(function (it) {
				return '<div' + itemAttrs(it, 'rdist') + '><span class="rname">' + markup(it.name) + '</span> <span class="rdist-value">' + lines(it.text).replace(/<\/?li>/g, '') + '</span></div>';
			}).join('') + '</div>';
		} else if (s.kind === 'orders') {
			body += '<div class="rorders">' + s.items.map(function (it) {
				return '<div' + itemAttrs(it, 'rorder') + '>' + (ORDER_ICONS[it.icon] || '') +
					'<div><div class="rname">' + markup(it.name) + '</div><ul class="rtext">' + lines(it.text) + '</ul></div></div>';
			}).join('') + '</div>';
		} else if (s.kind === 'actions') {
			body += '<div class="ractions">' + s.items.map(function (it) {
				return '<div' + itemAttrs(it, 'raction') + '><div class="raction-head"><span class="rname">' + markup(it.name) + badge(it) + '</span>' +
					'<span class="rap">' + esc(it.ap || '') + '</span></div><ul class="rtext">' + lines(it.text) + '</ul></div>';
			}).join('') + '</div>';
		} else if (s.kind === 'table') {
			body += '<div class="rtable">' + s.items.map(function (it) {
				return '<div' + itemAttrs(it, 'rrow') + '><div class="rname">' + markup(it.name) + badge(it) + '</div><div class="rdesc">' +
					(it.text || []).map(markup).join(' ') + itdLines(it) + '</div></div>';
			}).join('') + '</div>';
		} else if (s.kind === 'flow') {
			body += s.items.map(function (it) {
				return '<div' + itemAttrs(it, 'rflow-item') + '><div class="rflow" data-flow="' + esc(it.flow) + '"></div></div>';
			}).join('');
		} else {
			body += '<div class="rdefs">' + s.items.map(function (it) {
				var name = it.href ? '<a class="rteam-link" href="' + esc(it.href) + '">' + markup(it.name) + '</a>' : markup(it.name);
				return '<div' + itemAttrs(it, 'rdef') + '><div class="rname">' + name + badge(it) + '</div><ul class="rtext">' + lines(it.text) + '</ul></div>';
			}).join('') + '</div>';
		}
		if (s.note) {
			body += '<div class="rnote">' + markup(s.note) + '</div>';
		}
		return '<details class="rsection' + (s.itdOnly ? ' ritd-only' : '') + '" id="' + esc(s.id) + '" open>' +
			'<summary class="rsection-head"><i class="fas ' + esc(s.icon) + ' fa-fw"></i> ' + esc(s.title) + badge(s) +
			'<span class="rcount"></span></summary><div class="rsection-body">' + body + '</div></details>';
	}

	// ------------------------------------------------------------------
	// Question flows (the line of sight check)
	// ------------------------------------------------------------------
	var FLOWS = {
		los: {
			start: 'visible',
			nodes: {
				visible: { short: 'Visible?', q: 'Can the shooter\'s head see any part of the target?', answers: [['Yes', 'order'], ['No', 'r-not-visible']] },
				order: { short: 'Order', q: 'What [order|orders] does the target have?', answers: [['Engage', 'cone', 'engage'], ['Conceal', 'cone', 'conceal']] },
				cone: { short: 'Heavy terrain in the fire cone?', q: 'Draw a fire cone from any part of the shooter\'s base to every part of the target\'s base. Does [heavy terrain|terrain-heavy] cross it?', answers: [['No', 'clear'], ['Yes', 'far']] },
				far: { short: 'Target more than {circle} from it?', q: 'Is the target more than {circle} from a point where the fire cone crosses that terrain?', help: 'Measure from the bases to the terrain\'s centre line.', answers: [['No', 'clear'], ['Yes', 'near']] },
				near: { short: 'Shooter within {tri} of it?', q: 'Is the shooter within {tri} of that point?', help: 'Terrain within {tri} of the shooter doesn\'t obscure.', answers: [['Yes', 'clear'], ['No', 'r-obscured']] },
				clear: { auto: function (order) { return order === 'engage' ? 'r-target' : 'apart'; } },
				apart: { short: 'More than {circle} apart?', q: 'Not [obscured]. Are the shooter and the target more than {circle} apart?', answers: [['No', 'r-target'], ['Yes', 'incover']] },
				incover: { short: 'Target within {tri} of cover?', q: 'Is the target within {tri} of terrain or another operative that a cover line crosses?', answers: [['Yes', 'r-cover'], ['No', 'r-target']] },
				'r-not-visible': { result: 'no', title: 'Not visible', text: 'It can\'t be selected as a target.' },
				'r-obscured': { result: 'no', title: 'Obscured', text: 'It can\'t be selected as a target.' },
				'r-cover': { result: 'no', title: 'In cover on a Conceal order', text: 'It can\'t be selected as a target.' },
				'r-target': { result: 'yes', title: 'Valid target', text: function (order) {
					return 'It can be shot.' + (order === 'engage' ? ' If it is in [cover], one defence dice is retained as a normal save without rolling.' : '');
				} }
			}
		}
	};

	function flowState(el) {
		if (!el._flow) {
			el._flow = { node: FLOWS[el.getAttribute('data-flow')].start, order: '', path: [] };
		}
		return el._flow;
	}

	function renderFlow(el) {
		var f = FLOWS[el.getAttribute('data-flow')];
		var st = flowState(el);
		while (f.nodes[st.node].auto) {
			st.node = f.nodes[st.node].auto(st.order);
		}
		var n = f.nodes[st.node];
		var html = '';
		if (st.path.length) {
			html += '<ol class="rflow-path">' + st.path.map(function (p) {
				return '<li>' + markup(f.nodes[p.node].short) + ' <span class="rflow-a">' + esc(p.answer) + '</span></li>';
			}).join('') + '</ol>';
		}
		if (n.result) {
			html += '<div class="rflow-result rflow-' + n.result + '" role="status"><i class="fas ' + (n.result === 'yes' ? 'fa-crosshairs' : 'fa-ban') + ' fa-fw"></i> <strong>' +
				esc(n.title) + '.</strong> ' + markup(typeof n.text === 'function' ? n.text(st.order) : n.text) + '</div>';
		} else {
			html += '<div class="rflow-q">' + markup(n.q) + '</div>' + (n.help ? '<div class="rflow-help">' + markup(n.help) + '</div>' : '') +
				'<div class="rflow-answers">' + n.answers.map(function (a, i) {
					return '<button type="button" class="btn btn-sm rflow-answer" data-i="' + i + '">' + esc(a[0]) + '</button>';
				}).join('') + '</div>';
		}
		if (st.path.length) {
			html += '<div class="rflow-tools"><button type="button" class="btn btn-secondary btn-sm rflow-back"><i class="fas fa-undo fa-fw"></i> Back</button> ' +
				'<button type="button" class="btn btn-secondary btn-sm rflow-restart"><i class="fas fa-redo fa-fw"></i> Start again</button></div>';
		}
		el.innerHTML = html;
	}

	// "Draw a card" buttons: pick one or two of the section's cards at random and mark them
	function drawClick(e) {
		var btn = e.target.closest('.rdraw-btn');
		if (!btn) {
			return false;
		}
		var sec = btn.closest('.rsection');
		var cards = Array.prototype.slice.call(sec.querySelectorAll('.ritem:not(.rnodraw)'));
		var n = Math.min(+btn.getAttribute('data-n') || 1, cards.length);
		var picked = [];
		while (picked.length < n) {
			var c = cards[Math.floor(Math.random() * cards.length)];
			if (picked.indexOf(c) < 0) {
				picked.push(c);
			}
		}
		cards.forEach(function (c) { c.classList.toggle('rdrawn', picked.indexOf(c) >= 0); });
		sec.querySelector('.rdraw-result').textContent = picked.map(function (c) {
			return c.querySelector('.rname').textContent.trim();
		}).join(' + ');
		return true;
	}

	function flowClick(e) {
		var btn = e.target.closest('.rflow-answer, .rflow-back, .rflow-restart');
		if (!btn) {
			return false;
		}
		var el = btn.closest('.rflow');
		var f = FLOWS[el.getAttribute('data-flow')];
		var st = flowState(el);
		if (btn.classList.contains('rflow-answer')) {
			var a = f.nodes[st.node].answers[+btn.getAttribute('data-i')];
			st.path.push({ node: st.node, answer: a[0], order: st.order });
			if (a[2]) {
				st.order = a[2];
			}
			st.node = a[1];
		} else if (btn.classList.contains('rflow-back')) {
			var last = st.path.pop();
			st.node = last.node;
			st.order = last.order;
		} else {
			el._flow = null;
		}
		renderFlow(el);
		var first = el.querySelector('.rflow-answer, .rflow-restart');
		if (first) {
			first.focus();
		}
		return true;
	}

	// ------------------------------------------------------------------
	// Explanations: a rule term shows the rule it names, in place
	// ------------------------------------------------------------------
	var pop = null;

	function closePop() {
		if (pop) {
			pop.parentNode.removeChild(pop);
			pop = null;
		}
	}

	function ruleHtml(key) {
		if (SECTION_LINKS[key]) {
			var sec = SECTIONS.filter(function (s) { return s.id === SECTION_LINKS[key]; })[0];
			return '<div class="rpop-title">' + esc(sec.title) + '</div><ul class="rtext">' +
				sec.items.filter(function (it) { return itdOn() || !it.itdOnly; }).map(function (it) {
					return '<li><a href="#' + esc(it.key) + '" class="rterm" data-term="' + esc(it.key) + '">' + plain(it.name) + '</a>' +
						(it.ap ? ' <span class="rap-small">' + esc(it.ap) + '</span>' : '') + '</li>';
				}).join('') + '</ul>';
		}
		var it = byKey[key];
		var sec2 = sectionOf[key];
		return '<div class="rpop-title">' + markup(it.name) + (it.ap ? ' <span class="rap-small">' + esc(it.ap) + '</span>' : '') + badge(it) + '</div>' +
			'<ul class="rtext">' + lines(it.text) + '</ul>' + (it.itd && itdOn() ? itdLines(it) : '') +
			'<div class="rpop-foot"><span class="greytext">' + esc(sec2.title) + '</span></div>';
	}

	function openPop(anchor, key) {
		closePop();
		pop = document.createElement('div');
		pop.className = 'rpop';
		pop.setAttribute('role', 'dialog');
		pop.innerHTML = '<button type="button" class="rpop-close" aria-label="Close">&times;</button>' + ruleHtml(key) +
			'<div class="rpop-actions"><a href="#' + esc(SECTION_LINKS[key] || key) + '" class="rpop-goto"><i class="fas fa-arrow-right fa-fw"></i> Show in the rules</a></div>';
		document.body.appendChild(pop);
		var r = anchor.getBoundingClientRect();
		var w = pop.offsetWidth;
		var left = Math.min(Math.max(8, r.left + window.scrollX - 20), window.scrollX + document.documentElement.clientWidth - w - 8);
		var top = r.bottom + window.scrollY + 6;
		if (r.bottom + pop.offsetHeight + 12 > window.innerHeight && r.top > pop.offsetHeight + 12) {
			top = r.top + window.scrollY - pop.offsetHeight - 6;
		}
		pop.style.left = left + 'px';
		pop.style.top = top + 'px';
		pop.querySelector('.rpop-close').focus();
	}

	function reveal(key) {
		var el = document.getElementById(key);
		if (!el) {
			return;
		}
		if (el.classList.contains('ritd-only') && !itdOn()) {
			setItd(true);
		}
		var d = el.closest('details');
		if (d) {
			d.open = true;
		}
		el.scrollIntoView({ behavior: 'smooth', block: 'center' });
		el.classList.remove('rflash');
		void el.offsetWidth;
		el.classList.add('rflash');
	}

	// ------------------------------------------------------------------
	// Into the Dark, search, open and close all
	// ------------------------------------------------------------------
	function itdOn() {
		return document.body.classList.contains('rules-itd');
	}

	function setItd(on) {
		document.body.classList.toggle('rules-itd', !!on);
		var box = document.getElementById('rulesItd');
		if (box) {
			box.checked = !!on;
		}
		try {
			localStorage.setItem(ITD_KEY, on ? '1' : '0');
		} catch (e) { /* private mode */ }
		filter();
	}

	function filter() {
		var input = document.getElementById('rulesSearch');
		var q = input ? input.value.trim().toLowerCase() : '';
		var words = q.split(/\s+/).filter(Boolean);
		var total = 0;
		Array.prototype.forEach.call(document.querySelectorAll('.rsection'), function (sec) {
			var shown = 0;
			Array.prototype.forEach.call(sec.querySelectorAll('.ritem'), function (it) {
				var ok = (itdOn() || !it.classList.contains('ritd-only')) &&
					words.every(function (w) { return it.getAttribute('data-search').indexOf(w) >= 0; });
				it.classList.toggle('rhidden', !ok);
				it.classList.toggle('rmatch', ok && words.length > 0);
				if (ok) {
					shown++;
				}
			});
			var hideSec = (sec.classList.contains('ritd-only') && !itdOn()) || (words.length > 0 && shown === 0);
			sec.classList.toggle('rhidden', hideSec);
			sec.querySelector('.rcount').textContent = words.length ? ' (' + shown + ')' : '';
			if (words.length && shown) {
				sec.open = true;
			}
			if (!hideSec) {
				total += shown;
			}
		});
		var count = document.getElementById('rulesCount');
		if (count) {
			count.textContent = words.length ? (total ? total + ' rule' + (total === 1 ? '' : 's') + ' found' : 'Nothing found') : '';
		}
	}

	function init() {
		var root = document.getElementById('rulesContent');
		if (!root) {
			return;
		}
		root.innerHTML = SECTIONS.map(renderSection).join('');
		Array.prototype.forEach.call(root.querySelectorAll('.rflow'), renderFlow);
		var toc = document.getElementById('rulesToc');
		if (toc) {
			toc.innerHTML = SECTIONS.map(function (s) {
				return '<a href="#' + esc(s.id) + '" class="rtoc-link' + (s.itdOnly ? ' ritd-only' : '') + '"><i class="fas ' + esc(s.icon) + ' fa-fw"></i> ' + esc(s.title) + '</a>';
			}).join('');
		}
		var saved = null;
		try {
			saved = localStorage.getItem(ITD_KEY);
		} catch (e) { /* private mode */ }
		setItd(saved !== '0');

		document.getElementById('rulesItd').addEventListener('change', function () { setItd(this.checked); });
		document.getElementById('rulesSearch').addEventListener('input', filter);
		document.getElementById('rulesOpenAll').addEventListener('click', function () {
			Array.prototype.forEach.call(document.querySelectorAll('.rsection'), function (d) { d.open = true; });
		});
		document.getElementById('rulesCloseAll').addEventListener('click', function () {
			Array.prototype.forEach.call(document.querySelectorAll('.rsection'), function (d) { d.open = false; });
		});

		document.addEventListener('click', function (e) {
			if (flowClick(e) || drawClick(e)) {
				closePop();
				return;
			}
			var term = e.target.closest('.rterm');
			if (term) {
				e.preventDefault();
				openPop(term, term.getAttribute('data-term'));
				return;
			}
			var go = e.target.closest('.rpop-goto, .rtoc-link');
			if (go) {
				e.preventDefault();
				var key = go.getAttribute('href').slice(1);
				closePop();
				history.replaceState(null, '', '#' + key);
				reveal(key);
				return;
			}
			if (e.target.closest('.rpop-close') || (pop && !e.target.closest('.rpop'))) {
				closePop();
			}
		});
		document.addEventListener('keydown', function (e) {
			if (e.key === 'Escape') {
				closePop();
			}
			if (e.key === 'Enter' && e.target.classList && e.target.classList.contains('rterm')) {
				e.preventDefault();
				openPop(e.target, e.target.getAttribute('data-term'));
			}
		});
		window.addEventListener('resize', closePop);
		if (location.hash.length > 1) {
			reveal(decodeURIComponent(location.hash.slice(1)));
		}
	}

	if (document.readyState === 'loading') {
		document.addEventListener('DOMContentLoaded', init);
	} else {
		init();
	}
})();
