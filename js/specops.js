/*
 * KTDash Offline: Spec Ops (narrative play) tools for Kill Team 2021.
 *
 * Adds to the page's ktCtrl scope (as scope.specops):
 *   - an operative dialog: XP and rank, specialism, Battle Honours (roll or choose from the
 *     specialism table or the kill team's own table), Battle Scars and Recovery tests
 *   - an "After the Battle" dialog for the dashboard: XP awards, Casualty tests (with Medic
 *     re-rolls), Battle Scars, Recovery tests, Rested counts and recovering wounds
 * Battle Honours and Battle Scars are stored the way the original app stores them: as
 * equipment of the operative (eqids), so the rest of the app shows and applies them.
 */
(function (global) {
	'use strict';

	var RANKS = [
		{ name: 'Adept', min: 0 },
		{ name: 'Veteran', min: 6 },
		{ name: 'Ace', min: 16 },
		{ name: 'Grizzled', min: 31 },
		{ name: 'Revered', min: 51 }
	];

	var SPECIALISMS = {
		Combat: { code: 'BH-COM', icon: 'fas fa-fist-raised' },
		Staunch: { code: 'BH-STA', icon: 'fas fa-shield-alt' },
		Marksman: { code: 'BH-MRK', icon: 'fas fa-crosshairs' },
		Scout: { code: 'BH-SCT', icon: 'fas fa-running' }
	};

	var SLAIN = 'BS-SL';
	var CEREBRAL = 'BS-CA';

	// ------------------------------------------------------------------
	// Dice
	// ------------------------------------------------------------------
	function roll(sides) {
		sides = sides || 6;
		if (global.crypto && global.crypto.getRandomValues) {
			var buf = new Uint32Array(1);
			var limit = Math.floor(0x100000000 / sides) * sides;
			do {
				global.crypto.getRandomValues(buf);
			} while (buf[0] >= limit);
			return (buf[0] % sides) + 1;
		}
		return Math.floor(Math.random() * sides) + 1;
	}

	// ------------------------------------------------------------------
	// Ranks
	// ------------------------------------------------------------------
	function int(v) {
		var n = parseInt(v, 10);
		return isNaN(n) ? 0 : n;
	}

	function rankIndex(xp) {
		xp = int(xp);
		var idx = 0;
		RANKS.forEach(function (r, i) { if (xp >= r.min) idx = i; });
		return idx;
	}

	function rankName(xp) {
		return RANKS[rankIndex(xp)].name;
	}

	function nextRank(xp) {
		var i = rankIndex(xp);
		return i + 1 < RANKS.length ? RANKS[i + 1] : null;
	}

	// ------------------------------------------------------------------
	// Operatives and tables
	// ------------------------------------------------------------------
	function clone(o) {
		return JSON.parse(JSON.stringify(o));
	}

	function eqs(op) {
		return (op && Array.isArray(op.equipments)) ? op.equipments : [];
	}

	function hasEq(op, eqid) {
		return eqs(op).some(function (e) { return e.eqid === eqid; });
	}

	function isHonour(e) {
		return e && e.eqcategory === 'Battle Honour' && String(e.eqid).indexOf('BH-') === 0;
	}

	function isScar(e) {
		return e && e.eqcategory === 'Battle Scar';
	}

	function honours(op) {
		return eqs(op).filter(isHonour);
	}

	function scars(op) {
		return eqs(op).filter(isScar);
	}

	function isSlain(op) {
		return eqs(op).some(function (e) { return isScar(e) && (e.eqid === SLAIN || e.eqname === 'Slain'); });
	}

	function specialismList(op) {
		return String((op && op.specialisms) || '').split(',').map(function (s) { return s.trim(); })
			.filter(function (s) { return SPECIALISMS[s]; });
	}

	// The rule of KTOffer.mayTake() in js/app.js: a list of operatives ("fireteamid/opid") decides alone;
	// without one, the item's own two fields do
	function forOp(op, e) {
		if (Array.isArray(e.onlyfor) && e.onlyfor.length > 0) return e.onlyfor.indexOf(op.fireteamid + '/' + op.opid) >= 0;
		return (e.fireteamid === op.fireteamid && (e.opid === op.opid || e.opid === '')) || (e.fireteamid === '' && e.opid === '');
	}

	function killteamEqs(roster) {
		return (roster && roster.killteam && Array.isArray(roster.killteam.equipments)) ? roster.killteam.equipments : [];
	}

	function bySeq(list) {
		return list.map(function (e, i) { return { e: e, i: i }; }).sort(function (a, b) {
			return (int(a.e.eqseq) - int(b.e.eqseq)) || (a.i - b.i);
		}).map(function (x) { return x.e; });
	}

	function shortName(e) {
		return String(e.eqname || '').replace(/^\((Combat|Staunch|Marksman|Scout)\)\s*/, '');
	}

	// Variants of one result ("Vengeance Incarnate (Melee)" / "(Ranged)") share a row
	function rowsOf(list) {
		var rows = [];
		var byBase = {};
		list.forEach(function (e) {
			var base = shortName(e).replace(/\s*\([^)]*\)\s*$/, '').toLowerCase();
			if (byBase[base]) {
				byBase[base].items.push(e);
			} else {
				byBase[base] = { items: [e] };
				rows.push(byBase[base]);
			}
		});
		rows.forEach(function (r, i) {
			r.n = i + 1;
			r.name = r.items.length > 1 ? shortName(r.items[0]).replace(/\s*\([^)]*\)\s*$/, '') : shortName(r.items[0]);
		});
		return rows;
	}

	function tableLabelFrom(e) {
		var text = String(e.eqdescription || '').replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, '').trim();
		var first = text.split('\n')[0].trim();
		// "Battle Honour - Cryptek" heads its table as "Cryptek"
		if (/^battle honour\s*-\s*\S/i.test(first)) return first.replace(/^battle honour\s*-\s*/i, '');
		return /specialist/i.test(first) ? first.replace(/\s*battle honour\s*$/i, '') : '';
	}

	function specialismTable(roster, op, spec) {
		var s = SPECIALISMS[spec];
		if (!s) return null;
		var list = bySeq(killteamEqs(roster).filter(function (e) {
			return isHonour(e) && e.killteamid === 'ALL' && String(e.eqid).indexOf(s.code + '-') === 0;
		}));
		if (!list.length) return null;
		var rows = rowsOf(list);
		return { key: 'spec:' + spec, label: spec, icon: s.icon, die: rows.length, rows: rows, specialism: spec };
	}

	// The kill team's own Battle Honours; teams with more than one table (e.g. one per
	// operative type) number them in tens (201-203 and 211-213, 301-303, 311-313 ...)
	function teamTables(roster, op) {
		var list = bySeq(killteamEqs(roster).filter(function (e) {
			return isHonour(e) && e.killteamid !== 'ALL' && forOp(op, e);
		}));
		var groups = [];
		var byKey = {};
		list.forEach(function (e) {
			var k = Math.floor(int(e.eqseq) / 10);
			if (!byKey[k]) {
				byKey[k] = [];
				groups.push(byKey[k]);
			}
			byKey[k].push(e);
		});
		var name = (roster && roster.killteamname) || 'Kill team';
		return groups.map(function (g, i) {
			var rows = rowsOf(g);
			var label = groups.length > 1 ? (tableLabelFrom(g[0]) || (name + ' table ' + (i + 1))) : name;
			return { key: 'team:' + i, label: label, icon: 'fas fa-users', die: rows.length, rows: rows };
		});
	}

	function scarTable(roster) {
		var list = bySeq(killteamEqs(roster).filter(function (e) { return isScar(e) && e.killteamid === 'ALL'; }));
		return list.length === 6 ? list : null;
	}

	function rowOwned(op, row) {
		return row.items.some(function (e) { return hasEq(op, e.eqid); });
	}

	// Battle Honour: roll the table's die (a D6 for six results), re-rolling results the
	// operative already has
	function rollHonour(op, table) {
		var rolls = [];
		var free = table.rows.filter(function (r) { return !rowOwned(op, r); });
		if (!free.length) return { rolls: rolls, row: null };
		var sides = table.die <= 6 && table.die > 3 ? 6 : table.die;
		for (var i = 0; i < 100; i++) {
			var v = roll(sides);
			var row = table.rows[v - 1];
			if (!row) {
				rolls.push({ value: v, note: 'no result, re-roll' });
				continue;
			}
			if (rowOwned(op, row)) {
				rolls.push({ value: v, note: row.name + ' (already has it), re-roll' });
				continue;
			}
			rolls.push({ value: v, note: row.name });
			return { rolls: rolls, row: row, sides: sides };
		}
		return { rolls: rolls, row: null, sides: sides };
	}

	// Battle Scar: D6, minus 1 for each Battle Scar the operative has; 1 or less is Slain;
	// re-roll results the operative already has
	function rollScar(op, table) {
		var existing = scars(op).length;
		var rolls = [];
		for (var i = 0; i < 100; i++) {
			var v = roll(6);
			var total = v - existing;
			var e = table[Math.max(total, 1) - 1];
			if (hasEq(op, e.eqid)) {
				rolls.push({ value: v, total: total, note: e.eqname + ' (already has it), re-roll' });
				continue;
			}
			rolls.push({ value: v, total: total, note: e.eqname });
			return { rolls: rolls, eq: e, existing: existing, cerebral: e.eqid === CEREBRAL, slain: e.eqid === SLAIN };
		}
		return { rolls: rolls, eq: null, existing: existing };
	}

	// ------------------------------------------------------------------
	// Attach to the page
	// ------------------------------------------------------------------
	function attach(scope) {
		if (!scope || scope.specops) return;

		function toast(msg) {
			if (typeof global.toast === 'function') global.toast(msg);
		}

		function modal(id, action) {
			if (global.jQuery) global.jQuery(id).modal(action);
		}

		function rosterOf(op) {
			var list = [scope.myRoster, scope.dashboardroster, scope.dashboardopponentroster];
			for (var i = 0; i < list.length; i++) {
				var r = list[i];
				if (r && r.rosterid === op.rosterid && Array.isArray(r.operatives)) return r;
			}
			return scope.myRoster || scope.dashboardroster || null;
		}

		function save(op, roster) {
			op.equipments = bySeq(eqs(op));
			op.eqids = op.equipments.map(function (e) { return e.eqid; }).join(',');
			op.xp = Math.max(0, int(op.xp));
			op.rested = Math.max(0, int(op.rested));
			scope.commitRosterOp(op);
			if (roster && typeof scope.applyEqMods === 'function') scope.applyEqMods(roster);
		}

		function addEq(op, e) {
			if (hasEq(op, e.eqid)) return;
			var copy = clone(e);
			copy.isselected = true;
			eqs(op).push(copy);
			if (!Array.isArray(op.equipments)) op.equipments = [copy];
		}

		function removeEq(op, eqid) {
			op.equipments = eqs(op).filter(function (e) { return e.eqid !== eqid; });
		}

		var so = {
			ranks: RANKS,
			specialisms: SPECIALISMS,
			rankIndex: function (op) { return rankIndex(op && op.xp); },
			rankName: function (op) { return rankName(op && op.xp); },
			nextRank: function (op) { return nextRank(op && op.xp); },
			honourCount: function (op) { return honours(op).length; },
			scarCount: function (op) { return scars(op).length; },
			pending: function (op) { return rankIndex(op && op.xp) - honours(op).length; },
			isSlain: isSlain,
			honours: honours,
			scars: scars,
			shortName: shortName,
			specialismList: specialismList,
			cur: null,
			deb: null
		};

		// ---------------- Operative dialog ----------------
		function refreshTables() {
			var c = so.cur;
			if (!c) return;
			c.specTable = specialismTable(c.roster, c.op, c.op.specialism);
			c.teamTables = teamTables(c.roster, c.op);
			c.tables = [c.specTable].concat(c.teamTables).filter(Boolean);
			c.scarTable = scarTable(c.roster);
			c.specLocked = honours(c.op).some(function (e) { return e.killteamid === 'ALL'; });
		}

		so.openOp = function (op, roster) {
			if (!op) return;
			roster = roster && roster.rosterid === op.rosterid ? roster : rosterOf(op);
			so.cur = { op: op, roster: roster, roll: null, scar: null, recovery: null, newScars: {} };
			refreshTables();
			modal('#specopsopmodal', 'show');
		};

		so.xp = function (inc) {
			var c = so.cur;
			var before = rankIndex(c.op.xp);
			c.op.xp = Math.max(0, int(c.op.xp) + inc);
			var after = rankIndex(c.op.xp);
			save(c.op, c.roster);
			if (after > before) toast(c.op.opname + ' is now ' + RANKS[after].name + ': it gains a Battle Honour');
			if (after < before) toast(c.op.opname + ' is now ' + RANKS[after].name + ': remove one Battle Honour');
		};

		so.rested = function (inc) {
			var c = so.cur;
			c.op.rested = Math.max(0, int(c.op.rested) + inc);
			save(c.op, c.roster);
		};

		so.setSpecialism = function (spec) {
			var c = so.cur;
			if (c.specLocked && spec !== c.op.specialism) {
				toast('Remove its specialism Battle Honours before changing the specialism');
				return;
			}
			c.op.specialism = spec;
			c.roll = null;
			save(c.op, c.roster);
			refreshTables();
		};

		so.rollHonour = function (table) {
			var c = so.cur;
			if (!table) return;
			var r = rollHonour(c.op, table);
			r.table = table;
			c.roll = r;
			if (!r.row) toast(c.op.opname + ' already has every Battle Honour on this table');
		};

		so.takeHonour = function (e, table) {
			var c = so.cur;
			if (so.pending(c.op) <= 0) {
				toast(c.op.opname + ' has no Battle Honour to gain at its rank');
				return;
			}
			if (table && table.specialism && !c.op.specialism) c.op.specialism = table.specialism;
			addEq(c.op, e);
			c.roll = null;
			save(c.op, c.roster);
			refreshTables();
			toast(c.op.opname + ' gains ' + shortName(e));
		};

		so.removeHonour = function (e) {
			var c = so.cur;
			if (!global.confirm('Remove the Battle Honour ' + shortName(e) + ' from ' + c.op.opname + '?')) return;
			removeEq(c.op, e.eqid);
			save(c.op, c.roster);
			refreshTables();
		};

		so.owned = function (row) {
			return so.cur ? rowOwned(so.cur.op, row) : false;
		};

		so.rollScar = function () {
			var c = so.cur;
			if (!c.scarTable) return;
			c.scar = rollScar(c.op, c.scarTable);
		};

		so.applyScar = function () {
			var c = so.cur;
			var r = c.scar;
			if (!r || !r.eq) return;
			if (r.cerebral) {
				toast(c.op.opname + ': Cerebral Affliction, no Battle Scar but no XP from this battle');
			} else {
				addEq(c.op, r.eq);
				c.newScars[r.eq.eqid] = true;
				save(c.op, c.roster);
				toast(c.op.opname + ' gains the Battle Scar ' + r.eq.eqname);
			}
			c.scar = null;
		};

		so.removeScar = function (e) {
			var c = so.cur;
			removeEq(c.op, e.eqid);
			save(c.op, c.roster);
			if (c.recovery) c.recovery.done = true;
			toast(c.op.opname + ': ' + e.eqname + ' removed');
		};

		so.recoveryTest = function () {
			var c = so.cur;
			var v = roll(6);
			var bonus = int(c.op.rested);
			c.recovery = { value: v, bonus: bonus, total: v + bonus, passed: v + bonus >= 5, done: false };
		};

		// ---------------- After the Battle ----------------
		function isMedic(op) {
			return /\bMEDIC\b/i.test(String(op.keywords || ''));
		}

		so.openDebrief = function (roster) {
			if (!roster || !Array.isArray(roster.operatives)) return;
			var rows = roster.operatives.filter(function (op) { return !isSlain(op); }).map(function (op) {
				var deployed = !int(op.hidden);
				return {
					op: op,
					deployed: deployed,
					incap: deployed && typeof scope.opIsDead === 'function' ? !!scope.opIsDead(op) : false,
					killed: false,
					objective: false,
					tacop: 0,
					casualty: null,
					scar: null,
					recovery: null,
					hadScars: scars(op).length > 0
				};
			});
			so.deb = { roster: roster, rows: rows, rerollsUsed: 0, applied: null };
			modal('#specopsdebriefmodal', 'show');
		};

		so.medicRerolls = function () {
			var d = so.deb;
			if (!d) return 0;
			var medics = d.rows.filter(function (r) { return r.deployed && !r.incap && isMedic(r.op); }).length;
			return Math.max(0, medics - d.rerollsUsed);
		};

		so.tacop = function (row, inc) {
			row.tacop = Math.max(0, Math.min(9, row.tacop + inc));
		};

		function casualtyScar(row) {
			var table = scarTable(so.deb.roster);
			row.scar = table ? rollScar(row.op, table) : null;
		}

		so.casualtyTest = function (row, reroll) {
			if (reroll) {
				if (so.medicRerolls() <= 0) return;
				so.deb.rerollsUsed++;
			}
			var v = roll(6);
			row.casualty = { value: v, passed: v >= 2, rerolled: !!reroll };
			row.scar = null;
			if (!row.casualty.passed) casualtyScar(row);
		};

		so.recoveryRoll = function (row) {
			var bonus = row.deployed ? 0 : int(row.op.rested) + 1;
			var v = roll(6);
			var older = scars(row.op);
			row.recovery = { value: v, bonus: bonus, total: v + bonus, passed: v + bonus >= 5, remove: older.length ? older[0].eqid : '' };
		};

		so.xpGain = function (row) {
			if (!row.deployed) return 0;
			if (row.scar && (row.scar.cerebral || row.scar.slain)) return 0;
			var gain = (row.killed ? 1 : 0) + (row.objective ? 1 : 0) + row.tacop;
			if (row.incap && row.casualty && row.casualty.passed) gain = Math.min(gain, 3);
			return gain;
		};

		so.debriefReady = function () {
			var d = so.deb;
			return !!d && d.rows.every(function (r) { return !r.deployed || !r.incap || r.casualty; });
		};

		so.applyDebrief = function () {
			var d = so.deb;
			if (!so.debriefReady()) {
				toast('Take the Casualty test for each incapacitated operative first');
				return;
			}
			var summary = [];
			d.rows.forEach(function (row) {
				var op = row.op;
				var before = rankIndex(op.xp);
				var notes = [];
				var gain = so.xpGain(row);
				if (row.recovery && row.recovery.passed && row.recovery.remove) {
					var gone = eqs(op).filter(function (e) { return e.eqid === row.recovery.remove; })[0];
					removeEq(op, row.recovery.remove);
					if (gone) notes.push('recovered from ' + gone.eqname);
				}
				if (row.scar && row.scar.eq) {
					if (row.scar.cerebral) {
						notes.push('Cerebral Affliction: no XP from this battle');
					} else {
						addEq(op, row.scar.eq);
						notes.push(row.scar.slain ? 'SLAIN' : 'Battle Scar: ' + row.scar.eq.eqname);
					}
				}
				op.xp = int(op.xp) + gain;
				op.rested = row.deployed ? 0 : int(op.rested) + 1;
				op.curW = int(op.W);
				op.isinjured = 0;
				var after = rankIndex(op.xp);
				summary.push({
					op: op,
					gain: gain,
					rank: RANKS[after].name,
					rankUp: after > before,
					pending: rankIndex(op.xp) - honours(op).length,
					notes: notes,
					rested: !row.deployed
				});
				save(op, null);
			});
			if (typeof scope.applyEqMods === 'function') scope.applyEqMods(d.roster);
			d.applied = summary;
			toast('Dataslate updated');
		};

		so.closeDebrief = function () {
			modal('#specopsdebriefmodal', 'hide');
			so.deb = null;
		};

		so.honoursFromDebrief = function (op) {
			var roster = so.deb ? so.deb.roster : rosterOf(op);
			modal('#specopsdebriefmodal', 'hide');
			setTimeout(function () {
				scope.$apply(function () { so.openOp(op, roster); });
			}, 400);
		};

		so.toggleNarrative = function () {
			scope.setSetting('shownarrative', scope.settings.shownarrative === 'y' ? 'n' : 'y');
			toast(scope.settings.shownarrative === 'y' ? 'Spec Ops (narrative play) shown' : 'Spec Ops (narrative play) hidden');
		};

		scope.specops = so;
		scope.$applyAsync();
	}

	global.KTSpecOps = {
		attach: attach,
		roll: roll,
		rankIndex: rankIndex,
		rankName: rankName,
		specialismTable: specialismTable,
		teamTables: teamTables,
		scarTable: scarTable,
		rollHonour: rollHonour,
		rollScar: rollScar
	};
})(window);
