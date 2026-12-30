/*
 * KTDash Offline: the Rules page. Its content comes from "The Kill Team '21 Reference" (v1.1) and
 * its "Into the Dark add-on" (v1.2), the two reference sheets in the Kill Team 2021 folder, with
 * the Core Rules update 2.1 and the Q2 2024 Balance Dataslate (Errata and FAQs folder), the
 * community sheets for Critical Ops, Spec Ops, Allied Games and house rules, the terrain keys of
 * the Turning Point Tactics and CYRAC map packs, "L.O.S. rules for humans" (BoldlyRolling), and
 * White Dwarf 476 (Sentries), 478 (Killzone Register) and 495 (Jungle Warfare). Where the sheet was
 * wrong, the line of sight check and the rules it leans on follow the Core Rules and update 2.1.
 * The page was held against the publisher's books line by line (WP-77): its conditions come from there, not
 * from the sheets (Allied Games and House Rules are the players' own), and tests/kt21-rules-by-the-book.test.ts keeps them.
 *
 * Text markup: {tri} {circle} {square} {pent} are the range symbols, **bold** is bold, and
 * [text|key] (or [key] when the text is the key) links to the rule with that key: clicking it
 * shows that rule in place. A key that is a page (maps.html, or maps.html#random for a part of
 * it) links to that page instead.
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
			// A shorter telling of the sections below it: they have the exceptions
			id: 'first-game', title: 'Your First Game', icon: 'fa-flag-checkered', kind: 'defs',
			note: 'For a first game you can leave out Tac Ops, equipment and scouting. All of it, in order: [Matched Play Sequence|sequence].',
			items: [
				{ key: 'first-goal', name: 'The goal', text: ['Have the most **victory points** after four [Turning Points|turning-points].', 'You score by doing what the mission asks, mostly holding [objective markers|objective-control], and your Tac Ops.'] },
				{ key: 'first-turn', name: 'A Turning Point', text: ['**1.** Ready all operatives and roll for [initiative|phase-initiative]. In the first Turning Point don\'t roll: the Attacker decides who goes first.', '**2.** Both gain 1 CP, then use [Strategic Ploys|phase-strategy].', '**3.** Take turns [activating|phase-firefight] one operative until all have gone.'] },
				{ key: 'first-activation', name: 'Your operative\'s turn', text: ['Choose its order (in the first Turning Point it keeps the one it was set up with), then spend its APL on different [actions].', '[Move|action-move] (1AP): up to its Move.', '[Dash|action-dash] (1AP): up to {square}.', '[Charge|action-charge] (1AP): Move +{circle} into an enemy, on Engage.', '[Shoot|action-shoot] (1AP): on Engage, no enemy within {tri}.', '[Fight|action-fight] (1AP): an enemy within {tri}.', '[Fall Back|action-fall-back] (2AP): away from an enemy.'] },
				{ key: 'first-order', name: 'Engage or Conceal?', text: ['[Engage|order-engage] to shoot or charge. It can be shot back at, even in cover.', '[Conceal|order-conceal] to move up or hide. It can\'t be shot in cover, but can\'t shoot or charge.'] },
				{ key: 'first-target', name: 'Can I shoot them?', text: ['**1.** Can the shooter\'s head [see|visible] any part of the model? If not, no.', '**2.** Is one of yours within {tri} of it? Then no.', '**3.** Is there heavy terrain in between, near neither of you ([obscured])? Then no.', '**4.** Is it on Conceal **and** in [cover]? Then no.', 'Otherwise yes. Not sure? [Step through the check|line-of-sight].'] },
				{ key: 'first-shoot', name: 'Shooting', text: ['**1.** Roll the weapon\'s A in dice. Its BS or more is a hit, a 6 is a critical hit.', '**2.** The defender rolls its DF in dice against its SV. In cover, one is a save without rolling.', '**3.** Each save cancels a hit; a critical hit takes a critical save or two normal ones.', '**4.** Hits that are left do damage: the first number of D, or the second for a critical hit.'] },
				{ key: 'first-fight', name: 'Fighting', text: ['**1.** Both roll their melee weapon\'s A in dice against its WS.', '**2.** Attacker first, take turns using one hit: **strike** for damage, or **parry** one of theirs (only a critical hit can parry a critical hit).', '**3.** Go on until all are used or one of the two is out.'] },
				{ key: 'first-forget', name: 'Easy to forget', text: ['Ploys cost CP, and you get CP every Turning Point: use them.', '[Command Re-roll|command-reroll]: 1 CP to re-roll one dice.', 'Below half its wounds an operative is [injured]: slower and a worse shot.', 'All of yours done, some of theirs not? You can [Overwatch|action-overwatch].'] }
			]
		},
		{
			id: 'sequence', title: 'Matched Play Sequence', icon: 'fa-list-ol', kind: 'steps',
			items: [
				{ key: 'step-mission', name: 'Determine mission' },
				{ key: 'step-briefing', name: 'Read mission briefing' },
				{ key: 'step-killzone', name: 'Determine killzone' },
				{ key: 'step-objectives', name: 'Set up objective markers' },
				{ key: 'step-setup-killzone', name: 'Set up the killzone' },
				{ key: 'step-drop-zone', name: 'Select drop zone', text: ['The players roll off. The winner decides who is the ATTACKER and who is the DEFENDER. The DEFENDER picks a drop zone. The ATTACKER has the other one.'] },
				{ key: 'step-kill-team', name: 'Select a kill team', text: ['You gain 2 CP if your team has a LEADER.'] },
				{ key: 'step-tac-ops', name: 'Select Tac Ops', text: ['In secret, build a deck of six: up to three of your faction\'s Tac Ops, the rest from one of your archetypes. Shuffle it. Three times, draw two, keep one and discard the other.'] },
				{ key: 'step-equipment', name: 'Select equipment', text: ['Up to 10 points worth of equipment.', 'Each [Indirect|rule-indirect] equipment (e.g. krak grenade) can be selected only once; an operative already equipped with it counts.'] },
				{ key: 'step-barricades', name: 'Set up barricades', text: ['Two [barricades|terrain-barricades] each, within {pent} of your own drop zone and not on terrain ([Insignificant|terrain-insignificant] terrain is fine). Take turns, DEFENDER first.'],
					itd: ['In close quarters, set them up by these rules instead: anywhere in the killzone that is more than {pent} from your opponent\'s drop zone, more than {circle} from [access points|terrain-hatchway], more than {circle} from other barricades, and not on terrain unless it is Insignificant.', 'With the [Critical Ops|critical-ops] cards, they go within your own territory in place of the distance to your opponent\'s drop zone; the other limits stay.', '[Fortify|step-scouting]\'s extra barricade follows the same rules.'] },
				{ key: 'step-operatives', name: 'Set up operatives within drop zone', text: ['DEFENDER sets up all of theirs, then ATTACKER. Each operative goes wholly within your drop zone and gets an [order|orders].'] },
				{ key: 'step-scouting', name: 'Scouting', text: ['Each player secretly picks Fortify, Infiltrate or Recon, and both reveal together. To choose in secret, hide dice in your hand: 1 for Fortify, 2 for Infiltrate, 3 for Recon. The DEFENDER carries out their choice first.', '**Fortify:** set up one more [barricade|terrain-barricades], within {pent} of your drop zone.', '**Infiltrate:** once during Turning Point 1, when you pick a ready operative to activate, you can change its [order|orders].', '**Recon:** one of your operatives that is wholly within your drop zone makes a free [Dash|action-dash].'],
					itd: ['In close quarters, Fortify\'s barricade follows the rules under [Set up barricades|step-barricades] instead.'] },
				{ key: 'step-battle', name: 'Begin battle and play Turning Point 1', text: ['Your [scouting|step-scouting] choices settle Turning Point 1: Fortify beats Infiltrate, Infiltrate beats Recon, Recon beats Fortify. The winner decides who has the [initiative|phase-initiative]. If both chose the same, the ATTACKER decides.'] },
				{ key: 'step-end', name: 'End battle' },
				{ key: 'step-victor', name: 'Determine victor', text: ['Most victory points wins; a tie is a draw. At most 12 from the mission, 2 from each Tac Op and 2 for a fully painted roster: 20 in all.'] }
			]
		},
		{
			id: 'turning-points', title: 'Turning Points', icon: 'fa-sync-alt', kind: 'phases',
			note: '4 Turning Points per battle. * Skip for Turning Point 1.',
			items: [
				{ key: 'phase-initiative', name: 'Initiative Phase', text: ['Ready operatives.', 'Roll off: the winner decides who has the initiative. On a tie, the player who didn\'t have it last time has it.*'] },
				{ key: 'phase-strategy', name: 'Strategy Phase', text: ['Each player gains 1 CP.', 'Then, starting with the player who has the [initiative|phase-initiative], take turns to use a Strategic Ploy or pass, until both of you pass in a row. You can\'t use the same one twice in a phase.', 'Then Target Reveal: in the same way, take turns to reveal a Tac Op or pass. Each Tac Op says when it can be revealed.'] },
				{ key: 'phase-firefight', name: 'Firefight Phase', text: ['The player with the [initiative|phase-initiative] goes first, then take turns to activate one ready operative. With a GA of 2, activate two of that type, one after the other.', 'Choose [order|orders].*', 'Perform [actions].', 'No more than two activations in a row before the opponent activates or [Overwatches|action-overwatch].'] }
			]
		},
		{
			id: 'distances', title: 'Distances', icon: 'fa-ruler', kind: 'distances',
			items: [
				{ key: 'dist-tri', name: '{tri}', text: ['1"'] },
				{ key: 'dist-circle', name: '{circle}', text: ['2"'] },
				{ key: 'dist-square', name: '{square}', text: ['3"'] },
				{ key: 'dist-pent', name: '{pent}', text: ['6"'] },
				{ key: 'engagement-range', name: 'Engagement range', text: ['Within {tri} of an enemy operative, if one of the two can [see|visible] the other.'] }
			]
		},
		{
			id: 'orders', title: 'Orders', icon: 'fa-flag', kind: 'orders',
			items: [
				{ key: 'order-conceal', name: 'Conceal order', icon: 'conceal', text: ["Can't [Charge|action-charge] or [Shoot|action-shoot].", "Can't be shot in [cover]."] },
				{ key: 'order-engage', name: 'Engage order', icon: 'engage', text: ['Can do any action.', 'Can be shot even in [cover].'] }
			]
		},
		{
			id: 'line-of-sight', title: 'Line of Sight & Cover', icon: 'fa-eye', kind: 'defs', flow: 'los',
			note: 'Step through it above. After "L.O.S. rules for humans" (\u00a9 2022 BoldlyRolling); talk your intentions through with your opponent.',
			items: [
				{ key: 'los-engage', name: 'Enemy on [Engage|order-engage] order', text: ['Can be shot if visible, not [obscured], and none of your operatives is within [engagement range] of it.'] },
				{ key: 'los-conceal', name: 'Enemy on [Conceal|order-conceal] order', text: ['Can be shot if visible, not [obscured], not [in cover|cover], and none of your operatives is within [engagement range] of it.'] },
				{ key: 'visible', name: 'Visible', text: ['The shooter\'s head can see part of the target\'s model (not its base). Bases and its own model never block the view.'] },
				{ key: 'cover', name: 'In cover', text: ['Within {tri} of a point where a cover line crosses terrain or another operative\'s base (an operative only if it is itself in line of sight).', 'Not while the operatives are within {circle} of each other.'] },
				{ key: 'obscured', name: 'Obscured', text: ['A cover line crosses [heavy terrain|terrain-heavy] at any point more than {circle} from the target and more than {tri} from the shooter.'] },
				{ key: 'itd-large-operatives', name: 'Shooting past large operatives', itdOnly: true, text: ['Roll one less attack dice (one in all) if a cover line crosses any operative on an [Engage|order-engage] order with a Wounds characteristic of 6 or more. Ignore your own operatives touching the shooter. With [Blast|rule-blast], only the attack on the first target loses the dice.'] }
			]
		},
		{
			id: 'wounds', title: 'Injured, Re-rolls & Objectives', icon: 'fa-dice-d6', kind: 'defs',
			items: [
				{ key: 'injured', name: 'Injured', text: ['When an operative has fewer than half its wounds left, give it an injury token.', 'Worsen its BS and WS by 1, and reduce its Movement by {circle}.', 'Movement never goes below 2{circle}.'] },
				{ key: 'command-reroll', name: 'Command Re-roll (1 CP)', text: ['After rolling, re-roll one of your attack or defence dice. You can use this ploy more than once in a Turning Point.'] },
				{ key: 'objective-control', name: 'Objective markers', text: ['Controlled by the side with the greater total APL within {circle} of it.', 'During activations, check control at the start and end of each action.'] }
			]
		},
		{
			id: 'tokens', title: 'Tokens', icon: 'fa-coins', kind: 'tokens',
			intro: 'The Kill Team 2021 token sheet; each player uses one colour. The Core Book leaves the status and Tac Op tokens to you: the uses given for them are suggestions.',
			items: [
				{ key: 'tk-initiative', name: 'Initiative', img: ['initiative'], text: ['Shows who has the [initiative|phase-initiative] this Turning Point.'] },
				{ key: 'tk-engage', name: 'Engage order', img: ['engage-ready', 'engage-activated'], text: ['The operative\'s [Engage|order-engage] order: coloured side up while ready, grey once it has been activated.'] },
				{ key: 'tk-conceal', name: 'Conceal order', img: ['conceal-ready', 'conceal-activated'], text: ['The operative\'s [Conceal|order-conceal] order, the same way. All flip back to ready in the [Initiative phase|phase-initiative].'] },
				{ key: 'tk-ap', name: '+1 / \u22121 Action Point', img: ['ap-plus-blue', 'ap-minus-red'], text: ['The operative\'s APL is 1 higher or lower until the end of its current or next activation (e.g. [Stun|rule-stun-shoot]). Never more than 1 in all.'] },
				{ key: 'tk-injured', name: 'Injured', img: ['injured-red', 'injured-blue'], text: ['The operative is [injured].'] },
				{ key: 'tk-objective', name: 'Objective marker', img: ['objective', 'objective-back'], text: ['Numbered 1 to 6 as on the map cards. [Controlled|objective-control] by the greater total APL within {circle} of its centre; carried with [Pick Up|action-pick-up] where the mission allows. The grey side can show a status the mission gives it.'] },
				{ key: 'tk-status-target', name: 'Status: target', img: ['status-crosshair-red', 'status-crosshair-blue'], text: ['Marks on enemy operatives, e.g. Markerlight (Pathfinders, Hunter Cadre), Grudge (Hearthkyn Salvagers).'] },
				{ key: 'tk-status-alert', name: 'Status: alert', img: ['status-alert-red', 'status-alert-blue'], text: ['A state of one of your operatives, e.g. Frenzy (Fellgor Ravagers), Reanimation (Hierotek Circle, Tomb World).'] },
				{ key: 'tk-status-hazard', name: 'Status: hazard', img: ['status-hazard-red', 'status-hazard-blue'], text: ['Mines and charges, e.g. Melta Mine (Kasrkin), Mine (Veteran Guardsmen), Haywire Mine and Saboteur Explosives (Phobos Strike Team).'] },
				{ key: 'tk-status-area', name: 'Status: area', img: ['status-flame-red', 'status-flame-blue'], text: ['Areas and markers on the killzone, e.g. smoke grenades, Utility Grenade (Hearthkyn Salvagers), Pech\'ra (Farstalker Kinband).'] },
				{ key: 'tk-tacop-banner', name: 'Tac Op: banner', img: ['tacop-banner-red', 'tacop-banner-blue'], text: ['Plant Banner (Core Book): a secretly chosen operative carries it; reveal the Tac Op when it drops it. Once dropped, your operatives can [pick it up|action-pick-up] again. At the end, 1 VP if it is within {pent} of the enemy drop zone, or 2 VP if wholly within it. The enemy can destroy it (1AP, within {tri}), but not while one of your operatives is within {circle} of the one doing it.'] },
				{ key: 'tk-tacop-transponder', name: 'Tac Op: transponder', img: ['tacop-beacon-red', 'tacop-beacon-blue'], text: ['Plant Transponder ([Critical Ops|critical-ops], Recon; 1AP): from Turning Point 2, under an operative wholly in enemy territory, more than {circle} from terrain (barricades count, [Insignificant|terrain-insignificant] terrain doesn\'t), more than {pent} from your others and not within [engagement range]. 1 VP each Turning Point you plant one, 2 at most. Also Plant Signal Beacon (Core Book).'] },
				{ key: 'tk-tacop-item', name: 'Tac Op: item', img: ['tacop-item-red', 'tacop-item-blue'], text: ['Recover Item ([Critical Ops|critical-ops], Recon): reveal it in the first Turning Point. You place it in enemy territory, and only your operatives can [pick it up|action-pick-up]. 1 VP at the end of each Turning Point you control it, 2 at most. Also Retrieval (Core Book).'] },
				{ key: 'tk-tacop-device', name: 'Tac Op: device', img: ['tacop-device-red', 'tacop-device-blue'], text: ['Install Device ([Critical Ops|critical-ops], Infiltration; 1AP): put it on an objective marker you control in enemy territory or on the centre line, but not while your device is already in the killzone. 1 VP for each whole Turning Point it is there, 2 at most. Removed if the enemy controls that marker.'] },
				{ key: 'tk-tacop-scan', name: 'Tac Op: scan', img: ['tacop-scan-red', 'tacop-scan-blue'], text: ['Spare, e.g. for Scan (Hearthkyn Salvagers) or Surveillance (Imperial Navy Breachers) tokens.'] }
			]
		},
		{
			id: 'actions', title: 'Actions', icon: 'fa-running', kind: 'actions',
			intro: 'An operative can\'t perform the same action twice in one activation, except [Pass|action-pass], or when a rule says it can. A free action counts too.',
			items: [
				{ key: 'action-move', name: 'Normal Move', ap: '1AP', text: ['Move up to your Move, in straight lines; a stretch shorter than {tri} counts as {tri}. You can\'t move through other operatives.', 'Not after [Fall Back|action-fall-back] or [Charge|action-charge], and not if within [engagement range]. You can\'t enter an enemy\'s engagement range, unless another of yours is already within it, and then you can\'t end there.'] },
				{ key: 'action-charge', name: 'Charge', ap: '1AP', text: ['Move up to your Move +{circle}. Must finish within [engagement range]. If you come within range of an enemy that none of your others is engaging, you must finish within range of that enemy.', 'Not after [Move|action-move], [Fall Back|action-fall-back] or [Dash|action-dash], not if on a [Conceal|order-conceal] order and not if already within [engagement range] (if a rule allows that, it can leave engagement range but must end within it again).'] },
				{ key: 'action-fall-back', name: 'Fall Back', ap: '2AP', text: ['Move up to its Movement. Must start within [engagement range]. It can pass through the engagement range of enemies on the way, but must finish outside the engagement range of every enemy.', 'Not after [Move|action-move] or [Charge|action-charge].'] },
				{ key: 'action-dash', name: 'Dash', ap: '1AP', text: ['Move up to {square}.', 'Not after [Charge|action-charge] and not within [engagement range].'] },
				{ key: 'action-pick-up', name: 'Pick Up', ap: '1AP', text: ['Pick up a marker or token you [control|objective-control] within {tri}, if a rule says it can be picked up. One at a time. Drop it within {tri}, in a spot [visible] to the operative, at any point in your activation, for free; it is also dropped if the operative is removed. If there is no such spot, put it in the closest one the operative can see.', 'Not within [engagement range].'] },
				{ key: 'action-shoot', name: 'Shoot', ap: '1AP', text: ['It can\'t Shoot while on a [Conceal|order-conceal] order, or while within [engagement range] of an enemy, unless a rule, such as [Silent|rule-silent], says it can.', 'Attacker rolls **A**ttack dice, compares against **BS**.', 'Defender rolls **DF** dice, compares against **SV**.', 'Apply unsaved hits as **D**amage to defender.'] },
				{ key: 'action-fight', name: 'Fight', ap: '1AP', text: ['Must be within [engagement range].', 'Improve **WS** by 1 for each friendly operative within {tri} of the enemy operative and not within {tri} of any other enemy.', 'Both players roll **A**ttack dice, compare against **WS**.', 'Attacker first, take turns to use one hit. **Strike:** do its damage. **Parry:** discard one enemy hit; a normal hit can only cancel a normal hit, a critical hit cancels either. Stop when no hits are left or one of the two is incapacitated.'] },
				{ key: 'action-pass', name: 'Pass', ap: '1AP', text: ['Can be repeated in the same activation.'] },
				{ key: 'action-overwatch', name: 'Overwatch', ap: 'if no ready operatives', text: ['When it is your turn to activate but none of your operatives is ready, and your opponent still has some to activate, one of your operatives can make a shooting attack with its BS worsened by 1. It must be on an [Engage|order-engage] order and not within [engagement range] of an enemy. Each operative can do this once per Turning Point.'] },
				{ key: 'action-guard', name: 'Guard', ap: '1AP', itdOnly: true, text: ['Only on an [Engage|order-engage] order and not within [engagement range]. Counts as a [Shoot|action-shoot] action, so you can\'t do both. Once in each enemy activation, after the enemy operative performs an action, one operative on guard can interrupt with [Overwatch|action-overwatch], a free [Fight|action-fight] or point-blank overwatch.', 'Point-blank overwatch is an [Overwatch|action-overwatch] made while within [engagement range] of an enemy, and that enemy is the target. For the rest of the interrupted enemy\'s activation, your operative rolls no dice if it is in a combat: it can still be attacked, but it can\'t strike or parry.', '**Guard** ends when the operative makes a guard attack (one of the three above) or performs any action but [Pass|action-pass], when an enemy ends an action within [engagement range] of it and it makes no guard attack in answer, when its order changes to [Conceal|order-conceal], or at the end of the Turning Point. An operative that interrupts but can\'t complete a guard attack, for example because it has no valid target, stays on guard.'] },
				{ key: 'action-hatchway-fight', name: 'Hatchway Fight', ap: '1AP', itdOnly: true, text: ['[Fight|action-fight] when not within [engagement range].', 'Base must touch the access point.', 'Enemy on the other side of and within {circle} of the access point; it counts as within engagement range for the combat.'] },
				{ key: 'action-operate-hatch', name: 'Operate Hatch', ap: '1AP', itdOnly: true, text: ['Open or close a [Hatchway|terrain-hatchway] whose access point is within {tri}. Not within [engagement range], and you can\'t close it while an enemy is within {tri} of the access point.', 'Can be used during a [Move|action-move] or [Dash|action-dash]; if opening it puts you within engagement range, that move ends, unless a rule such as [FLY|rule-fly] lets it go on.'] }
			]
		},
		{
			id: 'special-rules', title: 'Weapon Special Rules', icon: 'fa-crosshairs', kind: 'table',
			items: [
				{ key: 'rule-apx', name: 'APx', text: ['Remove x defence dice from target before roll. Two AP values don\'t add up: the attacker picks one.'] },
				{ key: 'rule-barrage', name: 'Barrage', text: ['Target can retain the autosuccess for [cover] only if terrain hides any part of its base from directly above. Valid targets are chosen as usual.'] },
				{ key: 'rule-balanced', name: 'Balanced', text: ['Can re-roll one attack dice.'] },
				{ key: 'rule-blast', name: 'Blast x', text: ['Then attack every other operative visible to and within x of the target; they can\'t be in [cover]. No [Overwatch|action-overwatch].'], itd: ['Attacks gain [Lethal 5+|rule-lethal].'] },
				{ key: 'rule-brutal', name: 'Brutal', text: ['Opponent can only parry with critical hits.'] },
				{ key: 'rule-ceaseless', name: 'Ceaseless', text: ['Can re-roll any or all results of 1.'] },
				{ key: 'rule-fly', name: 'Fly', text: ['Can cross terrain, gaps and other operatives in any kind of move, not only a [Normal Move|action-move]. Height has no cost and no limit: only the horizontal distance counts. Must end where that move allows, never on another operative.'] },
				{ key: 'rule-fusillade', name: 'Fusillade', text: ['Distribute the attack dice between valid targets within {circle} of original target.'] },
				{ key: 'rule-heavy', name: 'Heavy', text: ['Cannot [Shoot|action-shoot] in same activation as [Move|action-move], [Charge|action-charge] or [Fall Back|action-fall-back].'] },
				{ key: 'rule-hot', name: 'Hot', text: ['For each discarded attack dice result of 1 inflict 3 mortal wounds to the bearer.'] },
				{ key: 'rule-indirect', name: 'Indirect', text: ['Ignores [cover] when selecting valid targets. Must still be visible and not [obscured].'], itd: ['Optional, [Rng|rule-rng] {square} when used.'] },
				{ key: 'rule-invuln', name: 'Inv. Save x+', text: ['Can use x+ instead of normal Sv. While you do, changes to Sv don\'t count and [APx|rule-apx] removes no defence dice.'] },
				{ key: 'rule-lethal', name: 'Lethal x+', text: ['Inflict critical hits with x+ instead of 6+.'] },
				{ key: 'rule-limited', name: 'Limited', text: ['Can only be used once per battle, in one action. Extra attacks from a special rule of the weapon (e.g. [Blast|rule-blast]) are part of that use. A rule that repeats the attack can use it again; a second Shoot or Fight action can\'t, unless a card gives the weapon more uses.'] },
				{ key: 'rule-mwx', name: 'MWx', text: ['For each critical hit retained do x mortal wounds to target.'] },
				{ key: 'rule-no-cover', name: 'No Cover', text: ["Target can't retain autosuccess for [cover], must roll all defence dice."] },
				{ key: 'rule-px', name: 'Px', text: ["Weapon gains [APx|rule-apx] rule if you retain a critical hit, where x is your weapon's Px."] },
				{ key: 'rule-reap', name: 'Reap x', text: ['For each successful strike with a critical hit, inflict [MWx|rule-mwx] on each other enemy visible to the bearer and within {tri} of the bearer or the target.'] },
				{ key: 'rule-relentless', name: 'Relentless', text: ['Can re-roll any or all attack dice.'] },
				{ key: 'rule-rending', name: 'Rending', text: ['If you retain any critical hits retain 1 normal hit as a critical hit too.'] },
				{ key: 'rule-rng', name: 'Rng x', text: ['Range limit of the weapon.'] },
				{ key: 'rule-silent', name: 'Silent', text: ['Can [Shoot|action-shoot] this weapon while on a [Conceal|order-conceal] order.'] },
				{ key: 'rule-splash', name: 'Splash x', text: ['For each critical hit inflict [MWx|rule-mwx] to the target and any other operative visible to the target and within {circle} of it.'], itd: ['Attacks gain [Lethal 5+|rule-lethal].'] },
				{ key: 'rule-stun-shoot', name: 'Stun (shoot)', text: ['For each critical hit subtract 1 from APL of target (max 1 per operative).'] },
				{ key: 'rule-stun-fight', name: 'Stun (fight)', text: ['1st strike with a critical hit: discard 1 normal hit of the enemy. 2nd strike with a critical hit: subtract 1 from APL of target.'] },
				{ key: 'rule-torrent', name: 'Torrent x', text: ['Then you can attack other valid targets, each within x of the original target and of all the others you attack.'], itd: ['Attacks gain [Lethal 5+|rule-lethal].'] },
				{ key: 'rule-unwieldy', name: 'Unwieldy', text: ['Shooting costs +1 AP, no [Overwatch|action-overwatch].'] }
			]
		},
		{
			id: 'terrain', title: 'Terrain', icon: 'fa-mountain', kind: 'defs',
			items: [
				{ key: 'terrain-heavy', name: 'Heavy', text: ['Provides [cover], is obscuring.'] },
				{ key: 'terrain-light', name: 'Light', text: ['Provides [cover].'] },
				{ key: 'terrain-traversable', name: 'Traversable', text: ['Costs {circle} to cross, and you can\'t end on top of it. On terrain, operatives can end a move only on a [Vantage Point|terrain-vantage].'] },
				{ key: 'terrain-insignificant', name: 'Insignificant', text: ['No effects.'] },
				{ key: 'terrain-barricades', name: 'Barricades', text: ['[Light|terrain-light], [traversable|terrain-traversable].'] },
				{ key: 'terrain-vantage', name: 'Vantage Point', text: ['When you shoot from it, an enemy on [Conceal|order-conceal] counts as on [Engage|order-engage] if it is at least {circle} lower and its [cover] comes only from [light terrain|terrain-light] or other operatives.', 'When you are shot at on it, its floor and the parts of it lower than you neither give cover nor obscure.'] },
				{ key: 'terrain-climb', name: 'Climb', text: ['Within {tri} of climbable part of terrain. Round vertical distance UP to nearest {circle}, then add the distance across. You can\'t stop partway, but can [Dash|action-dash] during it.'] },
				{ key: 'terrain-scalable', name: 'Scalable', text: ['Terrain over 2{circle} tall: a last climbing increment under {circle} is ignored instead of rounded up.'] },
				{ key: 'terrain-drop', name: 'Drop', text: ['Within {tri} of the edge, landing no more than 3{circle} lower. Round vertical distance DOWN to nearest {circle}; can [Dash|action-dash] during it.'] },
				{ key: 'terrain-jump', name: 'Jump', text: ['From within {tri} of the edge, straight across a gap between two terrain features, up to {square} horizontally and {circle} vertically. Only the horizontal distance counts. No roll needed.'] },
				{ key: 'terrain-wall', name: 'Wall', itdOnly: true, text: ['[Heavy|terrain-heavy]. You can\'t see through it, and an operative can\'t be targeted if every cover line to it crosses a wall. Gives [cover] or obscures only where a cover line crosses its end or corner.', 'Cannot be moved over or through, regardless of other rules. Measure around it, except to areas such as the killzone centre or drop zones.'] },
				{ key: 'terrain-hatchway', name: 'Hatchway', itdOnly: true, text: ['Is a [Wall|terrain-wall] when the hatch is closed.', 'Starts the battle closed. When open, the access point is [Accessible|terrain-accessible], and the opened hatch itself still counts as a Wall.'] },
				{ key: 'terrain-accessible', name: 'Accessible', itdOnly: true, text: ['Move through the opening and up to {tri} of the [wall|terrain-wall] beside it. You can\'t end in the opening.', 'Part of the base must move through the accessible feature.'] }
			]
		},
		{
			id: 'into-the-dark', title: 'Into the Dark', icon: 'fa-dungeon', kind: 'defs', itdOnly: true,
			intro: 'Changes for games in the Gallowdark killzone (Into the Dark). Its terrain, actions and changed weapon rules are also shown in their sections above.',
			items: [
				{ key: 'itd-tac-ops', name: 'Tac Ops to swap', text: ['Core Book Tac Ops: don\'t use Seize Ground, Hold the Line, Sabotage or Vantage. If you can\'t fill your six, take the missing cards from one other of your own archetypes. Only in matched play, and only if you have no other, take them from any one other archetype.', '[Critical Ops|critical-ops] cards: Seize Access Point replaces Seize Ground, and Secure Unexplored Rooms replaces Secure Vantage.'] },
				{ key: 'itd-barricades', name: 'Barricades', text: ['In close quarters they are [set up by rules of their own|step-barricades].'] },
				{ key: 'itd-shooting', name: 'Shooting', text: ['[Shooting past large operatives|itd-large-operatives] costs an attack dice.'] },
				{ key: 'itd-modified', name: 'Modified special rules', text: ['[Blast x|rule-blast], [Splash x|rule-splash] and [Torrent x|rule-torrent]: attacks gain [Lethal 5+|rule-lethal].', '[Indirect|rule-indirect]: optional, [Rng|rule-rng] {square} when used.'] },
				{ key: 'itd-actions', name: 'New actions', text: ['[Guard|action-guard], [Hatchway Fight|action-hatchway-fight] and [Operate Hatch|action-operate-hatch].'] },
				{ key: 'itd-terrain', name: 'New terrain', text: ['[Wall|terrain-wall], [Hatchway|terrain-hatchway] and [Accessible|terrain-accessible].', 'Ancient Apparatus is [Heavy|terrain-heavy] and [Traversable|terrain-traversable]. Overhead pipes are [Insignificant|terrain-insignificant]. Broken pipes are [Light|terrain-light] and Traversable.'] },
				{ key: 'itd-setup-ploys', name: 'Set-up ploys', text: ['Ploys that set up operatives outside the drop zone (e.g. Sneaky Git): once per battle at the end of Scouting, such an operative (Wyrmblade Hiding: up to two Neophytes) wholly within your drop zone on a [Conceal|order-conceal] order makes a free [Move|action-move] and/or [Operate Hatch|action-operate-hatch]; its order can\'t change in Turning Point 1.'] }
			]
		},
		{
			id: 'critical-ops', title: 'Critical Ops', icon: 'fa-trophy', kind: 'defs',
			intro: 'Matched play with the Critical Ops card pack: the sequence above with these changes. The maps are on the [Maps page|maps.html], whose [Random tab|maps.html#random] picks a game.',
			items: [
				{ key: 'co-setup', name: 'Set-up', text: ['3 CP each, with or without a LEADER. Three secret Tac Ops from one archetype, up to one faction Tac Op among them.', 'Barricades more than {circle} apart. Declare any set-up outside the drop zone, then set up operatives in three groups as even as possible, alternating, DEFENDER first.'] },
				{ key: 'co-scouting', name: 'Scouting', text: ['ATTACKER resolves first. Fortify\'s barricade goes wholly within your territory, and can stand on a [Vantage Point|terrain-vantage]; Recon\'s [Dash|action-dash] can use [FLY|rule-fly].'] },
				{ key: 'co-scoring', name: 'Scoring', text: ['Mission: up to 4 VP a Turning Point, 16 in all. Each Tac Op up to 2 VP. Battle Ready painted roster 2 VP. 24 VP at most.'] },
				{ key: 'co-loot', name: 'A \u00b7 Loot (1AP)', text: ['While controlling an objective marker not looted this Turning Point: 1 VP. Each can be looted four times per battle.'] },
				{ key: 'co-secure', name: 'B \u00b7 Secure (1AP)', text: ['While controlling an objective marker: it is secured by you until the enemy secures it. 1 VP per secured marker at the end of each Turning Point.'] },
				{ key: 'co-capture', name: 'C \u00b7 Capture', text: ['At the end of each Turning Point, markers you control become captured and stay yours until enemy operatives control them. 1 VP per captured marker.'] }
			]
		},
		{
			id: 'sentries', title: 'Sentries', icon: 'fa-user-secret', kind: 'defs',
			intro: 'Critical Operations: Sentries (White Dwarf 476, Annual 2022): before the battle a lone intruder sneaks past two sentries. Roll a D6 for the mission; maps on the [Maps page|maps.html#search=Sentries].',
			items: [
				{ key: 'sen-setup', name: 'Set-up', text: ['DEFENDER: two sentries on [Engage|order-engage]. ATTACKER: one intruder on [Conceal|order-conceal]. Wholly within drop zones; no scouting, no VP until the alarm.'] },
				{ key: 'sen-patrol', name: 'Patrol rounds', text: ['Each round has two parts, and the rounds go on until the alarm is raised.', '**Sentry phase:** for each sentry, the players roll off. On a tie it does a [Pass|action-pass]; otherwise the winner makes a [Normal Move|action-move] with it of up to D6 \u00d7 {tri}.', '**Intruder phase:** the intruder stays on Conceal and can only [Dash|action-dash], [Move|action-move], [Pass|action-pass] or do mission actions (not Tac Op ones).'] },
				{ key: 'sen-alarm', name: 'Alarm', text: ['The alarm is raised when any of these happens: the intruder is in a sentry\'s line of sight; it is visible to a sentry and within {square} of it; it is within {pent} of the DEFENDER\'s drop zone; the ATTACKER chooses to raise it; the mission\'s own trigger happens.', 'A sentry\'s line of sight is checked before and after each action, not during it. An intruder that is in line of sight only in the middle of an action doesn\'t raise the alarm that way.', 'Then set up the rest (no set-up elsewhere), roll off for initiative; intruder and sentries may change order in Turning Point 1.'] },
				{ key: 'sen-missions', name: 'Missions', text: [
					'Every mission action: while controlling the objective marker.',
					'**1 Secure the Approach**',
					'**Actions:** Secure Approach (1AP) activates a marker.',
					'**Scoring:** 1 VP per active marker controlled each Turning Point (4 max).',
					'**Alarm:** at three active markers.',
					'**2 Advance Capture.** After drop zones, first the DEFENDER and then the ATTACKER picks an Alpha marker (not the same one) and moves it {circle} towards their own edge.',
					'**Actions:** Secure Asset (1AP) moves a marker up to {circle} towards your edge, each marker once per Intruder phase and once per Turning Point. Claim Asset (1AP, not in a patrol) claims a marker until the next Turning Point starts or the enemy claims it.',
					'**Scoring:** at the end of each Turning Point, and again at the end of the battle, you score 1 VP for each of these that is true: you have claimed at least one marker; you have claimed more markers than your opponent; you have claimed your opponent\'s Alpha marker.',
					'**Alarm:** after three Secure Assets.',
					'**3 Spike Data-Core**',
					'**Actions:** Access Terminal (1AP), once per marker per Turning Point. The ATTACKER\'s Breach Defence Layer (1AP) makes a marker the alpha terminal. Breach Defence Layer can\'t be done once there is an alpha terminal.',
					'**Scoring:** Access Terminal scores 1 VP, or 2 VP on the alpha terminal.',
					'**Alarm:** after Breach Defence Layer.',
					'**4 Designated Priorities.** At the end of the first Initiative phase the DEFENDER designates more markers until there are three, and the rest are removed.',
					'**Actions:** the intruder designates a marker (1AP).',
					'**Scoring:** 1 VP per marker controlled at the end of each Turning Point, and again at the end of the battle.',
					'**Alarm:** at three designated markers, or when the intruder is within 2{circle} of the DEFENDER\'s drop zone (instead of {pent}).',
					'**5 Secure Supplies**',
					'**Actions:** the ATTACKER\'s Sabotage Supplies (1AP) sabotages a marker for the battle. Secure Supplies (1AP, or 2AP if the marker is sabotaged), once per marker per Turning Point.',
					'**Scoring:** Secure Supplies scores 1 VP (4 max a Turning Point).',
					'**6 Initiate Transmission**',
					'**Actions:** Initiate Transmission (1AP) makes a marker transmit for you. Amplify (1AP, two markers at most) doubles what a marker scores.',
					'**Scoring:** 1 VP per marker you control that transmits for you, or 2 VP if it is amplified, each Turning Point (4 max).',
					'**Alarm:** after one Amplify or two Initiates.'] }
			]
		},
		{
			id: 'killzone-terrain', title: 'Killzone Terrain', icon: 'fa-industry', kind: 'defs',
			intro: 'The killzones of the [Maps page|maps.html]; each community map has a Terrain key.',
			items: [
				{ key: 'kz-octarius', name: 'Octarius', text: ['Ramshackle walls [Heavy|terrain-heavy], with [Light|terrain-light], [Traversable|terrain-traversable] battlements; platform a [Vantage Point|terrain-vantage]. Barricades Light, Traversable. Oil pump Heavy, platform a Vantage Point. Doors and hatches: agree before the battle whether operatives can move through them (the book doesn\'t say).', 'Scrap piles are [Light|terrain-light] and can\'t be climbed. Within {tri} of one: Scramble Over (1AP, a [Move|action-move] that may cross but not end in [engagement range]) or Charge Over (1AP, a [Charge|action-charge]; [Dash|action-dash] still allowed), moving as if [FLY|rule-fly] with unlimited Movement, over no other terrain, to end within {tri} of the pile. Not from within [engagement range].'] },
				{ key: 'kz-chalnath', name: 'Chalnath', text: ['Ruined buildings [Heavy|terrain-heavy] and [Scalable|terrain-scalable], roof a [Punishing Vantage Point|kr-punishing]; ruined walls Heavy; doors and hatches can be moved through.'] },
				{ key: 'kz-nachmund', name: 'Nachmund', text: [
					'Furnace [Heavy|terrain-heavy], its top a [Vantage Point|terrain-vantage], its ladders Heavy and [Scalable|terrain-scalable]. Regulator Heavy, its platform a Vantage Point. Ramparts on both are [Light|terrain-light] and [Traversable|terrain-traversable]. Crane, reservoirs and smog stacks Heavy; pipes and vents Light and Traversable.',
					'Exhaust vents: smoke reaches {circle} out from the vent, with no limit upwards. An operative is not [visible] if a cover line goes into the smoke and out again; inside it, it is in [cover]. Close Vent (1AP, within {tri}, not within [engagement range]) stops it for the rest of the battle.',
					'Smog stacks: at the start of each Turning Point, a stack that isn\'t smoking starts on a 5+. Operatives within {square} of a smoking stack have 1 less DF. Shut Off Stack (1AP, within {tri}, not within engagement range) stops it for the rest of the battle.',
					'Ground hatches: operatives can move across them as if they weren\'t there, but can\'t be set up on them or end a move on them.',
					'The power relay substation is Light and Traversable. Salvage Power Core (1AP, within {tri} of its power cores, not within engagement range): roll a D6. On a 3+ you gain 1 CP, and that substation has no more to give.'] },
				{ key: 'kz-moroch', name: 'Moroch', text: [
					'Everything here is [Heavy|terrain-heavy] unless a line below says otherwise.',
					'**Landing pad:** its roof is a [Vantage Point|terrain-vantage]. Climbing on or dropping off counts as {circle}. Its steps are [Light|terrain-light], and climbing them costs no height; their handrails are [Insignificant|terrain-insignificant].',
					'**Hab-bunker:** its roof is a Vantage Point. Agree before the battle whether operatives can move through its doors (the book doesn\'t say).',
					'**Auspex shrine:** its base is Insignificant, and its pipe is Light and [Traversable|terrain-traversable].',
					'**Vox-antenna:** its platform is a Vantage Point that holds only one operative. Its ladder is Heavy and [Scalable|terrain-scalable], and its handrails are Insignificant.',
					'**Stockades:** climbing over one costs 2{circle} ({circle} up and {circle} down). They don\'t [obscure|obscured] if the base of the shooter or of the target is higher than their top. They are [Defendable|kr-defendable].'] },
				{ key: 'kz-bheta-decima', name: 'Bheta-Decima', text: [
					'**Hazardous area:** no part of an operative\'s base can touch it. An operative with [FLY|rule-fly] can cross it, also with two moves together (such as a [Dash|action-dash] and a [Normal Move|action-move]), but its base can\'t touch it at the start or at the end.',
					'**Gantries:** their floors are Vantage Points and their pillars are [Heavy|terrain-heavy]. An operative can start a [climb|terrain-climb] to a floor when its base is within {tri} of that floor, measured across, at any height: it need not be near a pillar. It can also move up or down through a floor as if it weren\'t there, but must end where it can be placed. Gantries whose floors touch each other count as one terrain feature.',
					'**Furnace:** its roof is a Vantage Point, the battlements on the roof are [Light|terrain-light] and [Traversable|terrain-traversable], and all the rest is Heavy and [Scalable|terrain-scalable]. An operative can move up or down through the roof as through a gantry floor, but not through the battlements. From a gantry floor it can start a climb to the roof as it would to a gantry; from the killzone floor it must climb the furnace itself.',
					'Restricted line of sight, both on the killzone floor: the target is not [visible] if a cover line crosses 2{circle} of a hazardous area.',
					'Between a [Vantage Point|terrain-vantage] and the killzone floor: the target is not visible if a cover line goes into and out of the footprint of a gantry that neither operative is on.',
					'Vantage Point to Vantage Point: neither applies.',
					'Operatives a ploy sets up outside the drop zone (e.g. Sneaky Git) must be wholly within 2{circle} of it.',
					'Barricades can be set up on [Vantage Points|terrain-vantage] here.',
					'On this killzone\'s mission maps, objective markers on terrain go on its Vantage Points, not underneath them.',
					'Distances to areas of this killzone, such as its centre or a drop zone, are measured across only: height doesn\'t count.'] },
				{ key: 'kz-cyrac', name: 'Gaps under terrain', text: ['Terrain raised a little off the floor, such as pipes: where it should give [cover], the small gap under it counts as part of it. Agree on it before the battle.'] }
			]
		},
		{
			id: 'killzone-register', title: 'Killzone Register', icon: 'fa-cubes', kind: 'table',
			intro: 'Traits for your own killzones (White Dwarf 478); agree them before the battle. Your operatives control a part while within {tri} of it with the greater total APL.',
			items: [
				{ key: 'kr-volatile', name: 'Volatile', text: ['Before the battle, agree a distance from it, such as {tri} for a barrel or up to {square} for machinery. A shooting attack against an operative within that distance gains [Lethal 5+|rule-lethal]. If the weapon already has Lethal x, x improves by 1 instead (5+ becomes 4+).'] },
				{ key: 'kr-punishing', name: 'Punishing Vantage', text: ['It is a [Vantage Point|terrain-vantage]. When an operative on it shoots at a target that is not in [cover], it can retain one attack dice as a normal hit without rolling it. When an operative on it is shot at while in cover and at least 2{circle} higher than the shooter, it can retain one extra dice as a normal save from cover.'] },
				{ key: 'kr-inaccessible', name: 'Inaccessible', text: ['No set-up on it; no moving over or through it without [FLY|rule-fly].'] },
				{ key: 'kr-dense', name: 'Dense', text: ['A cover line crossing two or more makes the target [obscured].'] },
				{ key: 'kr-inspiring', name: 'Inspiring', text: ['Within {tri} of it: ignore each lost wound on a 5+.'] },
				{ key: 'kr-fortified', name: 'Fortified', text: ['In [cover] from it: re-roll one defence dice.'] },
				{ key: 'kr-protection', name: 'Protection', text: ['Before the battle, agree which area it protects: standing on it, or being within a set distance, such as {square}. An operative in that area has a 4+ [invulnerable save|rule-invuln] against shooting.'] },
				{ key: 'kr-smoke-haze', name: 'Smoke Haze', text: ['Smoke {circle} around it, unlimited height: [obscured] if every cover line crosses smoke.'] },
				{ key: 'kr-noxious', name: 'Noxious', text: ['Within {square} of it: [injured] (loses {circle} Movement only if activated within {square}).'] },
				{ key: 'kr-inventory', name: 'Inventory', text: ['Search (1AP) while controlling it: equip one faction item of up to D3+1 EP, not one it has or a once-only item already selected. Once per feature per Turning Point.'] },
				{ key: 'kr-dangerous', name: 'Dangerous', text: ['When an operative is activated within {tri} of this terrain, or moves within {tri} of it, roll a D6: 1-2 nothing, 3-4 it suffers 1 mortal wound, 5-6 it suffers 3. Roll only once in each activation.', 'If the terrain has an area with clear edges that operatives can stand on, such as a pool, you can agree before the battle to use that area in place of {tri}: then roll when an operative is activated with its base touching the area, or moves so that its base touches it.'] },
				{ key: 'kr-gun-emplacement', name: 'Gun Emplacement', text: ['Before the battle, agree which area counts as in it. When an operative in it makes a shooting attack ([Overwatch|action-overwatch] included), it can re-roll one attack dice if it hasn\'t moved and won\'t move in the current activation.'] },
				{ key: 'kr-defendable', name: 'Defendable', text: ['On [Engage|order-engage], charged by an enemy whose every cover line to it crosses this: it fights as the attacker.'] },
				{ key: 'kr-ingress', name: 'Ingress / Door', text: ['Move through it as if it weren\'t there.'] },
				{ key: 'kr-strategic', name: 'Strategic', text: ['Control it: +1 CP when generating Command Points.'] },
				{ key: 'kr-scalable', name: 'Scalable', text: ['As the [Scalable|terrain-scalable] rule under Terrain.'] }
			]
		},
		{
			id: 'jungle', title: 'Jungle Warfare', icon: 'fa-leaf', kind: 'defs', draw: 'Jungle Card',
			intro: 'White Dwarf 495. Before the game the winner of a roll-off draws a card (or rolls a D6); it affects both sides all game. Variant: both players draw and both cards apply.',
			items: [
				{ key: 'jg-brainleaf', name: '1 \u00b7 Catachan Brainleaf', text: ['An operative that didn\'t [Move|action-move], [Charge|action-charge] or [Fall Back|action-fall-back] in its activation gets a token: next Turning Point it activates after all friendly operatives without one.'] },
				{ key: 'jg-devil', name: '2 \u00b7 Catachan Devil', text: ['At the start of each Firefight phase, the player with the initiative rolls a D6. Count activations from the start of the phase, both players\' together: the operative activated at that number is attacked, or the last one if there are fewer. When it is activated, roll another D6: 1-2 nothing happens, 3-5 it suffers D3+2 mortal wounds, 6 it suffers D6+2.'] },
				{ key: 'jg-spiker', name: '3 \u00b7 Spiker', text: ['After shooting, an operative gets a Spiker token; shots at it gain [MW1|rule-mwx] and remove the token.'] },
				{ key: 'jg-traps', name: '4 \u00b7 Hidden Traps', text: ['A [Move|action-move] and a [Dash|action-dash] in one activation: 1 mortal wound on a 3+.'] },
				{ key: 'jg-creepers', name: '5 \u00b7 Hanging Creepers', text: ['Ending an activation within {circle} of an objective marker: on a 3+ its APL counts 1 less for it until its next activation.'] },
				{ key: 'jg-ptera', name: '6 \u00b7 Ptera-squirrel', text: ['Within {square} of an objective marker: worsen BS and WS by 1. This is not added to the penalty for being [injured].'] }
			]
		},
		{
			id: 'spec-ops', title: 'Spec Ops Campaign', icon: 'fa-medal', kind: 'steps',
			intro: 'A checklist for players who have these rules. XP, Battle Honours and Battle Scars are on each operative card (Show Spec Ops in a roster\'s menu); the Casualty and Recovery tests are in After the Battle on the [Play|dashboard.html] page.',
			items: [
				{ key: 'so-before', name: 'Before a match', text: ['May remove an operative or strategic asset; buy pre-game requisitions; start a new Spec Op if needed.'] },
				{ key: 'so-play', name: 'Play the match', text: ['As matched play, but: equipment only from your stash, Tac Ops from any one archetype (up to three faction ones), and your team can be smaller than its list says. Play your Spec Op\'s next operation.', 'Each player adds up the Battle Honours of the operatives they are using and their strategic assets. For every 2 your total is lower than your opponent\'s, choose one: 1 more CP, or 2 more equipment points for this battle.', 'After the battle, each operative gains 1 XP if it incapacitated any enemies (1 in all, not 1 for each), and 1 XP if it performed any mission action other than Operate Hatch or scored VP by controlling an objective marker (1 in all). Each time you met a Tac Op condition, one operative that scored it gains 1 XP.'] },
				{ key: 'so-update', name: 'Update dataslates', text: ['In order: a Casualty test for each incapacitated operative (on a 1, a Battle Scar; on a 2+, it gains 3 XP at most); XP and Battle Honours; a Recovery test for each operative with an older Battle Scar (roll a D6 and add 1 for each battle in a row it has rested, that is, was not picked: on a 5+, remove one older scar); complete your operation. Then +1 Requisition point (5 at most) and buy requisitions.', 'For each MEDIC operative that you picked for the battle and that wasn\'t incapacitated in it, you can re-roll one Casualty test.'] },
				{ key: 'so-after', name: 'After a match', text: ['Buy post-game requisitions; may abandon a Spec Op.'] }
			]
		},
		{
			id: 'allied-games', title: 'Allied Games (4 players)', icon: 'fa-users', kind: 'defs',
			intro: 'A checklist for players who have these rules. Two teams of two with the Annual 2022 multiplayer rules.',
			items: [
				{ key: 'ag-setup', name: 'Set-up', text: ['Mission: D3 on Annual 2022 Table 2. Each rolls a D6: the team with the higher total has initiative, each team\'s higher roller leads.', 'Order: leaders first (initiative team first), then the others. In that order, each player picks a drop zone and sets up. The second player\'s can\'t be next to the first player\'s. The third player\'s must be next to the first player\'s (they are allies). The fourth player has the one that is left.'] },
				{ key: 'ag-play', name: 'Play', text: ['No Scouting and no Tac Ops; the team shares its VP, up to 18 per player from the mission.', 'Activate in player order; each later Turning Point, roll again for initiative and swap leaders. Own CP each; ploys never target allies.'] }
			]
		},
		{
			id: 'house-rules', title: 'House Rules', icon: 'fa-home', kind: 'defs',
			intro: 'A checklist for players who have these rules. Optional, from the KT21 House Rules sheet.',
			items: [
				{ key: 'hr-house-rules', name: 'If agreed', text: ['Six Tac Ops from all your archetypes plus faction ones.', 'Dataslates of up to 24 operatives.', 'No 2 VP for painting (18 VP at most).'] }
			]
		}
	];

	var ITD_KEY = 'ktdash21.rules.itd';
	// The new Rules page is taking this visitor over: js/kt21-pages.js, the first script of the page, has asked the
	// browser for it. Until the browser gets there this page goes on building itself, and nothing it does by itself
	// in that time is the visitor's choice. isNew and pageOf are that script's own answers; an address with old=1 is
	// the one it never hands over. Asked once, when this file is read.
	var LEAVING = (function () {
		var pages = window.KT21Pages;
		try {
			return !!pages && pages.isNew(pages.pageOf(location.pathname)) === true &&
				location.search.replace(/^\?/, '').split('&').indexOf('old=1') < 0;
		} catch (e) {
			return false;
		}
	})();
	var byKey = {};
	var sectionOf = {};
	SECTIONS.forEach(function (s) {
		s.items.forEach(function (it) {
			byKey[it.key] = it;
			sectionOf[it.key] = s;
		});
	});
	// links that name a section rather than one rule
	var SECTION_LINKS = { orders: 'orders', actions: 'actions', 'turning-points': 'turning-points', 'line-of-sight': 'line-of-sight' };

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
			if (key && /^[\w-]+\.html(#[\w=%-]*)?$/.test(key)) {
				return '<a href="' + key + '">' + text + '</a>';
			}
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
				'<button type="button" class="btn btn-primary btn-sm rdraw-btn" data-n="1"><i class="fas fa-dice fa-fw"></i> Draw a ' + esc(s.draw) + '</button> ' +
				'<button type="button" class="btn btn-secondary btn-sm rdraw-btn" data-n="2">Draw Two</button> ' +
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
		} else if (s.kind === 'tokens') {
			body += '<div class="rtokens">' + s.items.map(function (it) {
				return '<div' + itemAttrs(it, 'rtoken') + '><div class="rtoken-imgs">' + (it.img || []).map(function (n) {
					return '<img class="rtoken-img" src="img/tokens/' + esc(n) + '.webp" alt="" loading="lazy">';
				}).join('') + '</div><div><div class="rname">' + markup(it.name) + '</div><ul class="rtext">' + lines(it.text) + '</ul></div></div>';
			}).join('') + '</div>';
		} else {
			body += '<div class="rdefs">' + s.items.map(function (it) {
				return '<div' + itemAttrs(it, 'rdef') + '><div class="rname">' + markup(it.name) + badge(it) + '</div><ul class="rtext">' + lines(it.text) + '</ul></div>';
			}).join('') + '</div>';
		}
		if (s.flow) {
			body += '<div class="rflow" data-flow="' + esc(s.flow) + '"></div>';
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
				visible: { short: 'Visible?', q: 'Can the shooter\'s head see any part of the target\'s model (not its base)?', help: 'The shooter needs an [Engage|order-engage] order and no enemy within its [engagement range], unless a rule says otherwise.', answers: [['Yes', 'friendly'], ['No', 'r-not-visible']] },
				friendly: { short: 'One of yours within {tri} of it?', q: 'Is any of your operatives, the shooter included, within [engagement range] of the target?', help: 'Within {tri}, and one of the two can see the other. A rule that lets the shooter shoot while within engagement range says whom it can target.', answers: [['No', 'order'], ['Yes', 'r-friendly']] },
				order: { short: 'Order', q: 'What [order|orders] does the target have?', answers: [['Engage', 'cone', 'engage'], ['Conceal', 'cone', 'conceal']] },
				cone: { short: 'Heavy terrain in the fire cone?', q: 'Draw a fire cone from any part of the shooter\'s base to every part of the target\'s base. Does [heavy terrain|terrain-heavy] cross it?', help: 'The lines of the cone are the cover lines. One that passes over terrain doesn\'t cross it. If the target is on a [Vantage Point|terrain-vantage], leave out its floor and the parts of it lower than the target. Into the Dark: count a [wall|terrain-wall] only where the cone crosses its end or corner. If the whole cone crosses a wall, the target can\'t be shot.', answers: [['No', 'clear'], ['Yes', 'far']] },
				far: { short: 'Crossed more than {circle} from the target?', q: 'Does the fire cone cross heavy terrain at any point more than {circle} from the target?', help: 'Any point counts, not only the nearest, on every piece of heavy terrain.', answers: [['No', 'clear'], ['Yes', 'near']] },
				near: { short: 'All of that within {tri} of the shooter?', q: 'Is every such point within {tri} of the shooter?', help: 'Only the parts within {tri} of the shooter don\'t obscure.', answers: [['Yes', 'clear'], ['No', 'r-obscured']] },
				clear: { auto: function (order) { return order === 'engage' ? 'r-target' : 'apart'; } },
				apart: { short: 'More than {circle} apart?', q: 'Not [obscured]. Are the shooter and the target more than {circle} apart?', answers: [['No', 'r-target'], ['Yes', 'incover']] },
				incover: { short: 'Target within {tri} of cover?', q: 'Is the target within {tri} of a point where a cover line crosses terrain or another operative\'s base?', help: '[Heavy|terrain-heavy] or [light|terrain-light] terrain. Another operative counts only if it is itself in line of sight. A target on a [Vantage Point|terrain-vantage] can\'t use its floor or the parts of it lower than itself.', answers: [['Yes', 'r-cover'], ['No', 'r-target']] },
				'r-not-visible': { result: 'no', title: 'Not visible', text: 'It can\'t be selected as a target.' },
				'r-friendly': { result: 'no', title: 'Too close to one of yours', text: 'It can\'t be selected as a target.' },
				'r-obscured': { result: 'no', title: 'Obscured', text: 'It can\'t be selected as a target.' },
				'r-cover': { result: 'no', title: 'In cover on a Conceal order', text: 'It can\'t be selected as a target, unless you shoot from a [Vantage Point|terrain-vantage] and its rule applies, or with an [Indirect|rule-indirect] weapon.' },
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
					return '<button type="button" class="btn btn-primary btn-sm rflow-answer" data-i="' + i + '">' + esc(a[0]) + '</button>';
				}).join('') + '</div>';
		}
		if (st.path.length) {
			html += '<div class="rflow-tools"><button type="button" class="btn btn-secondary btn-sm rflow-back"><i class="fas fa-undo fa-fw"></i> Back</button> ' +
				'<button type="button" class="btn btn-secondary btn-sm rflow-restart"><i class="fas fa-redo fa-fw"></i> Start Again</button></div>';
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
	var popAt = null; // where the clicked words are in the page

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
		// A term inside the box: the next rule takes its place
		if (!pop || !pop.contains(anchor)) {
			var r = anchor.getBoundingClientRect();
			popAt = { left: r.left + window.scrollX, top: r.top + window.scrollY, bottom: r.bottom + window.scrollY };
		}
		closePop();
		pop = document.createElement('div');
		pop.className = 'rpop';
		pop.setAttribute('role', 'dialog');
		pop.innerHTML = '<button type="button" class="rpop-close" aria-label="Close">&times;</button>' + ruleHtml(key) +
			'<div class="rpop-actions"><a href="#' + esc(SECTION_LINKS[key] || key) + '" class="rpop-goto"><i class="fas fa-arrow-right fa-fw"></i> Show in the rules</a></div>';
		document.body.appendChild(pop);
		var w = pop.offsetWidth;
		var h = pop.offsetHeight;
		var left = Math.min(Math.max(8, popAt.left - 20), window.scrollX + document.documentElement.clientWidth - w - 8);
		var top = popAt.bottom + 6;
		if (popAt.bottom - window.scrollY + h + 12 > window.innerHeight && popAt.top - window.scrollY > h + 12) {
			top = popAt.top - h - 6;
		}
		pop.style.left = left + 'px';
		pop.style.top = top + 'px';
		pop.querySelector('.rpop-close').focus();
	}

	// Without the smooth movement where the browser knows the word; an old browser takes the plain call
	function show(el, block, smooth) {
		try {
			el.scrollIntoView({ behavior: smooth ? 'smooth' : 'instant', block: block });
		} catch (e) {
			el.scrollIntoView(block === 'start');
		}
	}

	// Whoever arrives at a rule from another page gets a page that is still being laid out. The fonts come after the first
	// drawing and make the text above the rule 120 to 430px shorter (measured), while a glide ends where the rule stood
	// when it began: with fonts that came during the glide the page went that much too far. So it goes to the rule at
	// once, and finds the place again when the fonts are in and when the page has loaded, but never once the visitor
	// has moved the page himself.
	function settle(el, block) {
		var moved = false;
		// The browser goes to the rule of the address by itself as well. The style sheet made that a glide, and what was
		// left of it moved the page after the last look below. Links inside the page ask for their glide themselves (show).
		document.documentElement.style.scrollBehavior = 'auto';
		['wheel', 'touchstart', 'mousedown', 'keydown'].forEach(function (type) {
			window.addEventListener(type, function () { moved = true; }, { capture: true, passive: true });
		});
		function again() {
			if (!moved) {
				show(el, block, false);
			}
		}
		if (document.fonts && document.fonts.ready) {
			document.fonts.ready.then(again);
		}
		if (document.readyState !== 'complete') {
			window.addEventListener('load', again);
		}
	}

	// arriving: from another page or a bookmark, when the page opens
	function reveal(key, arriving) {
		var el = document.getElementById(key);
		if (!el) {
			return;
		}
		// a rule inside the Into the Dark section, or hidden by the search, is shown first
		if (el.closest('.ritd-only') && !itdOn()) {
			setItd(true);
		}
		var input = document.getElementById('rulesSearch');
		if (input && input.value && el.closest('.rhidden')) {
			input.value = '';
			filter();
		}
		var d = el.closest('details');
		if (d) {
			d.open = true;
		}
		// a section, or anything taller than half the window, starts at its top (below the nav)
		var tall = el.classList.contains('rsection') || el.offsetHeight > window.innerHeight / 2;
		show(el, tall ? 'start' : 'center', !arriving);
		if (arriving) {
			settle(el, tall ? 'start' : 'center');
		}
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

	// own: the visitor ticked the box himself
	function setItd(on, own) {
		document.body.classList.toggle('rules-itd', !!on);
		var box = document.getElementById('rulesItd');
		if (box) {
			box.checked = !!on;
		}
		if (own || !LEAVING) {
			try {
				localStorage.setItem(ITD_KEY, on ? '1' : '0');
			} catch (e) { /* private mode */ }
		}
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
			// Searching opens the sections with results; afterwards they are as they were
			if (words.length && sec._was === undefined) {
				sec._was = sec.open;
			}
			if (words.length && shown) {
				sec.open = true;
			} else if (!words.length && sec._was !== undefined) {
				sec.open = sec._was;
				sec._was = undefined;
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
		// On a phone only the guide starts open: the closed sections are the list of contents
		if (window.matchMedia('(max-width: 767.98px)').matches) {
			Array.prototype.forEach.call(root.querySelectorAll('.rsection'), function (d) { d.open = d.id === 'first-game'; });
		}
		Array.prototype.forEach.call(root.querySelectorAll('.rflow'), renderFlow);
		// copies built without the token pictures just show the token names
		Array.prototype.forEach.call(root.querySelectorAll('.rtoken-img'), function (img) {
			img.addEventListener('error', function () { img.parentNode.removeChild(img); });
		});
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

		document.getElementById('rulesItd').addEventListener('change', function () { setItd(this.checked, true); });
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
			reveal(decodeURIComponent(location.hash.slice(1)), true);
		}
	}

	if (document.readyState === 'loading') {
		document.addEventListener('DOMContentLoaded', init);
	} else {
		init();
	}
})();
