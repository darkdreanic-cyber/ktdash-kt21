/*
 * KTDash Offline: the Rules page. Its content comes from "The Kill Team '21 Reference" (v1.1) and
 * its "Into the Dark add-on" (v1.2), the two reference sheets in the Kill Team 2021 folder.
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
				{ key: 'cover', name: 'In cover', text: ['Operative within {tri} of terrain or other operative that cover line crosses.', 'Operatives not within {circle} of each other.'] },
				{ key: 'obscured', name: 'Obscured', text: ['Further than {circle} from [heavy terrain|terrain-heavy] that cover line crosses, and shooter not within {tri} of the terrain.'] },
				{ key: 'itd-large-operatives', name: 'Shooting past large operatives', itdOnly: true, text: ['Roll one less attack dice when shooting crosses operatives on [Engage|order-engage] order with a Wounds characteristic of 6 or more, unless in base contact.'] }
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
				{ key: 'action-charge', name: 'Charge', ap: '1AP', text: ['Move up to move characteristic +{circle}. Must finish within [engagement range].', 'Not after [Move|action-move], [Fall Back|action-fall-back] or [Dash|action-dash], not if on a [Conceal|order-conceal] order and not if already within [engagement range].'] },
				{ key: 'action-fall-back', name: 'Fall Back', ap: '2AP', text: ['Move up to move characteristic. Must start within and finish outside of [engagement range].', 'Not after [Move|action-move] or [Charge|action-charge].'] },
				{ key: 'action-dash', name: 'Dash', ap: '1AP', text: ['Move up to {square}.', 'Not after [Charge|action-charge] and not within [engagement range].'] },
				{ key: 'action-pick-up', name: 'Pick Up', ap: '1AP', text: ['Remove objective marker from kill zone to carry it.', 'Not within [engagement range].'] },
				{ key: 'action-shoot', name: 'Shoot', ap: '1AP', text: ['Not on a [Conceal|order-conceal] order, not within [engagement range].', 'Attacker rolls **A**ttack dice, compares against **BS**.', 'Defender rolls **DF** dice, compares against **SV**.', 'Apply unsaved hits as **D**amage to defender.'] },
				{ key: 'action-fight', name: 'Fight', ap: '1AP', text: ['Must be within [engagement range].', 'Improve **WS** by 1 for each friendly operative within {tri} of the enemy operative and not within {tri} of any other enemy.', 'Both players roll **A**ttack dice, compare against **WS**.', 'Alternate either **Strike** or **Parry** until no more hits to resolve or an operative is incapacitated, attacker goes first.'] },
				{ key: 'action-pass', name: 'Pass', ap: '1AP', text: ['Can be repeated in the same activation.'] },
				{ key: 'action-overwatch', name: 'Overwatch', ap: 'if no ready operatives', text: ['Perform a shooting attack, but worsen BS by 1.', 'Only on [Engage|order-engage] order and not within [engagement range].'] },
				{ key: 'action-guard', name: 'Guard', ap: '1AP', itdOnly: true, text: ['After an enemy action, interrupt with [Overwatch|action-overwatch], [Fight|action-fight] or point-blank overwatch.', 'Point-blank overwatch is an [Overwatch|action-overwatch] within [engagement range], but the operative loses the ability to fight in combat for the remainder of the enemy activation.', '**Guard** ends when an enemy is within [engagement range], the order changes to [Conceal|order-conceal] or at the end of the Turning Point.'] },
				{ key: 'action-hatchway-fight', name: 'Hatchway Fight', ap: '1AP', itdOnly: true, text: ['[Fight|action-fight] when not within [engagement range].', 'Base must touch the access point.', 'Enemy on the other side of and within {circle} of the access point.'] },
				{ key: 'action-operate-hatch', name: 'Operate Hatch', ap: '1AP', itdOnly: true, text: ['Open or close a [Hatchway|terrain-hatchway] within {tri}.', 'Can be used during a [Move|action-move] or [Dash|action-dash].'] }
			]
		},
		{
			id: 'special-rules', title: 'Weapon Special Rules', icon: 'fa-crosshairs', kind: 'table',
			items: [
				{ key: 'rule-apx', name: 'APx', text: ['Remove x defence dice from target before roll.'] },
				{ key: 'rule-barrage', name: 'Barrage', text: ['Cover is measured from above.'] },
				{ key: 'rule-balanced', name: 'Balanced', text: ['Can re-roll one attack dice.'] },
				{ key: 'rule-blast', name: 'Blast x', text: ['After shooting do shooting attacks against all operatives within x, no [Overwatch|action-overwatch].'], itd: ['Attacks gain [Lethal 5+|rule-lethal].'] },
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
				{ key: 'terrain-drop', name: 'Drop', text: ['Within {tri} of climbable part of terrain. Round vertical distance DOWN to nearest {circle}.'] },
				{ key: 'terrain-jump', name: 'Jump', text: ['Roll 2+ to move between two terrain features, within {square} horizontally and {circle} vertically.'] },
				{ key: 'terrain-wall', name: 'Wall', itdOnly: true, text: ['[Heavy|terrain-heavy], but provides obscuring or [cover] only when the cover line crosses the end or corner of the wall.', 'Cannot be moved over or through, regardless of other rules.'] },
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
		}
	];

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
		return ' id="' + esc(it.key) + '" class="ritem ' + cls + (it.itdOnly ? ' ritd-only' : '') + '" data-search="' + esc(searchText(it)) + '"';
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
		} else {
			body += '<div class="rdefs">' + s.items.map(function (it) {
				return '<div' + itemAttrs(it, 'rdef') + '><div class="rname">' + markup(it.name) + badge(it) + '</div><ul class="rtext">' + lines(it.text) + '</ul></div>';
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
