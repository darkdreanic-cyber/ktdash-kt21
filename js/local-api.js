/*
 * KTDash Offline (Kill Team 2021): local data store and stand-in for the old PHP API.
 *
 * The original app reads and writes everything through /api/*.php, using jQuery $.ajax
 * and Angular $http. This file answers those requests inside the browser instead:
 *   - game data (factions, kill teams, operatives, ploys, equipment, Tac Ops)
 *     comes from data/kt21.js (window.KT21DATA)
 *   - rosters, roster operatives and Tac Op progress are kept in localStorage
 *   - custom portraits are kept in IndexedDB
 * Responses follow the shapes the PHP endpoints produced (see api/*.php and classes/*.php
 * in the original repository), so app.js can stay almost unchanged.
 */
(function (global) {
	'use strict';

	var DATA = global.KT21DATA;
	if (!DATA) {
		throw new Error('KTDash Offline: data/kt21.js did not load');
	}

	var EDITION = 'kt21';
	var STORE_KEY = 'ktdash21.db';
	var NAME_KEY = 'ktdash21.username';
	var USERID = 'local';
	var IDB_NAME = 'ktdash21';
	var IDB_STORE = 'portraits';

	// ------------------------------------------------------------------
	// Helpers
	// ------------------------------------------------------------------
	function clone(o) {
		return (o === undefined || o === null) ? o : JSON.parse(JSON.stringify(o));
	}

	function str(v) {
		return (v === undefined || v === null) ? '' : String(v);
	}

	function int(v, dflt) {
		if (v === true) return 1;
		if (v === false) return 0;
		var n = parseInt(v, 10);
		return isNaN(n) ? (dflt === undefined ? 0 : dflt) : n;
	}

	function shortId(len) {
		var chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
		var out = '';
		var buf = new Uint32Array(len);
		global.crypto.getRandomValues(buf);
		for (var i = 0; i < len; i++) {
			out += chars[buf[i] % chars.length];
		}
		return out;
	}

	function bySeq(a, b) {
		return (a.seq - b.seq) || (a._ord || 0) - (b._ord || 0);
	}

	function upper(s) {
		return str(s).toUpperCase();
	}

	// ------------------------------------------------------------------
	// Game data
	// ------------------------------------------------------------------
	var factionById = {};
	DATA.factions.forEach(function (f) { factionById[f.factionid] = f; });

	var ktByKey = {};
	var ftByKey = {};
	var opByKey = {};
	DATA.killteams.forEach(function (k) {
		ktByKey[k.factionid + '/' + k.killteamid] = k;
		(k.fireteams || []).forEach(function (ft) {
			ftByKey[k.factionid + '/' + k.killteamid + '/' + ft.fireteamid] = ft;
			(ft.operatives || []).forEach(function (op) {
				opByKey[k.factionid + '/' + k.killteamid + '/' + ft.fireteamid + '/' + op.opid] = op;
			});
		});
	});

	var portraitFiles = {};
	(DATA.portraits || []).forEach(function (p) { portraitFiles[p] = true; });

	// A roster whose kill team is not in the data: one of the home-made teams that were taken off for now (their names are in
	// DATA.setaside), or a roster file from another site. It stays stored, listed and in every backup, and can be deleted.
	// No page opens it: its cards would be empty, and the Dashboard would save Wounds of 0 for it
	function teamless(r) {
		return !ktByKey[r.factionid + '/' + r.killteamid];
	}

	function setAsideName(r) {
		return (DATA.setaside || {})[r.factionid + '/' + r.killteamid] || '';
	}

	function portraitFile(path) {
		// Another file: a photo of the miniature (MINIS/), or a name Windows doesn't reserve (CON, AUX, ...)
		var file = (DATA.portraitRenames || {})[path] || path;
		return portraitFiles[path] ? 'img/portraits/' + file + '.jpg' : null;
	}

	// Pictures to save on the device ahead of time (js/offline-boot.js): without a kill team those of the Factions pages,
	// with one those of its operatives, with 'all' every picture there is
	function picturesOf(fa, kt) {
		var paths = [];
		if (fa === 'all') {
			paths = Object.keys(portraitFiles);
		} else if (fa && kt) {
			((ktByKey[fa + '/' + kt] || {}).fireteams || []).forEach(function (ft) {
				(ft.operatives || []).forEach(function (op) { paths.push(fa + '/' + kt + '/' + ft.fireteamid + '/' + op.opid); });
			});
		} else {
			DATA.factions.forEach(function (f) { paths.push(f.factionid + '/' + f.factionid); });
			DATA.killteams.forEach(function (k) { paths.push(k.factionid + '/' + k.killteamid + '/' + k.killteamid); });
		}
		return paths.map(portraitFile).filter(function (file, i, all) { return file && all.indexOf(file) === i; });
	}

	// The kill teams this page has shown, as 'fa/kt', each once. In memory only
	var teamsSeen = [];
	function noteTeam(fa, kt) {
		var key = fa + '/' + kt;
		if (teamsSeen.indexOf(key) >= 0) return;
		teamsSeen.push(key);
		if (global.KTLocal && global.KTLocal.onTeam) global.KTLocal.onTeam();
	}

	function factionRow(f) {
		return {
			factionid: f.factionid,
			factionname: f.factionname,
			description: f.description,
			seq: f.seq,
			killteams: null
		};
	}

	function killteamRow(k) {
		return {
			factionid: k.factionid,
			killteamid: k.killteamid,
			edition: k.edition,
			killteamname: k.killteamname,
			description: k.description,
			killteamcomp: k.killteamcomp,
			customkeyword: k.customkeyword
		};
	}

	function factionWithKillteams(f, edition) {
		var out = factionRow(f);
		out.killteams = DATA.killteams.filter(function (k) {
			return k.factionid === f.factionid && (!edition || edition === k.edition);
		}).map(killteamRow);
		return out;
	}

	// Equipment listed on the kill team page: its own items plus the shared KT2021 items,
	// in the order the original site listed them.
	function killteamEquipments(k) {
		return (k.equipments || []).map(function (e) {
			return e.u ? clone(DATA.universaleq[e.u]) : clone(e);
		}).filter(Boolean);
	}

	function killteamTacops(k) {
		return (k.tacopids || []).map(function (id) { return clone(DATA.tacops[id]); }).filter(Boolean);
	}

	// Killteam::GetKillteam(): everything the compendium page shows
	function getKillteam(fa, kt) {
		var k = ktByKey[fa + '/' + kt];
		if (!k) return null;
		noteTeam(fa, kt);
		var out = killteamRow(k);
		out.fireteams = clone(k.fireteams) || [];
		out.ploys = clone(k.ploys) || { strat: [], tac: [] };
		out.equipments = killteamEquipments(k);
		out.tacops = killteamTacops(k);
		out.rosters = [];
		return out;
	}

	// Roster::loadKillTeam(): kill team row with its ploys and equipment
	function rosterKillteam(fa, kt, withFireteams) {
		var k = ktByKey[fa + '/' + kt];
		if (!k) return null;
		noteTeam(fa, kt);
		var out = killteamRow(k);
		out.ploys = clone(k.ploys) || { strat: [], tac: [] };
		out.equipments = killteamEquipments(k);
		if (withFireteams) {
			out.fireteams = clone(k.fireteams) || [];
		}
		return out;
	}

	// ------------------------------------------------------------------
	// Local store (localStorage)
	// ------------------------------------------------------------------
	var db = null;
	var rosterById = {};
	var opById = {};

	function emptyDb() {
		return { app: 'ktdash-offline-kt21', version: 1, rosters: [], operatives: [], tacops: [] };
	}

	function indexDb() {
		rosterById = {};
		opById = {};
		db.rosters.forEach(function (r, i) { r._ord = i; rosterById[r.rosterid] = r; });
		db.operatives.forEach(function (o, i) { o._ord = i; opById[o.rosteropid] = o; });
	}

	function loadDb() {
		var d = null;
		try {
			var s = global.localStorage.getItem(STORE_KEY);
			if (s) d = JSON.parse(s);
		} catch (e) {
			console.error('KTDash Offline: could not read saved rosters', e);
		}
		if (!d || !Array.isArray(d.rosters)) d = emptyDb();
		if (!Array.isArray(d.operatives)) d.operatives = [];
		if (!Array.isArray(d.tacops)) d.tacops = [];
		db = d;
		indexDb();
	}

	function saveDb() {
		var copy = {
			app: db.app || 'ktdash-offline-kt21',
			version: 1,
			rosters: db.rosters.map(stripOrd),
			operatives: db.operatives.map(stripOrd),
			tacops: db.tacops
		};
		global.localStorage.setItem(STORE_KEY, JSON.stringify(copy));
		indexDb();
	}

	function stripOrd(o) {
		var c = {};
		for (var k in o) {
			if (k !== '_ord' && Object.prototype.hasOwnProperty.call(o, k)) c[k] = o[k];
		}
		return c;
	}

	function userName() {
		var n = '';
		try { n = global.localStorage.getItem(NAME_KEY) || ''; } catch (e) { /* ignore */ }
		return n.trim() || 'Me';
	}

	function currentUser() {
		return { userid: USERID, username: userName() };
	}

	function rostersOfUser() {
		return db.rosters.filter(function (r) { return r.userid === USERID; }).sort(bySeq);
	}

	function opsOfRoster(rid) {
		return db.operatives.filter(function (o) { return o.rosterid === rid; }).sort(bySeq);
	}

	function reorderRosters() {
		rostersOfUser().forEach(function (r, i) { r.seq = i; });
	}

	function reorderOperatives(rid) {
		opsOfRoster(rid).forEach(function (o, i) { o.seq = i; });
	}

	// RosterView row
	function rosterView(r) {
		var k = ktByKey[r.factionid + '/' + r.killteamid];
		var f = factionById[r.factionid];
		var names = [];
		var ops = [];
		opsOfRoster(r.rosterid).forEach(function (o) {
			var base = opByKey[o.factionid + '/' + o.killteamid + '/' + o.fireteamid + '/' + o.opid];
			var n = base ? base.opname : o.opid;
			if (names.indexOf(n) < 0) names.push(n);
			var ft = ftByKey[o.factionid + '/' + o.killteamid + '/' + o.fireteamid];
			ops.push({ opid: o.opid, optype: n, fireteamid: o.fireteamid, fireteamname: ft ? ft.fireteamname : o.fireteamid });
		});
		return {
			userid: r.userid,
			username: userName(),
			rosterid: r.rosterid,
			seq: r.seq,
			rostername: r.rostername,
			notes: r.notes,
			factionid: r.factionid,
			killteamid: r.killteamid,
			hascustomportrait: r.hascustomportrait,
			keyword: r.keyword,
			portraitcopyok: r.portraitcopyok,
			eqids: r.eqids,
			TP: r.TP,
			CP: r.CP,
			VP: r.VP,
			RP: r.RP,
			ployids: r.ployids,
			tacopids: r.tacopids,
			spotlight: 0,
			factionname: f ? f.factionname : r.factionid,
			killteamname: k ? k.killteamname : setAsideName(r) ? setAsideName(r) + ' (taken off for now)' : r.killteamid + ' (not in this app)',
			edition: k ? k.edition : EDITION,
			killteamcustomkeyword: k ? k.customkeyword : '',
			killteamdescription: k ? k.description : '',
			oplist: names.join(', '),
			ops: ops,
			viewcount: 0,
			importcount: 0,
			reqpts: r.reqpts,
			stratnotes: r.stratnotes,
			eqnotes: r.eqnotes,
			specopnotes: r.specopnotes
		};
	}

	// RosterOperative::GetRosterOperative(): view row + base operative, weapons and equipment
	function rosterOperative(o, r) {
		r = r || rosterById[o.rosterid] || {};
		var k = ktByKey[o.factionid + '/' + o.killteamid];
		var f = factionById[o.factionid];
		var ft = ftByKey[o.factionid + '/' + o.killteamid + '/' + o.fireteamid];
		var base = opByKey[o.factionid + '/' + o.killteamid + '/' + o.fireteamid + '/' + o.opid] || {
			opname: o.opid, M: '', APL: '', GA: '', DF: '', SV: '', W: '0', keywords: '', basesize: 32,
			specialisms: '', edition: EDITION, weapons: [], abilities: [], uniqueactions: []
		};

		var keywords = str(base.keywords);
		if (r.keyword && k && k.customkeyword) {
			keywords = keywords.split(k.customkeyword).join('<' + r.keyword + '>');
		}

		var out = {
			userid: o.userid,
			rosterid: o.rosterid,
			rosteropid: o.rosteropid,
			seq: o.seq,
			opname: o.opname,
			factionid: o.factionid,
			killteamid: o.killteamid,
			fireteamid: o.fireteamid,
			opid: o.opid,
			hascustomportrait: o.hascustomportrait,
			specialism: o.specialism,
			isinjured: o.isinjured,
			rested: o.rested,
			M: base.M,
			APL: base.APL,
			GA: base.GA,
			DF: base.DF,
			SV: base.SV,
			W: base.W,
			keywords: keywords,
			basesize: base.basesize,
			specialisms: base.specialisms,
			curW: o.curW,
			maxW: o.maxW,
			activated: o.activated,
			oporder: o.oporder,
			hidden: o.hidden,
			wepids: o.wepids,
			eqids: o.eqids,
			notes: o.notes,
			xp: o.xp,
			username: userName(),
			rostername: r.rostername,
			factionname: f ? f.factionname : o.factionid,
			killteamname: k ? k.killteamname : o.killteamid,
			edition: base.edition || EDITION,
			fireteamname: ft ? ft.fireteamname : o.fireteamid,
			archetype: ft ? ft.archetype : '',
			optype: base.opname
		};

		out.baseoperative = clone(base);
		out.abilities = clone(base.abilities) || [];
		out.uniqueactions = clone(base.uniqueactions) || [];

		var wepids = ',' + str(o.wepids) + ',';
		out.weapons = (base.weapons || []).map(function (w, i) {
			var c = clone(w);
			c._i = i;
			return c;
		}).filter(function (w) {
			return wepids.indexOf(',' + w.wepid + ',') >= 0;
		}).sort(function (a, b) {
			return (a.wepseq - b.wepseq) || (str(b.weptype) > str(a.weptype) ? 1 : str(b.weptype) < str(a.weptype) ? -1 : 0) || (a._i - b._i);
		}).map(function (w) {
			delete w._i;
			return w;
		});

		var eqids = ',' + str(o.eqids) + ',';
		var pool = [];
		if (k) {
			(k.equipments || []).forEach(function (e) { if (!e.u) pool.push(e); });
		}
		Object.keys(DATA.universaleq).forEach(function (id) { pool.push(DATA.universaleq[id]); });
		out.equipments = pool.map(function (e, i) {
			var c = clone(e);
			c._i = i;
			return c;
		}).filter(function (e) {
			return eqids.indexOf(',' + e.eqid + ',') >= 0;
		}).sort(function (a, b) {
			return (int(a.eqseq) - int(b.eqseq)) || (a._i - b._i);
		}).map(function (e) {
			delete e._i;
			return e;
		});

		return out;
	}

	// Roster::loadTacOps()
	function rosterTacops(r) {
		var fts = [];
		var seen = {};
		opsOfRoster(r.rosterid).forEach(function (o) {
			var key = o.factionid + '/' + o.killteamid + '/' + o.fireteamid;
			if (seen[key]) return;
			seen[key] = true;
			var ft = ftByKey[key];
			fts.push({
				prefix: upper(o.factionid + '-' + o.killteamid + '-' + o.fireteamid + '-'),
				archetype: '/' + upper(ft ? ft.archetype : '') + '/'
			});
		});
		var out = [];
		Object.keys(DATA.tacops).forEach(function (id) {
			var t = DATA.tacops[id];
			if (t.edition !== EDITION) return;
			var tid = upper(t.tacopid);
			var arch = '/' + upper(t.archetype) + '/';
			var match = fts.some(function (ft) {
				return ft.archetype.indexOf(arch) >= 0 || tid.indexOf(ft.prefix) === 0;
			});
			if (!match) return;
			var row = clone(t);
			var rto = findRosterTacop(r.rosterid, t.tacopid);
			row.active = rto ? 1 : 0;
			row.revealed = rto ? int(rto.revealed) : 0;
			row.VP1 = rto ? int(rto.VP1) : 0;
			row.VP2 = rto ? int(rto.VP2) : 0;
			out.push(row);
		});
		out.sort(function (a, b) {
			var x = upper(a.tacopid), y = upper(b.tacopid);
			return x < y ? -1 : x > y ? 1 : int(a.tacopseq) - int(b.tacopseq);
		});
		return out;
	}

	function findRosterTacop(rid, tacopid) {
		for (var i = 0; i < db.tacops.length; i++) {
			var t = db.tacops[i];
			if (t.rosterid === rid && t.tacopid === tacopid) return t;
		}
		return null;
	}

	// Roster::GetRoster() (+ loadKillTeam when withKillteam)
	function getRoster(rid, withKillteam, withFireteams) {
		var r = rosterById[rid];
		if (!r) return null;
		var out = rosterView(r);
		out.operatives = opsOfRoster(rid).map(function (o) { return rosterOperative(o, r); });
		out.tacops = rosterTacops(r);
		out.rostereqs = [];
		if (withKillteam) {
			out.killteam = rosterKillteam(r.factionid, r.killteamid, withFireteams);
		}
		return out;
	}

	function newRosterRecord(src) {
		return {
			userid: USERID,
			rosterid: src.rosterid,
			seq: int(src.seq),
			rostername: str(src.rostername),
			factionid: str(src.factionid),
			killteamid: str(src.killteamid),
			notes: str(src.notes),
			keyword: str(src.keyword),
			TP: int(src.TP, 1),
			CP: int(src.CP, 2),
			VP: int(src.VP, 2),
			RP: int(src.RP, 0),
			hascustomportrait: int(src.hascustomportrait),
			portraitcopyok: int(src.portraitcopyok),
			eqids: str(src.eqids),
			ployids: str(src.ployids),
			tacopids: str(src.tacopids),
			reqpts: int(src.reqpts),
			stratnotes: str(src.stratnotes),
			eqnotes: str(src.eqnotes),
			specopnotes: str(src.specopnotes),
			createddate: src.createddate || new Date().toISOString()
		};
	}

	// maxW: the maximum Wounds that curW was counted against (+Wounds equipment included). Rosters saved by
	// older versions of the site do not have it, and it stays away until js/app.js has worked it out.
	function newOpRecord(src) {
		var rec = {
			userid: USERID,
			rosterid: str(src.rosterid),
			rosteropid: str(src.rosteropid),
			seq: int(src.seq),
			opname: str(src.opname),
			factionid: str(src.factionid),
			killteamid: str(src.killteamid),
			fireteamid: str(src.fireteamid),
			opid: str(src.opid),
			wepids: str(src.wepids),
			eqids: str(src.eqids),
			curW: int(src.curW),
			notes: str(src.notes),
			activated: int(src.activated),
			hidden: int(src.hidden),
			xp: int(src.xp),
			oporder: src.oporder ? str(src.oporder) : 'conceal',
			hascustomportrait: int(src.hascustomportrait),
			specialism: str(src.specialism),
			isinjured: int(src.isinjured),
			rested: int(src.rested)
		};
		if (int(src.maxW) > 0) rec.maxW = int(src.maxW);
		return rec;
	}

	var ROSTER_UPDATE_FIELDS = {
		rostername: str, notes: str, keyword: str, portraitcopyok: int, CP: int, TP: int, VP: int, RP: int,
		ployids: str, tacopids: str, reqpts: int, stratnotes: str, eqnotes: str, specopnotes: str, seq: int, eqids: str
	};

	var OP_UPDATE_FIELDS = {
		opname: str, wepids: str, eqids: str, curW: int, maxW: int, notes: str, activated: int, hidden: int, xp: int,
		oporder: str, specialism: str, isinjured: int, rested: int, seq: int
	};

	function newRosterId() {
		var id;
		do { id = shortId(8); } while (rosterById[id]);
		return id;
	}

	function newOpId() {
		var id;
		do { id = shortId(10); } while (opById[id]);
		return id;
	}

	// ------------------------------------------------------------------
	// Portraits (IndexedDB)
	// ------------------------------------------------------------------
	var idb = null;
	var portraitBlobs = {};
	var portraitUrls = {};

	function setPortrait(key, blob) {
		if (portraitUrls[key]) {
			URL.revokeObjectURL(portraitUrls[key]);
		}
		if (blob) {
			portraitBlobs[key] = blob;
			portraitUrls[key] = URL.createObjectURL(blob);
		} else {
			delete portraitBlobs[key];
			delete portraitUrls[key];
		}
	}

	function idbRequest(mode, fn) {
		return new Promise(function (resolve, reject) {
			if (!idb) {
				resolve(null);
				return;
			}
			var tx = idb.transaction(IDB_STORE, mode);
			var req = fn(tx.objectStore(IDB_STORE));
			tx.oncomplete = function () { resolve(req ? req.result : null); };
			tx.onerror = function () { reject(tx.error || new Error('Storage error')); };
			tx.onabort = function () { reject(tx.error || new Error('Storage error')); };
		});
	}

	function putPortrait(key, blob) {
		return idbRequest('readwrite', function (s) { return s.put(blob, key); }).then(function () {
			setPortrait(key, blob);
		});
	}

	function deletePortrait(key) {
		return idbRequest('readwrite', function (s) { return s.delete(key); }).then(function () {
			setPortrait(key, null);
		});
	}

	function openIdb() {
		return new Promise(function (resolve) {
			if (!global.indexedDB) {
				resolve(null);
				return;
			}
			var req;
			try {
				req = global.indexedDB.open(IDB_NAME, 1);
			} catch (e) {
				resolve(null);
				return;
			}
			req.onupgradeneeded = function () { req.result.createObjectStore(IDB_STORE); };
			req.onsuccess = function () { resolve(req.result); };
			req.onerror = function () { resolve(null); };
			req.onblocked = function () { resolve(null); };
		});
	}

	function loadPortraits() {
		return openIdb().then(function (d) {
			idb = d;
			if (!d) return null;
			return new Promise(function (resolve) {
				var tx = d.transaction(IDB_STORE, 'readonly');
				var req = tx.objectStore(IDB_STORE).openCursor();
				req.onsuccess = function () {
					var c = req.result;
					if (c) {
						if (c.value instanceof Blob) setPortrait(c.key, c.value);
						c.continue();
					} else {
						resolve();
					}
				};
				req.onerror = function () { resolve(); };
			});
		}).catch(function (e) {
			console.warn('KTDash Offline: portraits unavailable', e);
		});
	}

	// Shrink a photo to at most 1200px on its longest side and store it as JPEG.
	function processImage(file) {
		return new Promise(function (resolve, reject) {
			if (!file) {
				reject(new Error('No file selected'));
				return;
			}
			var url = URL.createObjectURL(file);
			var img = new Image();
			img.onload = function () {
				var max = 1200;
				var w = img.naturalWidth || img.width;
				var h = img.naturalHeight || img.height;
				var scale = Math.min(1, max / w, max / h);
				var canvas = document.createElement('canvas');
				canvas.width = Math.max(1, Math.round(w * scale));
				canvas.height = Math.max(1, Math.round(h * scale));
				var ctx = canvas.getContext('2d');
				ctx.fillStyle = '#202020';
				ctx.fillRect(0, 0, canvas.width, canvas.height);
				ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
				URL.revokeObjectURL(url);
				canvas.toBlob(function (b) {
					if (b) resolve(b);
					else reject(new Error('Could not convert this image'));
				}, 'image/jpeg', 0.85);
			};
			img.onerror = function () {
				URL.revokeObjectURL(url);
				reject(new Error('This file is not an image the browser can read'));
			};
			img.src = url;
		});
	}

	function opDefaultPortraitUrl(op) {
		if (!op) return 'img/noimg.jpg';
		return portraitFile(op.factionid + '/' + op.killteamid + '/' + op.fireteamid + '/' + op.opid) || 'img/noimg.jpg';
	}

	function opPortraitUrl(roid) {
		var u = portraitUrls['op:' + roid];
		if (u) return u;
		return opDefaultPortraitUrl(opById[roid]);
	}

	function killteamPortraitUrl(fa, kt) {
		return portraitFile(fa + '/' + kt + '/' + kt) || 'img/noimg.jpg';
	}

	function factionPortraitUrl(fa) {
		return portraitFile(fa + '/' + fa) || 'img/noimg.jpg';
	}

	function rosterPortraitUrl(rid) {
		var u = portraitUrls['roster:' + rid];
		if (u) return u;
		var r = rosterById[rid];
		return r ? killteamPortraitUrl(r.factionid, r.killteamid) : 'img/noimg.jpg';
	}

	// ------------------------------------------------------------------
	// API endpoints
	// ------------------------------------------------------------------
	function json(obj, status) {
		return { status: status || 200, statusText: 'OK', body: JSON.stringify(obj), json: true };
	}

	function text(s) {
		return { status: 200, statusText: 'OK', body: String(s), json: false };
	}

	function fail(status, msg) {
		return { status: status, statusText: msg, body: '', json: false };
	}

	function parseBody(body) {
		if (body === undefined || body === null || body === '') return {};
		if (typeof body === 'string') {
			try {
				return JSON.parse(body);
			} catch (e) {
				return {};
			}
		}
		return body;
	}

	function apiFaction(q) {
		var edition = q.edition || '';
		if (q.factionid) {
			var f = factionById[q.factionid];
			if (!f) return fail(404, 'Faction not found');
			return json(factionWithKillteams(f, ''));
		}
		return json(DATA.factions.map(function (f) {
			return q.loadkts === '1' ? factionWithKillteams(f, edition) : factionRow(f);
		}));
	}

	function apiKillteam(q) {
		var k = getKillteam(q.fa || q.factionid, q.kt || q.killteamid);
		return k ? json(k) : fail(404, 'Killteam not found');
	}

	function apiRoster(method, q, body) {
		var r, rid;
		if (method === 'GET') {
			if (q.randomspotlight === '1' || q.term !== undefined) {
				return fail(404, 'Not available offline');
			}
			if (q.rid) {
				// With detail it is the Dashboard's Opponent tab, which can remember a roster that has no kill team any more (see teamless)
				var one = q.loadrosterdetail === '1' && rosterById[q.rid] && teamless(rosterById[q.rid]) ? null : getRoster(q.rid, q.loadrosterdetail === '1');
				return one ? json(one) : fail(404, 'Roster not found');
			}
			var uid = q.uid || USERID;
			if (uid !== USERID) return json([]);
			var detail = q.loadrosterdetail === '1';
			// With detail it is the Dashboard that asks: it gets no roster without a kill team (see teamless)
			return json(rostersOfUser().filter(function (x) { return !detail || !teamless(x); }).map(function (x) {
				return detail ? getRoster(x.rosterid, true) : rosterView(x);
			}));
		}

		if (method === 'DELETE') {
			rid = q.rid;
			if (!rosterById[rid]) return fail(404, 'Roster not found');
			var opIds = opsOfRoster(rid).map(function (o) { return o.rosteropid; });
			db.rosters = db.rosters.filter(function (x) { return x.rosterid !== rid; });
			db.operatives = db.operatives.filter(function (o) { return o.rosterid !== rid; });
			db.tacops = db.tacops.filter(function (t) { return t.rosterid !== rid; });
			indexDb();
			reorderRosters();
			saveDb();
			var removals = [deletePortrait('roster:' + rid)].concat(opIds.map(function (id) { return deletePortrait('op:' + id); }));
			return Promise.all(removals).then(function () { return json({ success: 'OK' }); }, function () { return json({ success: 'OK' }); });
		}

		if (method !== 'POST') return fail(400, 'Invalid verb');

		if (q.clone === '1') {
			var orig = rosterById[q.rid];
			if (!orig) return fail(404, 'Roster not found');
			var copy = newRosterRecord(orig);
			copy.rosterid = newRosterId();
			copy.rostername = q.rostername ? q.rostername : 'Copy of ' + orig.rostername;
			copy.seq = 10000;
			copy.createddate = new Date().toISOString();
			db.rosters.push(copy);
			var portraitCopies = [];
			if (portraitBlobs['roster:' + orig.rosterid]) {
				portraitCopies.push(putPortrait('roster:' + copy.rosterid, portraitBlobs['roster:' + orig.rosterid]));
			}
			opsOfRoster(orig.rosterid).forEach(function (o) {
				var op = newOpRecord(o);
				op.rosteropid = newOpId();
				op.rosterid = copy.rosterid;
				db.operatives.push(op);
				opById[op.rosteropid] = op;
				if (portraitBlobs['op:' + o.rosteropid]) {
					portraitCopies.push(putPortrait('op:' + op.rosteropid, portraitBlobs['op:' + o.rosteropid]));
				}
			});
			indexDb();
			reorderRosters();
			saveDb();
			return Promise.all(portraitCopies).then(function () {
				return json(getRoster(copy.rosterid));
			});
		}

		if (q.setseq === '1') {
			r = rosterById[q.rid];
			if (!r) return fail(404, 'Roster not found');
			r.seq = int(q.seq);
			reorderRosters();
			saveDb();
			return text(rosterById[q.rid].seq);
		}

		if (q.swapseq === '1') {
			if (rosterById[q.rid1]) rosterById[q.rid1].seq = int(q.seq1);
			if (rosterById[q.rid2]) rosterById[q.rid2].seq = int(q.seq2);
			reorderRosters();
			saveDb();
			return json({ success: 'OK' });
		}

		var data = parseBody(body);
		if (data.userid && data.userid !== USERID) return fail(404, 'Roster not found');

		if (!data.rosterid) {
			if (!ktByKey[data.factionid + '/' + data.killteamid]) {
				return fail(404, 'Faction or Killteam not found');
			}
			var rec = newRosterRecord(data);
			rec.rosterid = newRosterId();
			reorderRosters();
			rec.seq = -1;
			db.rosters.push(rec);
			indexDb();
			reorderRosters();
			saveDb();
			return json(getRoster(rec.rosterid));
		}

		r = rosterById[data.rosterid];
		if (!r) return fail(404, 'Roster not found');
		Object.keys(ROSTER_UPDATE_FIELDS).forEach(function (f) {
			if (data[f] !== undefined) {
				r[f] = ROSTER_UPDATE_FIELDS[f](data[f]);
			}
		});
		saveDb();
		return json(getRoster(r.rosterid));
	}

	function apiRosterOperative(method, q, body) {
		var o, r;
		if (method === 'GET') {
			o = opById[q.roid];
			return o ? json(rosterOperative(o)) : fail(404, 'Operative not found');
		}

		if (method === 'DELETE') {
			o = opById[q.roid];
			if (!o) return fail(404, 'Operative not found');
			db.operatives = db.operatives.filter(function (x) { return x.rosteropid !== q.roid; });
			indexDb();
			reorderOperatives(o.rosterid);
			saveDb();
			return deletePortrait('op:' + q.roid).then(function () {
				return json({ success: 'OK' });
			}, function () {
				return json({ success: 'OK' });
			});
		}

		if (method !== 'POST') return fail(400, 'Invalid verb');

		if (q.swapseq === '1') {
			if (opById[q.roid1]) opById[q.roid1].seq = int(q.seq1);
			if (opById[q.roid2]) opById[q.roid2].seq = int(q.seq2);
			reorderOperatives(q.rid);
			saveDb();
			return json({ success: 'OK' });
		}

		var data = parseBody(body);
		r = rosterById[data.rosterid];
		if (data.rosteropid) {
			o = opById[data.rosteropid];
			if (!o) return fail(404, 'Operative not found');
			r = rosterById[o.rosterid];
		}
		if (!r) return fail(404, 'Roster not found');

		if (!o) {
			if (data.factionid !== r.factionid || data.killteamid !== r.killteamid) {
				return fail(401, "Invalid operative for this roster's killteam");
			}
			o = newOpRecord(data);
			o.rosteropid = newOpId();
			o.rosterid = r.rosterid;
			o.seq = 10000;
			var base = opByKey[o.factionid + '/' + o.killteamid + '/' + o.fireteamid + '/' + o.opid];
			if (base) {
				o.curW = /^\s*\d+\s*$/.test(str(base.W)) ? int(base.W) : 0;
				o.maxW = o.curW;
			}
			db.operatives.push(o);
			indexDb();
		} else {
			Object.keys(OP_UPDATE_FIELDS).forEach(function (f) {
				if (data[f] !== undefined && data[f] !== null) {
					o[f] = OP_UPDATE_FIELDS[f](data[f]);
				}
			});
		}
		reorderOperatives(r.rosterid);
		saveDb();
		return json(rosterOperative(opById[o.rosteropid]));
	}

	function apiRosterReset(q) {
		var r = rosterById[q.rid];
		if (!r) return fail(404, 'Roster not found');
		r.VP = int(q.VP);
		r.CP = int(q.CP);
		r.TP = 1;
		r.RP = 0;
		r.ployids = '';
		r.tacopids = '';
		// The chosen Tac Ops and their VP ticks belong to the game that is over
		db.tacops = db.tacops.filter(function (t) { return t.rosterid !== r.rosterid; });
		var order = q.order || 'engage';
		opsOfRoster(r.rosterid).forEach(function (o) {
			var base = opByKey[o.factionid + '/' + o.killteamid + '/' + o.fireteamid + '/' + o.opid];
			if (base) o.curW = o.maxW = int(base.W);
			o.oporder = order;
			o.activated = 0;
			o.isinjured = 0;
		});
		saveDb();
		return json(getRoster(r.rosterid, true));
	}

	function apiRosterTacop(method, q, body) {
		var data = parseBody(body);
		if (method === 'GET') {
			var found = findRosterTacop(q.rid, q.toid);
			return found ? json(found) : fail(404, 'Roster TacOp not found');
		}
		if (!data.rosterid || !data.tacopid || !rosterById[data.rosterid]) {
			return fail(404, 'Invalid rosterid');
		}
		var existing = findRosterTacop(data.rosterid, data.tacopid);
		if (method === 'DELETE') {
			if (!existing) return fail(404, 'Roster TacOp not found');
			db.tacops = db.tacops.filter(function (t) { return t !== existing; });
			saveDb();
			return json({ success: 'OK' }, 202);
		}
		if (method !== 'POST') return fail(400, 'Invalid verb');
		var row = existing || { userid: USERID, rosterid: data.rosterid, tacopid: data.tacopid };
		row.revealed = int(data.revealed);
		row.VP1 = int(data.VP1);
		row.VP2 = int(data.VP2);
		if (!existing) db.tacops.push(row);
		saveDb();
		return json(row);
	}

	function apiPortrait(kind, method, q, body) {
		var id = kind === 'op' ? q.roid : q.rid;
		var rec = kind === 'op' ? opById[id] : rosterById[id];
		if (!rec) return fail(404, kind === 'op' ? 'Operative not found' : 'Roster not found');
		var key = kind + ':' + id;
		if (method === 'DELETE') {
			return deletePortrait(key).then(function () {
				loadDb();
				var cur = kind === 'op' ? opById[id] : rosterById[id];
				if (cur) {
					cur.hascustomportrait = 0;
					saveDb();
				}
				return json({ success: 'OK' });
			});
		}
		if (method === 'POST') {
			var file = (body && typeof body.get === 'function') ? body.get('file') : null;
			if (!idb) {
				return fail(500, 'This browser does not allow saving pictures here');
			}
			return processImage(file).then(function (blob) {
				return putPortrait(key, blob);
			}).then(function () {
				loadDb();
				var cur = kind === 'op' ? opById[id] : rosterById[id];
				if (cur) {
					cur.hascustomportrait = 1;
					saveDb();
				}
				return json({ success: 'OK' });
			}, function (e) {
				return fail(400, e && e.message ? e.message : 'Could not save picture');
			});
		}
		return fail(400, 'Invalid verb');
	}

	function parseUrl(url) {
		var s = String(url);
		var qpos = s.indexOf('?');
		var path = qpos >= 0 ? s.substring(0, qpos) : s;
		var query = qpos >= 0 ? s.substring(qpos + 1) : '';
		var hpos = query.indexOf('#');
		if (hpos >= 0) query = query.substring(0, hpos);
		var q = {};
		query.split('&').forEach(function (pair) {
			if (!pair) return;
			var eq = pair.indexOf('=');
			var k = eq >= 0 ? pair.substring(0, eq) : pair;
			var v = eq >= 0 ? pair.substring(eq + 1) : '';
			try {
				q[decodeURIComponent(k.replace(/\+/g, ' '))] = decodeURIComponent(v.replace(/\+/g, ' '));
			} catch (e) {
				q[k] = v;
			}
		});
		var m = path.match(/(?:^|\/)api\/([\w.]+)$/);
		return { endpoint: m ? m[1].toLowerCase() : '', q: q };
	}

	function isApiUrl(url) {
		return typeof url === 'string' && /(^|\/)api\/[\w.]+\.php(\?|#|$)/.test(url);
	}

	// Answer one API request. Returns a response object, or a Promise of one.
	function handle(method, url, body) {
		method = String(method || 'GET').toUpperCase();
		var u = parseUrl(url);
		try {
			loadDb();
			switch (u.endpoint) {
				case 'session.php':
					return method === 'GET' ? json(currentUser()) : json({ success: 'OK' });
				case 'faction.php':
					return apiFaction(u.q);
				case 'killteam.php':
					return apiKillteam(u.q);
				case 'roster.php':
					return apiRoster(method, u.q, body);
				case 'rosteroperative.php':
					return apiRosterOperative(method, u.q, body);
				case 'rosterreset.php':
					return apiRosterReset(u.q);
				case 'rostertacop.php':
					return apiRosterTacop(method, u.q, body);
				case 'rostereq.php':
				case 'rosterspotlight.php':
					return json({ success: 'OK' });
				case 'operativeportrait.php':
					return apiPortrait('op', method, u.q, body);
				case 'rosterportrait.php':
					return apiPortrait('roster', method, u.q, body);
				case 'name.php':
					return text(global.KTNames ? global.KTNames.getName(u.q) : 'Operative');
				case 'id.php':
					return text(shortId(10));
				default:
					return fail(404, 'Not available offline');
			}
		} catch (e) {
			console.error('KTDash Offline API error', method, url, e);
			var quota = e && (e.name === 'QuotaExceededError' || e.code === 22);
			return fail(500, quota ? 'Browser storage is full' : (e && e.message) || 'Error');
		}
	}

	// ------------------------------------------------------------------
	// Hooks for jQuery $.ajax and Angular $http
	// ------------------------------------------------------------------
	function isThenable(x) {
		return x && typeof x.then === 'function';
	}

	function installJQuery($) {
		if (!$ || $.ajax.__ktdashOffline) return;
		var original = $.ajax;
		var shim = function (url, options) {
			if (typeof url === 'object') {
				options = url;
				url = options.url;
			}
			options = options || {};
			url = url || options.url;
			if (!isApiUrl(url)) {
				return original.apply(this, arguments);
			}
			var method = String(options.type || options.method || 'GET').toUpperCase();
			var ctx = options.context || options;
			var deferred = $.Deferred();
			var jqXHR = deferred.promise({
				readyState: 0,
				status: 0,
				statusText: '',
				responseText: '',
				getResponseHeader: function (name) {
					return /content-type/i.test(name) ? (jqXHR._json ? 'application/json' : 'text/plain') : null;
				},
				getAllResponseHeaders: function () { return ''; },
				abort: function () { return jqXHR; }
			});

			function finish(res) {
				jqXHR.readyState = 4;
				jqXHR.status = res.status;
				jqXHR.statusText = res.statusText;
				jqXHR.responseText = res.body;
				jqXHR._json = res.json;
				var ok = res.status >= 200 && res.status < 300;
				var data = res.body;
				var textStatus = ok ? 'success' : 'error';
				if (ok && options.dataType !== 'text' && res.json) {
					try {
						data = JSON.parse(res.body);
					} catch (e) {
						ok = false;
						textStatus = 'parsererror';
					}
				}
				if (ok) {
					if (options.success) options.success.call(ctx, data, textStatus, jqXHR);
					deferred.resolveWith(ctx, [data, textStatus, jqXHR]);
				} else {
					if (options.error) options.error.call(ctx, jqXHR, textStatus, res.statusText);
					deferred.rejectWith(ctx, [jqXHR, textStatus, res.statusText]);
				}
				if (options.complete) options.complete.call(ctx, jqXHR, textStatus);
			}

			var result = handle(method, url, options.data);
			if (options.async === false && !isThenable(result)) {
				finish(result);
			} else {
				Promise.resolve(result).then(function (res) {
					setTimeout(function () { finish(res); }, 0);
				}, function (e) {
					setTimeout(function () { finish(fail(500, (e && e.message) || 'Error')); }, 0);
				});
			}
			return jqXHR;
		};
		shim.__ktdashOffline = true;
		$.ajax = shim;
	}

	function installAngular(module) {
		module.config(['$provide', '$sanitizeProvider', function ($provide, $sanitizeProvider) {
			// Range symbols are drawn as small inline SVGs (see PlaceHolders in app.js)
			$sanitizeProvider.enableSvg(true);
			$provide.decorator('$httpBackend', ['$delegate', function ($delegate) {
				return function (method, url, post, callback) {
					if (!isApiUrl(url)) {
						return $delegate.apply(this, arguments);
					}
					Promise.resolve(handle(method, url, post)).then(function (res) {
						return res;
					}, function (e) {
						return fail(500, (e && e.message) || 'Error');
					}).then(function (res) {
						setTimeout(function () {
							callback(res.status, res.body, res.json ? 'Content-Type: application/json' : 'Content-Type: text/plain', res.statusText, 'complete');
						}, 0);
					});
				};
			}]);
		}]);
		module.run(['$rootScope', function ($rootScope) {
			$rootScope.opPortraitUrl = opPortraitUrl;
			$rootScope.opDefaultPortraitUrl = opDefaultPortraitUrl;
			$rootScope.rosterPortraitUrl = rosterPortraitUrl;
			$rootScope.killteamPortraitUrl = killteamPortraitUrl;
			$rootScope.factionPortraitUrl = factionPortraitUrl;
			$rootScope.offline = api;
			$rootScope.ui = ui;
			$rootScope.kept = keptRoster(safeId(qs('kept')));

			// Helpers for the print pages (the original built these with PHP)
			var ranges = {};
			$rootScope.range = function (n) {
				n = Math.max(0, Math.min(99, int(n)));
				if (!ranges[n]) {
					ranges[n] = [];
					for (var i = 0; i < n; i++) ranges[n].push(i);
				}
				return ranges[n];
			};
			$rootScope.wepSymbol = function (t) {
				return t === 'R' ? '\u2295' : t === 'M' ? '\u2694' : '\u26ED';
			};
			$rootScope.printWeapons = function (op) {
				if (!op) return [];
				if (!op._printWeapons) {
					var list = (op.weapons || []).slice();
					(op.equipments || []).forEach(function (eq) {
						if (eq.eqtype === 'Weapon' && eq.weapon) list.push(eq.weapon);
					});
					op._printWeapons = list;
				}
				return op._printWeapons;
			};
		}]);
	}

	// ------------------------------------------------------------------
	// Page preloads (what the PHP pages embedded as <body> attributes)
	// ------------------------------------------------------------------
	// Kept in an object, never in the page: AngularJS compiles every attribute of <body>,
	// so a roster, operative or player name containing {{ }} would run as code there.
	// js/app.js reads and clears these through KTLocal.preloaded.
	var preloaded = Object.create(null);

	function setAttr(name, value) {
		preloaded[name] = value;
	}

	// The roster the list was sent back from (?kept=), for its notice: its id, and the name of its kill team if that was set aside
	function keptRoster(rid) {
		loadDb();
		var r = rosterById[rid];
		return r && teamless(r) ? { rosterid: rid, killteamname: setAsideName(r) } : null;
	}

	function safeId(v) {
		return /^[A-Za-z0-9_-]{1,40}$/.test(v || '') ? v : '';
	}

	function qs(name) {
		try {
			return new URLSearchParams(global.location.search).get(name) || '';
		} catch (e) {
			return '';
		}
	}

	function addStyle(css) {
		var s = document.createElement('style');
		s.textContent = css;
		document.head.appendChild(s);
	}

	// Card sizes from printrostercards.php
	var CARD_SIZES = {
		TV: { w: '5.5in', h: '9.5in', cols: 5 },
		TH: { w: '9.5in', h: '5.5in', cols: 6 },
		BV: { w: '4.5in', h: '7.0in', cols: 5 },
		BH: { w: '7.0in', h: '4.5in', cols: 6 },
		PH: { w: '7.0in', h: '5.0in', cols: 6 },
		PV: { w: '5.0in', h: '7.0in', cols: 5 }
	};

	var preload = {
		user: function () {
			loadDb();
			setAttr('currentuser', currentUser());
		},
		init: function (expr) {
			document.body.setAttribute('ng-init', expr);
		},
		factions: function () {
			setAttr('factions', DATA.factions.map(function (f) { return factionWithKillteams(f, EDITION); }));
		},
		killteam: function (fa, kt) {
			fa = safeId(fa);
			kt = safeId(kt);
			var k = getKillteam(fa, kt);
			if (!k) return false;
			setAttr('faction', factionRow(factionById[fa]));
			setAttr('killteam', k);
			return true;
		},
		rosters: function () {
			loadDb();
			setAttr('myRosters', rostersOfUser().map(rosterView));
		},
		roster: function (rid) {
			loadDb();
			var r = getRoster(safeId(rid), true, true);
			if (!r) return false;
			var f = factionById[r.factionid];
			r.faction = f ? factionRow(f) : null;
			setAttr('myRoster', r);
			return true;
		},
		background: function (url) {
			if (url) document.body.style.backgroundImage = "url('" + url + "')";
		},
		// A roster that no page opens (see teamless) goes back to the roster list, which says why
		kept: function (rid) {
			if (!rosterById[rid] || !teamless(rosterById[rid])) return false;
			global.location.replace('rosters.html?kept=' + rid);
			return true;
		},
		// Roster and gallery pages: load the roster named in ?rid=, or go back to the roster list
		rosterPage: function (initFn, rid) {
			preload.user();
			rid = safeId(rid);
			if (preload.kept(rid)) return false;
			if (!rid || !preload.roster(rid)) {
				global.location.replace('rosters.html');
				return false;
			}
			preload.init(initFn + "('" + rid + "');");
			return true;
		},
		// Print pages: printroster.html (kind 'plain') and printcards.html (kind 'cards')
		printPage: function (kind) {
			preload.user();
			var rid = safeId(qs('rid'));
			if (preload.kept(rid)) return false;
			if (!rid || !preload.roster(rid)) {
				global.location.replace('rosters.html');
				return false;
			}
			var expr = 'printploys = ' + (qs('printploys') === '1') + '; printeqs = ' + (qs('printeqs') === '1') + '; ';
			if (kind === 'cards') {
				var size = CARD_SIZES[qs('cardsize')] || CARD_SIZES.PV;
				addStyle('@media print { .opcard { width: ' + size.w + ' !important; height: ' + size.h + ' !important; } ' +
					'.twocols.nopagebreak tr { page-break-inside: avoid; break-inside: avoid; } ' + // no row of a table is cut in the list behind the cards
					'.twocols.nopagebreak:has(.kt-drawing) tr:has(> th) { page-break-after: avoid; break-after: avoid; } }'); // a rule with a drawing stays whole and moves what follows: there a heading stays with its row
				setAttr('cardsize', [size.w, size.h]); // for KTBacks in js/app.js
				expr += 'cardcols = ' + size.cols + '; ';
			} else {
				var cols = qs('cols') === '1' ? 1 : 2;
				if (cols === 1) {
					// "Plain Text (big)": a part starts where the one before it ends. A ploy or an item stays whole; an ability or a unique
					// action can be longer than a column and runs on. A name stays with its first words. No row of a table is cut, and a row
					// of headings ("Name, A, BS, D"; "Special Rules") stays with the row under it. Empty lines at the end of the list, of an
					// operative and before a part go: they made blank sheets
					addStyle('@media print { body { zoom: 100% !important; } .kt-part > br, .kt-op > br, .kt-list > :last-child > br:last-child { display: none; } ' +
						'.kt-part, .kt-part .twocols, .kt-half, .kt-run { page-break-inside: auto !important; break-inside: auto !important; } ' +
						'.kt-one { page-break-inside: avoid; break-inside: avoid; } ' +
						'.kt-part h2, .kt-part h3, .kt-part h4, .kt-part h5, .kt-op h6 { page-break-after: avoid; break-after: avoid; } ' +
						'.kt-part tr, .kt-op tr { page-break-inside: avoid; break-inside: avoid; } ' +
						'.kt-part tr:has(> th), .kt-op tr:has(> th) { page-break-after: avoid; break-after: avoid; } }');
				}
				expr += 'printcols = ' + cols + '; ';
			}
			preload.init(expr + "initRosterForPrint('" + rid + "', true);");
			if (qs('noprint') !== '1') document.body.setAttribute('data-autoprint', '1');
			return true;
		}
	};

	// ------------------------------------------------------------------
	// Backup, restore and roster files
	// ------------------------------------------------------------------
	function blobToDataUrl(blob) {
		return new Promise(function (resolve, reject) {
			var fr = new FileReader();
			fr.onload = function () { resolve(fr.result); };
			fr.onerror = function () { reject(fr.error); };
			fr.readAsDataURL(blob);
		});
	}

	function dataUrlToBlob(url) {
		var m = /^data:([^;,]+)?(;base64)?,(.*)$/.exec(url || '');
		if (!m) return null;
		var bytes = m[2] ? atob(m[3]) : decodeURIComponent(m[3]);
		var arr = new Uint8Array(bytes.length);
		for (var i = 0; i < bytes.length; i++) arr[i] = bytes.charCodeAt(i);
		return new Blob([arr], { type: m[1] || 'image/jpeg' });
	}

	// Build a backup of all rosters, or of the listed roster ids only.
	function exportData(rosterIds) {
		loadDb();
		var rids = rosterIds ? rosterIds.filter(function (id) { return rosterById[id]; }) : rostersOfUser().map(function (r) { return r.rosterid; });
		var set = {};
		rids.forEach(function (id) { set[id] = true; });
		var out = {
			app: 'ktdash-offline-kt21',
			version: 1,
			exported: new Date().toISOString(),
			rosters: db.rosters.filter(function (r) { return set[r.rosterid]; }).map(stripOrd),
			operatives: db.operatives.filter(function (o) { return set[o.rosterid]; }).map(stripOrd),
			tacops: db.tacops.filter(function (t) { return set[t.rosterid]; }),
			portraits: {}
		};
		var keys = [];
		out.rosters.forEach(function (r) { keys.push('roster:' + r.rosterid); });
		out.operatives.forEach(function (o) { keys.push('op:' + o.rosteropid); });
		return Promise.all(keys.filter(function (k) { return portraitBlobs[k]; }).map(function (k) {
			return blobToDataUrl(portraitBlobs[k]).then(function (u) { out.portraits[k] = u; });
		})).then(function () {
			return out;
		});
	}

	function validateBackup(data) {
		if (!data || data.app !== 'ktdash-offline-kt21' || !Array.isArray(data.rosters)) {
			throw new Error('This is not a KT Primer roster or backup file for Kill Team 2021');
		}
	}

	// replace = true: wipe current rosters first. Otherwise rosters are added as new copies.
	function importData(data, replace) {
		validateBackup(data);
		loadDb();
		var portraitJobs = [];
		if (replace) {
			Object.keys(portraitBlobs).forEach(function (k) { portraitJobs.push(deletePortrait(k)); });
			db = emptyDb();
			indexDb();
		}
		var ops = Array.isArray(data.operatives) ? data.operatives : [];
		var tacops = Array.isArray(data.tacops) ? data.tacops : [];
		var portraits = data.portraits || {};
		var added = 0;
		var skipped = 0;
		var list = data.rosters.slice().sort(function (a, b) { return int(a.seq) - int(b.seq); });
		var startSeq = rostersOfUser().length;
		list.forEach(function (src, i) {
			if (!src || !src.rosterid) return;
			var rec = newRosterRecord(src);
			rec.rosterid = replace && !rosterById[src.rosterid] ? safeId(src.rosterid) || newRosterId() : newRosterId();
			rec.seq = startSeq + i;
			db.rosters.push(rec);
			rosterById[rec.rosterid] = rec;
			if (!ktByKey[rec.factionid + '/' + rec.killteamid]) skipped++;
			added++;
			if (portraits['roster:' + src.rosterid]) {
				var rb = dataUrlToBlob(portraits['roster:' + src.rosterid]);
				if (rb) portraitJobs.push(putPortrait('roster:' + rec.rosterid, rb));
			}
			ops.filter(function (o) { return o && o.rosterid === src.rosterid; }).forEach(function (o) {
				var op = newOpRecord(o);
				op.rosterid = rec.rosterid;
				op.rosteropid = replace && !opById[o.rosteropid] ? safeId(o.rosteropid) || newOpId() : newOpId();
				db.operatives.push(op);
				opById[op.rosteropid] = op;
				if (portraits['op:' + o.rosteropid]) {
					var ob = dataUrlToBlob(portraits['op:' + o.rosteropid]);
					if (ob) portraitJobs.push(putPortrait('op:' + op.rosteropid, ob));
				}
			});
			tacops.filter(function (t) { return t && t.rosterid === src.rosterid; }).forEach(function (t) {
				db.tacops.push({ userid: USERID, rosterid: rec.rosterid, tacopid: str(t.tacopid), revealed: int(t.revealed), VP1: int(t.VP1), VP2: int(t.VP2) });
			});
			reorderOperatives(rec.rosterid);
		});
		indexDb();
		reorderRosters();
		saveDb();
		return Promise.all(portraitJobs).then(function () {
			return { added: added, missingKillteams: skipped };
		});
	}

	function downloadJson(obj, filename) {
		var blob = new Blob([JSON.stringify(obj, null, 1)], { type: 'application/json' });
		var url = URL.createObjectURL(blob);
		var a = document.createElement('a');
		a.href = url;
		a.download = filename;
		document.body.appendChild(a);
		a.click();
		setTimeout(function () {
			URL.revokeObjectURL(url);
			a.remove();
		}, 1000);
	}

	function fileName(s) {
		return str(s).replace(/[^A-Za-z0-9 _-]+/g, '').trim().replace(/\s+/g, '_') || 'roster';
	}

	function stamp() {
		var d = new Date();
		function p(n) { return (n < 10 ? '0' : '') + n; }
		return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
	}

	function deleteEverything() {
		var jobs = Object.keys(portraitBlobs).map(deletePortrait);
		db = emptyDb();
		indexDb();
		saveDb();
		return Promise.all(jobs);
	}

	function stats() {
		loadDb();
		var bytes = 0;
		try { bytes = (global.localStorage.getItem(STORE_KEY) || '').length * 2; } catch (e) { /* ignore */ }
		return {
			rosters: rostersOfUser().length,
			operatives: db.operatives.length,
			portraits: Object.keys(portraitBlobs).length,
			storageKB: Math.round(bytes / 1024),
			portraitStorage: !!idb
		};
	}

	var ready = Promise.race([
		loadPortraits(),
		new Promise(function (resolve) { setTimeout(resolve, 2500); })
	]);

	loadDb();

	var api = {
		edition: EDITION,
		ready: ready,
		handle: handle,
		isApiUrl: isApiUrl,
		installJQuery: installJQuery,
		installAngular: installAngular,
		preload: preload,
		preloaded: preloaded,
		opPortraitUrl: opPortraitUrl,
		opDefaultPortraitUrl: opDefaultPortraitUrl,
		rosterPortraitUrl: rosterPortraitUrl,
		killteamPortraitUrl: killteamPortraitUrl,
		factionPortraitUrl: factionPortraitUrl,
		picturesOf: picturesOf,
		teamsSeen: teamsSeen,
		onTeam: null, // called when teamsSeen has a new one
		getKillteam: getKillteam,
		factions: function () { return DATA.factions.map(function (f) { return factionWithKillteams(f, EDITION); }); },
		getRoster: function (rid) { loadDb(); return getRoster(rid, true); },
		addOperatives: function (rid, list) {
			loadDb();
			list.forEach(function (o) { apiRosterOperative('POST', {}, JSON.stringify(o)); });
		},
		removeOperative: function (roid) { loadDb(); return apiRosterOperative('DELETE', { roid: roid }); },
		listRosters: function () { loadDb(); return rostersOfUser().map(rosterView); },
		userName: userName,
		setUserName: function (n) { global.localStorage.setItem(NAME_KEY, str(n).trim().substring(0, 40)); },
		exportData: exportData,
		importData: importData,
		downloadJson: downloadJson,
		downloadRoster: function (rid) {
			var r = rosterById[rid];
			return exportData([rid]).then(function (d) {
				downloadJson(d, 'kt-primer-2021-' + fileName(r ? r.rostername : rid) + '.json');
			});
		},
		downloadBackup: function () {
			return exportData(null).then(function (d) {
				downloadJson(d, 'kt-primer-2021-backup-' + stamp() + '.json');
				return d;
			});
		},
		deleteEverything: deleteEverything,
		stats: stats,
		dataInfo: function () {
			return {
				factions: DATA.factions.length,
				killteams: DATA.killteams.length,
				captures: DATA.captures || {},
				source: DATA.source || ''
			};
		}
	};

	// ------------------------------------------------------------------
	// Buttons on the roster list and settings pages
	// ------------------------------------------------------------------
	function notify(msg) {
		if (typeof global.toast === 'function') {
			global.toast(msg);
		} else {
			global.alert(msg);
		}
	}

	function pickFile(accept) {
		return new Promise(function (resolve) {
			var input = document.createElement('input');
			input.type = 'file';
			input.accept = accept || '.json,application/json';
			input.style.display = 'none';
			input.addEventListener('change', function () {
				var f = input.files && input.files[0] ? input.files[0] : null;
				input.remove();
				resolve(f);
			});
			document.body.appendChild(input);
			input.click();
		});
	}

	function readJsonFile(file) {
		return new Promise(function (resolve, reject) {
			var fr = new FileReader();
			fr.onload = function () {
				try {
					resolve(JSON.parse(fr.result));
				} catch (e) {
					reject(new Error('This is not a KT Primer roster or backup file for Kill Team 2021'));
				}
			};
			fr.onerror = function () { reject(fr.error || new Error('Could not read the file')); };
			fr.readAsText(file);
		});
	}

	function importFromFile(replace) {
		return pickFile().then(function (file) {
			if (!file) return null;
			return readJsonFile(file).then(function (data) {
				validateBackup(data);
				if (replace && !global.confirm('Replace all rosters in this browser with the ' + data.rosters.length + ' roster(s) in "' + file.name + '"? Your current rosters will be deleted.')) {
					return null;
				}
				return importData(data, replace).then(function (res) {
					var msg = (replace ? 'Restored ' : 'Imported ') + res.added + ' roster(s)';
					if (res.missingKillteams) {
						msg += '. ' + res.missingKillteams + ' of them use a kill team that is not in this app.';
					}
					notify(msg);
					setTimeout(function () { global.location.reload(); }, 1200);
					return res;
				});
			});
		}).catch(function (e) {
			notify((e && e.message) || 'Could not import this file');
		});
	}

	var ui = {
		// Days since the last backup file, -1 without one
		backupAge: function () {
			var last = null;
			try {
				last = localStorage.getItem('ktdash.backup.kt21');
			} catch (e) { /* private mode */ }
			return last ? Math.floor((Date.now() - Date.parse(last)) / 86400000) : -1;
		},
		importRosterFile: function () { return importFromFile(false); },
		restoreBackup: function () { return importFromFile(true); },
		downloadBackup: function () {
			return api.downloadBackup().then(function (d) {
				try {
					localStorage.setItem('ktdash.backup.kt21', new Date().toISOString());
				} catch (e) { /* private mode */ }
				notify('Backup saved: ' + d.rosters.length + ' roster(s)');
				var scope = global.angular && global.angular.element(document.body).scope();
				if (scope) scope.$applyAsync(); // shows the new backup date
			}, function (e) {
				notify('Could not make the backup: ' + ((e && e.message) || e));
			});
		},
		downloadRoster: function (rid) {
			return api.downloadRoster(rid).catch(function (e) {
				notify('Could not save the roster file: ' + ((e && e.message) || e));
			});
		},
		saveUserName: function (name) {
			api.setUserName(name);
			notify('Player name saved');
		},
		deleteEverything: function () {
			if (!global.confirm('Delete all rosters, operatives and photos saved in this browser? This cannot be undone.')) return;
			deleteEverything().then(function () {
				notify('All rosters deleted');
				setTimeout(function () { global.location.reload(); }, 1000);
			});
		}
	};
	api.ui = ui;
	api.safeId = safeId;

	global.KTLocal = api;
})(window);
