/* Ready-made teams for "Fill my team" on the KT21 roster pages, and how many operatives each kill team has.
 *
 * One line per kill team (faction id/kill team id): "Fire team: operatives | Fire team: operatives", or only the operatives where
 * there is one fire team. "2 Trooper" is two of them; "Gunner = Meltagun, Bayonet" gives it those weapons instead of its usual
 * ones ("all" for everything it can have). Names may be shortened to their last words. kt-app/tests/starters.test.ts checks them.
 */
(function (global) {
	'use strict';

	var STARTERS = {
		// Bespoke kill teams
		'IMP/ESS': 'Elucia Vhane = all; Canid; Death Cult Executioner; Lectro-Maester; Rejuvenat Adept; Voidmaster = all; Voidsman = Rotor Cannon, Gun Butt; 3 Voidsman = Lasgun, Gun Butt',
		'IMP/AES': 'Proctor-Exactant; Castigator; Chirurgant; Leashmaster; Cyber-Mastiff; Malocator; Marksman; Revelatum; Vox-Signifier; Arbites Gunner; Subductor',
		'IMP/GK': 'Justicar = Storm Bolter, Nemesis Force Weapon; Grey Knight Gunner = Psycannon, Fists; 4 Grey Knight Warrior = Storm Bolter, Nemesis Force Weapon',
		'IMP/HC': 'Ranger Alpha; Ranger Diktat; Vanguard Surveyor; Ranger Gunner = Transuranic Arquebus, Gun Butt; Vanguard Gunner = Plasma Caliver, Gun Butt; Ranger Marksman; Vanguard Shocktrooper; 2 Ruststalker Assassin; Infiltrator Tracker = Flechette Blaster, Taser Goad',
		'IMP/INB': 'Sergeant-At-Arms; Axejack; Endurant; Grenadier = all; Navis Gunner = Meltagun, Gun Butt; Navis Gunner = Plasma Gun, Gun Butt; Hatchcutter; Surveyor; C.A.T. Unit; Void-Jammer = all; Gheistskull; Armsman',
		'IMP/INTS': 'Intercessor Sergeant = Bolt Rifle, Power Weapon; Assault Intercessor Grenadier = all; Intercessor Gunner = Bolt Rifle, Auxiliary Grenade Launcher, Fists; Assault Intercessor Warrior; 2 Intercessor Warrior = Bolt Rifle, Fists',
		'IMP/KAS': 'Sergeant = Plasma Pistol, Chainsword; Combat Medic; Demo-Trooper = all; Recon-Trooper; Vox-Trooper; Sharpshooter; Gunner = Hot-Shot Volley Gun, Gun Butt; Gunner = Meltagun, Gun Butt; Gunner = Plasma Gun, Gun Butt; Kasrkin Trooper',
		'IMP/NOV': 'Superior = Plasma Pistol, Power Weapon; Condemnor; Dialogus; Duellist; Exactor; Hospitaller; Pronatus; 2 Purgatus; Militant',
		'IMP/PHO': 'Incursor Sergeant; Helix Adept; Saboteur; Voxbreaker; Marksman; Minelayer',
		'IMP/SCT': 'Sergeant = Bolt Pistol, Chainsword; Heavy Gunner = Heavy Bolter, Bolt Pistol, Fists; Heavy Gunner = Missile Launcher, Bolt Pistol, Fists; Hunter = all; Sniper = all; Tracker = all; 2 Warrior = Boltgun, Fists; 2 Warrior = Bolt Pistol, Combat Blade',
		'IMP/SFJ': 'Captain Justian; Brother Acules; Brother Decian; Brother Flavian; Brother Thysor; Brother Vignius',
		'IMP/VG': 'Sergeant Veteran = Plasma Pistol, Chainsword; Medic Veteran; Comms Veteran; Demolition Veteran = all; Hardened Veteran = all; Sniper Veteran; Spotter Veteran = all; Zealot Veteran; Gunner Veteran = Meltagun, Bayonet; Gunner Veteran = Plasma Gun, Bayonet; 4 Trooper Veteran',
		'ORK/KOM': 'Kommando Nob; Bomb Squig; Grot; Breacha Boy; Burna Boy; Comms Boy; Dakka Boy; Rokkit Boy; Slasha Boy; Snipa Boy; Kommando Boy',
		'AEL/BOK': 'Dire Avenger Exarch = Shuriken Pistol, Diresword; 3 Dire Avenger Warrior; 2 Howling Banshee Warrior; 2 Striking Scorpion Warrior',
		'AEL/COR': 'Felarch = Shuriken Rifle, Shuriken Pistol, Power Weapon; Fate Dealer; Voidscarred Gunner = Blaster, Shuriken Pistol, Fists; Kurnathi; Kurnite Hunter; Shade Runner; Soul Weaver; Starstorm Duellist; Way Seeker',
		'AEL/HOTA': 'Archsybarite = Splinter Rifle, Array of Blades; Crimson Duellist; Disciple Of Yaelindra; Elixicant; Flayer; Kabalite Gunner; Kabalite Heavy Gunner; Skysplinter Assassin; Agent',
		'AEL/MND': 'Nightfiend; Abyssal; Chooser Of The Flesh; Dirgemaw; Shadeweaver; 4 Warrior',
		'AEL/TRP': "Player Leader = Shuriken Pistol, Power Weapon; 2 Player Gunner = Fusion Pistol, Harlequin's Blade; 5 Player Warrior = Shuriken Pistol, Harlequin's Blade",
		'AEL/VDT': 'Lead Player = Shuriken Pistol, Power Weapon; Death Jester; Shadowseer = Shuriken Pistol, Miststave; Player = Fusion Pistol, Blade; 2 Player = Shuriken Pistol, Blade; Player = Shuriken Pistol, Caress; Player = Shuriken Pistol, Kiss',
		'TAU/CM': 'Kroot Carnivore Leader; Krootox; 3 Kroot Hound; 7 Kroot Carnivore Warrior',
		'TAU/FSKB': 'Kill-Broker; Bow-Hunter; Cold-Blood = all; Cut-Skin; Heavy Gunner; 2 Hound; Long-Sight; Pistolier; Stalker; Tracker; Warrior',
		'TAU/PF': "Shas'Ui Pathfinder; Assault Grenadier Pathfinder = all; Blooded Pathfinder; Communications Specialist Pathfinder; Drone Controller Pathfinder; Marksman Pathfinder; Medical Technician Pathfinder; Transpectral Interference Pathfinder; Weapons Expert Pathfinder = Ion Rifle, Fists; Weapons Expert Pathfinder = Rail Rifle, Fists; MV1 Gun Drone; MV4 Shield Drone",
		'CHAOS/BLD': 'Chieftain = Plasma Pistol, Improvised Blade; Brimstone Grenadier = all; Butcher; Commsman; Corpseman = all; Flenser; Gunner = Flamer, Bayonet; Gunner = Meltagun, Bayonet; Thug; Trench Sweeper; Enforcer; Ogryn',
		'CHAOS/CULT': 'Demagogue; 2 Blessed Blade; Iconarch; Mindwitch; 9 Devotee',
		'CHAOS/FELL': 'Ironhorn; Deathknell; Fluxbray; Gnarlscar; Gorehorn; Herd-Goad; Mangler; Shaman; Toxhorn; Vandal',
		'CHAOS/LEG': 'Aspiring Champion; Anointed; Balefire Acolyte; Butcher; Legionary Gunner = Plasma Gun, Fists; Shrivetalon',
		'CHAOS/NC': 'Visionary = Plasma Pistol, Nostraman Chainblade; Fearmonger; Night Lord Gunner = Plasma Gun, Fists; Screecher; Skinthief; Ventrilokar',
		'CHAOS/WC': '2 Sorcerer; Rubric Marine Gunner; Rubric Marine Icon Bearer; Rubric Marine Warrior; Tzaangor Champion; Tzaangor Horn Bearer',
		'TYR/BBRO': 'Commander = Bolt Pistol, Chainsword and Claw; Agitator; Gunner = Meltagun, Bayonet; Gunner = Plasma Gun, Bayonet; Iconward; Knife Fighter; Medic; Sapper; Sniper; Vox Operator; 3 Trooper',
		'TYR/WB': 'Neophyte Leader = Bolt Pistol, Chainsword; Kelermorph; Sanctus Sniper; Neophyte Gunner = Grenade Launcher, Gun Butt; Neophyte Gunner = Webber, Gun Butt; Heavy Gunner = Heavy Stubber, Gun Butt; Heavy Gunner = Mining Laser, Gun Butt; Icon Bearer; 4 Brood-Adept',
		'NEC/HIER': 'Chronomancer; Plasmacyte Accelerator; Plasmacyte Reanimator; Apprentek; Immortal Despotek; Deathmark; 2 Immortal Guardian',
		'VOT/HKS': 'Theyn; Dozr; Field Medic; Grenadier; Hearthkyn Gunner; Jump Pack Warrior; Kinlynk; Kognitaar; Lokatr; Lugger',
		'VOT/HKY': 'Theyn; Bladekyn; Bombast; Gunner; Ironbraek; Riflekyn; Tracker; 3 Warrior',
		// Mission teams
		'SPEC/ATP': 'Prisoner = all; 6 Thrall = Firearm, Gun Butt; 4 Thrall = Pistol, Crude Melee Weapon',
		// Compendium kill teams, by fire team
		'Ecclesiarchy': 'Battle Sisters: Superior; Icon Bearer; Battle Sister Gunner; 2 Battle Sister Warrior | Repentia: 5 Sister Repentia',
		'Forge World (Outdated)': 'Skitarii Rangers: Alpha; Gunner; 4 Trooper | Skitarii Vanguard: Gunner; 4 Trooper',
		'Imperial Guard': 'Guardsman: Sergeant; Comms; Gunner = Plasma Gun, Bayonet; Gunner = Meltagun, Bayonet; 3 Trooper | Tempestus Scions: Comms; Gunner = Hot-Shot Volley Gun, Gun Butt; Gunner = Plasma Gun, Gun Butt; 2 Trooper',
		'Inquisitorial Agents': 'Inquisitorial Agents: Interrogator; Tome-Skull; Autosavant; Questkeeper; Death World Veteran; Enlightener; Hexorcist; Mystic; Penal Legionnaire; Pistolier; Gun Servitor = Heavy Bolter, Servo-Claw; Gun Servitor = Plasma Cannon, Servo-Claw',
		'Space Marines': 'Intercessors: Sergeant; 5 Warrior',
		'Talons of the Emperor': 'Custodian Guard: Leader; Warrior | Sisters of Silence: 2 Prosecutor; Witchseeker; 2 Vigilator',
		'Greenskins': 'Boyz: Boss Nob = Slugga, Power Klaw; Boy Gunner = Rokkit Launcha, Fists; 4 Boy Fighter = Slugga, Choppa | Clan Kommandoz: 5 Fighter',
		'Commorrites': 'Kabalites: Sybarite = Splinter Rifle, Array of Blades; Kabalite Gunner; Heavy Gunner; 2 Kabalite Warrior | Wych: Fighter; 4 Wych Warrior',
		'Craftworld': 'Guardian Defenders: Leader; Heavy Gunner; Heavy Weapon Platform; 3 Warrior | Rangers: 5 Ranger Warrior = all',
		'Hunter Cadre': "Fire Warriors: Shas'Ui = Pulse Rifle, Gun Butt; 5 Shas'La = Pulse Rifle, Gun Butt | Pathfinders: Heavy Gunner; 5 Shas'La",
		'Chaos Daemons': 'Bloodletters: Bloodreaper; Icon Bearer; Horn Bearer; 3 Fighter | Daemonettes: Icon Bearer; Horn Bearer; 4 Fighter',
		'Death Guard': 'Plague Marines: Champion = Plasma Pistol, Plague Sword; Plague Marine Gunner; Icon Bearer | Poxwalkers: 8 Poxwalker',
		'Gellerpox Infected': 'Gellerpox Infected: Vulgrar Thrice-Cursed; Bloatspawn; Fleshscreamer; Lumberghast; Mutant = Frag Grenade, Heavy Axe; 2 Mutant = Frag Grenade, Improvised Weapon & Mutated Limb; 4 Glitchling',
		'Thousand Sons (Outdated)': 'Rubric Marines: Aspiring Sorcerer; Rubric Marine Gunner; Rubric Marine Warrior | Tzaangor: Icon Bearer; Horn Bearer; 4 Fighter',
		'Traitor Space Marines': 'Chaos Space Marines: Aspiring Champion; Chaos Space Marine Gunner; Icon Bearer | Chaos Cultists: 2 Gunner; 6 Fighter = Autogun, Gun Butt',
		'Brood Coven': 'Neophyte Hybrid: Leader = Bolt Pistol, Chainsword; Neophyte Hybrid Gunner; Heavy Gunner; Icon Bearer; 3 Trooper | Acolyte Hybrid: Gunner; Fighter; 3 Trooper',
		'Hive Fleet': 'Tyranid Warriors: Leader = Deathspitter, Scything Talons; Heavy Gunner = Venom Cannon, Scything Talons; Fighter = Deathspitter, Scything Talons | Genestealers: 5 Fighter = Double Rending Claws',
		'Tomb World': 'Immortals: Leader; 3 Warrior | Necrons: 5 Necron Warrior'
	};

	// Operatives that count as more than one of the kill team's selections
	var SELECTIONS = {
		'TAU/CM': { 'Krootox': 2 },
		'CHAOS/BLD': { 'Traitor Enforcer': 2, 'Traitor Ogryn': 2 },
		'CHAOS/WC': { 'Sorcerer': 2, 'Rubric Marine Gunner': 2, 'Rubric Marine Icon Bearer': 2, 'Rubric Marine Warrior': 2 },
		'TYR/WB': { 'Kelermorph': 2, 'Locus': 2, 'Sanctus Sniper': 2, 'Sanctus Talon': 2 }
	};

	var DATA = global.KT21DATA || { killteams: [] };
	var cache = {};

	function plain(s) {
		return String(s || '').toLowerCase().replace(/\u2019/g, "'").trim();
	}

	/** The one thing in `list` with this name, or the only one whose name ends with it. */
	function byName(list, key, name) {
		var n = plain(name);
		var exact = list.filter(function (x) { return plain(x[key]) === n; });
		var found = exact.length ? exact : list.filter(function (x) { return plain(x[key]).slice(-n.length - 1) === ' ' + n; });
		if (found.length !== 1) throw new Error('"' + name + '" matches ' + found.length + ' of: ' + list.map(function (x) { return x[key]; }).join(', '));
		return found[0];
	}

	/** Its default weapons, and its first ranged or close combat weapon where the data has no default of that kind. */
	function usualWeapons(op) {
		var out = op.weapons.filter(function (w) { return Number(w.isdefault); });
		['R', 'M'].forEach(function (type) {
			var kind = op.weapons.filter(function (w) { return w.weptype === type; });
			if (kind.length && !out.some(function (w) { return w.weptype === type; })) out.push(kind[0]);
		});
		return out;
	}

	function weaponsFor(op, names) {
		if (!names) return usualWeapons(op);
		if (names === 'all') return op.weapons;
		var out = [];
		names.split(',').forEach(function (n) {
			var found = op.weapons.filter(function (w) { return plain(w.wepname) === plain(n); });
			if (!found.length) throw new Error('No weapon "' + n + '" on ' + op.opname);
			found.forEach(function (w) { if (out.indexOf(w) < 0) out.push(w); });
		});
		return out;
	}

	/** The ready-made team: its fire teams, each with its size in selections and its operatives; null if there is none. */
	function starter(factionid, killteamid) {
		var id = factionid + '/' + killteamid;
		if (id in cache) return cache[id];
		var kt = DATA.killteams.filter(function (k) { return k.factionid === factionid && k.killteamid === killteamid; })[0];
		var text = kt && (STARTERS[id] || STARTERS[kt.killteamname]);
		if (!text) return (cache[id] = null);
		var weights = SELECTIONS[id] || {};
		var parts = text.split('|').map(function (part) {
			var ft = kt.fireteams[0];
			if (kt.fireteams.length > 1) {
				var at = part.indexOf(':');
				ft = byName(kt.fireteams, 'fireteamname', part.slice(0, at));
				part = part.slice(at + 1);
			} else {
				part = part.replace(/^[^;=]*:/, '');
			}
			var ops = [];
			part.split(';').forEach(function (entry) {
				var m = /^\s*(?:(\d+) )?(.+?)(?:\s*=\s*(.+?))?\s*$/.exec(entry);
				var op = byName(ft.operatives, 'opname', m[2]);
				var weapons = weaponsFor(op, m[3]);
				for (var i = 0; i < Number(m[1] || 1); i++) ops.push({ op: op, weapons: weapons });
			});
			var size = ops.reduce(function (sum, o) { return sum + (weights[o.op.opname] || 1); }, 0);
			return { fireteam: ft, size: size, ops: ops };
		});
		return (cache[id] = { killteam: kt, parts: parts, weights: weights, weighted: id in SELECTIONS });
	}

	var isLeader = function (op) { return /\bLEADER\b/.test(op.keywords || ''); };

	/** How many of a roster's selections each fire team has, and how many it can have. A fire team taken twice counts twice. */
	function counts(roster) {
		var s = starter(roster.factionid, roster.killteamid);
		if (!s) return null;
		var list = s.parts.map(function (p) { return { id: p.fireteam.fireteamid, name: p.fireteam.fireteamname, size: p.size, n: 0 }; });
		(roster.operatives || []).forEach(function (o) {
			var row = list.filter(function (x) { return x.id === o.fireteamid; })[0];
			if (!row) list.push((row = { id: o.fireteamid, name: o.fireteamname, size: sizeOf(s.killteam, o.fireteamid), n: 0 }));
			row.n += s.weights[o.optype] || 1;
		});
		return list;
	}

	var WORDS = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];

	/** A fire team's size as its composition text gives it: "A POXWALKER fire team includes eight POXWALKER operatives". */
	function sizeOf(kt, fireteamid) {
		var ft = kt.fireteams.filter(function (f) { return f.fireteamid === fireteamid; })[0];
		var m = /fire team (?:includes|consists of)\s+(\w+)/i.exec(String(ft && ft.fireteamcomp).replace(/<[^>]*>|&nbsp;/g, ' ').replace(/\s+/g, ' '));
		var n = m ? WORDS.indexOf(m[1].toLowerCase()) : -1;
		return n > 0 ? n : 0;
	}

	/** The operatives that finish a roster, starting from the ready-made team and leaving out what it already has. */
	function rest(roster) {
		var s = starter(roster.factionid, roster.killteamid);
		if (!s) return [];
		var have = (roster.operatives || []).slice();
		var leaders = s.parts.reduce(function (n, p) { return n + p.ops.filter(function (o) { return isLeader(o.op); }).length; }, 0);
		var led = leaders === 1 && have.some(isLeader);
		var rows = counts(roster);
		var free = s.parts.length - rows.reduce(function (sum, r) { return sum + (r.n ? Math.ceil(r.n / (r.size || r.n)) : 0); }, 0);
		var out = [];
		s.parts.forEach(function (p, i) {
			var room = p.size - rows[i].n;
			if (!rows[i].n && free-- <= 0) return;
			p.ops.forEach(function (o) {
				var had = have.filter(function (h) { return h.opid === o.op.opid && h.fireteamid === o.op.fireteamid; })[0];
				if (had) { have.splice(have.indexOf(had), 1); return; }
				var weight = s.weights[o.op.opname] || 1;
				if (weight > room || (led && isLeader(o.op))) return;
				room -= weight;
				out.push(o);
			});
		});
		return out;
	}

	/**
	 * It holds exactly the operatives of the ready-made team, with the same weapons. No other roster: these pages do not check
	 * the limits of a kill team (one of each kind, no weapon twice), so of a changed one they cannot say that it is ready.
	 */
	function complete(roster) {
		var s = roster && starter(roster.factionid, roster.killteamid);
		if (!s) return false;
		var have = (roster.operatives || []).slice();
		var ids = function (weapons) { return (weapons || []).map(function (w) { return String(w.wepid); }).filter(function (id, i, all) { return all.indexOf(id) === i; }).sort().join(); };
		return s.parts.every(function (p) {
			return p.ops.every(function (o) {
				var own = have.filter(function (h) { return h.opid === o.op.opid && h.fireteamid === o.op.fireteamid && ids(h.weapons) === ids(o.weapons); })[0];
				if (own) have.splice(have.indexOf(own), 1);
				return !!own;
			});
		}) && have.length === 0;
	}

	/** "9 of 10 operatives", or "Guardsman 7 of 7, Tempestus Scions 4 of 5" */
	function countText(roster) {
		var n = (roster.operatives || []).length;
		var rows = counts(roster);
		var s = rows && starter(roster.factionid, roster.killteamid);
		if (!rows) return n + (n === 1 ? ' operative' : ' operatives');
		if (s.killteam.fireteams.length === 1) return (s.weighted ? n + ' operatives, ' : '') + rows[0].n + ' of ' + rows[0].size + (s.weighted ? ' selections' : ' operatives');
		var used = rows.filter(function (r) { return r.n; });
		return (used.length ? used : rows).map(function (r) {
			return r.name + ' ' + r.n + (r.size ? ' of ' + r.size * Math.max(1, Math.ceil(r.n / r.size)) : '');
		}).join(', ');
	}

	/** "Sergeant, 2 Gunner, 4 Trooper" */
	function names(list, short) {
		var seen = [];
		list.forEach(function (o) {
			var name = short ? short(o.op.opname) : o.op.opname;
			var row = seen.filter(function (x) { return x.name === name; })[0];
			if (row) row.n++; else seen.push({ name: name, n: 1 });
		});
		return seen.map(function (x) { return x.n > 1 ? x.n + ' ' + x.name : x.name; }).join(', ');
	}

	/** The buttons and lists on the page: "Fill my team", the − and + of the Operatives list, and "Show all" weapons on a card. */
	function attach(scope) {
		var local = global.KTLocal;

		function add(roster, list) {
			var used = (roster.operatives || []).map(function (o) { return o.opname; });
			local.addOperatives(roster.rosterid, list.map(function (o) {
				var name = scope.getShortOpTypeName(o.op.opname);
				if (scope.settings['useoptypeasname'] === 'n') {
					// A random name, another one if somebody in the team has it already
					for (var i = 0; i < 10 && (!i || used.indexOf(name) >= 0); i++) {
						name = global.KTNames.getName({ factionid: o.op.factionid, killteamid: o.op.killteamid, fireteamid: o.op.fireteamid, opid: o.op.opid }).replace(/[\n\r]/g, '');
					}
					used.push(name);
				}
				return {
					userid: scope.currentuser.userid, rosterid: roster.rosterid, factionid: o.op.factionid, killteamid: o.op.killteamid,
					fireteamid: o.op.fireteamid, opid: o.op.opid, opname: name,
					wepids: o.weapons.map(function (w) { return w.wepid; }).join(','), eqids: '', notes: ''
				};
			}));
		}
		var fill = function (kt) { return scope.fill.ready(kt, kt).map(function (o) { return { opid: o.op.opid, fireteamid: o.op.fireteamid, optype: o.op.opname }; }); };
		var reload = function () { scope.initRoster(scope.myRoster.rosterid); };

		scope.fill = {
			ready: function (faction, killteam) {
				var s = faction && killteam && starter(faction.factionid, killteam.killteamid);
				return s ? s.parts.reduce(function (all, p) { return all.concat(p.ops); }, []) : [];
			},
			none: function (tacops) { return (tacops || []).length > 0 && !tacops.some(function (t) { return Number(t.active); }); },
			names: function (list) { return names(list, scope.getShortOpTypeName); },
			size: function (kt) { return kt && kt.fireteams ? countText({ factionid: kt.factionid, killteamid: kt.killteamid, operatives: fill(kt) }).replace(/\d+ of (\d+)/g, '$1') : ''; },
			count: function (roster) { return roster ? countText(roster) : ''; },
			saved: function (r) { return countText({ factionid: r.factionid, killteamid: r.killteamid, operatives: r.ops }); },
			rest: function (roster) { return roster && roster.rosterid ? rest(roster) : []; },
			complete: complete,
			create: function (roster) { add(roster, scope.fill.ready(roster, roster)); },
			run: function (roster) { add(roster, rest(roster)); reload(); },

			open: function () { global.jQuery('#operativesmodal').modal('show'); },
			taken: function (op) {
				return ((scope.myRoster || {}).operatives || []).filter(function (o) { return o.opid === op.opid && o.fireteamid === op.fireteamid; });
			},
			add: function (op) { add(scope.myRoster, [{ op: op, weapons: usualWeapons(op) }]); reload(); },
			remove: function (op) {
				var own = scope.fill.taken(op);
				// Not one with notes, equipment or experience if there is another
				var gone = own.filter(function (o) { return !o.notes && !o.eqids && !Number(o.xp); }).pop() || own[own.length - 1];
				if (gone.notes || gone.eqids || Number(gone.xp)) { scope.initDeleteOp(gone, scope.myRoster); return; }
				scope.myRoster.operatives.splice(scope.myRoster.operatives.indexOf(gone), 1);
				local.removeOperative(gone.rosteropid);
			},

			hides: function (op) { return op.baseoperative && op.baseoperative.weapons.length > op.weapons.length; },
			has: function (op, weapon) { return !op.allweapons || (',' + op.wepids + ',').indexOf(',' + weapon.wepid + ',') >= 0; },
			showAll: function (op) {
				op.allweapons = op.allweapons ? null : op.baseoperative.weapons.map(function (w) {
					return op.weapons.filter(function (own) { return own.wepid === w.wepid && own.weptype === w.weptype; })[0] || w;
				});
			},
			toggle: function (op, weapon) {
				var has = scope.fill.has(op, weapon);
				op.wepids = op.allweapons.filter(function (w) { return w.wepid === weapon.wepid ? !has : scope.fill.has(op, w); }).map(function (w) { return w.wepid; }).join(',');
				op.weapons = op.allweapons.filter(function (w) { return scope.fill.has(op, w); });
				scope.commitRosterOp(op);
			}
		};
		scope.$applyAsync();
	}

	global.KTFill = { STARTERS: STARTERS, starter: starter, counts: counts, rest: rest, complete: complete, countText: countText, attach: attach };
})(typeof window === 'undefined' ? this : window);
