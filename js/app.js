/* KTDash Offline (Kill Team 2021): adapted by build.py from the original js/app.js */
const APIURL = "api/";
const APITimeout = 30000;

// Data the page prepared before AngularJS started (KTLocal.preloaded in js/local-api.js).
// It is held in an object, not in <body> attributes, so that a name containing {{ }} is never compiled.
// getPreload returns JSON text, as the attributes did, or null when there is none (or it was cleared).
function getPreload(name) {
	var p = window.KTLocal && window.KTLocal.preloaded;
	if (!p || !Object.prototype.hasOwnProperty.call(p, name)) return null;
	var json = JSON.stringify(p[name]);
	return json === undefined ? null : json;
}

function clearPreload(name) {
	var p = window.KTLocal && window.KTLocal.preloaded;
	if (p) delete p[name];
}

// escHtml(): text as it has to be written into HTML
function escHtml(text) {
	return String(text == null ? '' : text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

// KTPloys: the Strategic Ploys a roster has in play. They are saved as roster.ployids, a comma-separated list.
// Ids are compared whole, never as pieces of text: some teams have one id inside another (EP in REP, CA in BFCA).
// Nothing in here needs AngularJS or the page: kt-app/tests/kt21-ploys.test.ts runs it.
var KTPloys = (function() {
	function list(ployids) {
		return String(ployids || '').split(',').filter(Boolean);
	}

	// set()
	// The saved list with one ploy added or removed
	function set(ployids, ployid, active) {
		let ids = list(ployids);
		if (!active) {
			ids = ids.filter((id) => id !== ployid);
		} else if (!ids.includes(ployid)) {
			ids.push(ployid);
		}
		return ids.join(',');
	}

	// show()
	// Ticks or unticks the ploy, and lists it with the abilities of every operative in the roster or takes it off
	function show(roster, ploy, active) {
		ploy.active = active;
		let title = "[SP] " + ploy.ployname;
		for (let op of roster.operatives) {
			let listed = op.abilities.some((ab) => ab.title == title);
			if (active && !listed) {
				op.abilities.push({ title: title, description: "<em>Strategic Ploy<br/></em>" + ploy.description });
			} else if (!active && listed) {
				op.abilities = op.abilities.filter((ab) => ab.title != title);
			}
		}
	}

	// restore()
	// Shows the saved ploys of a roster that was just loaded, and drops ids that are not a Strategic Ploy of its
	// kill team (left behind by the old matching). Saves nothing: returns true if any were dropped.
	function restore(roster) {
		let ploys = (roster.killteam && roster.killteam.ploys && roster.killteam.ploys.strat) || [];
		if (ploys.length == 0) return false;
		let ids = list(roster.ployids);
		let known = ids.filter((id) => ploys.some((ploy) => ploy.ployid === id));
		ploys.forEach((ploy) => show(roster, ploy, known.includes(ploy.ployid)));
		if (known.length == ids.length) return false;
		roster.ployids = known.join(',');
		return true;
	}

	return { set: set, show: show, restore: restore };
})();

// KTStats: what a card shows for an operative, worked out from its datacard every time.
// The shown Movement, hit rolls and Wounds are never edited in place, so they cannot drift from the datacard.
// Nothing in here needs AngularJS or the page: kt-app/tests/kt21-injured.test.ts runs it.
var KTStats = (function() {
	// deriveOp()
	// Works out the stats, weapons and Wounds of the specified operative (one of the specified roster's operatives).
	// options:
	//	mods			Apply the operative's equipment to its stats (setting "applyeqmods")
	//	dashboard		In a game: an operative below half its Wounds is injured
	//	closeQuarters	Add the close quarters rules (setting "closequarters")
	//	circle			The [CIRCLE] symbol as it is written in the operative's Movement
	function deriveOp(op, roster, options) {
		if (options.mods || options.dashboard) {
			// Strategic Ploys in play are listed with the abilities, and are not on the datacard
			let ploys = op.abilities.filter((ab) => ab.title.startsWith("[SP] "));
			resetOperativeToBase(op);
			op.abilities = op.abilities.concat(ploys);
			resetEquipmentWeapons(op, roster);
		}
		if (options.mods) {
			applyEquipment(op, roster, options);
		} else {
			// Keep the weapons in the datacard's order, as they were loaded
			let order = op.baseoperative.weapons.map((wep) => wep.wepid);
			op.weapons.sort((a, b) => order.indexOf(a.wepid) - order.indexOf(b.wepid));
		}
		if (options.closeQuarters) {
			applyCloseQuarters(op);
		}
		settleWounds(op);
		if (options.dashboard) {
			op.isinjured = op.curW < parseInt(op.W) / 2 && canBeInjured(op, roster) ? 1 : 0;
			if (op.isinjured) {
				applyInjury(op, options.circle);
			}
		}
		if (op.allweapons) {
			// "Show all" is on: the weapons the operative has are listed there as well
			op.allweapons = op.allweapons.map((wep) => op.weapons.find((own) => own.wepid === wep.wepid && own.weptype === wep.weptype) || wep);
		}
	}

	// resetOperativeToBase()
	// Puts the operative's stats, abilities, actions and weapons back to its datacard
	function resetOperativeToBase(op) {
		op.M   = op.baseoperative.M;
		op.APL = op.baseoperative.APL;
		op.GA  = op.baseoperative.GA;
		op.DF  = op.baseoperative.DF;
		op.SV  = op.baseoperative.SV;
		op.W   = op.baseoperative.W;
		
		// Reset this operative's Abilities and Unique Actions
		op.abilities = JSON.parse(JSON.stringify(op.baseoperative.abilities));
		op.uniqueactions = JSON.parse(JSON.stringify(op.baseoperative.uniqueactions));
		
		// Reset this operative's weapons to their base definitions
		//console.log("   Resetting weapons");
		op.weapons = [];
		let wepids = op.wepids.split(",");
		for (let opwepidnum = 0; opwepidnum < wepids.length; opwepidnum++) {
			let wepid = wepids[opwepidnum];
			
			// Find this weapon in the base operative's weapons
			for (let baseopwepnum = 0; baseopwepnum < op.baseoperative.weapons.length; baseopwepnum++) {
				let baseopwep = op.baseoperative.weapons[baseopwepnum];
				if (baseopwep.wepid == wepid) {
					// Found the weapon, reset its stats
					////console.log("      Resetting weapon to base stats");
					let opwep = JSON.parse(JSON.stringify(baseopwep));
					op.weapons.push(opwep);
				}
			}
		}
	}

	// resetEquipmentWeapons()
	// Takes the weapons that come with the operative's equipment from the kill team's equipment list again
	function resetEquipmentWeapons(op, roster) {
		let all = (roster && roster.killteam && roster.killteam.equipments) || [];
		for (let i = 0; i < op.equipments.length; i++) {
			let eq = op.equipments[i];
			let base = eq.weapon && all.find((e) => e.weapon && e.eqid === eq.eqid && e.fireteamid === eq.fireteamid && e.opid === eq.opid);
			if (base) {
				if (base === eq) {
					// Never change the list itself
					eq = op.equipments[i] = Object.assign({}, eq);
				}
				eq.weapon = JSON.parse(JSON.stringify(base.weapon));
			}
		}
	}

	// applyEquipment()
	// Applies the operative's equipment to its stats and weapons
	function applyEquipment(op, roster, options) {
		// Roster-level equipments (kt24) apply to this operative too if this is the dashboard
		let rostereqs = roster.edition == 'kt24' && options.dashboard ? roster.rostereqs.filter((eq) => eq.selected) : [];
		let isWeapon = (eq) => eq.eqtype == "Weapon";
		let isOther = (eq) => eq.eqtype != "Weapon";

		// Weapons first: this ensures that WepMods get applied to Weapon equipments
		[].concat(op.equipments.filter(isWeapon), rostereqs.filter(isWeapon), op.equipments.filter(isOther), rostereqs.filter(isOther))
			.forEach((eq) => applyEqToOp(op, eq, options.circle));
	}

	// applyEqToOp()
	// Applies one equipment to the operative
	function applyEqToOp(op, eq, circle) {
		//console.log("      Applying equipment " + eq.eqid + " to " + op.opname + ":\r\n " + JSON.stringify(eq));
		/*
		if (eq.eqtype.toLowerCase().includes("ability")) {
			let ab = {
				title: eq.eqname,
				description: eq.eqdescription
			};
			op.abilities.push(ab);
			//eq.autoapplied = true;
		}
		
		if (eq.eqtype.toLowerCase().includes("action")) {
			// Parse the AP cost of this unique action
			let ap = 1;
			if (eq.eqdescription.includes("0 AP")) {
				ap = 0;
			}
			if (eq.eqdescription.includes("1 AP")) {
				ap = 1;
			}
			if (eq.eqdescription.includes("2 AP")) {
				ap = 2;
			}
			let ua = {
				title: eq.eqname,
				description: eq.eqdescription,
				AP: ap
			};
			op.uniqueactions.push(ua);
			//eq.autoapplied = true;
		}
		*/

		if (op.edition == 'kt24' && eq.eqtype.toLowerCase().includes("weapon")) {
			//console.log("Giving eq wep " +  eq.eqname + " to op " + op.opname);
			// Make a deep-copy clone of the equipment weapon - This ensures that modifications to the weapon only apply to a single op (e.g. injured)
			op.weapons.push(JSON.parse(JSON.stringify(eq.weapon)));
		}

		if (eq.opid == op.opid || eq.opid == '' || ("," + eq.opid + ",").includes("," + op.opid + ",")) {
			if (eq.eqtype.toLowerCase().includes("wepmod")) {
				let wepstomod = [];
				if (eq.eqvar1.startsWith("weptype:")) {
					// Mod applies to a specific weapon type
					let weptype = eq.eqvar1.replace("weptype:", "");
					
					// Find the weapon that has this type that this operative is equipped with
					for (let opwepnum = 0; opwepnum < op.weapons.length; opwepnum++) {
						let opwep = op.weapons[opwepnum];
						if (opwep.weptype == weptype) {
							// This is the one
							wepstomod.push(opwep);
						}
					}
				} else if (eq.eqvar1.startsWith("wepid:")) {
					// Mod applies to a specific weapon id
					let wepid = eq.eqvar1.replace("wepid:", "");
					
					// Find the weapon that has this ID that this operative is equipped with
					for (let opwepnum = 0; opwepnum < op.weapons.length; opwepnum++) {
						let opwep = op.weapons[opwepnum];
						if (("," + wepid + ",").includes("," + opwep.wepid + ",")) {
							// This is the one
							wepstomod.push(opwep);
						}
					}
				} else if (eq.eqvar1.startsWith("wepname:")) {
					// Mod applies to a specific weapon name
					let wepname = eq.eqvar1.replace("wepname:", "");
					
					// Find the weapons that has this name that this operative is equipped with
					for (let opwepnum = 0; opwepnum < op.weapons.length; opwepnum++) {
						let opwep = op.weapons[opwepnum];
						if (opwep.wepname.toLowerCase().includes(wepname.toLowerCase())) {
							// This is the one
							wepstomod.push(opwep);
						}
					}
				}
				
				if (wepstomod.length > 0) {
					// We found the weapons to modify, now apply the mod to those weapons
					for (let weptomodnum = 0; weptomodnum < wepstomod.length; weptomodnum++) {
						let weptomod = wepstomod[weptomodnum];
						//eq.autoapplied = true;
						let mods = eq.eqvar2.split("|");
						for (let modnum = 0; modnum < mods.length; modnum++) {
							let mod = mods[modnum];
							let modstat = mod.split(":")[0];
							let modval = mod.split(":")[1];
							switch(modstat) {
								case "A":
									// Udpate Attacks
									for (let pnum = 0; pnum < weptomod.profiles.length; pnum++) {
										weptomod.profiles[pnum].A = parseInt(weptomod.profiles[pnum].A) + parseInt(modval);
									}
									break;
								case "SR":
									// New special rule - Loop through the weapon's profiles and add this special rule to them
									for (let pnum = 0; pnum < weptomod.profiles.length; pnum++) {
										if (weptomod.profiles[pnum].SR != '') {
											weptomod.profiles[pnum].SR += ", "
										}
										weptomod.profiles[pnum].SR += modval;
									}
									break;
								case "D":
									// Upgrade damage - Loop through the weapon's profiles and update their damage
									for (let pnum = 0; pnum < weptomod.profiles.length; pnum++) {
										let origD = weptomod.profiles[pnum].D;
										let orignormalD = parseInt(origD.split("/")[0]);
										let origcriticalD = parseInt(origD.split("/")[1]);
										
										let modnormalD = parseInt(modval.split("/")[0]);
										let modcriticalD = parseInt(modval.split("/")[1]);
										
										let newD = (orignormalD + modnormalD) + "/" + (origcriticalD + modcriticalD);
										
										weptomod.profiles[pnum].D = newD;
									}
									break;
								case "BS":
									// Upgrade BS - Loop through the weapon's profiles and upgrade their BS
									for (let pnum = 0; pnum < weptomod.profiles.length; pnum++) {
										let origBS = weptomod.profiles[pnum].BS;
										if (modval.startsWith("-")) {
											// Improve (reduce) BS for this weapon
											let newBS = (parseInt(origBS.replace("+", "")) - parseInt(modval.replace("-", ""))) + "+";
											weptomod.profiles[pnum].BS = newBS;
										} else if (modval.startsWith("+")) {
											// Impair (increase) BS for this weapon
											let newBS = (parseInt(origBS.replace("+", "")) + parseInt(modval.replace("+", ""))) + "+";
											weptomod.profiles[pnum].BS = newBS;
										} else {
											// Replace BS for this weapon
											weptomod.profiles[pnum].BS = modval;
										}
									}
								default:
									break;
							}
						}
					}
				}
			}
			
			if (eq.eqtype.toLowerCase().includes("opmod")) {
				// Pick the characteristic to mod
				let eqvar1s = eq.eqvar1.split(",");
				let eqvar2s = eq.eqvar2.split(",");
				let eqvar3s = eq.eqvar3.split(",");
				let eqvar4s = eq.eqvar4.split(",");

				for (let eqvaridx = 0; eqvaridx < eqvar1s.length; eqvaridx++) {
					switch (eqvar1s[eqvaridx]) {
						case "M":
							if (eqvar2s[eqvaridx].startsWith("+") || eqvar2s[eqvaridx].startsWith("-")) {
								if (!isNaN(op.M.replace('"', ''))) {
									// M is in inches (kt24), we can do math
									op.M = (parseInt(op.M.replace('"', '')) + parseInt(eqvar2s[eqvaridx])) + '"';
								} else {
									// M is in symbols (Kt21), we can't do math
									op.M += eqvar2s[eqvaridx];
								}
								//eq.autoapplied = true;
							}
							else if (eqvar2s[eqvaridx] == "-" + circle) {
								op.M = op.M.replace("2" + circle, "2" + circle + "*"); // Can't go below 2 [CIRCLE]
								op.M = op.M.replace("3" + circle, "2" + circle);
								op.M = op.M.replace("4" + circle, "3" + circle);
								op.M = op.M.replace("5" + circle, "4" + circle);
							}
							break;
						case "W":
							if (eqvar2s[eqvaridx].startsWith("+")) {
								// Only the maximum: settleWounds() sees to the current Wounds
								op.W = parseInt(op.W) + parseInt(eqvar2s[eqvaridx]);
								//eq.autoapplied = true;
							}
							break;
						case "APL":
							break;
						case "SV":
							//console.log("            SV");
							if (eqvar2s[eqvaridx] != "") {
								if (eqvar2s[eqvaridx].startsWith("+") || eqvar2s[eqvaridx].startsWith("-")) {
									let SV = parseInt(op.SV.replace("+", ""));
									op.SV = SV + parseInt(eqvar2s[eqvaridx]) + "+";
								}
								else {
									op.SV = eqvar2s[eqvaridx];
								}
							}
							break;
						case "DF":
							break;
						case "GA":
							break;
					}
				}
			}
		}
	}

	// applyCloseQuarters()
	// Adds Lethal 5+ to weapons with Blast X, Splash X and/or Torrent X
	function applyCloseQuarters(op) {
		allWeapons(op).forEach((wep) => wep.profiles.forEach((profile) => {
			let SR = profile.SR.toLowerCase();
			if (SR.indexOf("lethal") < 0 && (SR.indexOf("tor") > -1 || SR.indexOf("splash") > -1 || SR.indexOf("blast") > -1)) {
				profile.SR += ", Lethal 5+ (CQ)";
			}
		}));
	}

	// allWeapons()
	// Returns the operative's own weapons and those that come with its equipment
	function allWeapons(op) {
		return op.weapons.concat(op.equipments.filter((eq) => eq.weapon).map((eq) => eq.weapon));
	}

	// settleWounds()
	// The maximum can change under the current Wounds (+Wounds equipment is added or removed, or its setting is changed).
	// op.maxW is the maximum that op.curW was counted against, and is saved with it: together they tell how many Wounds were lost.
	function settleWounds(op) {
		let max = parseInt(op.W);
		if (isNaN(max)) {
			// No Wounds characteristic
			return;
		}
		let cur = parseInt(op.curW) || 0;
		let known = parseInt(op.maxW) > 0;
		// Saved before maxW was, so before 23 December 2026: counted on the datacard of that day. A card whose Wounds
		// were corrected since then keeps the number of that day as oldW (data/kt21.js)
		let card = parseInt(op.baseoperative.W);
		let oldCard = parseInt(op.baseoperative.oldW) || card;
		let lost = Math.max(0, (known ? parseInt(op.maxW) : max - card + oldCard) - cur);
		if (!known && cur == oldCard) {
			// The datacard's Wounds meant "undamaged", with or without +Wounds equipment
			lost = 0;
		}
		// Equipment neither revives nor incapacitates an operative
		op.curW = cur <= 0 ? 0 : Math.max(1, max - lost);
		op.maxW = max;
	}

	// changeWounds()
	// Adds to (or takes from) the current Wounds of an operative that went through deriveOp()
	function changeWounds(op, inc) {
		let max = parseInt(op.W); // NaN: no Wounds characteristic ("-"), so no maximum
		op.curW = Math.max(0, isNaN(max) ? op.curW + inc : Math.min(max, op.curW + inc));
	}

	// canBeInjured()
	// Returns a boolean indicating whether the specified operative can be injured (NOT DeathGuard, Talons/Custodes, Stalwart, etc.)
	function canBeInjured(op, roster) {
		let canNotBeInjured = 
			(op.factionid == 'CHAOS' && op.killteamid == 'DG') // Deathguard Disgustingly Resilient
			||
			(op.factionid == 'IMP' && op.killteamid == 'TOE' && op.fireteamid == 'CG') // Talons of the Emperor The Emperor's Chosen
			||
			((',' + op.eqids + ',').includes(',BH-STA-STA,')) // Battle Honour "Stalwart"
			||
			(op.factionid == 'CHAOS' && op.killteamid == 'DAEM' && op.fireteamid == 'PB') // Plaguebearers Disgustingly Resilient
			||
			(op.killteamid == 'KOM' && (',' + op.eqids + ',').includes(',RE-FB,')) // Kommandos Fungal Brew
			||
			(op.killteamid == 'CULT' && (',' + op.eqids + ',').includes(',BH-TR,')) // Chaos Cult Tainted Resilience
			||
			(op.killteamid == 'FELL' && (',' + op.eqids + ',').includes(',RE-GM,')) // Fellgor Ravagers Goremark
			;
		
		// Check roster equipments (kt24)
		if (roster && roster.rosterid == op.rosterid && roster.killteamid == 'PM24' && roster.rostereqs.filter((eq) => eq.selected == 1 && eq.eqid == 'PB').length > 0) {
			// This is a plague marine roster with the "Plague Bells" equipment, they cannot be injured
			canNotBeInjured = true;
		}
		
		return !canNotBeInjured;
	}

	// applyInjury()
	// Subtracts [CIRCLE] from the operative's Movement and worsens the BS/WS of its weapons by 1
	function applyInjury(op, circle) {
		op.M = injuredMove(op.M, circle);

		// Pathfinder Assault Grenadiers ignore modifiers to their BS/WS
		if (op.factionid == 'TAU' && op.killteamid == 'PF' && op.fireteamid == 'PF' && op.opid == 'AG') {
			return;
		}
		allWeapons(op).forEach((wep) => {
			// Ranged, melee and equipment weapons (E: grenades); psychic attacks (P) are not affected
			if (wep.weptype != "P") {
				wep.profiles.forEach((profile) => { profile.BS = injuredHit(profile.BS); });
			}
		});
	}

	// injuredMove()
	// 3[CIRCLE] becomes 2[CIRCLE]; it can't go below 2[CIRCLE], which gets a * instead
	function injuredMove(move, circle) {
		let num = parseInt(move);
		if (isNaN(num) || !move.startsWith(num + circle)) {
			return move;
		}
		let rest = move.substring((num + circle).length);
		return num > 2 ? (num - 1) + circle + rest : num + circle + "*" + rest.replace(/^\*/, "");
	}

	// injuredHit()
	// 3+ becomes 4+; 6+ stays 6+
	function injuredHit(hit) {
		return /^[1-5]\+$/.test(hit) ? (parseInt(hit) + 1) + "+" : hit;
	}

	return { deriveOp, changeWounds, canBeInjured, injuredMove, injuredHit };
})();

// KTOffer: which equipment is put on offer. The "Universal Equipment" items in data/kt21.js carry Kill Team 2024
// rules, so one is listed only where it is already selected: a roster that has one keeps it and can take it off.
// The same goes for an item an operative has although it is meant for others (mayTake).
// Nothing in here needs AngularJS or the page: kt-app/tests/kt21-offered.test.ts and kt21-limits.test.ts run it.
var KTOffer = (function() {
	// offered()
	// has: the operative (or roster) this list is for already has the equipment
	function offered(eq, has) {
		return eq.eqcategory !== 'Universal Equipment' || has;
	}

	// mayTake()
	// Who an item is for: everyone, one fire team, one operative of a fire team, or the operatives in its list
	function mayTake(eq, op) {
		// A list of operatives ("fireteamid/opid") decides alone; without one, the item's own two fields do
		if (Array.isArray(eq.onlyfor) && eq.onlyfor.length > 0) return eq.onlyfor.indexOf(op.fireteamid + '/' + op.opid) >= 0;
		return (eq.fireteamid == op.fireteamid && (eq.opid == op.opid || eq.opid == '')) || (eq.fireteamid == '' && eq.opid == '');
	}

	// trimRoster()
	// For a list of a whole team's equipment (print pages, the Dashboard's Opponent tab): what any of its
	// operatives has stays in it
	function trimRoster(roster) {
		if (!roster.killteam || !roster.killteam.equipments) return;
		let had = roster.operatives.flatMap((op) => String(op.eqids || '').split(','));
		roster.killteam.equipments = roster.killteam.equipments.filter((eq) => offered(eq, had.includes(eq.eqid)));
	}

	return { offered: offered, mayTake: mayTake, trimRoster: trimRoster };
})();

// KTPrinted: where a kill team's rules were printed, from data/kt21-sources.js, which only killteam.html loads.
// A page without that file, a team without a line and a line that is not text all give '': the page then draws
// nothing, not an empty line. The line is looked up when the page is drawn and is never part of a kill team or a
// roster, so nothing of it can be saved. kt-app/tests/kt21-sources.test.ts runs it.
var KTPrinted = {
	of: function(killteam) {
		var lines = window.KT21SOURCES;
		var key = killteam && killteam.factionid + '/' + killteam.killteamid;
		var line = lines && key && Object.prototype.hasOwnProperty.call(lines, key) ? lines[key] : '';
		return typeof line === 'string' ? line : '';
	}
};

// KTDrawings: our own drawing under a rule that needs a picture, from data/kt21-drawings.js.
// Looked up when the rule is shown, and never part of a roster, so nothing of it can be saved. '' when a rule has none.
// The id of an ability is not enough: it is only known together with its faction and kill team (eight Hunter Cadre cards, six of the Pathfinders).
var KTDrawings = {
	of: function(ab) {
		var all = window.KT21DRAWINGS;
		var key = ab && ab.factionid + '/' + ab.killteamid + '/' + ab.abilityid;
		return all && key && Object.prototype.hasOwnProperty.call(all.rules, key) ? all.drawings[all.rules[key]] || '' : '';
	}
};

// KTBacks: the back of a printed card has a fixed size and hides what is too long for it. Until all of a back shows, its longest
// rule goes to the list behind the cards, as a rule over 550 letters always has (initRosterForPrint).
// trim() needs neither the page nor AngularJS: kt-app/tests/print-cards.test.ts runs it.
var KTBacks = {
	see: '<em>(See Below)</em>',
	busy: false,
	// The letters of a rule on paper: the story text in some rules (class "noprint") stays on the screen
	length: function(rule) {
		return rule.description.replace(/<(\w+) class="noprint">[\s\S]*?<\/\1>/g, '').length;
	},
	// Moves rules of this operative to the list until tooHigh() says no, or no rule is left to move. Gives how many went
	trim: function(op, roster, tooHigh) {
		var moved = 0;
		while (tooHigh()) {
			var longest = null, list = null;
			[['abilities', 'longabilities'], ['uniqueactions', 'longuniqueactions']].forEach(function(kind) {
				(op[kind[0]] || []).forEach(function(rule) {
					if (KTBacks.length(rule) > 2 * KTBacks.see.length && (!longest || KTBacks.length(rule) > KTBacks.length(longest))) {
						longest = rule;
						list = roster[kind[1]];
					}
				});
			});
			if (!longest) return moved;
			if (!list.some(function(rule) { return rule.description == longest.description; })) {
				var copy = JSON.parse(JSON.stringify(longest));
				delete copy.$$hashKey; // AngularJS's own mark of the rule on the card
				list.push(copy);
			}
			longest.description = KTBacks.see;
			moved++;
		}
		return moved;
	},
	// Whether a back hides something on paper: a copy of it, out of sight, in the size and the letters of the print rules (css/styles.css)
	tooHigh: function(back, size) {
		var box = document.createElement('div');
		box.style.cssText = 'position: absolute; left: -9999px; top: 0; width: 15in; visibility: hidden; zoom: 50%; font-size: 24px;';
		var card = back.cloneNode(true);
		card.style.setProperty('width', size[0], 'important');
		card.style.setProperty('height', size[1], 'important');
		card.querySelectorAll('.noprint').forEach(function(e) { e.remove(); });
		// Bootstrap's h4 grows with the window: here as wide as a printed sheet of Letter (7.5in, 720px)
		card.querySelectorAll('h4').forEach(function(h) { h.style.fontSize = 'calc(1.275rem + 2.16px)'; });
		box.appendChild(card);
		document.body.appendChild(box);
		var body = card.querySelector('.card-body');
		// The words count, not the empty lines and the edge below them: those may run out of the card
		var edge = body.getBoundingClientRect().bottom, words = document.createTreeWalker(body, NodeFilter.SHOW_TEXT), range = document.createRange(), high = false;
		while (!high && words.nextNode()) {
			if (!words.currentNode.data.trim()) continue;
			range.selectNodeContents(words.currentNode);
			high = Array.prototype.some.call(range.getClientRects(), function(line) { return line.bottom > edge + 0.5; });
		}
		document.body.removeChild(box);
		return high;
	},
	// All backs of the page, once its letters are there. js/offline-boot.js waits while busy, then prints
	fit: function(scope) {
		var size = window.KTLocal.preloaded.cardsize;
		function done() { KTBacks.busy = false; }
		function all() {
			scope.myRoster.operatives.forEach(function(op) {
				var back = document.querySelector('.opcard[data-back="' + op.rosteropid + '"]');
				if (back) KTBacks.trim(op, scope.myRoster, function() { scope.$apply(); return KTBacks.tooHigh(back, size); });
			});
			scope.$apply();
		}
		KTBacks.busy = true;
		void document.body.offsetHeight; // asks for the letters
		(document.fonts && document.fonts.ready || Promise.resolve()).then(all).then(done, done);
	}
};

// KTOnce: what the asterisk behind an item's name means (DECISIONS M140 and M144). killteam.html draws the line at the top of the
// Equipment tab when that tab has a marked item; for any other kill team it is '' and nothing is drawn. In three kill teams
// the book gives the mark another meaning, so they have a line of their own: Commorrites (Compendium, PDF page 118),
// Novitiates (Chalnath, 50) and Kommandos (Octarius, 67).
// The app has the same lines (equipmentNote in kt-app/src/rulesets/kt21/index.ts); kt21-equipment-line.test.ts compares them.
var KTOnce = {
	line: '* You can select this equipment only once per battle. An operative that already carries it counts as that selection.',
	own: {
		'AEL/COM': '* An operative can have only one of the marked items that are not grenades. Each marked grenade can be selected only once per battle.',
		'IMP/NOV': '* You can select this equipment up to twice, but a Frag Grenade or a Krak Grenade only once per battle.',
		'ORK/KOM': '* You can select this equipment up to twice, but a Stikkbomb or Dynamite only once per battle.'
	},
	of: function(killteam) {
		var marked = ((killteam && killteam.equipments) || []).some(function(eq) { return eq.eqcategory === 'Equipment' && /\*$/.test(eq.eqname); });
		return marked ? KTOnce.own[killteam.factionid + '/' + killteam.killteamid] || KTOnce.line : '';
	}
};

var app = angular.module("kt", ['ngSanitize'])
	// Controller for main app/pages
	.controller("ktCtrl", function($scope, $rootScope, $http) {
		// GLOBAL
		{
			$scope.loading = false;
			$scope.MODE = "";
			
			setInterval(function() {
				// Set tagged links to show the loader on click
				$(".navloader").on("click", function(){ toast("Loading..."); });
			}, 500);
			
			// Shape/symbol mappings
			$scope.symbolMap = {
				"[CIRCLE]": "",
				"[TRI]": "",
				"[SQUARE]": "",
				"[PENT]": ""
			};
			
			// Settings - All always lowercase (key and value)
			$scope.settings = {
				display: 'card',
				showopseq: 'n',
				startvp: 2,
				startcp: 2,
				applyeqmods: 'y',
				showrostereqsonops: 'n',
				hideappliedeqmods: 'n',
				shownarrative: 'n',
				autoinccp: 'n',
				defaultoporder: 'engage',
				showopid: 'n',
				useoptypeasname: 'n',
				closequarters: 'n',
				opnamefirst: 'y'
			};
			
			$scope.loadSettings = function() {
				let settingsJson = localStorage.getItem("ktdash21.settings");
				if (settingsJson != "" && settingsJson != null) {
					$scope.settings = JSON.parse(settingsJson.toLowerCase());
				} else {
					// No settings yet, fill in defaults
					$scope.setSetting("edition", "", true);
					$scope.setSetting("display", "card", true);
					$scope.setSetting("showopseq", "n", true);
					$scope.setSetting("startvp", "2", true);
					$scope.setSetting("startcp", "2", true);
					$scope.setSetting("applyeqmods", "y", true);
					$scope.setSetting("showrostereqsonops", "n", true);
					$scope.setSetting("hideappliedeqmods", "n", true);
					$scope.setSetting("shownarrative", "n", true);
					$scope.setSetting("autoinccp", "n", true);
					$scope.setSetting("defaultoporder", "engage", true);
					$scope.setSetting("showopid", "n", true);
					$scope.setSetting("useoptypeasname", "n", true);
					$scope.setSetting("closequarters", "n", true);
					$scope.setSetting("opnamefirst", "y", true);
				}
				
				// Set default settings
				if (!$scope.settings["edition"]) {
					$scope.setSetting("edition", "", true);
				}
				if (!$scope.settings["display"]) {
					$scope.setSetting("display", "card", true);
				}
				if (!$scope.settings["showopseq"]) {
					$scope.setSetting("showopseq", "n", true);
				}
				if (!$scope.settings["startvp"]) {
					$scope.setSetting("startvp", "2", true);
				}
				if (!$scope.settings["startcp"]) {
					$scope.setSetting("startcp", "2", true);
				}
				// Before WP-114 the first visit stored a start of 3 CP, chosen or not. It becomes 2 once; a 3 chosen after that stays
				if (!$scope.settings["startcpset"]) {
					if ($scope.settings["startcp"] == "3") {
						$scope.setSetting("startcp", "2", true);
					}
					$scope.setSetting("startcpset", "y", true);
				}
				if (!$scope.settings["applyeqmods"]) {
					$scope.setSetting("applyeqmods", "y", true);
				}
				if (!$scope.settings["showrostereqsonops"]) {
					$scope.setSetting("showrostereqsonops", "n", true);
				}
				if (!$scope.settings["hideappliedeqmods"]) {
					$scope.setSetting("hideappliedeqmods", "n", true);
				}
				if (!$scope.settings["shownarrative"]) {
					$scope.setSetting("shownarrative", "n", true);
				}
				if (!$scope.settings["autoinccp"]) {
					$scope.setSetting("autoinccp", "n", true);
				}
				if (!$scope.settings["defaultoporder"]) {
					$scope.setSetting("defaultoporder", "engage", true);
				}
				if (!$scope.settings["showopid"]) {
					$scope.setSetting("showopid", "n", true);
				}
				if (!$scope.settings["useoptypeasname"]) {
					$scope.setSetting("useoptypeasname", "n", true);
				}
				if (!$scope.settings["closequarters"]) {
					$scope.setSetting("closequarters", "n", true);
				}
				if (!$scope.settings["opnamefirst"]) {
					$scope.setSetting("opnamefirst", "y", true);
				}
				
				$scope.saveSettings(false);
			}
			
			$scope.saveSettings = function(dotoast = false) {
				//console.log("Saving settings: \r\n" + JSON.stringify($scope.settings).toLowerCase());
				$scope.settings["edition"] = "kt21"; // KTDash Offline: Kill Team 2021 only
				let settingsJson = JSON.stringify($scope.settings).toLowerCase();
				localStorage.setItem("ktdash21.settings", settingsJson);
				
				if (dotoast) {
					toast("Settings saved!");
				}
			}
			
			$scope.setSetting = function(key, value, skipte = false) {
				$scope.settings[key] = value;
				if (!skipte) {
					//te('settings', 'set', key, value);
				}
				$scope.saveSettings();
			}
			
			$scope.loadSettings();
			
			// Reference to utils.js "te()"
			$scope.te = function(t = '', a = '', l = '', v1 = '', v2 = '', v3 = '', r = '') {
				te(t, a, l, v1, v2, v3, r);
			}
			
			// initHome()
			// Home page load
			$scope.initHome = function() {
				$scope.MODE = 'Home';
				/*
				if ($scope.currentuser != null) {
					// Get the user's rosters
					$.ajax({
						type: "GET",
						url: APIURL + "roster.php?uid=" + $scope.currentuser.userid,
						timeout: APITimeout,
						async: true,
						dataType: 'json',
						
						// Success
						success: function(data) { // Got user's rosters
							// Load the rosters into "myRosters"
							data = JSON.parse($scope.replacePlaceholders(JSON.stringify(data)));
							$scope.myRosters = data;
							
							$scope.loading = false;
							$scope.$apply();
						},
						// Failure
						error: function(data, status, error) { // Failed to get rosters
							toast("Could not get rosters: \r\n" + error);
							$scope.loading = false;
							$scope.$apply();
						}
					});
				}
				*/
				
				// Get a random spolighted roster
				$.ajax({
					type: "GET",
					url: APIURL + "roster.php?randomspotlight=1",
					timeout: APITimeout,
					async: true,
					dataType: 'json',
					
					// Success
					success: function(data) { // Got random spotlighted rosters
						// Load the random spotlighted roster into "myRoster"
						data = JSON.parse($scope.replacePlaceholders(JSON.stringify(data)));
						$scope.myRoster = data;
						$scope.$apply();
					},
					// Failure
					error: function(data, status, error) { // Failed to get roster
						$scope.$apply();
					}
				});
				
				// Get all killteams
				$.ajax({
					type: "GET",
					url: APIURL + "faction.php?loadkts=1&edition=" + $scope.settings["edition"],
					timeout: APITimeout,
					async: true,
					dataType: 'json',
					
					// Success
					success: function(data) { // Got all killteams
						// Load the results into "factions"
						$scope.factions = data;

						// Sort the factions by edition, then faction, then killteam
						$scope.$apply();
					},
					// Failure
					error: function(data, status, error) { // Failed to get roster
						$scope.$apply();
					}
				});
			}
		}
		
		// SESSION & LOG IN
		{
			$scope.currentuser = null;
			$scope.loginForm = { "userName": "", "password": ""};
			
			// initSession_orig()
			// Gets the user's current session (if any).
			// If found, sets $scope.currentuser to the user's info.
			$scope.initSession_orig = function() {
				// Get the current session for this user (session ID stored in cookie)
				// Start at each page load
				
				let preload = getPreload("currentuser");
				if (preload) {
					// Already pre-loaded this user, use that instead of a round-trip to the API
					//console.log("Got pre-loaded user: " + preload);
					$scope.currentuser = JSON.parse($scope.replacePlaceholders(preload));
					$scope.loading = false;
				}
				else 
				{
					// Get the current user's session and set $scope.currentuser
					//console.log("No pre-loaded user");
					$.ajax({
						type: "GET",
						url: APIURL + "session.php",
						timeout: APITimeout,
						// This call is NOT async so we can use this method to redirect the user for pages that require a session
						async: false,
						dataType: 'json',
						
						// Success
						success: function(data) {
							data = JSON.parse($scope.replacePlaceholders(JSON.stringify(data)));
							//console.log("Setting currentuser to " + JSON.stringify(data));
							$scope.currentuser = data;
						},
						
						// Failure
						error: function() {
							//console.log("Setting currentuser to null");
							$scope.currentuser = null;
						}
					});
				}
			}
			
			// initSession()
			// Gets the user's current session (if any).
			// If found, sets $scope.currentuser to the user's info.
			$scope.initSession = function() {
				// Get the current session for this user (session ID stored in cookie)
				// Start at each page load
				console.log("initSession()");
				
				let preload = getPreload("currentuser");
				if (preload) {
					// Already pre-loaded this user, use that instead of a round-trip to the API
					$scope.currentuser = JSON.parse($scope.replacePlaceholders(preload));
					$scope.loading = false;
				}
				else 
				{
					console.log("Getting Session");
					// Get the current user's session and set $scope.currentuser
					$http.get(APIURL + "session.php")
					.then(function(response)
						{
							if (response.status != "200" || !response.data) {
								// There was an error
								//console.log("Setting currentuser to null");
								$scope.currentuser = null;
							} else {
								console.log("Got Session");
								// No error
								//console.log("Got response: " + JSON.stringify(response));
								//console.log("Got data: " + JSON.stringify(response.data));
								data = JSON.parse($scope.replacePlaceholders(JSON.stringify(response.data)));
								//console.log("Setting currentuser to " + JSON.stringify(data));
								$scope.currentuser = data;
							}
						}
					).catch(function(data) {
						// There was an error
						//console.log("initSession() error - Setting currentuser to null: \r\n" + data);
						$scope.currentuser = null;
					});
				}
			}
			
			// initLogin()
			// Initializes the login form, redirecting the user to "My Rosters" if they're already logged in.
			// Redirects the user to the page in QueryString "ru" if logged in successfully.
			$scope.initLogin = function() {
				// Check if user is already logged in
				if ($scope.currentuser != null) {
					// Already logged in - Send user to "My Rosters"
					window.location.href = "rosters.html";
				}
				
				$scope.loading = false;
				var ru = GetQS("ru");
				if (ru == "" || ru == null) {
					// No redirect URL defined, use default
					ru = "rosters.html";
				}
				$scope.loginForm.redirectUrl = ru;
			}
			
			// logIn()
			// Logs the user in, using the $scope.loginForm object's properties
			$scope.logIn = function() {
				//Show the "Logging In" waiter
				$scope.loading = true;
				
				// Hide the previous error message
				$scope.loginForm.error = null;
				
				$.ajax({
					type: "POST",
					url: APIURL + "session.php",
					data: { username: $scope.loginForm.userName, password: $scope.loginForm.password },
					timeout: APITimeout,
					async: true,
					dataType: 'json',
					// Success
					success: function(data) { // Logged in successfully
						// Hide the waiter
						$scope.loading = false;
						
						// Set the current user
						$scope.currentuser = data;
						
						// Send the user to the redirect url
						if ($scope.loginForm.redirectUrl == null || $scope.loginForm.redirectUrl == "") {
							// No redirect specified - Send user to "My Rosters"
							$scope.loginForm.redirectUrl = "rosters.html";
						}
						//te("session", "login");
						window.location.href = $scope.loginForm.redirectUrl;
					},
					// Failure
					error: function(data, status, error) { // Failed to log in
						// Hide the waiter
						$scope.loading = false;
						
						// Reset the current user
						$scope.currentuser = null;
						
						// Show the log in error
						$scope.loginForm.error = error;
						$scope.$apply();
					}
				});
			}
			
			// logIn2()
			// Logs the user in, using the $scope.loginForm object's properties
			$scope.logIn2 = function() {
				//Show the "Logging In" waiter
				$scope.loading = true;
				
				// Hide the previous error message
				$scope.loginForm.error = null;
				
				$http.post(
					APIURL + "session.php",
					JSON.stringify({ username: $scope.loginForm.userName, password: $scope.loginForm.password })
				).catch(error => {
					// Log in failed
					// Hide the waiter
					$scope.loading = false;
					
					// Reset the current user
					$scope.currentuser = null;
					
					// Show the log in error
					$scope.loginForm.error = error.statusText;
				})
				.then(function(response) {
					// Log in successful
					// Hide the waiter
					$scope.loading = false;
					
					// Set the current user
					$scope.currentuser = response.data;
					
					// Send the user to the redirect url
					if ($scope.loginForm.redirectUrl == null || $scope.loginForm.redirectUrl == "") {
						// No redirect specified - Send user to "My Rosters"
						$scope.loginForm.redirectUrl = "rosters.html";
					}
					//te("session", "login");
					window.location.href = $scope.loginForm.redirectUrl;
				});
			}
			
			// logOut()
			// Logs the user out by deleting their session and its cookie, then sends the user to the home page.
			$scope.logOut = function() {
				//Log the user out
				$.ajax({
					type: "DELETE",
					url: APIURL + "session.php",
					timeout: 500,
					async: true,
					dataType: 'json',
					success: function(data) {
						// Logged out, redirect to home
						//te("session", "logout");
						window.location.href = "index.html";
					},
					error: function(data, status, error) {
						// Do nothing I guess?
					}
				});
			}
		}
		
		// SIGN UP
		{
			// The "Sign Up" form object
			$scope.signUpForm = {};
			
			// initSignUp()
			// Initializes the "Sign Up" form and redirects to My Rosters if user is already logged in.
			$scope.initSignUp = function() {
				// Check if user is already logged in
				if ($scope.currentuser != null) {
					// Already logged in - Send user to "My Rosters"
					window.location.href = "rosters.html";
				}
			};
			
			// signUp()
			// Signs the user up by creating a new user record, signing them in, and sending them to the "My Rosters" page.
			$scope.signUp = function() {
				$scope.signUpForm.error = null;
				
				$.ajax({
					type: "POST",
					url: APIURL + "user.php",
					data: {
						username: $scope.signUpForm.userName,
						password: $scope.signUpForm.password,
						confirmpassword: $scope.signUpForm.confirmPassword
					},
					timeout: APITimeout,
					async: true,
					dataType: 'json',
					success: function(data) { // Success
						// User is now logged in
						$scope.loading = false;
						
						// Set their session
						$scope.currentuser = data;
						//te("session", "signup"); // This happens on the API now
						
						// Load a default roster for this user to get them started
						$.ajax({
							type: "POST",
							url: APIURL + "roster.php?rid=aNLcdHAr&clone=1&rostername=Sample Team: Intercessors",
							timeout: APITimeout,
							async: true,
							
							// Success
							success: function(data) { // Saved
								// Send the user to "My Rosters"
								window.location.href = "rosters.html";
							},
							// Failure
							error: function(data, status, error) { // Failed to import sample roster
								// Still send the user to "My Rosters"
								window.location.href = "rosters.html";
							}
						});
					},
					error: function(data, status, error) { // Error
						$scope.currentuser = null;
						$scope.signUpForm.error = error;
						$scope.loading = false;
						$scope.$apply();
					}
				});
			};
		}
		
		// PASSWORD RESET
		{
			// The "Reset Password" form object
			$scope.passwordResetForm = {};
			
			// initPasswordReset()
			// Initializes the "Password Reset" form
			$scope.initPasswordReset = function() {
				// Get the user's session
				$http.get(APIURL + "session.php")
				.then(function(response)
				{
					if (response.status != "200" || !response.data) {
						// There was an error or not logged in
						window.location.href = "index.html";
					} else {
						// User is logged in, continue
						data = JSON.parse($scope.replacePlaceholders(JSON.stringify(response.data)));
						$scope.currentuser = data;
					}
				}).catch(function(data) {
					// There was an error or not logged in
					window.location.href = "index.html";
				});
			};
			
			// resetPassword()
			// Updates the user's password and sends them to "My Rosters"
			$scope.resetPassword = function() {
				$scope.passwordResetForm.error = null;

				if ($scope.passwordResetForm.password != $scope.passwordResetForm.confirmPassword) {
					$scope.passwordResetForm.error = "Password mismatch";
					return;
				}
				
				$.ajax({
					type: "POST",
					url: APIURL + "userpassword.php",
					data: {
						password: $scope.passwordResetForm.password
					},
					timeout: APITimeout,
					async: true,
					dataType: 'json',
					success: function(data) { // Success
						// Password was updated
						$scope.loading = false;

						toast("Password reset successfully - Redirecting...");

						// Send the user to "My Rosters"
						setTimeout(() => {window.location.href = "rosters.html";}, 1000);
					},
					error: function(data, status, error) { // Error
						$scope.passwordResetForm.error = error;
						$scope.loading = false;
						$scope.$apply();
					}
				});
			};
		}
		
		// ROSTERS
		{
			$scope.initImportV1Team = function() {
				$scope.loading = true;
				
				// Check that the user is logged in
				if ($scope.currentuser == null) {
					// Not logged in - Send user to "Log In"
					$scope.loading = false;
					toast("Not logged in!");
					window.location.href = "index.html";
				} else {
					// Parse the input
					let importstring = GetQS("t");
					if (importstring == null || importstring == "") {
						toast("No team to import");
					} else {
						let data = importstring.split("|");
					
						let roster = {
							"userid": $scope.currentuser.userid,
							"rostername": data[0],
							"factionid": data[1],
							"killteamid": data[2],
							"operatives": []
						};
						
						// Send the request to the API
						$.ajax({
							type: "POST",
							url: APIURL + "roster.php",
							timeout: APITimeout,
							async: false,
							dataType: 'json',
							data: JSON.stringify(roster),
							success: function(data) {
								roster = data;
							},
							error: function(error) {
								// Failed to save roster
								toast("Could not import team " + team.teamname + ": \r\n" + error);
							}
						});
						
						
						// We should now have a roster ID, use it to import the operatives for this roster
						for (let j = 3; j < data.length; j++) {
							let opdata = data[j].split("/");
							
							let op = {
								"userid": $scope.currentuser.userid,
								"rosterid": roster.rosterid,
								"factionid": roster.factionid,
								"killteamid": roster.killteamid,
								"fireteamid": opdata[0],
								"seq": (j - 3), // Make sure they stay in order
								"opid": opdata[1],
								"opname": opdata[2],
								"wepids": opdata[3]
							};
							
							// Send the request to the API
							$.ajax({
								type: "POST",
								url: APIURL + "rosteroperative.php",
								timeout: APITimeout,
								async: false,
								dataType: 'json',
								data: JSON.stringify(op),
								success: function(data) {
									op = data;
								},
								error: function(error) {
									// Failed to save roster
									toast("Could not import operative " + op.opname + ": \r\n" + error);
								}
							});
						}
						
						// All done, send the user to their new roster
						$scope.importedroster = roster;
					}
				}
				
				$scope.loading = false;
			}
			
			// applyEqMods()
			// Works out the shown stats of the operatives in the specified roster: equipment mods, close quarters rules and,
			// on the dashboard, injuries (see KTStats)
			$scope.applyEqMods = function (roster) {
				if (roster != null) {
					for (let opnum = 0; opnum < roster.operatives.length; opnum++) {
						$scope.deriveOp(roster.operatives[opnum], roster);
					}
				}
			}

			// deriveOp()
			// Works out the shown stats of one operative of the specified roster
			$scope.deriveOp = function(op, roster) {
				KTStats.deriveOp(op, roster, {
					mods: $scope.settings.applyeqmods == 'y',
					dashboard: $scope.MODE == "Dashboard",
					closeQuarters: $scope.settings["closequarters"] == "y",
					circle: $scope.PlaceHolders["[CIRCLE]"]
				});
			}
			
			// importV1Teams()
			// Auto-import from localStorage at "My Rosters" load
			//	NOT the same as the importer for the beta; this will be used when we go live
			$scope.importV1Teams = function() {
				// Check if the logged-in user has some teams that were not imported from v1 (localStorage)
				let oldTeamsJson = window.localStorage.getItem("ktdash21.myteams");
				if (oldTeamsJson != null && oldTeamsJson != "") {
					// At least one team to try to convert
					let oldTeams = JSON.parse(oldTeamsJson);
					let msg = "We found the following teams to import into v2:\r\n";
					for (let i = 0; i < oldTeams.length; i++) {
						msg += oldTeams[i].teamname + "\r\n";
					}
					
					toast("Importing teams from v1...");
					$scope.loading = true;
					
					//console.log(msg);
					
					// Prepare and send the request for each team from localStorage
					for (let i = 0; i < oldTeams.length; i++) {
						let team = oldTeams[i];
						
						toast("Importing team #" + (i + 1) + "/" + oldTeams.length + ": " + team.teamname + "...");
						
						// Create a new roster for the specified faction and killteam
						let roster = {
							"userid": $scope.currentuser.userid,
							"factionid": team.factionid,
							"killteamid": team.killteamid,
							"rostername": team.teamname
						};
						
						// Send the request to the API
						$.ajax({
							type: "POST",
							url: APIURL + "roster.php",
							timeout: APITimeout,
							async: false,
							dataType: 'json',
							data: JSON.stringify(roster),
							success: function(data) {
								roster = data;
							},
							error: function(error) {
								// Failed to save roster
								toast("Could not import team " + team.teamname + ": \r\n" + error);
							}
						});
						
						// We should now have a roster ID, use it to import the operatives for this roster
						for (let j = 0; j < team.operatives.length; j++) {
							let oldOp = team.operatives[j];
							
							// Create a new roster for the specified faction and killteam
							let op = {
								"userid": $scope.currentuser.userid,
								"rosterid": roster.rosterid,
								"factionid": oldOp.factionid,
								"killteamid": oldOp.killteamid,
								"fireteamid": oldOp.fireteamid,
								"opid": oldOp.opid,
								"opname": oldOp.opname,
								"wepids": oldOp.wepids
							};
							
							// Send the request to the API
							$.ajax({
								type: "POST",
								url: APIURL + "rosteroperative.php",
								timeout: APITimeout,
								async: false,
								dataType: 'json',
								data: JSON.stringify(op),
								success: function(data) {
									op = data;
								},
								error: function(error) {
									// Failed to save roster
									toast("Could not import operative " + oldOp.opname + ": \r\n" + error);
								}
							});
						}
					}
					
					// Now delete these teams since they've been imported/converted
					localStorage.removeItem("ktdash21.myteams");
						
					// Team finished importing
					toast("All v1 teams have been imported");
					
					//te("roster", "importv1");
					
					// All done, reload the page so the user can see their newly-imported teams
					$scope.loading = false;
					toast("Loading...");
					window.location.reload();
				}
			}
			
			// initRosters()
			// Initializes the "My Rosters" page
			$scope.initRosters = function(uid) {
				//te("rosters", "view", "", uid);
				$scope.loading = true;
				
				if ($scope.MODE == "MyRosters") {
					$scope.importV1Teams();
				}
				
				// Check if user is already logged in
				if ((uid == null || uid == "") && $scope.currentuser == null) {
					// Not logged in - Send user to "Log In"
					$scope.loading = false;
					toast("Not logged in!");
					window.location.href = "index.html";
				} else {
					// User is logged in or a specified user's rosters were requested
					if (uid == "" || uid == null) {
						// No user id specified, use the current logged-in user
						uid = $scope.currentuser.userid;
					}
				
					let isMe = ($scope.currentuser != null && uid == $scope.currentuser.userid);
					//console.log("isMe: " + isMe);
					//console.log("uid: " + uid);
					
					if (isMe) {
						$scope.MODE = "MyRosters";
					} else {
						$scope.MODE = "Rosters";
					}
					
					let preload = getPreload("myRosters");
					if (preload) {
						// Already pre-loaded these rosters, use that instead of a round-trip to the API
						$scope.myRosters = JSON.parse($scope.replacePlaceholders(preload));
					
						// Now clear the preload so we show updated information everytime a change is made
						clearPreload("myRosters");
						
						$scope.loading = false;
					}
					else {
						// Get the user's rosters
						$http.get(APIURL + "roster.php?uid=" + uid)
						.then(function(response)
							{
								let data = response.data;
								// Got user's rosters
								// Load the rosters into "myRosters"
								data = JSON.parse($scope.replacePlaceholders(JSON.stringify(data)));
								$scope.myRosters = data;
								
								$scope.loading = false;
							}
						).catch(function(data)
						{
							// Failure
							//console.log("Failed to get rosters: \r\n" + data);
							//console.log(JSON.stringify(data));
							toast("Could not get rosters: \r\n" + data);
							$scope.loading = false;
						});
					}
				}
			}
			
			// initRosterGallery()
			// Initializes the "Roster Gallery" page - Landing page for a single roster			
			$scope.initRosterGallery = function(rid) {
				let temprid = "";
				if (!rid) {
					// No roster id provided, try to pull the roster's JSON from the html (will be an attribute on body)
					var data = getPreload("myRoster");
					temprid = (JSON.parse(data)).rosterid;
				}
				if (temprid != "") {
					//te("roster", "gallery", "", temprid);
				} else {
					//te("roster", "gallery", "", rid);
				}
				$scope.initRoster(rid, true);
			}

			$scope.initPrintRoster = function(roster) {
				//console.log("initPrintRoster(" + roster.rosterid + ")");
				$scope.myRoster = roster;
				
				// Show the modal
				//console.log("Showing modal...");
				$('#rosterprintmodal').modal("show");
			}
			
			$scope.printroster = function(roster, format) {
				//te("roster", "print", "roster", roster.rosterid);

				let printploys = document.getElementById('chkprintploys').checked ? "1" : "0";
				let printeqs = document.getElementById('chkprinteqs').checked ? "1" : "0";

				switch(format) {
					case 'PV':
					case 'PH':
					case 'BV':
					case 'BH':
					case 'TH':
					case 'TV':
						//window.open("/api/pdfrender.php?scope=rostercards&cardsize=" + format + "&printploys=" + printploys + "&rid=" + roster.rosterid);
						window.open("printcards.html?cardsize=" + format + "&printploys=" + printploys + "&printeqs=" + printeqs + "&rid=" + roster.rosterid)
						break;
					case 'plainbig':
						//window.open("/api/pdfrender.php?scope=roster&cols=1&printploys=" + printploys + "&rid=" + roster.rosterid);
						window.open("printroster.html?cols=1&printploys=" + printploys + "&printeqs=" + printeqs + "&rid=" + roster.rosterid);
						break;
					case 'plain':
					case null:
					case '':
						//window.open("/api/pdfrender.php?scope=roster&cols=2&printploys=" + printploys + "&rid=" + roster.rosterid);
						window.open("printroster.html?cols=2&printploys=" + printploys + "&printeqs=" + printeqs + "&rid=" + roster.rosterid);
						break;
				}
			}
			
			$scope.initRosterForPrint = function(rid, skipte, s) {
				// We're viewing this roster for printing/PDF render, pre-load the settings for the PDF renderer
				//	TODO: Pull these from the URL; user will pass their current settings to the renderer
				//$scope.setSetting("edition", "", true);
				//$scope.setSetting("display", "card", true);
				//$scope.setSetting("showopseq", "n", true);
				//$scope.setSetting("startvp", "2", true);
				//$scope.setSetting("startcp", "3", true);
				//$scope.setSetting("applyeqmods", "y", true);
				//$scope.setSetting("hideappliedeqmods", "y", true);
				//$scope.setSetting("shownarrative", "n", true);
				//$scope.setSetting("autoinccp", "n", true);
				//$scope.setSetting("defaultoporder", "engage", true);
				//$scope.setSetting("showopid", "n", true);
				//$scope.setSetting("useoptypeasname", "n", true);
				//$scope.setSetting("closequarters", "n", true);
				//$scope.setSetting("opnamefirst", "y", true);

				// Now we can initRoster
				$scope.initRoster(rid, skipte, s);

				// "Print Equipment" lists the team's equipment (the print pages always preload the roster)
				KTOffer.trimRoster($scope.myRoster);

				// Now summarize long abilities and unique actions
				$scope.myRoster.longabilities = [];
				$scope.myRoster.longuniqueactions = [];

				for (let opnum = 0; opnum < $scope.myRoster.operatives.length; opnum++) {
					let op = $scope.myRoster.operatives[opnum];
					for (let abnum = 0; abnum < op.abilities.length; abnum++) {
						let ab = op.abilities[abnum];
						if (ab.description.length > 550) {
							// Check if we already logged this ability in longabilities
							let alreadylogged = false;
							for (let longabnum = 0; longabnum < $scope.myRoster.longabilities.length; longabnum++) {
								let longab = $scope.myRoster.longabilities[longabnum];
								if (longab.description == ab.description) {
									// Already logged, nothing to do here
									alreadylogged = true;
								}
							}

							if (!alreadylogged) {
								$scope.myRoster.longabilities.push(JSON.parse(JSON.stringify(ab)));
							}

							// Truncate this ability on the operative itself
							ab.description = '<em>(See Below)</em>';
						}
					}
				}
				
				for (let opnum = 0; opnum < $scope.myRoster.operatives.length; opnum++) {
					let op = $scope.myRoster.operatives[opnum];
					for (let uanum = 0; uanum < op.uniqueactions.length; uanum++) {
						let ua = op.uniqueactions[uanum];
						if (ua.description.length > 550) {
							// Check if we already logged this ability in longuniqueactions
							let alreadylogged = false;
							for (let longuanum = 0; longuanum < $scope.myRoster.longuniqueactions.length; longuanum++) {
								let longua = $scope.myRoster.longuniqueactions[longuanum];
								if (longua.description == ua.description) {
									// Already logged, nothing to do here
									alreadylogged = true;
								}
							}

							if (!alreadylogged) {
								$scope.myRoster.longuniqueactions.push(JSON.parse(JSON.stringify(ua)));
							}

							// Truncate this uniqueaction on the operative itself
							ua.description = '<em>(See Below)</em>';
						}
					}
				}

				$scope.MODE = 'Print';
			}

			// initRoster()
			// Initializes the "My Roster" page - Landing page for a single roster
			$scope.initRoster = function(rid, skipte, s) {
				if (!skipte) {
					//te("roster", "view", "", rid);
				}
				$scope.loading = true;
				$scope.MODE = "Roster";
				
				let preload = getPreload("myRoster");
				if (preload && preload != "") {
					// Already pre-loaded this roster, use that instead of a round-trip to the API
					$scope.myRoster = JSON.parse($scope.replacePlaceholders(preload));
					
					// Auto-apply equipment mods
					$scope.applyEqMods($scope.myRoster);
				
					if ($scope.currentuser != null && $scope.myRoster.userid == $scope.currentuser.userid) {
						// Logged-in user has the same ID as the requested roster, this is one of their rosters
						$scope.MODE = "MyRoster";
					} else {
						// User is not logged in or requested roster belongs to someone else
						$scope.MODE = "Roster";
					}
					
					// Now clear the preload so we don't show operatives more than once when edited
					clearPreload("myRoster");
					
					$scope.loading = false;
				}
				else {
					// RosterID passed in - Pull it from the API
					$http.get(APIURL + "roster.php?rid=" + rid)
					.then(function(response)
						{
							// Load the roster into "myRoster"
							let data = response.data;
							data = JSON.parse($scope.replacePlaceholders(JSON.stringify(data)));
							$scope.myRoster = data;
					
							if ($scope.currentuser != null && $scope.myRoster.userid == $scope.currentuser.userid) {
								// Logged-in user has the same ID as the requested roster, this is one of their rosters
								$scope.MODE = "MyRoster";
							} else {
								// User is not logged in or requested roster belongs to someone else
								$scope.MODE = "Roster";
							}
							
							// Get the roster's killteam and fireteam info
							if (!$scope.myRoster.killteam || $scope.myRoster.killteam == null) {
								// Not yet loaded - Get it
								$.ajax({
									type: "GET",
									url: APIURL + "killteam.php?fa=" + $scope.myRoster.factionid + "&kt=" + $scope.myRoster.killteamid,
									timeout: APITimeout,
									async: false,
									dataType: 'json',
									success: function(data) {
										// Got it
										$scope.myRoster.killteam = JSON.parse($scope.replacePlaceholders(JSON.stringify(data)));
										
										// Apply eq mods
										$scope.applyEqMods($scope.myRoster);
									},
									error: function(error) {
										// Failed to save roster
										toast("Could not get killteam: " + error);
									}
								});
							}
							
							$scope.loading = false;
							
							if (s) {
								setTimeout(s, 200);
							}
						}
					).catch(function(data) 
						{
						// Failure
						toast("Could not get roster: \r\n" + data);
						$scope.loading = false;
					});
				}
			}
			
			// showrosterkillteaminfo()
			// Pops-up the killteam info for the specified roster
			$scope.showrosterkillteaminfo = function(roster) {
				// Get all info for this roster's killteam
				$.ajax({
					type: "GET",
					url: APIURL + "killteam.php?fa=" + roster.factionid + "&kt=" + roster.killteamid,
					timeout: APITimeout,
					async: true,
					
					// Success
					success: function(data) { // Got info
						// All good - Replace distance placeholders and assign to the roster
						roster.killteam = JSON.parse($scope.replacePlaceholders(JSON.stringify(data)));
						$scope.$apply();
					},
					// Failure
					error: function(data, status, error) { // Failed to save operative
						toast("Could not get killteam info for this roster: \r\n" + error);
					}
				});
				
				// Show the modal
				$('#rosterkillteaminfomodal').modal("show");
			}
			
			// initDeleteRoster()
			// Pops-up the roster deletion modal
			$scope.initDeleteRoster = function(roster) {
				$scope.deleteRoster = roster;
				
				// Show the modal
				$('#deleterostermodal').modal("show");
			}
			
			// saveDeleteRoster()
			// Commits the roster deletion
			$scope.saveDeleteRoster = function() {
				//te("roster", "delete", "", $scope.deleteRoster.rosterid);
				toast("Deleting Roster \"" + $scope.deleteRoster.rostername + "\"...");
				// Send the delete request to the API
				$.ajax({
					type: "DELETE",
					url: APIURL + "roster.php?rid=" + $scope.deleteRoster.rosterid,
					timeout: APITimeout,
					async: true,
					
					// Success
					success: function(data) { // Saved this operative
						// All good
						
						// Close the modal
						$('#deleterostermodal').modal("hide");
						
						// Let the user know
						toast("Roster \"" + $scope.deleteRoster.rostername + "\" deleted");
						
						// Remove this roster from the scope	
						if ($scope.myRosters) {						
							let idx = $scope.myRosters.indexOf($scope.deleteRoster);
							if (idx > -1) {
								$scope.myRosters.splice(idx, 1);
							}
						
							// Update roster list
							$scope.initRosters();
						} else {
							// We're not on the "My Rosters" page, so send them there
							window.location.href = "rosters.html";
						}
					},
					// Failure
					error: function(data, status, error) { // Failed to save operative
						toast("Could not delete this roster: \r\n" + error);
				
						// Close the modal
						$('#deleterostermodal').modal("hide");
					}
				});
			}
		
			// initNewRoster()
			// Pops-up the new roster modal
			$scope.initNewRoster = function() {
				// Load the factions and killteams
				$.ajax({
					type: "GET",
					url: APIURL + "faction.php?loadkts=1&edition=" + $scope.settings["edition"],
					timeout: APITimeout,
					async: false,
					dataType: 'json',
					success: function(data) {
						// Got factions
						$scope.factions = data;
					},
					error: function(error) {
						// Failed to get factions
						toast("Could not get factions: " + error);
					}
				});
				
				// Ready to initialize the new roster popup
				$scope.newroster = {
					"factionid": "",
					"killteamid": "",
					"rostername": "",
					"faction": null,
					"killteam": null,
					"portraitcopyok": 0,
					"keyword": "",
					"fill": true
				};
				
				// Show the modal
				$('#newrostermodal').modal("show");
			}
			
			// createRoster()
			// Saves a new roster
			$scope.createRoster = function() {
				// Validate the input
				if ($scope.newroster.killteam == null) {
					// No killteam selected
					toast("Please select a kill team");
					return;
				}
				if ($scope.newroster.rostername.trim() == "") {
					// Not named: use the kill team's name
					$scope.newroster.rostername = $scope.newroster.killteam.killteamname;
				}
				
				// Create a new roster for the specified faction and killteam
				var roster = {
					"userid": $scope.currentuser.userid,
					"factionid": $scope.newroster.faction.factionid,
					"killteamid": $scope.newroster.killteam.killteamid,
					"rostername": $scope.newroster.rostername,
					"CP": $scope.settings["startcp"],
					"VP": $scope.settings["startvp"]
				};
				
				// Send the request to the API
				$.ajax({
					type: "POST",
					url: APIURL + "roster.php?pushdown=1",
					timeout: APITimeout,
					async: true,
					dataType: 'json',
					data: JSON.stringify(roster),
					success: function(data) {
						toast("Roster " + roster.rostername + " saved!");
						
						// Asks the browser not to clear it when space runs low
						if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(function () {});
						
						//te("roster", "create", "", data.rosterid);
						
						if ($scope.newroster.fill) $scope.fill.create(data);
						
						// Send the user to their new roster
						window.location.href = "roster.html?rid=" + data.rosterid;
					},
					error: function(error) {
						// Failed to save roster
						toast("Could not save roster: \r\n" + error);
					}
				});
				
				// Close the modal
				$('#newrostermodal').modal("hide");
			};
		
			// moveRosterUp()
			// Moves the specified roster up in the list (decrease seq)
			$scope.moveRosterUp = function(roster, index) {
				// Decrement the index for this roster
				if (index > 0) {
					// Roster is not the first one in the list - We will swap its seq with the one above/before it
					// Find the roster that used to be at the previous seq and increase its seq
					let prev = $scope.myRosters[index - 1];
					
					// Now prepare the request to swap their seqs
					let qs = "swapseq=1&rid1=" + roster.rosterid + "&seq1=" + prev.seq;
					qs += "&rid2=" + prev.rosterid + "&seq2=" + roster.seq;
					
					// Update local seqs
					roster.seq = roster.seq - 1;
					prev.seq = prev.seq + 1;
					
					// Now make sure the array indexes match the seqs
					[$scope.myRosters[index], $scope.myRosters[index - 1]] = [$scope.myRosters[index - 1], $scope.myRosters[index]];
					
					// Commit the changes to the API/DB
					$.ajax({
						type: "POST",
						url: APIURL + "roster.php?" + qs,
						timeout: APITimeout,
						async: true,
						dataType: "text",
						
						// Success
						success: function(data) { // Saved
							// Done
						},
						// Failure
						error: function(data, status, error) { // Failed to save roster
							toast("Could not move roster: \r\n" + error);
						}
					});
				}
			}
			
			// moveRosterTop()
			// Moves the specified roster to the top
			$scope.moveRosterTop = function(roster, index) {
				if (index > 0) {
					// Now prepare the request to push it first
					let qs = "setseq=1&rid=" + roster.rosterid + "&seq=-100";
					
					// Update local seqs
					roster.seq = -100;
					
					// Now make sure the array indexes match the seqs
					$scope.myRosters.unshift($scope.myRosters.splice(index, 1)[0]);
					
					// Commit the changes to the API/DB
					$.ajax({
						type: "POST",
						url: APIURL + "roster.php?" + qs,
						timeout: APITimeout,
						async: true,
						dataType: "text",
						
						// Success
						success: function(data) { // Saved
							// Done - Reload rosters in the right order
							$scope.initRosters(roster.userid);
						},
						// Failure
						error: function(data, status, error) { // Failed to save operative
							toast("Could not move roster: \r\n" + error);
						}
					});
				}
			}			
			
			// moveRosterDown()
			// Moves the specified roster down in the list (increase seq)
			$scope.moveRosterDown = function(roster, index) {
				// Same as moving the next team up
				if (index >= $scope.myRosters.length) {
					// Already at the end - nothing to do
				} else {
					$scope.moveRosterUp($scope.myRosters[index + 1], index + 1);
				}
			}
			
			// moveRosterBottom()
			// Moves the specified roster to the bottom
			$scope.moveRosterBottom = function(roster, index) {
				if (!(index >= $scope.myRosters.length)) {
					// Roster is not the last one in the list
					
					// Now prepare the request to push it last
					let qs = "setseq=1&rid=" + roster.rosterid + "&seq=1000";
					
					// Update local seqs
					roster.seq = 1000;
					
					// Now make sure the array indexes match the seqs
					$scope.myRosters.splice($scope.myRosters.length - 1, 0, $scope.myRosters.splice(index, 1)[0]);
					
					// Commit the changes to the API/DB
					$.ajax({
						type: "POST",
						url: APIURL + "roster.php?" + qs,
						timeout: APITimeout,
						async: true,
						dataType: "text",
						
						// Success
						success: function(data) { // Saved
							// Done - Reload rosters in the right order
							$scope.initRosters(roster.userid);
						},
						// Failure
						error: function(data, status, error) { // Failed to save roster
							toast("Could not move roster: \r\n" + error);
						}
					});
				}
			}
			
			// commitRoster()
			// Commits the specified roster to the DB/API.
			$scope.commitRoster = function(roster) {
				//console.log("Committing roster");
				//console.log(roster);
				// Prepare just the relevant data points for the roster to commit
				let data = {
					"userid": roster.userid,
					"rosterid": roster.rosterid,
					"rostername": roster.rostername,
					"factionid": roster.factionid,
					"killteamid": roster.killteamid,
					"seq": roster.seq,
					"notes": roster.notes,
					"CP": roster.CP,
					"TP": roster.TP,
					"VP": roster.VP,
					"RP": roster.RP,
					"ployids": roster.ployids,
					"portraitcopyok": roster.portraitcopyok,
					"keyword": roster.keyword,
					"reqpts": roster.reqpts,
					"stratnotes": roster.stratnotes,
					"eqnotes": roster.eqnotes,
					"specopnotes": roster.specopnotes
					//,
					//"tacopids": roster.tacopids
				};
				
				// Send the update request to the API
				$.ajax({
					type: "POST",
					url: APIURL + "roster.php",
					timeout: APITimeout,
					async: true,
					dataType: 'json',
					data: JSON.stringify(data),
					
					// Success
					success: function(data) { // Saved
						// All good
						roster = data;
						
						// Done
					},
					// Failure
					error: function(data, status, error) { // Failed to save operative
						toast("Could not save this roster: \r\n" + error);
					}
				});
			}
		
			// cloneRoster()
			// Clones the specified roster into the current user's rosters
			// Can be used for imports or clones
			$scope.cloneRoster = function(roster) {
				if ($scope.currentuser == null) {
					// Not logged in - Cannot import
					toast("Cannot import this roster - You are not logged in");
				} else {
					if (roster.userid == $scope.currentuser.userid) {
						// This is a user cloning one of their own rosters
						//te("roster", "clone", "", roster.userid, roster.rosterid);	
					} else {
						// This is a user importing someone else's roster
						//te("roster", "import", "", roster.userid, roster.rosterid);
					}
					toast("Copying team " + roster.rostername + "...");
					
					// Send the POST request to the API
					$.ajax({
						type: "POST",
						url: APIURL + "roster.php?rid=" + roster.rosterid + "&clone=1",
						timeout: APITimeout,
						async: true,
						
						// Success
						success: function(data) { // Saved
							// All good
							roster = data;
							
							// Send the user to their newly-cloned team
							toast("Team copied - Redirecting...");
							location.href = "roster.html?rid=" + roster.rosterid;
						},
						// Failure
						error: function(data, status, error) { // Failed to save operative
							toast("Could not save this roster: \r\n" + error);
						}
					});
				}
			}
			
			// initEditRoster();
			// Pops-up the roster edit modal
			$scope.initEditRoster = function(roster) {
				//console.log("initEditRoster(" + roster.rostername + ")");
				$scope.rostertoedit = roster;
				$scope.rostertoedit.newrostername =  roster.rostername;
				$scope.rostertoedit.newnotes =  roster.notes;
				$scope.rostertoedit.newkeyword =  roster.keyword;
				$scope.rostertoedit.newportraitcopyok =  roster.portraitcopyok;
				
				// Show the modal
				$('#editrostermodal').modal("show");
			}
			
			// initEditRosterNarr();
			// Pops-up the roster narrative info modal
			$scope.initEditRosterNarr = function(roster) {
				//console.log("initEditRosterNarr(" + roster.rostername + ")");
				$scope.rostertoedit = roster;
				$scope.rostertoedit.newrostername =  roster.rostername;
				$scope.rostertoedit.newnotes =  roster.notes;
				$scope.rostertoedit.newkeyword =  roster.keyword;
				$scope.rostertoedit.newportraitcopyok =  roster.portraitcopyok;
				$scope.rostertoedit.newreqpts =  roster.reqpts;
				$scope.rostertoedit.newstratnotes =  roster.stratnotes;
				$scope.rostertoedit.neweqnotes =  roster.eqnotes;
				$scope.rostertoedit.newspecopnotes =  roster.specopnotes;
				
				// Show the modal
				$('#editrosternarrmodal').modal("show");
			}
			
			// saveEditRoster()
			// Save roster edits
			$scope.saveEditRoster = function() {
				//te("roster", "edit", "", $scope.rostertoedit.rosterid);

				// Track the old and new custom keywords so we can update the operatives if it changes
				let oldkeyword = $scope.rostertoedit.keyword == "" ? $scope.rostertoedit.killteamcustomkeyword : $scope.rostertoedit.keyword;
				let newkeyword = $scope.rostertoedit.newkeyword == "" ? $scope.rostertoedit.killteamcustomkeyword : $scope.rostertoedit.newkeyword;
				oldkeyword = oldkeyword.replace("<", "").replace(">", "");
				newkeyword = newkeyword.replace("<", "").replace(">", "");

				$scope.rostertoedit.rostername = $scope.rostertoedit.newrostername;
				$scope.rostertoedit.notes = $scope.rostertoedit.newnotes;
				$scope.rostertoedit.keyword = $scope.rostertoedit.newkeyword;
				$scope.rostertoedit.portraitcopyok = $scope.rostertoedit.newportraitcopyok;
				$scope.rostertoedit.reqpts = $scope.rostertoedit.newreqpts;
				$scope.rostertoedit.stratnotes = $scope.rostertoedit.newstratnotes;
				$scope.rostertoedit.eqnotes = $scope.rostertoedit.neweqnotes;
				$scope.rostertoedit.specopnotes = $scope.rostertoedit.newspecopnotes;
				delete $scope.rostertoedit.newrostername;
				delete $scope.rostertoedit.newnotes;

				//console.log("Old Keyword: " + oldkeyword + ", New Keyword: " + newkeyword);
				if (oldkeyword != newkeyword) {
					// Propagate the custom keyword to the operatives
					for (let opnum = 0; opnum < $scope.rostertoedit.operatives.length; opnum++) {
						let op = $scope.rostertoedit.operatives[opnum];
						op.keywords = op.keywords.replace("<" + oldkeyword + ">", "<" + newkeyword + ">");
					}
				}
				
				// Commit to API/DB
				$scope.commitRoster($scope.rostertoedit);
				
				// Close the (s)
				$('#editrostermodal').modal("hide");
				$('#editrosternarrmodal').modal("hide");
				
				$scope.$apply();
			}

			$scope.getRosterCustomkeyword = function(roster) {
				if (roster) {
					return roster.killteamcustomkeyword;
				}
			}
		
			// initUploadRosterPortrait()
			// Pops-up the portrait uploader for the specified roster
			$scope.initUploadRosterPortrait = function(roster) {
				//console.log("initUploadRosterPortrait(" + roster.rosterid + ")");
				$scope.rostertoedit = roster;
				$scope.rostertoedit.timestamp = (new Date()).getTime();
				
				// Reset the file input field
				$("#rosterportraitfile").replaceWith($("#rosterportraitfile").val('').clone(true));
				
				// Show the modal
				$('#rosterportraitmodal').modal("show");
			}
			
			$scope.previewRosterPortrait = function(el) {
				// Refresh the portrait preview box
				//console.log("Previewing new portrait");
				let file = $('#rosterportraitfile')[0].files[0];
				if(file){
					const reader = new FileReader();
					reader.onload = function(){
						const result = reader.result;
						$("#rosterportraitpreview").attr("src", result);
					};
					reader.readAsDataURL(file);
				}
			}
			
			$scope.refreshRosterPortrait = function(roid) {
				// Force a refresh of the roster's portrait
				let newimg = KTLocal.rosterPortraitUrl($scope.rostertoedit.rosterid);
				$("#rosterportrait_" + $scope.rostertoedit.rosterid).attr("src", newimg);
			}
			
			// saveUploadRosterPortrait()
			// Save the specified operative portrait
			$scope.saveUploadRosterPortrait = function() {
				// Upload the image to the API for this roster
				let imgData = "";
				if ($scope.rostertoedit.usedefaultportrait) {
					//te("roster", "portrait", "default", $scope.rostertoedit.rosterid);
					// Use the default portrait - Clear this roster's saved portrait from the DB
					imgData = "";
					$.ajax({
						type: "DELETE",
						url: APIURL + "rosterportrait.php?rid=" + $scope.rostertoedit.rosterid,
						timeout: APITimeout,
						async: true,
						
						// Success
						success: function(data) { // Saved
							// Hide the modal
							$('#rosterportraitmodal').modal("hide");
							
							// Reload the roster's portrait
							$scope.refreshRosterPortrait($scope.rostertoedit.rosterid);
						},
						// Failure
						error: function(data, status, error) { // Failed to save roster
							toast("Could not remove roster portrait: \r\n" + error);
						}
					});
				} else {
					// Use the specified file - Push to the API
					// Send the update to the API
					var formData = new FormData();
					formData.append('file', $('#rosterportraitfile')[0].files[0]);

					$.ajax({
						url : APIURL + "rosterportrait.php?rid=" + $scope.rostertoedit.rosterid,
						type : 'POST',
						data : formData,
						processData: false,  // tell jQuery not to process the data
						contentType: false,  // tell jQuery not to set contentType\
						   
						// Success
					    success : function(data) {
							// Hide the modal
							$('#rosterportraitmodal').modal("hide");
							toast("Roster portrait set!");
							//te("roster", "portrait", "custom", $scope.rostertoedit.rosterid);

							// Reload the roster's portrait
							$scope.refreshRosterPortrait($scope.rostertoedit.rosterid);
					    },
						// Failure
						error: function(data, status, error) { // Failed to save roster
							toast("Could not set roster portrait: \r\n" + error);
						}
					});
				}
			}
		
			// showShareRoster()
			// Pop-up the "Share Roster" modal
			$scope.showShareRoster = function(roster) {
				//te("roster", "share", "", roster.rosterid);
				$scope.shareroster = roster;
				$scope.shareroster.url = "";
				
				// Show the modal
				$('#sharerostermodal').modal("show");

				//console.log("Roster plaintext description: " + "\r\n" + $scope.getRosterPlainTextDescription(roster));
			}
		
			// showShareRosterGallery()
			// Pop-up the "Share Roster Gallery" modal
			$scope.showShareRosterGallery = function(roster) {
				//te("roster", "share", "gallery", roster.rosterid);
				$scope.shareroster = roster;
				$scope.shareroster.url = "";
				
				// Show the modal
				$('#sharerostergallerymodal').modal("show");
			}

			$scope.shareRoster = function(roster) {
				// Prepare the share content/object
				let shareData = {
					title: roster.rostername + " by " + roster.username,
					text: "Check out this roster on KTDash!",
					url: "",
				};

				// Trigger the native share dialog
				navigator.share(shareData);
			}
			
			$scope.shareRosterGallery = function(roster) {
				// Prepare the share content/object
				let shareData = {
					title: roster.rostername + " by " + roster.username,
					text: "Check out this roster on KTDash!",
					url: "",
				};

				// Trigger the native share dialog
				navigator.share(shareData);
			}
			
			$scope.shareRosterDescription = function(roster) {
				// Prepare the share content/object
				let shareData = {
					title: roster.rostername + " by " + roster.username,
					text: $scope.getRosterPlainTextDescription(roster),
					url: "",
				};

				// Trigger the native share dialog
				navigator.share(shareData);
			}
			
			// totalEqPts()
			// Returns the total equipment points for all operatives in the specified roster
			$scope.totalEqPts = function(roster) {
				let total = 0;
				if (roster) {
					for (let i = 0; i < roster.operatives.length; i++) {
						let op = roster.operatives[i];
						if (roster.killteamid.endsWith('NPO'))
						{
							// Use the total Wounds instead of equipment points
							total += parseInt(op.W);
						} else {
							// Use EQ points
							if($scope.MODE != 'Dashboard' || !op.hidden) {
								for (let j = 0; j < op.equipments.length; j++) {
									total += parseInt(op.equipments[j].eqpts);
								}
							}
						}
					}
				}
				
				// Done
				return total;
			}
			
			// totalOpEqPts()
			// Returns the total equipment points for all operatives in the specified roster
			$scope.totalOpEqPts = function(op) {
				let total = 0;
				if (op) {
					if ($scope.MODE != 'Dashboard' || !op.hidden) {
						for (let j = 0; j < op.equipments.length; j++) {
							total += parseInt(op.equipments[j].eqpts);
						}
					}
				}
				
				// Done
				return total;
			}
		
			// deploy()
			// Marks this roster to be deployed to the dashboard
			$scope.deploy = function(roster) {
				toast("Loading...");
				$scope.setDashboardRosterId(roster.rosterid);
				window.location.href = "dashboard.html";
			}
		
			$scope.toggleSpotlight = function(roster, on) {
				//console.log("toggleSpotlight(" + roster.rosterid + ", " + on + ");");
				
				$.ajax({
					type: "POST",
					url: APIURL + "rosterspotlight.php?rid=" + roster.rosterid + "&on=" + on,
					timeout: APITimeout,
					async: true,
					
					// Success
					success: function(data) { // Saved
						// All good
						roster.spotlight = on;
						
						// Done
						$scope.$apply();
					},
					// Failure
					error: function(data, status, error) { // Failed to save operative
						toast("Could not set spotlight: \r\n" + error);
					}
				});
			}
		}
		
		// OPERATIVES
		{
			// opCanBeInjured()
			// Returns a boolean indicating whether the specified operative can be injured (NOT DeathGuard, Talons/Custodes, Stalwart, etc.)
			$scope.opCanBeInjured = function(op, roster) {
				if (!roster) {
					roster = $scope.dashboardroster;
				}

				return KTStats.canBeInjured(op, roster);
			}
			
			// updateOpW()
			// Increment or decrement the specified operative's wounds
			$scope.updateOpW = function(op, inc) {
				//te("dashboard", "W", "inc", op.rosterid, op.rosteropid, inc);
				KTStats.changeWounds(op, inc);
				
				// The operative may now be injured, or no longer be
				let roster = [$scope.dashboardroster, $scope.dashboardopponentroster].find((r) => r != null && r.operatives.includes(op));
				$scope.deriveOp(op, roster || $scope.dashboardroster);
				
				// Commit to DB
				$scope.commitRosterOp(op);
			}
		
			// opHasEq()
			// Returns a boolean indicating whether the specified operative has any equipments of the specified type.
			// If type is not specified, returns a boolean indicating whether the operative has any equipments.
			$scope.opHasEq = function(op, eqtype, eqvar1) {
				if (op == null) {
					return false;
				}
				return $scope.getOpEq(op, eqtype, eqvar1).length > 0;
			}
			
			// eqIsAbility()
			// Returns a boolean indicating whether the specified equipment is an Ability.
			$scope.eqIsAbility = function(eq) {
				return eq.eqtype == 'Ability';
			}
			
			// eqIsAction()
			// Returns a boolean indicating whether the specified equipment is a Unique Action.
			$scope.eqIsAction = function(eq) {
				return eq.eqtype == 'Action';
			}
			
			// eqIsWeapon()
			// Returns a boolean indicating whether the specified equipment is a Weapon.
			$scope.eqIsWeapon = function(eq) {
				return eq.eqtype == 'Weapon';
			}
			
			// getOpEq()
			// Returns an array of the specified operative's equipments of the specified type.
			// If type is not specified, returns an array of the specified operative's equipments.
			$scope.getOpEq = function(op, eqtype, eqvar1) {
				if (op == null) {
					return [];
				}
				
				if (eqtype == null) {
					// Look for any equipment
					if (op.equipments != null && Array.isArray(op.equipments) && op.equipments.length > 0) {
						return op.equipments;
					} else {
						return [];
					}
				} else {
					// Look for equipment of the requested type
					if (op.equipments != null && Array.isArray(op.equipments) && op.equipments.filter(eq => eq.eqtype == eqtype && eq.eqvar1 == eqvar1).length > 0) {
						return op.equipments.filter(eq => eq.eqtype == eqtype && eq.eqvar1 == eqvar1);
					} else {
						return [];
					}
				}
			}
		
			// commitRosterOp()
			// Commits the specified roster to the DB/API.
			$scope.commitRosterOp = function(operative) {
				// Send the update request to the API
				$.ajax({
					type: "POST",
					url: APIURL + "rosteroperative.php",
					timeout: APITimeout,
					async: true,
					data: JSON.stringify(operative),
					
					// Success
					success: function(data) { // Saved
						// All good, response contains the updated operative - Refresh it
						operative = data;
						
						// Done
						$scope.$apply();
					},
					// Failure
					error: function(data, status, error) { // Failed to save operative
						toast("Could not save this operative: \r\n" + error);
					}
				});
			}
		
			// getShortOpTypeName()
			// Returns a short version of the specified operative type name, removing redundant information (e.g. "Voidscarred")
			$scope.getShortOpTypeName = function(optypename) {
				return optypename
					.replace("Aquilon ", "")
					.replace("Arbites ", "")
					.replace("Battleclade ", "")
					.replace("Battleclade ", "")
					.replace("Brood Brother ", "")
					.replace("Death Korps ", "")
					.replace("Fellgor ", "")
					.replace("Hearthkyn ", "")
					.replace("Kabalite ", "")
					.replace("Kasrkin ", "")
					.replace("Kommando ", "")
					.replace("Kroot ", "")
					.replace("Legionary ", "")
					.replace("Legionary ", "")
					.replace("Mandrake ", "")
					.replace("Navis ", "")
					.replace("Night Lord ", "")
					.replace("Novitiate ", "")
					.replace("Plague Marine ", "")
					.replace("Plasmacyte ", "")
					.replace("Ravener ", "")
					.replace("Space Hulk Veteran ", "")
					.replace("Traitor ", "")
					.replace("Vespid ", "")
					.replace("Voidscarred ", "")
					.replace("Warpdiver ", "")
					.replace("Yaegir ", "")
					;
			}
			
			// Generate a name for an operative
			$scope.generateOpName = function(faid, ktid, ftid, opid, op, namevar) {
				//console.log("Op: " + JSON.stringify(op));
				if ($scope.settings["useoptypeasname"] != 'n') {
					// Copy optype to name
					op[namevar] = $scope.getShortOpTypeName(op.operative.opname);
				} else {
					// Auto-generate a new name
					var url = APIURL + "name.php?factionid=" + faid + "&killteamid=" + ktid + "&fireteamid=" + ftid + "&opid=" + opid;
					$.ajax({
						type: "GET",
						url: url,
						timeout: APITimeout,
						async: true,
						dataType: 'text',
						success: function(data) {
							op[namevar] = data.replace(/[\n\r]/g, '');;
							
							$scope.$apply();
						}
					});
				}
			}
			
			// initDeleteOp()
			// Pops-up the "Delete Operative" modal
			$scope.initDeleteOp = function(op, roster) {
				//console.log("initDeleteOperative(" + op.opname + ", " + roster.rostername + ")");
				$scope.optodelete = {
					"operative": op,
					"roster": roster,
				};

				// Show the modal
				$('#deleteopmodal').modal("show");
			}
			
			// deleteOp()
			// Delete the specified operative from its team
			$scope.deleteOp = function() {	
				let idx = $scope.optodelete.roster.operatives.indexOf($scope.optodelete.operative);
				if (idx > -1) {
					$scope.optodelete.roster.operatives.splice(idx, 1);
				}
				
				$http.delete(APIURL + "rosteroperative.php?roid=" + $scope.optodelete.operative.rosteropid)
				.then(function(response)
					{
						// Close the modal
						$('#deleteopmodal').modal("hide");
						
						//te("roster", "delop", "", $scope.optodelete.operative.rosterid, $scope.optodelete.operative.rosteropid);
						
						// Tell the user their operative has been deleted
						toast("Operative " + $scope.optodelete.operative.opname + " deleted");
						
						// Make sure changes are reflected
						$scope.$apply();
					}
				).catch(function(response)
					{
						//console.log("Could not commit op deletion: " + response.statusText);
					}
				);
				
			}
			
			// cloneOp()
			// Adds a copy of the specified operative to the same roster
			$scope.cloneOp = function(origop) {
				// Copy the new operative from the original
				let newop = {
					"userid": $scope.currentuser.userid,
					"rosterid": origop.rosterid,
					"factionid": origop.factionid,
					"killteamid": origop.killteamid,
					"fireteamid": origop.fireteamid,
					"opid": origop.opid,
					"opname": origop.opname + "(copy)",
					"wepids": origop.wepids,
					"eqids": origop.eqids,
					"curW": origop.W,
					"notes": ""
				};
				
				// Commit this new operative to the API/DB
				$http.post(APIURL + "rosteroperative.php",
					JSON.stringify(newop)
				).then(function(response)
					{
						let data = response.data;
						
						// Replace placeholders
						data = JSON.parse($scope.replacePlaceholders(JSON.stringify(data)));
						
						// All good, add this operative to the team
						$scope.myRoster.operatives.push(data);
						
						//te("roster", "cloneop", "", newop.rosterid, data.rosteropid);
						
						// Tell the user their operative has been added
						toast("Operative " + newop.opname + " added to team!");
					}
				).catch(function(response)
					{
						// Failed to save roster
						toast("Could not clone operative: " + response.statusText);
					}
				);
			}

			$scope.opIsDead = function(operative) {
				return operative.curW <= 0 || $scope.opIsSlain(operative);
			}

			$scope.opIsSlain = function(operative) {
				// Check if this operative has the "Slain" battle scar
				// Loop through this operative's equipment looking for this "Slain" battle scar
				for (let eqnum = 0; eqnum < operative.equipments.length; eqnum++) {
					let eq = operative.equipments[eqnum];
					if (eq.eqcategory == 'Battle Scar' && eq.eqname == 'Slain') {
						return true;
					}
				}
				return false;
			}
			
			// moveOpUp()
			// Moves the specified operative up in the roster (decrease seq)
			$scope.moveOpUp = function(roster, op, index) {
				//console.log("moveOpUp(" + roster.rostername + ", " + op.seq + "-" + op.opname + ", " + index + ")");
				// Decrement the seq for this operative
				if (index > 0) {
					// Operative is not the first one in the list - We will swap its seq with the one above/before it
					// Find the operative that used to be at the previous seq and increase its seq
					let prev = roster.operatives[index - 1];
					
					// Now prepare the request to swap their seqs
					let qs = "swapseq=1&rid=" + roster.rosterid + "&roid1=" + op.rosteropid + "&seq1=" + prev.seq;
					qs += "&roid2=" + prev.rosteropid + "&seq2=" + op.seq;
					
					// Update local seqs
					op.seq = op.seq - 1;
					prev.seq = prev.seq + 1;
					
					// Now make sure the array indexes match the seqs
					[roster.operatives[index], roster.operatives[index - 1]] = [roster.operatives[index - 1], roster.operatives[index]];
					
					// Commit the changes to the API/DB
					$http.post(APIURL + "rosteroperative.php?" + qs)
					.then(function(response) 
						{
							// Done
							//$scope.$apply();
						}
					).catch(function(response) 
						{
							// Failed to save operative
							toast("Could not move operative: \r\n" + response.statusText);
						}
					);
				}
			}
			
			// moveOpDown()
			// Moves the specified operative down in the roster (increase seq)
			$scope.moveOpDown = function(roster, op, index) {
				//console.log("moveOpDown(" + roster.rostername + ", " + op.seq + "-" + op.opname + ", " + index + ")");
				// Same as moving the next operative up
				if (index >= roster.operatives.length) {
					// Already at the end - nothing to do
				} else {
					$scope.moveOpUp(roster, roster.operatives[index + 1], index + 1);
				}
			}
			
			// initEditOp()
			// Pops-up the "Edit Operative" modal
			$scope.initEditOp = function(op, roster) {
				// Prepare the op to edit (will be used in saveEditOperative())
				$scope.optoedit = op;
				$scope.optoeditroster = roster;
				
				// Create a deep-copy clone of this op to be edited
				$scope.tempeditop = JSON.parse(JSON.stringify(op));
				
				// Set the weapon selections from all available, marking the right ones as selected for this operative
				$scope.tempeditop.weapons = [];
				for (let wepnum = 0; wepnum < op.baseoperative.weapons.length; wepnum++) {
					let wep = JSON.parse(JSON.stringify(op.baseoperative.weapons[wepnum]));
					wep.isselected = ("," + op.wepids + ",").indexOf("," + wep.wepid + ",") >= 0;
					$scope.tempeditop.weapons.push(wep);
				}
				
				// Rebuild equipments from all available, marking the right ones as selected for this operative
				$scope.tempeditop.equipments = [];
				for (let eqnum = 0; eqnum < roster.killteam.equipments.length; eqnum++) {
					let eq = JSON.parse(JSON.stringify(roster.killteam.equipments[eqnum]));
					eq.isselected = ("," + op.eqids + ",").indexOf("," + eq.eqid + ",") >= 0;
					// What the operative already has is always listed: saveEditOp() keeps only what is in this list
					if (eq.isselected || (KTOffer.mayTake(eq, op) && KTOffer.offered(eq, eq.isselected))) {
						$scope.tempeditop.equipments.push(eq);
					}
				}
				
				// Show the modal
				$('#editopmodal').modal("show");
			}
			
			// saveEditOp()
			// Save the changes to the edited operative
			$scope.saveEditOp = function() {
				// Set the new operative name
				$scope.optoedit.opname = $scope.tempeditop.opname;
				
				// Parse the weapons to build the wepids
				$scope.optoedit.wepids = "";
				$scope.optoedit.weapons = [];
				for (let i = 0; i < $scope.tempeditop.weapons.length; i++) {
					if ($scope.tempeditop.weapons[i].isselected) {
						if ($scope.optoedit.wepids.length > 0) {
							// Put a comma between weapon IDs
							$scope.optoedit.wepids += ",";
						}
						
						// Add this weapon to the operative
						$scope.optoedit.wepids += $scope.tempeditop.weapons[i].wepid;
						
						// Make sure to track this locally too
						$scope.optoedit.weapons.push($scope.tempeditop.weapons[i]);
					}
				}
				
				// Parse the equipments to build the eqids
				$scope.optoedit.eqids = "";
				$scope.optoedit.equipments = [];
				for (let i = 0; i < $scope.tempeditop.equipments.length; i++) {
					let eq = $scope.tempeditop.equipments[i];
					if (eq.isselected && ($scope.tempeditop.edition != 'kt24' || (eq.eqcategory != 'Equipment' && eq.eqcategory != 'Universal Equipment'))) {
						if ($scope.optoedit.eqids.length > 0) {
							// Put a comma between equipment IDs
							$scope.optoedit.eqids += ",";
						}
						
						// Add this equipment to the operative
						$scope.optoedit.eqids += eq.eqid;
						
						// Make sure to track this locally too
						$scope.optoedit.equipments.push(eq);
						//console.log("Added equipment " + JSON.stringify($scope.tempeditop.equipments[i]));
					}
				}
				
				// Set the selected specialism
				$scope.optoedit.specialism = $scope.tempeditop.specialism;
				
				// Auto-apply equipment mods
				$scope.applyEqMods($scope.optoeditroster);
				
				// Save all changes, with the Wounds the operative has now
				//te("roster", "editop", "", $scope.optoedit.rosterid, $scope.optoedit.rosteropid);
				$scope.commitRosterOp($scope.optoedit);
				
				// Close the modal
				$('#editopmodal').modal("hide");
				
				// Tell the user their operative has been saved
				toast("Operative " + $scope.optoedit.opname + " saved");
			}
			
			// initUploadOpPortrait()
			// Pops-up the portrait uploader for the specified operative
			$scope.initUploadOpPortrait = function(operative) {
				$scope.optoedit = operative;
				$scope.optoedit.timestamp = (new Date()).getTime();
				
				// Reset the file input field
				$("#opportraitfile").replaceWith($("#opportraitfile").val('').clone(true));
				
				// Show the modal
				$('#opportraitmodal').modal("show");
			}
			
			$scope.previewOpPortrait = function(el) {
				// Refresh the portrait preview box
				//console.log("Previewing new portrait");
				let file = $('#opportraitfile')[0].files[0];
				if(file){
					const reader = new FileReader();
					reader.onload = function(){
						const result = reader.result;
						$("#opportraitpreview").attr("src", result);
					};
					reader.readAsDataURL(file);
				}
			}
			
			$scope.refreshOpPortrait = function(roid) {
				// Force a refresh of the operative's portrait (uses background-image)
				let newimg = KTLocal.opPortraitUrl($scope.optoedit.rosteropid);
				$("#opportrait_" + $scope.optoedit.rosteropid).attr("src", newimg);
			}
			
			// saveUploadOpPortrait()
			// Save the specified operative portrait
			$scope.saveUploadOpPortrait = function() {
				// Upload the image to the API for this operative
				let imgData = "";
				if ($scope.optoedit.usedefaultportrait) {
					//te("roster", "opportrait", "default", $scope.optoedit.rosterid, $scope.optoedit.rosteropid);
					
					// Use the default portrait - Clear this operative's saved portrait from the DB
					imgData = "";
					$http.delete(APIURL + "operativeportrait.php?roid=" + $scope.optoedit.rosteropid)
					.then(function(response)
						{
							let data = response.data;
							// Hide the modal
							$('#opportraitmodal').modal("hide");
							
							// Reload the operative's portrait
							$scope.optoedit.hascustomportrait = 0;
							$scope.refreshOpPortrait($scope.optoedit.rosteropid);
						}
					).catch(function(response) 
						{ // Failed to save operative
							toast("Could not remove operative portrait: \r\n" + response.statusText);
						}
					);
				} else {
					// Use the specified file - Push to the API
					// Send the update to the API
					var formData = new FormData();
					formData.append('file', $('#opportraitfile')[0].files[0]);

					$.ajax({
						url : APIURL + "operativeportrait.php?roid=" + $scope.optoedit.rosteropid,
						type : 'POST',
						data : formData,
						processData: false,  // tell jQuery not to process the data
						contentType: false,  // tell jQuery not to set contentType
						   
						// Success
						success : function(data) {
							// Hide the modal
							$('#opportraitmodal').modal("hide");
							toast("Operative portrait set!");
							$scope.optoedit.hascustomportrait = 1;
							//te("roster", "opportrait", "custom", $scope.optoedit.rosterid, $scope.optoedit.rosteropid);

							// Reload the operative's portrait
							$scope.refreshOpPortrait($scope.optoedit.rosteropid);
						},
						// Failure
						error: function(data, status, error) { // Failed to save operative
							toast("Could not set operative portrait: \r\n" + error);
						}
					});
				}
			}
		
			// getRosterArchetype()
			// Returns a string representing the archetype for the specified roster, using its operatives' fireteams' archetype
			$scope.getRosterArchetype = function(roster) {
				let rosterArchetype = "";
				if (roster) {
					//console.log("Getting archetype for " + roster.rostername);
					for (var opnum = 0; opnum < roster.operatives.length; opnum++) {
						let op = roster.operatives[opnum];
						let archetypes = op.archetype.split('/');
						//console.log("   Checking op #" + opnum + " (" + op.opname + "): " + archetypes);
						
						for (let archnum = 0; archnum < archetypes.length; archnum++) {
							let arch = archetypes[archnum];
							
							if (!rosterArchetype.includes(arch)) {
								// Append this roster archetype to the output
								if (rosterArchetype.length > 0) {
									// Put a slash between archetypes
									rosterArchetype += "/";
								}
								rosterArchetype += arch;
							}
						}
					}
				}
				
				// Done
				return rosterArchetype;
			}
			
			$scope.getRosterTextDescription = function(roster) {
				//te("roster", "gettext", "", roster.rosterid);
				let out = "";
				out = "<h4 class=\"d-inline\">" + escHtml(roster.rostername) + "</h4> ";
				out += "(" + roster.killteamname + ")<br/>";
				
				let totalEq = $scope.totalEqPts(roster);
				if (totalEq > 0) {
					out += "Total Equipment Points: " + totalEq + "<br/><br/>";
				}
				
				for (let i = 0; i < roster.operatives.length; i++) {
					let op = roster.operatives[i];
					out += "<h5>" + (op.seq + 1) + ". " + escHtml(op.opname) + " (" + op.optype + ")</h5>";
					
					// Weapons
					for (let j = 0; j < op.weapons.length; j++) {
						let wep = op.weapons[j];
						if (j > 0) {
							out += ", ";
						}
						out += wep.wepname;
					}
					
					for (let j = 0; j < op.equipments.length; j++) {
						let eq = op.equipments[j];
						if (j == 0 || (j > 0 && eq.eqcategory != op.equipments[j - 1].eqcategory)) {
							out += "<br/>" + eq.eqcategory + ": ";
						} else {
							out += ", ";
						}
						out += eq.eqname + (eq.eqpts > 0 ? " (" + eq.eqpts + " EP)" : "");
					}
					
					out += "<br/><br/>";
				}
				
				// Done
				return out;
			}
			
			$scope.getRosterPlainTextDescription = function(roster) {
				//te("roster", "getplaintext", "", roster.rosterid);
				let out = "";
				out = roster.rostername + "\r\n";
				out += roster.killteamname + " by " + roster.username + "\r\n";
				out += "\r\n";
				
				let totalEq = $scope.totalEqPts(roster);
				if (totalEq > 0) {
					out += "Total Equipment Points: " + totalEq + "\r\n\r\n";
				}

				for (let i = 0; i < roster.operatives.length; i++) {
					let op = roster.operatives[i];
					out += (op.seq + 1) + ". " + op.opname + " (" + op.optype + ")\r\n";
					
					// Weapons
					for (let j = 0; j < op.weapons.length; j++) {
						let wep = op.weapons[j];
						if (j > 0) {
							out += ", ";
						}
						out += wep.wepname;
					}
					
					for (let j = 0; j < op.equipments.length; j++) {
						let eq = op.equipments[j];
						if (j == 0 || (j > 0 && eq.eqcategory != op.equipments[j - 1].eqcategory)) {
							out += "\r\n" + eq.eqcategory + ": ";
						} else {
							out += ", ";
						}
						out += eq.eqname + (eq.eqpts > 0 ? " (" + eq.eqpts + " EP)" : "");
					}
					
					out += "\r\n\r\n";
				}
				
				// Done
				return out;
			}
			
			// initEditOpEq()
			// Pop-up the operative equipment modal
			$scope.initEditOpEq = function(roster, operative) {
				if (operative.userid == $scope.currentuser.userid) {
					$scope.opeq = {
						"operative": operative,
						"equipments": roster.killteam.equipments
					};
					
					// Set the current selection
					for (let eqnum = 0; eqnum < $scope.opeq.equipments.length; eqnum++) {
						let eq = $scope.opeq.equipments[eqnum];
						eq.isselected = false;
						
						if ($scope.opeq.operative.equipments == null) {
							$scope.opeq.operative.equipments = [];
						}
						
						for (let opeqnum = 0; opeqnum < $scope.opeq.operative.equipments.length; opeqnum++) {
							if ($scope.opeq.operative.equipments[opeqnum].eqid == eq.eqid) {
								// This operative has this equipment selected
								eq.isselected = true;
							}
						}
					}
					$scope.opeq.equipments = $scope.opeq.equipments.filter((eq) => KTOffer.offered(eq, eq.isselected));

					// Show the modal
					$('#editopeqmodal').modal("show");
				}
			}
			
			// saveEditOpEq()
			// Commit operative equipment selections
			$scope.saveEditOpEq = function() {
				// Remove the operative's previous equipment
				$scope.opeq.operative.equipments = [];
				$scope.opeq.operative.eqids = "";
				
				// Add the selected equipment to the operative
				for (let i = 0; i < $scope.opeq.equipments.length; i++) {
					if ($scope.opeq.equipments[i].isselected) {
						if ($scope.opeq.operative.eqids.length > 0) {
							// Put a comma between equipments
							$scope.opeq.operative.eqids += ",";
						}
						$scope.opeq.operative.eqids += $scope.opeq.equipments[i].eqid;
						
						$scope.opeq.operative.equipments.push($scope.opeq.equipments[i]);
					}
				}
				
				// Commit changes
				$scope.commitRosterOp($scope.opeq.operative);
				
				// Hide the modal
				$('#editopeqmodal').modal("hide");
			}
			
			$scope.printop = function(operative) {
				//te("roster", "print", "op", operative.rosterid, operative.rosteropid);
				toast("Printing a single operative is not available; use Print Roster.");
			}
		
			// initPrintOp()
			// Load the specified operative to be printed
			$scope.initPrintOp = function(roid) {
				// Get the operative
				$scope.loading = true;
				
				// Set the mode
				$scope.MODE = 'Roster';
				
				$.ajax({
					type: "GET",
					url: APIURL + "rosteroperative.php?roid=" + roid,
					timeout: APITimeout,
					async: true,
					
					// Success
					success: function(data) { // Got
						data = JSON.parse($scope.replacePlaceholders(JSON.stringify(data)));
						$scope.operative = data;
						
						// Remove baseop for clarity
						delete($scope.operative.baseoperative);
						
						//console.log("Got Operative: \r\n" + JSON.stringify($scope.operative));
						
						//te("roster", "print", "op", $scope.operative.rosterid, $scope.operative.rosteropid);
						
						// Done
						$scope.loading = false;
						$scope.$apply();
						print();
					},
					// Failure
					error: function(data, status, error) { // Failed to get operative
						$scope.loading = false;
						toast("Could not get operative: \r\n" + error);
					}
				});
			}
			
			// updateXP()
			// Increments or decrements the specified RosterOperative's XP
			$scope.updateXP = function(inc, op) {
				//te("roster", "XP", "inc", op.rosterid, op.rosteropid, inc);
				op.xp += inc;
				if (op.xp < 0) {
					op.xp = 0;
				}
				$scope.commitRosterOp(op);
			}
			
			// updateRested()
			// Increments or decrements the specified RosterOperative's Rested counter
			$scope.updateRested = function(inc, op) {
				//te("roster", "rested", "inc", op.rosterid, op.rosteropid, inc);
				op.rested += inc;
				if (op.rested < 0) {
					op.rested = 0;
				}
				$scope.commitRosterOp(op);
			}
		}
		
		// COMPENDIUM
		{
			// The line under a kill team's description: where its rules were printed (KTPrinted, above)
			$scope.printedIn = KTPrinted.of;
			// The line at the top of the Equipment tab: what the asterisk means (KTOnce, above)
			$scope.onceNote = KTOnce.of;

			// initCompendium()
			// Loads all factions
			$scope.initCompendium = function() {
				//te("compendium", "allfactions");
				$scope.loading = true;
				$scope.MODE = "Compendium";
				
				let preload = getPreload("factions");
				if (preload && preload != "") {
					// Already pre-loaded the factions
					$scope.factions = JSON.parse($scope.replacePlaceholders(preload));
					
					// Now clear the preload so we don't show operatives more than once when edited
					clearPreload("factions");
					
					$scope.loading = false;
				}
				else {
					$.ajax({
						type: "GET",
						url: APIURL + "faction.php?edition=" + $scope.settings["edition"],
						timeout: APITimeout,
						async: true,
						dataType: 'json',
						success: function(data) {
							// Got factions
							$scope.factions = data;
							$scope.loading = false;
							$scope.$apply();
						},
						error: function(error) {
							// Failed to get factions
							toast("Could not get factions: " + error);
							$scope.loading = false;
							$scope.$apply();
						}
					});
				}
			}
			
			$scope.initFaction = function(fa) {
				if (fa == null) {
					// Not passed in, get from query string
					fa = GetQS('fa');
				}
				//te("compendium", "faction", "", fa);
				$scope.loading = true;
				$scope.MODE = "Compendium";
				$.ajax({
					type: "GET",
					url: APIURL + "faction.php?factionid=" + fa + "&loadkts=1&edition=" + $scope.settings["edition"],
					timeout: APITimeout,
					async: true,
					dataType: 'json',
					success: function(data) {
						// Got faction
						$scope.faction = data;
						$scope.loading = false;
						$scope.$apply();
					},
					error: function(error) {
						// Failed to get faction
						toast("Could not get faction: " + error);
						$scope.loading = false;
						$scope.$apply();
					}
				});
			}
			
			$scope.initKillteam = function(fa, kt) {
				if (fa == null) {
					// Not passed in, get from query string
					fa = GetQS('fa');
				}
				if (kt == null) {
					kt = GetQS("kt");
				}
				//te("compendium", "killteam", "", fa, kt);
				
				$scope.loading = true;
				$scope.MODE = "Compendium";
				
				let preloadkt = getPreload("killteam");
				let preloadfa = getPreload("faction");
				if (preloadkt && preloadfa) {
					// Already pre-loaded this killteam, use that instead of a round-trip to the API
					$scope.killteam = JSON.parse($scope.replacePlaceholders(preloadkt));
					$scope.faction = JSON.parse($scope.replacePlaceholders(preloadfa));
					$scope.loading = false;
				}
				else 
				{
					// First get the faction
					//	On success, we'll get the killteam
					
					$.ajax({
						type: "GET",
						url: APIURL + "faction.php?factionid=" + fa,
						timeout: APITimeout,
						async: true,
						dataType: 'json',
						success: function(data) {
							// Got faction
							data = JSON.parse($scope.replacePlaceholders(JSON.stringify(data)));
							$scope.faction = data;
							
							// Now get the faction
							$.ajax({
								type: "GET",
								url: APIURL + "killteam.php?fa=" + fa + "&kt=" + kt,
								timeout: APITimeout,
								async: true,
								dataType: 'json',
								success: function(data) {
									// Got faction
									data = JSON.parse($scope.replacePlaceholders(JSON.stringify(data)));
									$scope.killteam = data;
									$scope.loading = false;
									$scope.$apply();
								},
								error: function(error) {
									// Failed to get factions
									toast("Could not get Killteam: " + error);
									$scope.loading = false;
									$scope.$apply();
								}
							});
						},
						error: function(error) {
							// Failed to get faction
							toast("Could not get faction: " + error);
							$scope.loading = false;
							$scope.$apply();
						}
					});
				}
			}
		}
		
		// DASHBOARD
		{
			// Labels for Resource Points
			$scope.RPLabels = {
				"IMP": {
					"NOV": {
						"Label": "Faith Points",
						"Shortcut": "FP"
					},
					"NOV24": {
						"Label": "Faith Points",
						"Shortcut": "FP"
					},
					"KAS": {
						"Label": "Elite Points",
						"Shortcut": "EP",
						"StartValue": 10
					}
				},
				"AEL": {
					"VDT": {
						"Label": "Performance Tally",
						"Shortcut": "PT"
					},
					"MND": {
						"Label": "Soul Harvest Tokens",
						"Shortcut": "SH"
					}
				},
				"CHAOS": {
					"BLD": {
						"Label": "Blooded Tokens",
						"Shortcut": "BT"
					},
					"NC": {
						"Label": "Prescience Tokens",
						"Shortcut": "PT"
					}
				}
			};
			$scope.OpTokens = {
				"CHAOS": {
					"BLD": {
						"Label": "Blooded",
						"Shortcut": "BT",
						"Type": "boolean"
					}
				},
				"AEL": {
					"HOTA": {
						"Label": "Pain",
						"Shortcut": "PT",
						"Type": "int"
					}
				}
			}
			
			$scope.dashboardopponentrosterid = localStorage.getItem("ktdash21.dashboardopponentrosterid");
			
			// selectDashOpponent()
			// Sets dashboardopponentroster based on current dashboardopponentrosterid
			$scope.selectDashOpponent = function() {
				// Get the selected roster
				//te("dashboard", "selectopponentroster", $scope.getDashboardRosterId(), $scope.dashboardopponentrosterid);
				localStorage.setItem("ktdash21.dashboardopponentrosterid", $scope.dashboardopponentrosterid);
				$http.get(APIURL + "roster.php?rid=" + $scope.dashboardopponentrosterid + "&loadrosterdetail=1")
				.then(function(response)
					{
						// Got the opposing roster
						data = JSON.parse($scope.replacePlaceholders(JSON.stringify(response.data)));
						$scope.applyEqMods(data);
						KTOffer.trimRoster(data);
						KTPloys.restore(data); // its ploys in play, on its cards too; saves nothing
						$scope.dashboardopponentroster = data;
						// The reading asks for this one: the field of the box also holds a roster picked there and then cancelled
						$scope.dashOpponentId = data.rosterid;
						toast("Opponent roster " + data.rostername + " set");
						setInterval($scope.refreshDashOpponent, 1000);
						$('#dashboardopponentmodal').modal('hide');
					}
				).catch(function(ex)
				{
					// Failure
					toast("Could not get opponent roster: \r\n" + ex.statusText);
				});
			}
			
			$scope.refreshingDashOpponent = false;
			$scope.refreshDashOpponent = function() {
				// Only if "Opponent" is the currently-active tag
				if ($("#opponentdash-tab").hasClass("active") && !$scope.refreshingDashOpponent) {
					$scope.refreshingDashOpponent = true;
					// What is shown while the reading is under way, to tell whether a ploy was tapped meanwhile
					let shown = $scope.dashboardopponentroster;
					let shownPloys = shown && shown.ployids;
					let shownTurn = shown && shown.TP;
					let shownCP = shown && shown.CP;
					$http.get(APIURL + "roster.php?rid=" + $scope.dashOpponentId + "&loadrosterdetail=1&skipviewcount=1")
					.then(function(response)
						{
							$scope.refreshingDashOpponent = false;
							// A reading older than a tap would put the old ticks, Turn or CP back: drop it, the next one shows what is saved
							if (shown && $scope.dashboardopponentroster === shown && (shown.ployids !== shownPloys || shown.TP !== shownTurn || shown.CP !== shownCP)) return;
							// Got the opposing roster
							data = JSON.parse($scope.replacePlaceholders(JSON.stringify(response.data)));
							$scope.applyEqMods(data);
							KTOffer.trimRoster(data);
							KTPloys.restore(data); // its ploys in play, on its cards too; saves nothing
							$scope.dashboardopponentroster = data;
						}
					);
				}
			}
			
			// getDashboardRosterId()
			// Returns the currently-selected roster id for the dashboard
			$scope.getDashboardRosterId = function() {
				return localStorage.getItem("ktdash21.dashboardrosterid");
			}
			
			// setDashboardRosterId()
			// Set the currently-selected roster id for the dashboard
			$scope.setDashboardRosterId = function(rosterid) {
				localStorage.setItem("ktdash21.dashboardrosterid", rosterid);
			}
			
			// initDashboard()
			// Initializes the dashboard
			$scope.initDashboard = function(rid) {
				if (rid == null) {
					// Not passed in, get from query string
					rid = GetQS('rid');
				}
				
				//te("dashboard", "init");
				$scope.loading = true;
				$scope.MODE = 'Dashboard';
				
				// Require the user to be logged in
				if ($scope.currentuser == null) {
					// Not logged in - Send user to "Log In"
					$scope.loading = false;
					//console.log("Not logged in");
					toast("Not logged in!");
					window.location.href = "index.html";
				}
				else {
					// User is logged in, get their rosters
					$.ajax({
						type: "GET",
						url: APIURL + "roster.php?loadrosterdetail=1&uid=" + $scope.currentuser.userid,
						timeout: APITimeout,
						async: true,
						dataType: 'json',
						
						// Success
						success: function(data) { // Got user's rosters
							// Load the rosters into "myRosters"
							data = JSON.parse($scope.replacePlaceholders(JSON.stringify(data)));
							$scope.currentuser.rosters = data;
							if (data.length == 0) {
								// KTDash Offline: no rosters to deploy yet
								$scope.dashboardroster = null;
								$scope.loading = false;
								$scope.$apply();
								return;
							}
							
							// Get the current deployed roster
							//	May be set from the query string ("Deploy" button on rosters)
							if (rid != "" && rid != null) {
								$scope.setDashboardRosterId(rid);
							}
							
							$scope.dashboardrosterid = $scope.getDashboardRosterId();
							if ($scope.dashboardrosterid == null || $scope.dashboardrosterid == "") {
								// Just select the first roster for the current user
								$scope.dashboardrosterid = $scope.currentuser.rosters[0].rosterid;
								$scope.setDashboardRosterId($scope.dashboardrosterid);
							}
							
							// Now check that this roster actually exists
							$scope.dashboardroster = null;
							for (let i = 0; i < $scope.currentuser.rosters.length; i++) {
								if ($scope.currentuser.rosters[i].rosterid == $scope.dashboardrosterid) {
									// Found it
									$scope.dashboardroster = $scope.currentuser.rosters[i];
								}
							}
							
							if ($scope.dashboardroster == null) {
								// Did not find the assigned roster, use the first one instead
								$scope.dashboardrosterid = $scope.currentuser.rosters[0].rosterid;
								$scope.setDashboardRosterId($scope.dashboardrosterid);
								$scope.dashboardroster = $scope.currentuser.rosters[0];
								$scope.setDashboardRosterId($scope.dashboardrosterid);
							}
				
							// Work out the stats of the operatives
							$scope.loadDashboardStats($scope.dashboardroster);
							
							// Done
							$scope.loading = false;
							$scope.$apply();
						},
						// Failure
						error: function(data, status, error) { // Failed to get rosters
							toast("Could not get rosters: \r\n" + error);
							$scope.loading = false;
							$scope.$apply();
						}
					});
				}
			}
			
			// loadDashboardStats()
			// Works out the stats of a roster that was just loaded.
			// Rosters saved before the maximum Wounds were (maxW) hold the datacard's Wounds for an undamaged operative with
			// +Wounds equipment, and Wounds counted on a datacard that was corrected since (oldW, see settleWounds):
			// save the right number once, so that a Wound it loses from now on stays lost.
			$scope.loadDashboardStats = function(roster) {
				let old = roster.operatives.filter((op) => op.maxW == null).map((op) => ({ op: op, curW: op.curW }));
				$scope.applyEqMods(roster);
				old.filter((o) => o.op.curW != o.curW).forEach((o) => $scope.commitRosterOp(o.op));

				// Tick the Strategic Ploys in play and put them on the cards. Save only to clear out ids that are not ploys.
				if (KTPloys.restore(roster)) {
					$scope.commitRoster(roster);
				}
			}
			
			// selectDashboardRoster()
			// Sets the specified roster as the dashboard roster
			$scope.selectDashboardRoster = function(roster) {
				//console.log("selectDashboardRoster(" + roster.rosterid + ")");
				//te("dashboard", "selectroster", "", roster.rosterid);
				$scope.setDashboardRosterId(roster.rosterid);
				// The list is as old as the page, and the Opponent tab may have changed this roster since: read it again
				$http.get(APIURL + "roster.php?rid=" + roster.rosterid + "&loadrosterdetail=1&skipviewcount=1")
				.then(function(response) {
					let fresh = JSON.parse($scope.replacePlaceholders(JSON.stringify(response.data)));
					$scope.currentuser.rosters = $scope.currentuser.rosters.map((r) => r.rosterid == fresh.rosterid ? fresh : r);
					let old = $scope.dashboardroster;
					$scope.dashboardroster = fresh;
					$scope.loadDashboardStats(fresh);

					// You took the opponent's roster: your old side is the opponent now. No new timer: the one that runs reads the roster with this id
					let opponent = $scope.dashboardopponentroster;
					if (old != null && opponent != null && opponent.rosterid == fresh.rosterid && old.rosterid != fresh.rosterid) {
						$scope.dashboardopponentrosterid = $scope.dashOpponentId = old.rosterid;
						localStorage.setItem("ktdash21.dashboardopponentrosterid", old.rosterid);
						KTOffer.trimRoster(old);
						$scope.dashboardopponentroster = old;
					}
				});
			}
			
			// Pop-up the roster operative selection modal
			$scope.initSelectRosterOps = function(roster) {
				$scope.selectrosterops = roster;
				
				// Show the modal
				$('#selectrosteropsmodal').modal("show");
			}
			
			// initResetDash()
			// Asks before a new game is started
			$scope.initResetDash = function(roster) {
				$scope.rostertoreset = roster;
				$('#resetdashmodal').modal("show");
			}

			// resetDash()
			// Resets the dashboard, returning scores to their default values and resetting operative wounds/curw
			$scope.resetDash = function(roster) {
				let CP = parseInt($scope.settings["startcp"]);
				let VP = parseInt($scope.settings["startvp"]);
				let oporder = $scope.settings["defaultoporder"];

				// Send a POST request to the API
				$.ajax({
					type: "POST",
					url: APIURL + "rosterreset.php?rid=" + roster.rosterid + "&CP=" + CP + "&VP=" + VP + "&order=" + oporder,
					timeout: APITimeout,
					async: true,
					
					// Success
					success: function(data) {

						// Make sure to re-apply Eq mods
						$scope.dashboardroster = JSON.parse($scope.replacePlaceholders(JSON.stringify(data)));
						// The list of teams must hold the reset one, or switching teams and back brings the old game back
						$scope.currentuser.rosters = $scope.currentuser.rosters.map((r) => r.rosterid == $scope.dashboardroster.rosterid ? $scope.dashboardroster : r);
						$scope.applyEqMods($scope.dashboardroster);
						$scope.$apply();
						
						toast('New game started');
					},
					error: function(data, status, error)  {
						// Failed
						toast("Could not start a new game:\r\n" + error);
					}
				});


				////te("dashboard", "reset", "", roster.rosterid);
				//
				//// Update local roster
				//roster.CP = parseInt($scope.settings["startcp"]);
				//roster.VP = parseInt($scope.settings["startvp"]);
				//roster.TP = 1;
				//roster.RP = 0;
				//
				//if ($scope.RPLabels[roster.factionid] && $scope.RPLabels[roster.factionid][roster.killteamid] && $scope.RPLabels[roster.factionid][roster.killteamid].StartValue > 0) {
				//	roster.RP = $scope.RPLabels[roster.factionid][roster.killteamid].StartValue;
				//}
				//
				//$scope.applyEqMods(roster);
				//
				//// Push local roster to DB/API
				//$scope.commitRoster(roster);
				//
				//// Reset operatives (not injured)
				//for (let i = 0; i < roster.operatives.length; i++) {
				//	let op = roster.operatives[i];
				//	
				//	// Reset their Wounds
				//	op.curW = parseInt(op.W);
				//	
				//	// Not activated - Must be an INT to save properly in DB
				//	op.activated = 0;
				//	
				//	// Set their order to user's default
				//	op.oporder = $scope.settings["defaultoporder"];
				//	
				//	// Not injured
				//	op.isinjured = 0;
				//	
				//	$scope.commitRosterOp(op);
				//}
				//
				//// Deactivate Strategic Ploys
				//for (let i = 0; i < $scope.dashboardroster.killteam.ploys.strat.length; i++) {
				//	let p = $scope.dashboardroster.killteam.ploys.strat[i];
				//	p.active = false;
				//	$scope.toggleStratPloy($scope.dashboardroster, p, false);
				//}
				//
				//toast('Dashboard Reset');
			}
		
			$scope.updateCP = function(inc, roster) {
				//te("dashboard", "CP", "inc", roster.rosterid, inc);
				roster.CP += inc;
				if (roster.CP < 0) {
					roster.CP = 0;
				}
				$scope.commitRoster(roster);
			}
			
			$scope.updateVP = function(inc, roster) {
				//te("dashboard", "VP", "inc", roster.rosterid, inc);
				roster.VP += inc;
				if (roster.VP < 0) {
					roster.VP = 0;
				}
				$scope.commitRoster(roster);
			}
			
			$scope.updateTP = function(inc, roster) {
				//te("dashboard", "TP", "inc", roster.rosterid, inc);
				if (inc == 1 && secondPlus(window.event)) return;
				let back = inc == 1 ? turnBefore(roster) : null;
				roster.TP += inc;
				if (roster.TP < 1) {
					roster.TP = 1;
				}
				
				if (inc == 1) {
					// Next Turning Point
					
					// Update CP if setting is enabled
					if ($scope.settings["autoinccp"] == "y") {
						roster.CP += 1;
					}
					
					//// Push local roster to DB/API
					//$scope.commitRoster(roster);
					
					// Reset operatives (not injured, not activated)
					for (let i = 0; i < roster.operatives.length; i++) {
						let op = roster.operatives[i];
						op.activated = 0;
						$scope.commitRosterOp(op);
					}
					
					// Deactivate previous TP's Strategic Ploys
					for (let i = 0; i < $scope.dashboardroster.killteam.ploys.strat.length; i++) {
						let p = $scope.dashboardroster.killteam.ploys.strat[i];
						p.active = false;
						$scope.toggleStratPloy($scope.dashboardroster, p, false);
					}

					// A Turning Point ends for both sides. Only the ticks are sent: the copy of the opponent's roster in this page
					// is as old as the last look at the Opponent tab, and saving all of it could bring old values back
					let opponent = $scope.dashboardopponentroster;
					if (opponent != null) {
						opponent.operatives.forEach((op) => {
							op.activated = 0;
							$scope.commitRosterOp({ rosteropid: op.rosteropid, activated: 0 });
						});
						opponent.killteam.ploys.strat.forEach((p) => KTPloys.show(opponent, p, false));
						opponent.ployids = "";
						$scope.commitRoster({ rosterid: opponent.rosterid, ployids: "" });
					}
				}
				
				// One Turn for both sides: the opponent's becomes yours, also when the two differed. Only what changes is sent, as above
				let other = $scope.dashboardopponentroster;
				if (other != null) {
					let change = { rosterid: other.rosterid, TP: roster.TP };
					other.TP = change.TP;
					if (inc == 1 && $scope.settings["autoinccp"] == "y") {
						// Counted from what is saved: the copy in this page can be old
						let saved = KTLocal.getRoster(other.rosterid);
						if (saved != null) {
							change.CP = other.CP = saved.CP + 1;
						}
					}
					$scope.commitRoster(change);
				}

				// Yours last: with the same roster on both sides, your own numbers count
				$scope.commitRoster(roster);

				// Say what Turn up did. The page shows it only while this roster still stands at this Turn; stored nowhere
				if (inc == 1) {
					let note = {
						rosterid: roster.rosterid,
						TP: roster.TP,
						CP: roster.CP,
						text: "Turning Point " + roster.TP + ". Everyone is ready again. " + ($scope.settings["autoinccp"] == "y" ? "Your CP has been added." : "Add your CP.")
					};
					$scope.turnnote = note;
					if (back) {
						// The way back: what to put back, and all that is saved now, to see when something else changes. It stays until then
						Object.assign(note, { back: back, left: localStorage.getItem("ktdash21.db"), since: performance.now() });
						$scope.turnroom = true; // room at the end of the page, until it is left
					} else {
						$scope.endTurnNote(note, 8000);
					}
				}
			}

			// The second tap of a shaky hand on Turn plus does nothing at all: it would raise the Turning Point by two. 0.35 s, by the finger's time,
			// from the last press that counted: a refused tap does not start the wait again, so steady taps all count. A key has no detail
			let plusAt = -Infinity;
			function secondPlus(e) {
				if (!e) return false;
				if (e.detail && e.timeStamp - plusAt < 350) return true;
				plusAt = e.timeStamp;
				return false;
			}

			// What Turn up is about to change, of both sides, as it is saved: the page's copy of the opponent can be old. Yours first;
			// the same roster on both sides counts once. Nothing when your roster is no longer saved (deleted in another tab)
			function turnBefore(roster) {
				let other = $scope.dashboardopponentroster;
				let ids = [roster.rosterid].concat(other != null && other.rosterid != roster.rosterid ? other.rosterid : []);
				let saved = ids.map((id) => KTLocal.getRoster(id));
				return saved[0] == null ? null : saved.filter((r) => r != null).map((r) => ({
					rosterid: r.rosterid,
					TP: r.TP,
					CP: r.CP,
					ployids: r.ployids,
					activated: r.operatives.filter((op) => op.activated).map((op) => op.rosteropid)
				}));
			}

			// turnNoteStands()
			// Whether the message may stand. One with a way back goes for good at the first change of anything saved, also one taken back again
			$scope.turnNoteStands = function(note) {
				if (note && note.back && localStorage.getItem("ktdash21.db") !== note.left) {
					note.back = null;
					if ($scope.turnnote === note) $scope.turnnote = null;
					return false;
				}
				return !!note;
			}

			// The second tap of a shaky hand on a message that has just come: does nothing, and the time starts anew. A key has no detail
			function tooSoon(note, e) {
				return !!e.detail && e.timeStamp - note.since < 350;
			}

			// tapTurnNote()
			// A tap on the message closes it. With a way back on it a tap beside the button does nothing: a near miss must not lose the turn
			$scope.tapTurnNote = function(note, e) {
				if (!note || !note.back) $scope.endTurnNote(note, 400);
				else if (tooSoon(note, e)) note.since = Math.max(note.since, e.timeStamp);
			}

			// undoTurn()
			// Puts back what Turn up changed, on both sides, and nothing else
			$scope.undoTurn = function(note, e) {
				if (note && note.back && tooSoon(note, e)) return; // tapTurnNote hears the same tap, and starts the time anew
				e.stopPropagation();
				if (!$scope.turnNoteStands(note) || !note.back) return;
				let mine = note.back[0];
				// Yours last, as in updateTP
				note.back.slice().reverse().forEach((side) => {
					side.activated.forEach((id) => $scope.commitRosterOp({ rosteropid: id, activated: 1 }));
					$scope.commitRoster({ rosterid: side.rosterid, TP: side.TP, CP: side.CP, ployids: side.ployids });
					[$scope.dashboardroster, $scope.dashboardopponentroster].filter((r) => r != null && r.rosterid == side.rosterid).forEach((r) => {
						Object.assign(r, { TP: side.TP, CP: side.CP, ployids: side.ployids });
						r.operatives.forEach((op) => { op.activated = side.activated.includes(op.rosteropid) ? 1 : 0; });
						KTPloys.restore(r);
					});
				});
				$scope.turnnote = {
					rosterid: mine.rosterid,
					TP: mine.TP,
					CP: mine.CP,
					text: "Back in Turning Point " + mine.TP + ". Ploys and Activated ticks are as they were."
				};
				$scope.endTurnNote($scope.turnnote, 8000);
				if (e.detail) hushSpot(e);
				// The button goes: who stood on it with a key or a screen reader stays with the message
				let box = e.target && e.target.closest(".kt-dash-note");
				if (box && box.contains(document.activeElement)) box.focus({ preventScroll: true });
			}

			// Without its button the message is lower, and an operative may lie where the button was. That spot hears no tap for 0.35 s,
			// each refused one starting the time anew, as after the list in js/offline-boot.js. On the window: before anything else hears it
			let hush = null;
			function hushSpot(e) {
				let first = !hush;
				hush = { at: performance.now(), x: e.clientX, y: e.clientY };
				if (first) ["pointerdown", "click"].forEach((type) => window.addEventListener(type, (tap) => {
					if (type == "click" && !tap.detail) return; // a key
					if (tap.timeStamp - hush.at >= 350 || Math.abs(tap.clientX - hush.x) > 24 || Math.abs(tap.clientY - hush.y) > 24) return;
					hush.at = Math.max(hush.at, tap.timeStamp);
					tap.preventDefault();
					tap.stopPropagation();
				}, true));
			}

			// Takes the message away after a while. A tap on it waits a moment too: the second tap of a shaky hand must not reach a button under it
			$scope.endTurnNote = function(note, ms) {
				setTimeout(() => {
					// A later press has a note, and a time, of its own
					if (note && $scope.turnnote === note) {
						$scope.turnnote = null;
						$scope.$apply();
					}
				}, ms);
			}
		
			// Increment Resource Points (e.g. Faith Points for Novitiates)
			$scope.updateRP = function(inc, roster)  {
				//te("dashboard", "RP", "inc", roster.rosterid, inc);
				roster.RP += inc;
				if (roster.RP < 1) {
					roster.RP = 0;
				}
				$scope.commitRoster(roster);
			}
			
			// toggleStratPloy()
			// Activates or deactivates the specified strategic ploy on the dashboardroster
			$scope.toggleStratPloy = function(roster, ploy, active) {
				let origployids = roster.ployids;
				
				KTPloys.show(roster, ploy, active);
				roster.ployids = KTPloys.set(roster.ployids, ploy.ployid, active);
				
				// Now push this change to the API to make it persistent
				if (roster.ployids != origployids) {
					$scope.commitRoster(roster);
				}
			}
		
			// setOperativeOrder()
			// Sets the specified operative's order and commits the operative.
			// If the specified operative does not belong to the current user, this method does nothing.
			$scope.setOperativeOrder = function(operative, order) {
				if (operative.userid == $scope.currentuser.userid) {
					operative.oporder = order;
					$scope.commitRosterOp(operative);
				}
			}

			// selectRosterEq()
			$scope.selectRosterEq = function(roster, eq, selected) {
				if (selected) {
					// Select this equipment for this roster
					let rto = {
						userid: roster.userid,
						rosterid: roster.rosterid,
						eqfactionid: eq.factionid,
						eqkillteamid: eq.killteamid,
						eqid: eq.eqid
					}

					// Send a POST request to the API
					$.ajax({
						type: "POST",
						url: APIURL + "rostereq.php",
						timeout: APITimeout,
						async: true,
						dataType: 'json',
						data: JSON.stringify(rto),
						
						// Success
						success: function(data) {
							// Got it, all good
							eq.selected = 1;

							// Make sure to re-apply Eq mods
							$scope.applyEqMods(roster);
							$scope.$apply();
						},
						error: function(data, status, error)  {
							// Failed
							toast("Error selecting equipment:\r\n" + error);
						}
					});
				} else {
					// Deselect this equipment for this roster
					let rto = {
						userid: roster.userid,
						rosterid: roster.rosterid,
						eqfactionid: eq.factionid,
						eqkillteamid: eq.killteamid,
						eqid: eq.eqid
					}

					// Send a POST request to the API
					$.ajax({
						type: "DELETE",
						url: APIURL + "rostereq.php",
						timeout: APITimeout,
						async: true,
						dataType: 'json',
						data: JSON.stringify(rto),
						
						// Success
						success: function(data) {
							// Got it, all good
							eq.selected = 0;

							// Make sure to re-apply Eq mods
							$scope.applyEqMods(roster);
							$scope.$apply();
						},
						error: function(data, status, error)  {
							// Failed
							toast("Error selecting equipment:\r\n" + error);
						}
					});
				}
			}

			// activateTacOp()
			$scope.activateTacOp = function(roster, tacop, activate) {
				if (activate) {
					// Activate this tacop for this roster
					let rto = {
						userid: roster.userid,
						rosterid: roster.rosterid,
						tacopid: tacop.tacopid,
						revealed: 0,
						VP1: 0,
						VP2: 0
					}

					// Send a POST request to the API
					$.ajax({
						type: "POST",
						url: APIURL + "rostertacop.php",
						timeout: APITimeout,
						async: true,
						dataType: 'json',
						data: JSON.stringify(rto),
						
						// Success
						success: function(data) {
							// Got it, all good
							tacop.active = 1;
							tacop.revealed = 0;
							tacop.VP1 = 0;
							tacop.VP2 = 0;

							$scope.$apply();
						},
						error: function(data, status, error)  {
							// Failed
							toast("Error activating TacOp:\r\n" + error);
						}
					});
				} else {
					// Deactivate this tacop for this roster
					let rto = {
						userid: roster.userid,
						rosterid: roster.rosterid,
						tacopid: tacop.tacopid
					}

					// Send a DELETE request to the API
					$.ajax({
						type: "DELETE",
						url: APIURL + "rostertacop.php",
						timeout: APITimeout,
						async: true,
						dataType: 'text',
						data: JSON.stringify(rto),
						
						// Success
						success: function(data) {
							// Got it, all good
							tacop.active = 0;
							tacop.revealed = 0;
							tacop.VP1 = 0;
							tacop.VP2 = 0;
						},
						error: function(data, status, error)  {
							// Failed
							toast("Error deactivating TacOp:\r\n" + error);
							//console.log("Error deactivating TacOp: " + error);
						}
					});
				}
			}

			// revealTacOp()
			$scope.revealTacOp = function(roster, tacop, reveal) {
				// Reveal this tacop
				let rto = {
					userid: roster.userid,
					rosterid: roster.rosterid,
					tacopid: tacop.tacopid,
					revealed: tacop.revealed ? 1 : 0,
					VP1: tacop.VP1,
					VP2: tacop.VP2
				}

				// Send a POST request to the API
				$.ajax({
					type: "POST",
					url: APIURL + "rostertacop.php",
					timeout: APITimeout,
					async: true,
					dataType: 'json',
					data: JSON.stringify(rto),
					
					// Success
					success: function(data) {
						// Got it, all good
						tacop.revealed = reveal;
					},
					error: function(error) {
						// Failed
						toast("Error revealing TacOp:\r\n" + error);
					}
				});
			}

			// setTacOpScore()
			$scope.setTacOpScore = function(roster, tacop, vp1, vp2) {
				//console.log("setTacOpScore(" + vp1 + ", " + vp2 + ")");

				// Set the score for this tacop
				let rto = {
					userid: roster.userid,
					rosterid: roster.rosterid,
					tacopid: tacop.tacopid,
					revealed: tacop.revealed ? 1 : 0,
					VP1: vp1,
					VP2: vp2
				}

				// Send a POST request to the API
				$.ajax({
					type: "POST",
					url: APIURL + "rostertacop.php",
					timeout: APITimeout,
					async: true,
					dataType: 'text',
					data: JSON.stringify(rto),
					
					// Success
					success: function(data) {
						// Got it, all good
						tacop.VP1 = vp1;
						tacop.VP2 = vp2;
					},
					error: function(error) {
						// Failed
						toast("Error scoring Tac Op:\r\n" + error);
					}
				});
			}
		}
		
		// HELPERS
		{
			$scope.PlaceHolders = {
				"[TRI]": "<svg class='ktsym' viewBox='0 0 24 24'><title>1″</title><polygon points='12 3 22 20 2 20'/></svg>",
				"[CIRCLE]": "<svg class='ktsym' viewBox='0 0 24 24'><title>2″</title><circle cx='12' cy='12' r='9'/></svg>",
				"[SQUARE]": "<svg class='ktsym' viewBox='0 0 24 24'><title>3″</title><rect x='3.5' y='3.5' width='17' height='17'/></svg>",
				"[PENT]": "<svg class='ktsym' viewBox='0 0 24 24'><title>6″</title><polygon points='12 2.5 21.5 9.4 17.9 20.5 6.1 20.5 2.5 9.4'/></svg>"
			}
			
			$scope.RevPlaceHolders = {
				"<svg class='ktsym' viewBox='0 0 24 24'><title>1″</title><polygon points='12 3 22 20 2 20'/></svg>": "[TRI]",
				"<svg class='ktsym' viewBox='0 0 24 24'><title>2″</title><circle cx='12' cy='12' r='9'/></svg>": "[CIRCLE]",
				"<svg class='ktsym' viewBox='0 0 24 24'><title>3″</title><rect x='3.5' y='3.5' width='17' height='17'/></svg>": "[SQUARE]",
				"<svg class='ktsym' viewBox='0 0 24 24'><title>6″</title><polygon points='12 2.5 21.5 9.4 17.9 20.5 6.1 20.5 2.5 9.4'/></svg>": "[PENT]"
			}
			
			$scope.replacePlaceholders_Old = function(input) {
				if ($scope.currentuser && $scope.currentuser.userid == 'vince') {
					// Testing new approach for symbols
					return $scope.replacePlaceholders2(input);
				} else {
					// Basic text/string replace for symbols
					return input
						.replace(/\[TRI\]/g, "&#x25B2;")
						.replace(/\[CIRCLE\]/g, "&#x2B24;")
						.replace(/\[SQUARE\]/g, "&#9632;")
						.replace(/\[PENT\]/g, "&#x2B1F;");
				}
			}
			
			// Using Material fonts from Google
			$scope.replacePlaceholders = function(input) {
				for (let key in $scope.PlaceHolders) {
					let keyTemp = key;
					keyTemp = "/" + keyTemp.replace("[", "\[").replace("]", "\]") + "/g";
					input = input.split(key).join($scope.PlaceHolders[key]);
				}
				
				return input;
			}
			
			// getShortId()
			// Returns a short ID to use in the DB
			$scope.getShortId = function() {
				// Get a new short ID
				var id = "";
				$.ajax({
					type: "GET",
					url: APIURL + "id.php",
					timeout: APITimeout,
					async: false,
					dataType: 'text',
					
					// Success
					success: function(data) {
						id = data;
					},
					
					// Failure
					error: function(error) {
						id = error;
					}
				});
				
				// Done
				return id.trim();
			}
			
			// showPopup()
			// Shows a popup modal with the specified title and message
			$scope.showpopup = function(title, message, drawing) {
				//console.log("Showing popup " + title);
				$scope.popup = {
					"title": title,
					"text": message,
					"drawing": drawing
				}
				
				$("#popupmodal").modal("show");
			}
			
			// The drawing under a rule, if it has one (KTDrawings, above)
			$scope.drawingOf = KTDrawings.of;

			$scope.showPhoto = function(title, photourl) {
				$scope.imagepopup = {
					"title": title,
					"image": photourl + "#" + (new Date()).getTime()
				}
				
				$("#imagemodal").modal("show");
			}
			
			// toggleDisplay()
			// Toggles the display of the element with the specified ID
			$scope.toggleDisplay = function(eid) {
				$(eid).toggle();
			}
			
			// initwepsr()
			// Shows a popup modal for the specified weapon and profile
			$scope.initwepsr = function(edition, weapon, profile) {
				$scope.wepsr = weapon;
				$scope.wepsr.profile = profile;
				
				// Now parse the weapon's special rules
				$scope.wepsr.rules = [];
				let weprules = profile.SR.split(",");
				for (let i = 0; i < weprules.length; i++) {
					let rule = {
						"rulename": weprules[i].trim(),
						"ruletext": weprules[i].trim()
					}
					
					if (rule.rulename.startsWith("*")) {
						// One-off special weapon rules (e.g. "*Detonate" or "*Custom"); skip these in the popup.
						// Their description should be in the operative's abilities.
						rule.ruletext = "(see Abilities)";
					}
					else 
					{
						let rulename = weprules[i].trim().toUpperCase();
						switch (rulename) {
							case "BARRAGE":
								rule.ruletext = "The target can retain its automatic success for cover only if terrain hides any part of its base from directly above. Valid targets are chosen as usual.";
								break;
							case "BAL":
							case "BALANCED":
								rule.rulename = "Balanced";
								rule.ruletext = "Can re-roll one Attack die";
								break;
							case "BOMB SQUIG":
								rule.ruletext = "This operative can perform a Shoot action with this weapon if it is within Engagement Range of an enemy operative. When this operative performs a Shoot action and selects this ranged weapon, make a shooting attack against each other operative within its Engagement Range - Each of them is a valid target and cannot be in Cover. After all of those shooting attacks have been made, this operative is incapacitated and do not roll for its BOOM! ability. This operative cannot make a shooting attack with this weapon by performing an Overwatch action.";
								break;
							case "BRUTAL":
								rule.ruletext = "Opponent can only parry with critical hits";
								break;
							case "CEASELESS":
								switch (edition) {
									case 'kt21':
										rule.ruletext = "Can re-roll any or all results of 1";
										break;
									case 'kt24':
										rule.ruletext = "Can re-roll any or all results of one value (e.g. all results of 2)";
										break;
								}
								break;
							case "COMBI-DWBG":
								rule.ruletext = "Can be combined with a Deathwatch Boltgun";
								break;
							case "COMBI-BOLTGUN":
								rule.ruletext = "Can be combined with a Boltgun";
								break;
							case "DAEMONIC ENERGIES":
								rule.ruletext = "Each time this operative fights in combat, in the Roll Attack Dice step of that combat, each time you retain a critical hit, the target suffers 2 Mortal Wounds.";
								break;
							case "DETONATE":
								rule.ruletext = "Each time this operative makes a Shoot action using its remote mine, make a shooting attack against each operative within " + $scope.PlaceHolders["[CIRCLE]"] + " of the centre of its Mine token with that weapon. When making those shooting attacks, each operative (friendly and enemy) within " + $scope.PlaceHolders["[CIRCLE]"] + " is a valid target, but when determining if it is in Cover, treat this operative’s Mine token as the active operative. An operative cannot be a valid target if Heavy terrain is wholly intervening (must be able to draw a Cover line from the centre of the Mine token to any part of the intended target’s base without crossing Heavy terrain). Then remove this operative’s Mine token. An operative cannot make a shooting attack with this weapon by performing an Overwatch action, or if its Mine token is not in the killzone.";
								break;
							case "EXPERT RIPOSTE":
								rule.ruletext = "Each time this operative fights in combat using its duelling blades, in the Resolve Successful Hits step of that combat, each time you parry with a critical hit, also inflict damage equal to the weapon's Critical Damage characteristic.";
								break;
							case "FUS":
							case "FUSILLADE":
								rule.rulename = "Fusillade";
								rule.ruletext = "Distribute the Attack dice between valid targets within " + $scope.PlaceHolders["[CIRCLE]"] + " of original target";
								break;
							case "GRAV":
								rule.ruletext = "Each time this operative makes a shooting attack with this weapon, if the target has an unmodified Save characteristic of 3+ or better, this weapon has the Lethal 4+ special rule for that attack.";
								break;
							case "HVY":
							case "HEAVY":
								rule.rulename = "Heavy";
								switch (edition) {
									case 'kt21':
										rule.ruletext = "Cannot Shoot in the same activation as Move, Charge, or Fall Back";
										break;
									case 'kt24':rule.ruletext = "An operative cannot use this weapon in an activation or counteraction in which it moved, and it cannot move in an activation or counteraction in which it used this weapon.";
										break;
								}
								break;
							case "HUMBLING CRUELTY":
								rule.ruletext = "Each time a friendly operative makes a shooting attack with this weapon, in the Resolve Successful hits step of that shooting attack, if the target loses any wounds, the target is injured until the end of the Turning Point";
								break;
							case "HOT":
								switch (edition) {
									case 'kt21':
										rule.ruletext = "For each discarded Attack die result of 1 inflict 3 Mortal Wounds to the bearer";
										break;
									case 'kt24':
										rule.ruletext = "After using this weapon, roll 1D6. If the result is less than the weapon's HIT stat, inflict Damage on that operative equal to the result multiplied by 2. If it is used multiple times in one action (e.g. Blast), roll only 1D6.";
										break;
								}
								break;
							case "IND":
							case "INDIRECT":
								rule.rulename = "Indirect";
								rule.ruletext = "Ignores cover when selecting valid targets. Must still be Visible and not Obscured.";
								break;
							case "LASH WHIP":
								rule.rulename = "Lash Whip";
								rule.ruletext = "While an enemy operative is within Engagement Range of friendly operatives equipped with this weapon, subtract 1 from that enemy operative's Attacks characteristics.";
								break;
							case "NO COVER":
								rule.ruletext = "Target can't retain autosuccess for cover, must roll all Defence dice";
								break;
							case "NOOBS":
							case "NOOBSCURE":
								rule.rulename = "No Obscure";
								rule.ruletext = "Enemy operatives cannot be Obscured.";
								break;
							case "PARRY HOOK":
								rule.ruletext = "Each time a friendly operative fights in combat with this weapon, in the Resolve Successful Hits step of that combat, each time you parry with a normal hit, you can select one of your opponent''s critical hits to be discarded instead.";
								break;
							case "PUN":
							case "PUNISHING":
								rule.ruletext = "If you retain any critical successes, you can retain one of your fails as a normal success instead of discarding it.";
								break;
							case "RELENTLESS":
								rule.ruletext = "Can re-roll any or all Attack dice";
								break;
							case "REND":
							case "RENDING":
								rule.rulename = "Rending";
								rule.ruletext = "If you retain any critical hits, retain 1 normal hit as a critical hit instead.";
								break;
							case "SAT":
							case "SATURATE":
								rule.rulename = "Saturate";
								rule.ruletext = "The defender cannot retain Cover saves."
								break;
							case "SEEK":
								rule.rulename = "Seek";
								rule.ruletext = "When selecting a valid target, operatives cannot use terrain for cover."
								break;
							case "SEEKLT":
							case "SEEKLIGHT":
							case "SEEK LIGHT":
								rule.rulename = "Seek Light";
								rule.ruletext = "When selecting a valid target, operatives cannot use light terrain for cover. While this can allow such operatives to be targeted (assuming they are Visible), it does not remove their Cover save (if any)."
								break;
							case "SEV":
							case "SEVERE":
								rule.rulename = "Severe";
								rule.ruletext = "If you do not retain any critical successes, you can change one of your normal successes to a critical success. The Devastating and Piercing Crits weapon rules still take effect, but Punishing and Rending don't."
								break;
							case "SHOCK":
								rule.rulename = "Shock";
								rule.ruletext = "The first time you strike with a critical success in each sequence, also discard one of your opponent's unresolved normal successes (or a critical success if there are none)."
								break;
							case "SIL":
							case "SILENT":
								rule.rulename = "Silent";
								rule.ruletext = "Can Shoot this weapon while on a Conceal order";
								break;
							case "SIPHON LIFE FORCE":
								rule.ruletext = "Each time a friendly operative makes a shooting attack with this weapon, in the Resolve Successful Hits step of that shooting attack, if you resolve two or more attack dice, you can select one friendly LEGIONARY operative within " + $scope.PlaceHolders["[PENT]"] + " of the target to regain 1D3 lost wounds.";
								break;
							case "SMART TARGETING":
								rule.ruletext = "Each time this operative makes a shooting attack with this weapon, you can use this special rule. If you do so, for that shooting attack:<br/><li>Enemy operatives with an Engage order that are not within Engagement Range of friendly operatives are valid targets and cannot be in Cover.</li><li>In the Roll Attack Dice step of that shooting attack, attack dice results of 6 are successful normal hits. All other attack dice results are failed hits.</li>";
								break;
							case "STORM SHIELD":
								rule.ruletext = "If this operative is equipped with a storm shield:<ul><li>It has a 4+ Invulnerable Save</li><li>Each time it fights in combat, in the Resolve Successful Hits step of that combat, each time it parries, two of your opponent's successful hits are discarded (instead of one).</li></ul>";
								break;
							case "STUN":
								switch (edition) {
									case 'kt21':
										rule.ruletext = "Shooting: If you retain any critical hits, subtract 1 from APL of target<br/>Fighting: First critical strike discard 1 normal hit of the target, Second critical strike subtract 1 from APL of target";
										break;
									case 'kt24':
										rule.ruletext = "If you retain any critical hits, subtract 1 from APL of target until the end of its next activation";
										break;
								}
								break;
							case "UNLOAD SLUGS":
								rule.ruletext = "Each time this operative makes a shooting attack with this weapon, in the Roll Attack Dice step of that shooting attack, if the target is within " + $scope.PlaceHolders["[PENT]"] + " of it, you can re-roll any or all of your attack dice.";
								break;
							case "UNWIELDY":
								rule.ruletext = "Shooting costs +1 AP, no Overwatch";
								break;
							case "VICIOUS BLOWS":
								rule.ruletext = "Each time this operative fights in combat:<ul><li>If this operative is the Attacker, this weapon gains the Ceaseless special rule for that combat</li><li>If this operative performed a Charge action during this activation, this weapon gains the Relentless special rule for that combat</li></ul>";
								break;
						}
						
						// Other cases
						// KT2024
						if (rulename.startsWith("ACC")) {
							let num = rulename.replace("ACC", "");
							rule.rulename = "Accurate " + num;
							rule.ruletext = "You can retain up to " + num + " Attack Dice as normal successes without rolling them.";
						} else if (rulename.startsWith("HVY") && rulename.length > 3) {
							let sp = rulename.replace("HVY", "");
							rule.rulename = "Heavy " + sp;
							rule.ruletext = "An operative cannot use this weapon in an activation in which it moved, and it cannot move in an activation in which it used this weapon. This rule has no effect on preventing the Guard action.";
							if (sp != "") {
								sp = sp.replace("(REPONLY)", "Reposition");
								sp = sp.replace("(DASHONLY)", "Dash");
								rule.ruletext += "<br/>Only the " + sp + " action is allowed."
							}
						} else if (rulename.startsWith("PRCCRIT")) {
							let num = rulename.replace("PRCCRIT", "");
							rule.rulename = "Piercing Crits " + num;
							rule.ruletext = "If you retain any critical successes, the defender collects " + num + " less Defence dice.";
						} else if (rulename.startsWith("PRC")) {
							let num = rulename.replace("PRC", "");
							rule.rulename = "Piercing " + num;
							rule.ruletext = "The defender collects " + num + " less Defence dice.";
						} else if (rulename.indexOf("DEV") > -1) {
							let rng = rulename.split("D")[0];
							let dam = rulename.split("V")[1];
							rule.rulename = rng + "Devastating " + dam;
							if (rng != "") {
								rule.ruletext = "Each retained critical success immediately inflicts " + dam + " damage on the operative this weapon is being used against and each other operative Visible To and within " + rng + " of it. Note that success isn't discarded after doing so - it can still be resolved later in the sequence.";
							} else {
								rule.ruletext = "Each retained critical success immediately inflicts " + dam + " damage on the operative this weapon is being used against.";
							}
						} else if (rulename.startsWith("LIM")) {
							let num = rulename.replace("LIMITED", "").replace("LIM", "");
							if (num == "") {
								num = 1;
							}
							if (edition == 'kt21') {
								rule.rulename = "Limited";
								rule.ruletext = "Can only be used once per battle, in one action. Extra attacks from a special rule of the weapon (e.g. Blast) are part of that use. A rule that repeats the attack can use it again; a second Shoot or Fight action can't, unless a card gives the weapon more uses.";
							} else {
								rule.rulename = "Limited " + num;
								rule.ruletext = "After an operative uses this weapon " + num + " times, they no longer have it. If it is used multiple times in one action (e.g. Blast) treat this as one use.";
							}
						}
						// KT2021
						if (rulename.startsWith("AP")) {
							let num = rulename.replace("AP", "");
							rule.ruletext = "Remove " + num + " Defence dice from target before roll. Multiple APs do not stack.";
						} else if (rulename.startsWith("BLAST")) {
							let range = rulename.replace("BLAST", "").toLowerCase();
							if (edition == 'kt21') {
								rule.ruletext = "Each time this weapon is fired, after making the attack against the target, make a shooting attack against each other operative Visible To and within " + range + " of the original target. Each of them is a valid target and cannot be in Cover.<br/>An operative cannot make a shooting attack with this weapon by performing an Overwatch action.";
							} else {
								rule.ruletext = "The target you select is the primary target. After shooting the primary target, shoot with this weapon against each secondary target in an order of your choice (roll each sequence separately). Secondary targets are other operatives visible to and within " + range + " of the primary target (they are all valid targets, regardless of a Conceal order). Secondary targets are in cover and obscured if the primary target was.";
							}
						} else if (rulename.startsWith("INFERNO")) {
							let num = rulename.replace("INFERNO", "");
							rule.ruletext = "Each time a friendly operative fights in combat or makes a shooting attack with this weapon, in the Roll Attack Dice step of that combat or shooting attack, if you retain any critical hits, the target gains " + num + " Inferno tokens. At the end of each Turning Point, roll one D6 for each Inferno token an enemy operative has: on a 4+, that enemy operative suffers 1 mortal wound. After rolling, remove all Inferno tokens that operative has.";
						} else if (rulename.startsWith("LETHAL") && rulename.endsWith("(CQ)")) {
							let num = rulename.replace("LETHAL", "");
							rule.ruletext = "Close Quarters: Inflict critical hits on 5+ instead of 6+";
						} else if (rulename.startsWith("LETHAL")) {
							let num = rulename.replace("LETHAL", "");
							rule.ruletext = "Inflict critical hits on " + num + " instead of 6+";
						} else if (rulename.startsWith("MW")) {
							let num = rulename.replace("MW", "");
							rule.ruletext = "For each critical hit retained, inflict " + num + " Mortal Wounds to target";
						} else if (rulename.startsWith("P") && rulename.length == 2) {
							let num = rulename.replace("P", "");
							rule.ruletext = "Weapon gains AP" + num + " rule if you retain a critical hit";
						} else if (rulename.startsWith("REAP")) {
							let num = rulename.replace("REAP", "");
							rule.ruletext = "For each successful critical strike, inflict MW" + num + " on each other enemy visible to the operative using this weapon and within " + $scope.PlaceHolders["[TRI]"] + " of that operative or the original target.";
						} else if (rulename.startsWith("RNG")) {
							let range = rulename.replace("RNG", "");
							rule.rulename = rule.rulename.replace("Rng", "Range");
							rule.ruletext = "Range limit of the weapon";
						} else if (rulename.startsWith("SPLASH")) {
							let num = rulename.replace("SPLASH", "");
							rule.ruletext = "For each critical hit, inflict MW" + num + " to the target and any other operative visible to the target and within " + $scope.PlaceHolders["[CIRCLE]"] + " of it.";
						} else if (rulename.startsWith("TOR")) {
							let range = rulename.replace("TORRENT", "");
							range = range.replace("TOR", "").toLowerCase();
							rule.rulename = "Torrent " + range;
							switch (edition) {
								case 'kt21':
									rule.ruletext = "Each time a friendly operative performs a Shoot action or Overwatch action and selects this weapon, after making the shooting attack against the target, it can make a shooting attack with this weapon against each other valid target within " + range + " of the original target and each other.";
									break;
								case 'kt24':
									rule.ruletext = "Each time a friendly operative performs a Shoot action or Overwatch action and selects this weapon, after making the shooting attack against the target, it can make a shooting attack with this weapon against each other valid target within " + range + " of the original target.";
									break;
							}
						}
					}
						
					// Add this rule
					$scope.wepsr.rules.push(rule);
				}
				
				// Now show the popup
				$("#wepsrmodal").modal("show");
			}
		
			// Init name generator
			$scope.generatenametype = "HUMAN-M";
			$scope.generatedname = "";
			
			// generatename()
			// Generates a name for the name type
			$scope.generatename = function() {
				var url = APIURL + "name.php?nametype=" + $scope.generatenametype;
				$.ajax({
					type: "GET",
					url: url,
					timeout: APITimeout,
					async: true,
					dataType: 'text',
					success: function(data) {
						$scope.generatedname = data.replace(/[\n\r]/g, '');;
						
						$scope.$apply();
					}
				});
			}
		
			// getKillTeamComp()
			// Returns an HTML string with the specified kill team's composition,
			// including fire team compositions where needed
			$scope.getKillTeamComp = function(killteam) {
				let out = "";
				out = "<h2>" + killteam.killteamname + "</h2>" + killteam.killteamcomp;
				
				if (killteam.fireteams.length > 1) {
					for (let i = 0; i < killteam.fireteams.length; i++) {
						let ft = killteam.fireteams[i];
						
						if (ft.fireteamcomp != '' && ft.fireteamcomp != killteam.killteamcomp) {
							out += "<hr/><h5>Fire Team: " + ft.fireteamname + "</h5>" + ft.fireteamcomp;
						}
					}
				}
				
				// Done
				return out;
			}
		}

		// Always check if the user's current browser supports native sharing
		$scope.canshare = navigator.canShare;
			
		// Always initialize the session
		$scope.initSession();
	}
);
