/*
 * KTDash Offline: killzone map tool (maps.html).
 *
 * Shows the killzone maps of the three editions' books and of community map packs (see
 * kt-app/scripts/import/maps), and generated killzones, with measuring, range rings and tokens.
 * Tokens, rings and edge adjustments are kept in this browser, per map. maps.html#kt18, #kt21
 * and #kt24 show one edition's maps. The template sheets are in js/templates.js.
 */
(function (global) {
	'use strict';

	var DATA = global.KT21MAPS || { packs: [], maps: [] };
	// terrain sets of the killzones (extract_terrain.py), for the generator
	var KITS = {};
	((DATA.terrain && DATA.terrain.killzones) || []).forEach(function (k) { KITS[k.id] = k; });
	var NS = 'http://www.w3.org/2000/svg';
	var XLINK = 'http://www.w3.org/1999/xlink';
	var KEY = 'ktdash21.maptool.';
	var INCH_PER_MM = 1 / 25.4;
	var OBJECTIVE_MM = 40;
	var SYMS = [
		{ inches: 1, html: "<svg class='ktsym' viewBox='0 0 24 24'><polygon points='12 3 22 20 2 20'/></svg>" },
		{ inches: 2, html: "<svg class='ktsym' viewBox='0 0 24 24'><circle cx='12' cy='12' r='9'/></svg>" },
		{ inches: 3, html: "<svg class='ktsym' viewBox='0 0 24 24'><rect x='3.5' y='3.5' width='17' height='17'/></svg>" },
		{ inches: 6, html: "<svg class='ktsym' viewBox='0 0 24 24'><polygon points='12 2.5 21.5 9.4 17.9 20.5 6.1 20.5 2.5 9.4'/></svg>" }
	];
	var CRITOPS_MISSIONS = [
		{ id: 'A', name: 'Loot' },
		{ id: 'B', name: 'Secure' },
		{ id: 'C', name: 'Capture' }
	];
	var ZONE_NAMES = { long: 'Long edges', short: 'Short edges', corners: 'Corners', diagonal: 'Diagonal' };
	var DENSITY_NAMES = { sparse: 'Light terrain', normal: 'Standard terrain', dense: 'Dense terrain' };

	// The edition on show: '' is all of them (a search from another page)
	var EDITIONS = ['kt18', 'kt21', 'kt24'];
	var edition = 'kt21';
	var packById = {};
	DATA.packs.forEach(function (p) { packById[p.id] = p; });

	// ------------------------------------------------------------------
	// Helpers
	// ------------------------------------------------------------------
	function $(id) { return document.getElementById(id); }

	function el(name, attrs, parent) {
		var e = document.createElementNS(NS, name);
		Object.keys(attrs || {}).forEach(function (k) { e.setAttribute(k, attrs[k]); });
		if (parent) parent.appendChild(e);
		return e;
	}

	function esc(s) {
		return String(s === undefined || s === null ? '' : s).replace(/[&<>"']/g, function (c) {
			return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
		});
	}

	function load(key, dflt) {
		try {
			var v = global.localStorage.getItem(KEY + key);
			return v ? JSON.parse(v) : dflt;
		} catch (e) {
			return dflt;
		}
	}

	function store(key, v) {
		try {
			if (v === null) global.localStorage.removeItem(KEY + key);
			else global.localStorage.setItem(KEY + key, JSON.stringify(v));
		} catch (e) { /* storage full or blocked */ }
	}

	function toast(msg) {
		if (typeof global.toast === 'function') global.toast(msg);
	}

	function uid() {
		return Math.random().toString(36).slice(2, 10);
	}

	function pick(list, rnd) {
		return list[Math.floor((rnd || Math.random)() * list.length)];
	}

	function fmt(n) {
		return (Math.round(n * 10) / 10).toFixed(1);
	}

	// ------------------------------------------------------------------
	// State
	// ------------------------------------------------------------------
	var svg, stage, readout, main;
	var layers = {};
	var cur = null;          // the map on screen
	var st = { tokens: [], rings: [] };
	var vb = { x: 0, y: 0, w: 100, h: 100 };
	var tool = 'select';
	var showGrid = !!load('grid', false);
	var selected = null;     // { kind: 'token'|'ring', id }
	var calib = null;        // edges being adjusted
	var drag = null;
	var pointers = {};
	var pinch = null;
	var measure = null;
	var lastPress = null;    // the last press on a token or ring (a second one soon after removes it)
	var byId = {};
	DATA.maps.forEach(function (m) { byId[m.id] = m; });

	function ppi() {
		return (cur.board.w / cur.inches.w + cur.board.h / cur.inches.h) / 2;
	}
	function vx(ix) { return cur.board.x + ix * cur.board.w / cur.inches.w; }
	function vy(iy) { return cur.board.y + iy * cur.board.h / cur.inches.h; }
	function ix(px) { return (px - cur.board.x) * cur.inches.w / cur.board.w; }
	function iy(py) { return (py - cur.board.y) * cur.inches.h / cur.board.h; }

	function saveState() {
		if (cur) store('state.' + cur.id, st);
	}

	// ------------------------------------------------------------------
	// Opening maps
	// ------------------------------------------------------------------
	function openBookMap(id) {
		var m = byId[id];
		if (!m) return false;
		var auto = { x: m.board[0], y: m.board[1], w: m.board[2], h: m.board[3] };
		var pack = packById[m.pack] || {};
		setMap({
			keys: pack.keys,
			edition: pack.edition || 'kt21',
			credit: pack.credit ? pack : null,
			id: m.id,
			kind: 'image',
			title: m.title,
			sub: m.packName + (m.page ? ' · page ' + m.page : '') + ' · ' + m.killzone + ' killzone' + (m.note ? ' · ' + m.note : ''),
			W: m.size[0],
			H: m.size[1],
			auto: auto,
			board: load('edges.' + m.id, null) || auto,
			inches: { w: m.boardInches[0], h: m.boardInches[1] },
			image: 'maps/' + m.image
		});
		markActive(m.id);
		return true;
	}

	function genId(o) {
		return 'gen:' + o.seed + ':' + o.density + ':' + o.zones + ':' + o.objectives + (o.killzone ? ':' + o.killzone : '');
	}

	function openGenerated(o) {
		var g = generate(o);
		var margin = 1.6;
		var kz = g.kit ? g.kit.name + ' terrain' + (g.unplaced.length ? ' (no room for: ' + g.unplaced.join(', ') + ')' : '') : DENSITY_NAMES[o.density];
		setMap({
			id: genId(o),
			kind: 'generated',
			edition: edition || 'kt21',
			credit: g.kit && g.kit.credit ? g.kit : null,
			title: 'Generated killzone ' + o.seed,
			sub: kz + ' · ' + ZONE_NAMES[g.zones] + (edition === 'kt18' ? ' deployment' : ' drop') + ' zones · ' + g.markers.length + ' objective markers',
			W: g.W + margin * 2,
			H: g.H + margin * 2,
			auto: { x: margin, y: margin, w: g.W, h: g.H },
			board: { x: margin, y: margin, w: g.W, h: g.H },
			inches: { w: g.W, h: g.H },
			gen: g,
			opts: o
		});
		markActive(null);
	}

	function lastKey() {
		return edition === 'kt18' || edition === 'kt24' ? 'last.' + edition : 'last';
	}

	/* Who made a community map pack or terrain set, as its authors ask to be named */
	function creditHtml(c) {
		return '<i class="fas fa-users fa-fw"></i> ' + (c.link ? '<a href="' + esc(c.link) + '" target="_blank" rel="noopener">' + esc(c.credit) + '</a>' : esc(c.credit)) +
			(c.licence === 'CC BY 4.0' ? ' · <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a>' + (c.pieces ? ', redrawn from its sizes' : ', cropped to the map') : '');
	}

	/* KT21 measures in shapes; the other editions only in inches */
	function ringNames() {
		var shapes = !cur || cur.edition === 'kt21';
		Array.prototype.forEach.call($('mtRingSize').options, function (o) {
			o.textContent = 'Ring ' + (shapes && o.getAttribute('data-shape') ? o.getAttribute('data-shape') + ' ' : '') + o.value + '"';
		});
	}

	function setMap(map) {
		cur = map;
		st = load('state.' + map.id, null) || { tokens: [], rings: [] };
		selected = null;
		calib = null;
		measure = null;
		store(lastKey(), map.kind === 'generated' ? { gen: map.opts } : { id: map.id });
		showTemplates(false);
		// terrain key pages of a community map pack come first, so a long subtitle can't hide them
		$('mtTitle').innerHTML = '<strong>' + esc(map.title) + '</strong>' +
			(map.keys || []).map(function (k, i, all) {
				return ' <a class="mt-key" href="maps/' + esc(k) + '" target="_blank" rel="noopener" title="Terrain rules and features for these maps">' +
					'<i class="fas fa-key"></i> Terrain key' + (all.length > 1 ? ' ' + (i + 1) : '') + '</a>';
			}).join('') + ' <span>' + esc(map.sub) + '</span>';
		$('mtCredit').innerHTML = map.credit ? creditHtml(map.credit) : '';
		ringNames();
		$('mtEmpty').style.display = 'none';
		$('mtCalibrate').classList.remove('active');
		drawAll();
		fit();
		main.scrollTop = 0; // on a low window this area scrolls (WP-134): the tools of a new map start in view
		showInfo();
	}

	// ------------------------------------------------------------------
	// Drawing
	// ------------------------------------------------------------------
	function drawAll() {
		while (svg.firstChild) svg.removeChild(svg.firstChild);
		layers.bg = el('g', { 'class': 'mt-bg' }, svg);
		layers.grid = el('g', { 'class': 'mt-gridlayer' }, svg);
		layers.rings = el('g', { 'class': 'mt-rings' }, svg);
		layers.tokens = el('g', { 'class': 'mt-tokens' }, svg);
		layers.measure = el('g', { 'class': 'mt-measure' }, svg);
		layers.calib = el('g', { 'class': 'mt-calib' }, svg);
		if (cur.kind === 'image') {
			var img = el('image', { x: 0, y: 0, width: cur.W, height: cur.H, preserveAspectRatio: 'none' }, layers.bg);
			img.setAttribute('href', cur.image);
			img.setAttributeNS(XLINK, 'xlink:href', cur.image);
		} else {
			drawGenerated(cur.gen, layers.bg, cur.board.x, cur.board.y);
		}
		drawGrid();
		drawRings();
		drawTokens();
		drawCalib();
		applyView();
	}

	function drawGrid() {
		while (layers.grid.firstChild) layers.grid.removeChild(layers.grid.firstChild);
		if (!showGrid) return;
		var w = 0.025 * ppi();
		for (var i = 0; i <= Math.floor(cur.inches.w + 0.001); i++) {
			el('line', { x1: vx(i), y1: vy(0), x2: vx(i), y2: vy(cur.inches.h), 'stroke-width': w * (i % 6 === 0 ? 2 : 1), 'class': i % 6 === 0 ? 'major' : '' }, layers.grid);
		}
		for (var j = 0; j <= Math.floor(cur.inches.h + 0.001); j++) {
			el('line', { x1: vx(0), y1: vy(j), x2: vx(cur.inches.w), y2: vy(j), 'stroke-width': w * (j % 6 === 0 ? 2 : 1), 'class': j % 6 === 0 ? 'major' : '' }, layers.grid);
		}
	}

	function tokenById(id) {
		for (var i = 0; i < st.tokens.length; i++) if (st.tokens[i].id === id) return st.tokens[i];
		return null;
	}

	function ringById(id) {
		for (var i = 0; i < st.rings.length; i++) if (st.rings[i].id === id) return st.rings[i];
		return null;
	}

	function tokenRadius(t) {
		return t.mm * INCH_PER_MM / 2;
	}

	function ringCentre(r) {
		var t = r.token ? tokenById(r.token) : null;
		return t ? { x: t.x, y: t.y, extra: tokenRadius(t) } : { x: r.x, y: r.y, extra: 0 };
	}

	function drawRings() {
		while (layers.rings.firstChild) layers.rings.removeChild(layers.rings.firstChild);
		var k = ppi();
		st.rings.forEach(function (r) {
			var c = ringCentre(r);
			var rad = (r.inches + c.extra) * k;
			var g = el('g', { 'class': 'mt-ring' + (selected && selected.id === r.id ? ' mt-sel' : ''), 'data-kind': 'ring', 'data-id': r.id }, layers.rings);
			el('circle', { cx: vx(c.x), cy: vy(c.y), r: rad, 'stroke-width': 0.06 * k }, g);
			var t = el('text', { x: vx(c.x), y: vy(c.y) - rad - 0.15 * k, 'font-size': 0.55 * k, 'text-anchor': 'middle' }, g);
			t.textContent = r.inches + '"';
		});
	}

	function drawTokens() {
		while (layers.tokens.firstChild) layers.tokens.removeChild(layers.tokens.firstChild);
		var k = ppi();
		st.tokens.forEach(function (t) {
			var r = tokenRadius(t) * k;
			var g = el('g', { 'class': 'mt-token mt-' + t.side + (selected && selected.id === t.id ? ' mt-sel' : ''), 'data-kind': 'token', 'data-id': t.id }, layers.tokens);
			el('circle', { cx: vx(t.x), cy: vy(t.y), r: r, 'stroke-width': Math.max(0.04 * k, r * 0.08) }, g);
			if (t.label) {
				var tx = el('text', { x: vx(t.x), y: vy(t.y), 'font-size': r * (t.label.length > 2 ? 0.75 : 0.95), 'text-anchor': 'middle', 'dominant-baseline': 'central' }, g);
				tx.textContent = t.label;
			}
			if (t.name) {
				var tt = el('title', {}, g);
				tt.textContent = t.name;
			}
		});
	}

	function drawCalib() {
		while (layers.calib.firstChild) layers.calib.removeChild(layers.calib.firstChild);
		if (!calib) return;
		var b = calib.board;
		var k = Math.max(cur.W, cur.H) / 150;
		el('rect', { x: b.x, y: b.y, width: b.w, height: b.h, 'stroke-width': k * 0.4, 'class': 'mt-calib-rect' }, layers.calib);
		[['tl', b.x, b.y], ['tr', b.x + b.w, b.y], ['bl', b.x, b.y + b.h], ['br', b.x + b.w, b.y + b.h]].forEach(function (c) {
			el('circle', { cx: c[1], cy: c[2], r: k * 1.6, 'class': 'mt-handle', 'data-kind': 'handle', 'data-id': c[0], 'stroke-width': k * 0.3 }, layers.calib);
		});
	}

	function drawMeasure() {
		while (layers.measure.firstChild) layers.measure.removeChild(layers.measure.firstChild);
		if (!measure) return;
		var k = ppi();
		var a = measure.a, b = measure.b;
		el('line', { x1: vx(a.x), y1: vy(a.y), x2: vx(b.x), y2: vy(b.y), 'stroke-width': 0.08 * k, 'class': 'mt-ruler' }, layers.measure);
		el('circle', { cx: vx(a.x), cy: vy(a.y), r: 0.12 * k, 'class': 'mt-ruler-end' }, layers.measure);
		el('circle', { cx: vx(b.x), cy: vy(b.y), r: 0.12 * k, 'class': 'mt-ruler-end' }, layers.measure);
		var d = distance(measure);
		var t = el('text', { x: (vx(a.x) + vx(b.x)) / 2, y: (vy(a.y) + vy(b.y)) / 2 - 0.3 * k, 'font-size': 0.7 * k, 'text-anchor': 'middle', 'class': 'mt-ruler-text' }, layers.measure);
		t.textContent = fmt(d) + '"';
	}

	function distance(m) {
		var d = Math.sqrt(Math.pow(m.b.x - m.a.x, 2) + Math.pow(m.b.y - m.a.y, 2));
		if (m.fromToken) d -= tokenRadius(m.fromToken);
		if (m.toToken) d -= tokenRadius(m.toToken);
		return Math.max(0, d);
	}

	// ------------------------------------------------------------------
	// View (pan and zoom)
	// ------------------------------------------------------------------
	function applyView() {
		svg.setAttribute('viewBox', vb.x + ' ' + vb.y + ' ' + vb.w + ' ' + vb.h);
	}

	function fit() {
		if (!cur) return;
		var pad = Math.max(cur.W, cur.H) * 0.01;
		vb = { x: -pad, y: -pad, w: cur.W + pad * 2, h: cur.H + pad * 2 };
		applyView();
	}

	function scaleOfView() {
		var r = svg.getBoundingClientRect();
		return Math.max(vb.w / Math.max(1, r.width), vb.h / Math.max(1, r.height));
	}

	function zoomAt(px, py, factor) {
		var nw = vb.w * factor;
		var maxW = (cur ? Math.max(cur.W, cur.H) : 100) * 3;
		var minW = (cur ? Math.max(cur.W, cur.H) : 100) * 0.04;
		if (nw > maxW || nw < minW) return;
		vb.x = px - (px - vb.x) * factor;
		vb.y = py - (py - vb.y) * factor;
		vb.w = nw;
		vb.h = vb.h * factor;
		applyView();
	}

	function svgPoint(evt) {
		var pt = svg.createSVGPoint();
		pt.x = evt.clientX;
		pt.y = evt.clientY;
		var m = svg.getScreenCTM();
		return m ? pt.matrixTransform(m.inverse()) : { x: 0, y: 0 };
	}

	// ------------------------------------------------------------------
	// Info box (measurements and the selected token)
	// ------------------------------------------------------------------
	function symbolsHtml(d) {
		if (cur.edition !== 'kt21') return '';
		return SYMS.map(function (s) {
			return '<span class="mt-sym ' + (d <= s.inches + 1e-6 ? 'in' : 'out') + '" title="' + (d <= s.inches + 1e-6 ? 'Within ' : 'More than ') + s.inches + '&quot;">' + s.html + '</span>';
		}).join('');
	}

	function showInfo() {
		if (!cur) {
			readout.innerHTML = '';
			return;
		}
		if (calib) {
			readout.innerHTML = '<div><strong>Killzone edges</strong>: drag the four corners onto the corners of the killzone.</div>' +
				'<button type="button" class="btn btn-primary btn-sm" data-act="calib-save">Save</button> ' +
				'<button type="button" class="btn btn-secondary btn-sm" data-act="calib-reset">Automatic</button> ' +
				'<button type="button" class="btn btn-secondary btn-sm" data-act="calib-cancel">Cancel</button>';
			return;
		}
		if (measure) {
			var d = distance(measure);
			readout.innerHTML = '<div class="mt-dist">' + fmt(d) + '"' + (measure.fromToken || measure.toToken ? ' <small>base to base</small>' : '') + '</div>' + symbolsHtml(d);
			return;
		}
		if (selected && selected.kind === 'token') {
			var t = tokenById(selected.id);
			if (t) {
				readout.innerHTML = '<div><strong>' + esc(t.name || 'Token') + '</strong> <small>' + t.mm + ' mm</small></div>' +
					'<input type="text" class="form-control form-control-sm d-inline-block mt-label" maxlength="4" value="' + esc(t.label || '') + '" data-act="label" aria-label="Label"> ' +
					'<button type="button" class="btn btn-secondary btn-sm" data-act="ring-token" title="Add a range ring around this base">Ring</button> ' +
					'<button type="button" class="btn btn-secondary btn-sm" data-act="delete">Remove</button>';
				return;
			}
		}
		if (selected && selected.kind === 'ring') {
			var r = ringById(selected.id);
			if (r) {
				readout.innerHTML = '<div><strong>Range ring ' + r.inches + '"</strong>' + (r.token ? ' <small>from the base edge</small>' : '') + '</div>' +
					'<button type="button" class="btn btn-secondary btn-sm" data-act="delete">Remove</button>';
				return;
			}
		}
		var inch = function (v) { return String(Math.round(v * 10) / 10) + '"'; };
		var parts = [cur.inches.w === 27.72 && cur.inches.h === 23.9 ? '704 × 607 mm' : inch(cur.inches.w) + ' × ' + inch(cur.inches.h)];
		parts.push(st.tokens.length + ' token' + (st.tokens.length === 1 ? '' : 's'));
		readout.innerHTML = '<div class="small">' + esc(parts.join(' · ')) + '</div>';
	}

	function onReadoutClick(e) {
		var act = e.target.getAttribute('data-act');
		if (!act || act === 'label') return;
		if (act === 'delete') removeSelected();
		if (act === 'ring-token' && selected && selected.kind === 'token') {
			st.rings.push({ id: uid(), token: selected.id, x: 0, y: 0, inches: parseFloat($('mtRingSize').value) || 6 });
			saveState();
			drawRings();
		}
		if (act === 'calib-save') {
			store('edges.' + cur.id, calib.board);
			cur.board = calib.board;
			calib = null;
			$('mtCalibrate').classList.remove('active');
			drawAll();
			toast('Killzone edges saved for this map');
		}
		if (act === 'calib-reset') {
			calib.board = JSON.parse(JSON.stringify(cur.auto));
			drawCalib();
		}
		if (act === 'calib-cancel') {
			calib = null;
			$('mtCalibrate').classList.remove('active');
			drawCalib();
		}
		showInfo();
	}

	function onReadoutInput(e) {
		if (e.target.getAttribute('data-act') !== 'label' || !selected) return;
		var t = tokenById(selected.id);
		if (!t) return;
		t.label = e.target.value.slice(0, 4);
		saveState();
		drawTokens();
	}

	function removeSelected() {
		if (!selected) return;
		if (selected.kind === 'token') {
			st.tokens = st.tokens.filter(function (t) { return t.id !== selected.id; });
			st.rings = st.rings.filter(function (r) { return r.token !== selected.id; });
		} else {
			st.rings = st.rings.filter(function (r) { return r.id !== selected.id; });
		}
		selected = null;
		saveState();
		drawRings();
		drawTokens();
		showInfo();
	}

	// ------------------------------------------------------------------
	// Pointer handling
	// ------------------------------------------------------------------
	function hit(e) {
		var n = e.target;
		while (n && n !== svg) {
			if (n.getAttribute && n.getAttribute('data-kind')) {
				return { kind: n.getAttribute('data-kind'), id: n.getAttribute('data-id') };
			}
			n = n.parentNode;
		}
		return null;
	}

	function nextLabel(side) {
		var prefix = { friendly: 'F', enemy: 'E', objective: 'O', neutral: 'M' }[side] || 'T';
		var n = st.tokens.filter(function (t) { return t.side === side; }).length + 1;
		return prefix + n;
	}

	function onDown(e) {
		if (!cur) return;
		// a second finger whose first finger only closed the map list (see init) does nothing either
		if (!e.isPrimary && !Object.keys(pointers).length) return;
		pointers[e.pointerId] = { x: e.clientX, y: e.clientY };
		svg.setPointerCapture(e.pointerId);
		var ids = Object.keys(pointers);
		if (ids.length === 2) {
			var p1 = pointers[ids[0]], p2 = pointers[ids[1]];
			pinch = { d: Math.hypot(p1.x - p2.x, p1.y - p2.y) };
			drag = null;
			measure = null;
			drawMeasure();
			return;
		}
		var p = svgPoint(e);
		var h = hit(e);
		if (calib) {
			if (h && h.kind === 'handle') drag = { kind: 'handle', id: h.id };
			else drag = { kind: 'pan', cx: e.clientX, cy: e.clientY, vb: { x: vb.x, y: vb.y } };
			return;
		}
		if (tool === 'measure') {
			var from = h && h.kind === 'token' ? tokenById(h.id) : null;
			measure = { a: from ? { x: from.x, y: from.y } : { x: ix(p.x), y: iy(p.y) }, b: { x: ix(p.x), y: iy(p.y) }, fromToken: from, toToken: null };
			drag = { kind: 'measure' };
			drawMeasure();
			showInfo();
			return;
		}
		if (h && (h.kind === 'token' || h.kind === 'ring')) {
			if (tool === 'ring' && h.kind === 'token') {
				st.rings.push({ id: uid(), token: h.id, x: 0, y: 0, inches: parseFloat($('mtRingSize').value) || 6 });
				saveState();
				drawRings();
				return;
			}
			// a second mouse or pen press on the same token or ring removes it: the browser sends no dblclick for it,
			// because the redraw below replaces the pressed element (a double-tap does get one, see onDblClick)
			var now = Date.now();
			if (e.pointerType !== 'touch' && lastPress && lastPress.id === h.id && now - lastPress.t < 500) {
				lastPress = null;
				selected = { kind: h.kind, id: h.id };
				removeSelected();
				return;
			}
			lastPress = { id: h.id, t: now };
			selected = { kind: h.kind, id: h.id };
			var obj = h.kind === 'token' ? tokenById(h.id) : ringById(h.id);
			if (obj && !(h.kind === 'ring' && obj.token)) {
				drag = { kind: h.kind, id: h.id, dx: obj.x - ix(p.x), dy: obj.y - iy(p.y), moved: false };
			}
			drawTokens();
			drawRings();
			showInfo();
			return;
		}
		if (tool === 'ring') {
			st.rings.push({ id: uid(), x: ix(p.x), y: iy(p.y), inches: parseFloat($('mtRingSize').value) || 6 });
			saveState();
			drawRings();
			return;
		}
		if (tool === 'token') {
			var side = $('mtTokenSide').value;
			var t = {
				id: uid(),
				x: ix(p.x),
				y: iy(p.y),
				mm: side === 'objective' ? OBJECTIVE_MM : parseInt($('mtTokenSize').value, 10) || 32,
				side: side,
				label: nextLabel(side)
			};
			st.tokens.push(t);
			selected = { kind: 'token', id: t.id };
			saveState();
			drawTokens();
			showInfo();
			return;
		}
		selected = null;
		drawTokens();
		drawRings();
		showInfo();
		drag = { kind: 'pan', cx: e.clientX, cy: e.clientY, vb: { x: vb.x, y: vb.y } };
	}

	function onMove(e) {
		if (!cur) return;
		if (pointers[e.pointerId]) pointers[e.pointerId] = { x: e.clientX, y: e.clientY };
		if (pinch) {
			var ids = Object.keys(pointers);
			if (ids.length === 2) {
				var p1 = pointers[ids[0]], p2 = pointers[ids[1]];
				var d = Math.hypot(p1.x - p2.x, p1.y - p2.y);
				var mid = svgPoint({ clientX: (p1.x + p2.x) / 2, clientY: (p1.y + p2.y) / 2 });
				if (d > 0 && pinch.d > 0) zoomAt(mid.x, mid.y, pinch.d / d);
				pinch.d = d;
			}
			return;
		}
		if (!drag) return;
		var p = svgPoint(e);
		if (drag.kind === 'pan') {
			var s = scaleOfView();
			vb.x = drag.vb.x - (e.clientX - drag.cx) * s;
			vb.y = drag.vb.y - (e.clientY - drag.cy) * s;
			applyView();
		} else if (drag.kind === 'measure') {
			var h = hit(e);
			var to = h && h.kind === 'token' ? tokenById(h.id) : null;
			measure.toToken = to && to !== measure.fromToken ? to : null;
			measure.b = measure.toToken ? { x: to.x, y: to.y } : { x: ix(p.x), y: iy(p.y) };
			drawMeasure();
			showInfo();
		} else if (drag.kind === 'token' || drag.kind === 'ring') {
			var o = drag.kind === 'token' ? tokenById(drag.id) : ringById(drag.id);
			if (!o) return;
			o.x = ix(p.x) + drag.dx;
			o.y = iy(p.y) + drag.dy;
			drag.moved = true;
			drawRings();
			drawTokens();
		} else if (drag.kind === 'handle') {
			var b = calib.board;
			var right = b.x + b.w, bottom = b.y + b.h;
			if (drag.id.charAt(1) === 'l') { b.x = Math.min(p.x, right - 10); b.w = right - b.x; } else { b.w = Math.max(10, p.x - b.x); }
			if (drag.id.charAt(0) === 't') { b.y = Math.min(p.y, bottom - 10); b.h = bottom - b.y; } else { b.h = Math.max(10, p.y - b.y); }
			drawCalib();
		}
	}

	function onUp(e) {
		delete pointers[e.pointerId];
		if (pinch && Object.keys(pointers).length < 2) pinch = null;
		if (drag && (drag.kind === 'token' || drag.kind === 'ring') && drag.moved) {
			saveState();
			lastPress = null;    // a drag is not the first half of a double-click
		}
		drag = null;
	}

	function onWheel(e) {
		if (!cur) return;
		e.preventDefault();
		var p = svgPoint(e);
		zoomAt(p.x, p.y, Math.exp(e.deltaY * 0.0015));
	}

	function onDblClick(e) {
		var h = hit(e);
		if (h && (h.kind === 'token' || h.kind === 'ring')) {
			selected = { kind: h.kind, id: h.id };
			removeSelected();
		}
	}

	function onKey(e) {
		// Escape with the map list open (small screens) only closes the list, and keeps a search typed in it
		if (e.key === 'Escape' && $('mtWrap').classList.contains('side-open') && global.innerWidth < 992) {
			var inSide = $('mtSide').contains(document.activeElement);
			e.preventDefault();
			closeSideOnSmall();
			if (inSide) $('mtSideToggle').focus();
			return;
		}
		if (e.target && /input|select|textarea/i.test(e.target.tagName)) return;
		if ((e.key === 'Delete' || e.key === 'Backspace') && selected) {
			e.preventDefault();
			removeSelected();
		}
		if (e.key === 'Escape') {
			measure = null;
			selected = null;
			drawMeasure();
			drawTokens();
			drawRings();
			showInfo();
		}
	}

	// ------------------------------------------------------------------
	// Library
	// ------------------------------------------------------------------
	function inEdition(m) {
		var p = packById[m.pack];
		return !edition || ((p && p.edition) || 'kt21') === edition;
	}

	function killzones() {
		var seen = {};
		DATA.maps.filter(inEdition).forEach(function (m) { seen[m.killzone] = true; });
		return Object.keys(seen);
	}

	/* The terrain sets offered in this edition; for the generator, without those that are only walls for a board's own grid */
	function kits(generator) {
		return Object.keys(KITS).map(function (id) { return KITS[id]; }).filter(function (k) {
			return (!edition || k.editions.indexOf(edition) >= 0) && !(generator && k.templates);
		}).sort(function (a, b) {   // this edition's own first
			return (b.editions[0] === edition) - (a.editions[0] === edition);
		});
	}

	/* A set's traits are worded for the edition of its book */
	function traitsOf(p, kit) {
		return edition && kit.editions[0] !== edition ? '' : p.traits;
	}

	function filtered() {
		var kz = $('mtKillzone').value;
		var pack = $('mtPack').value;
		var q = $('mtSearch').value.trim().toLowerCase();
		return DATA.maps.filter(function (m) {
			if (!inEdition(m)) return false;
			if (kz && m.killzone !== kz) return false;
			if (pack === 'community' ? !(packById[m.pack] || {}).community : pack && m.pack !== pack) return false;
			if (q && (m.title + ' ' + m.packName + ' ' + m.killzone).toLowerCase().indexOf(q) < 0) return false;
			return true;
		});
	}

	function fillFilters() {
		var kz = $('mtKillzone');
		kz.innerHTML = '<option value="">All killzones</option>' + killzones().map(function (k) {
			return '<option value="' + esc(k) + '">' + esc(k) + '</option>';
		}).join('');
		var pk = $('mtPack');
		var packs = DATA.packs.filter(function (p) { return !edition || p.edition === edition; });
		function options(list) {
			return list.map(function (p) { return '<option value="' + esc(p.id) + '">' + esc(p.name) + '</option>'; }).join('');
		}
		var community = packs.filter(function (p) { return p.community; });
		pk.innerHTML = '<option value="">All books and map packs</option>' +
			'<optgroup label="Books">' + options(packs.filter(function (p) { return !p.community; })) + '</optgroup>' +
			(community.length ? '<optgroup label="Community"><option value="community">All community maps</option>' + options(community) + '</optgroup>' : '');
	}

	function renderList() {
		var list = filtered();
		$('mtCount').textContent = DATA.maps.length ? list.length + ' of ' + DATA.maps.filter(inEdition).length + ' maps' : '';
		var html = '';
		var lastPack = '';
		list.forEach(function (m) {
			if (m.pack !== lastPack) {
				html += '<div class="mt-pack">' + esc(m.packName) + '</div>';
				lastPack = m.pack;
			}
			html += '<a class="mt-item' + (cur && cur.id === m.id ? ' active' : '') + '" href="#" data-id="' + esc(m.id) + '">' +
				'<img loading="lazy" alt="" src="maps/' + esc(m.thumb) + '">' +
				'<span><strong>' + esc(m.title) + '</strong><small>' + esc(m.killzone) + (m.page ? ' · p.' + m.page : '') + '</small></span></a>';
		});
		if (!DATA.maps.length) {
			html = '<div class="mt-none">No book maps in this copy of the app. Use the Random tab to generate killzones.</div>';
		} else if (!list.length) {
			html = '<div class="mt-none">No maps match.</div>';
		}
		$('mtList').innerHTML = html;
	}

	function markActive(id) {
		Array.prototype.forEach.call(document.querySelectorAll('.mt-item'), function (a) {
			a.classList.toggle('active', a.getAttribute('data-id') === id);
		});
	}

	// ------------------------------------------------------------------
	// Random
	// ------------------------------------------------------------------
	function result(html) {
		$('mtRandomResult').innerHTML = html;
	}

	function randomMap() {
		var list = filtered();
		if (!list.length) {
			result('<div class="mt-none">No maps match the filters.</div>');
			return;
		}
		var m = pick(list);
		openBookMap(m.id);
		result('<div class="mt-pick"><strong>' + esc(m.title) + '</strong><br>' + esc(m.packName) + (m.page ? ', page ' + m.page : '') + '</div>');
		closeSideOnSmall();
	}

	function randomCritOps() {
		var maps = DATA.maps.filter(function (m) { return m.pack === 'critops-cards'; });
		var mission = pick(CRITOPS_MISSIONS);
		if (!maps.length) {
			var n = Math.floor(Math.random() * 9) + 1;
			result('<div class="mt-pick">Mission <strong>' + mission.id + ': ' + mission.name + '</strong> on map card <strong>' + n + '</strong>' +
				'<br><small>The map cards are not in this copy of the app.</small></div>');
			return;
		}
		var m = pick(maps);
		openBookMap(m.id);
		result('<div class="mt-pick">Mission <strong>' + mission.id + ': ' + mission.name + '</strong><br>Map <strong>' + esc(m.title) + '</strong></div>');
		closeSideOnSmall();
	}

	function genOptions(newSeed) {
		var seedInput = $('mtGenSeed');
		var seed = parseInt(seedInput.value, 10);
		if (newSeed || !seed || seed < 1) {
			seed = Math.floor(Math.random() * 999999) + 1;
			seedInput.value = seed;
		}
		return {
			seed: seed,
			density: $('mtGenDensity').value,
			zones: $('mtGenZones').value,
			objectives: $('mtGenObjectives').value,
			killzone: $('mtGenKillzone') ? $('mtGenKillzone').value : ''
		};
	}

	function legend() {
		var kit = KITS[$('mtGenKillzone').value];
		if (!kit) {
			$('mtLegend').innerHTML =
				'<span><i class="mt-sw mt-sw-heavy"></i>Heavy</span>' +
				'<span><i class="mt-sw mt-sw-vantage"></i>Heavy, Vantage Point</span>' +
				'<span><i class="mt-sw mt-sw-light"></i>Light</span>' +
				'<span><i class="mt-sw mt-sw-obj"></i>Objective marker</span>';
			return;
		}
		var seen = {};
		var rows = kitPieces(kit).filter(function (p) {
			var k = p.name + '|' + p.traits + '|' + (kit.editions[0] === 'kt21' ? '' : p.id);
			if (seen[k]) {
				seen[k].n++;
				return false;
			}
			seen[k] = { n: 1 };
			p.legendCount = seen[k];
			return true;
		});
		$('mtLegend').innerHTML = '<div class="mt-kit"><strong>' + esc(kit.name) + '</strong> terrain set (' + esc(kit.book) + '):' +
			'<ul>' + rows.map(function (p) {
				return '<li><img src="maps/' + esc(p.image) + '" alt=""><span><strong>' + esc(p.name) + '</strong>' +
					(p.legendCount.n > 1 ? ' &times;' + p.legendCount.n : '') + '<br><small>' + esc(traitsOf(p, kit)) + '</small></span></li>';
			}).join('') + '</ul>' + (kit.note || (kit.base && KITS[kit.base].note) ? '<small>' + esc(kit.note || KITS[kit.base].note) + '</small>' : '') +
			(kit.credit ? '<div class="mt-kitcredit">' + creditHtml(kit) + '</div>' : '') + '</div>';
	}

	function kitPieces(kit) {
		var base = kit.base ? KITS[kit.base] : null;
		var out = [];
		(base ? base.pieces : []).concat(kit.pieces).forEach(function (p) {
			for (var i = 0; i < p.count; i++) out.push(p);
		});
		return out;
	}

	// ------------------------------------------------------------------
	// Killzone generator (seeded, point-symmetric)
	// ------------------------------------------------------------------
	function rng(seed) {
		var a = seed >>> 0;
		return function () {
			a = (a + 0x6D2B79F5) | 0;
			var t = Math.imul(a ^ (a >>> 15), 1 | a);
			t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
			return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
		};
	}

	function between(rnd, a, b) {
		return a + rnd() * (b - a);
	}

	function mirrorPoint(p, W, H) {
		return { x: W - p.x, y: H - p.y };
	}

	function mirrorRect(r, W, H) {
		return { x: W - r.x - r.w, y: H - r.y - r.h, w: r.w, h: r.h };
	}

	function rotateRect(r, q) {
		// rotate a rectangle given around the origin by q quarter turns
		for (var i = 0; i < q; i++) r = { x: -(r.y + r.h), y: r.x, w: r.h, h: r.w };
		return r;
	}

	function overlaps(a, b, pad) {
		return a.x - pad < b.x + b.w && b.x - pad < a.x + a.w && a.y - pad < b.y + b.h && b.y - pad < a.y + a.h;
	}

	function inPoly(p, poly) {
		var inside = false;
		for (var i = 0, j = poly.length - 1; i < poly.length; j = i++) {
			var xi = poly[i].x, yi = poly[i].y, xj = poly[j].x, yj = poly[j].y;
			if (((yi > p.y) !== (yj > p.y)) && (p.x < (xj - xi) * (p.y - yi) / (yj - yi) + xi)) inside = !inside;
		}
		return inside;
	}

	function distToRect(p, r) {
		var dx = Math.max(r.x - p.x, 0, p.x - (r.x + r.w));
		var dy = Math.max(r.y - p.y, 0, p.y - (r.y + r.h));
		return Math.sqrt(dx * dx + dy * dy);
	}

	function shape(type, rnd) {
		// rectangles around (0, 0), in inches
		var t = 0.5;
		if (type === 'ruin') {
			var a = between(rnd, 3.5, 6), b = between(rnd, 3, 5);
			return { kind: 'heavy', rects: [{ x: -a / 2, y: -b / 2, w: a, h: t }, { x: -a / 2, y: -b / 2, w: t, h: b }] };
		}
		if (type === 'wall') {
			var l = between(rnd, 3, 6);
			return { kind: 'heavy', rects: [{ x: -l / 2, y: -t / 2, w: l, h: t }] };
		}
		if (type === 'tower') {
			var w = between(rnd, 3.5, 5), h = between(rnd, 2.5, 3.5);
			return { kind: 'heavy', vantage: true, rects: [{ x: -w / 2, y: -h / 2, w: w, h: h }] };
		}
		if (type === 'barricade') {
			return { kind: 'light', rects: [{ x: -1.15, y: -0.2, w: 2.3, h: 0.4 }] };
		}
		if (type === 'crates') {
			return { kind: 'light', rects: [{ x: -1.5, y: -0.75, w: 1.5, h: 1.5 }, { x: 0, y: -0.75, w: 1.5, h: 1.2 }] };
		}
		return { kind: 'light', rects: [{ x: -1.3, y: -0.8, w: 2.6, h: 1.6 }] };
	}

	function zonesFor(style, W, H) {
		var A;
		if (style === 'long') A = [{ x: 0, y: 0 }, { x: W, y: 0 }, { x: W, y: 4.5 }, { x: 0, y: 4.5 }];
		else if (style === 'short') A = [{ x: 0, y: 0 }, { x: 6, y: 0 }, { x: 6, y: H }, { x: 0, y: H }];
		else if (style === 'corners') A = [{ x: 0, y: 0 }, { x: 11, y: 0 }, { x: 11, y: 7 }, { x: 0, y: 7 }];
		else A = [{ x: 0, y: 0 }, { x: 15, y: 0 }, { x: 0, y: 11 }];
		var B = A.map(function (p) { return mirrorPoint(p, W, H); });
		return [A, B];
	}

	function generate(o) {
		var W = 30, H = 22;
		var rnd = rng(o.seed);
		var style = o.zones === 'random' ? pick(['long', 'short', 'corners', 'diagonal'], rnd) : o.zones;
		var count = o.objectives === 'random' ? pick([3, 4, 5, 6], rnd) : parseInt(o.objectives, 10);
		var zones = zonesFor(style, W, H);
		var markers = [];
		var objR = OBJECTIVE_MM * INCH_PER_MM / 2;

		function inZone(p, margin) {
			return zones.some(function (z) {
				if (inPoly(p, z)) return true;
				// near the zone: test points around p
				for (var a = 0; a < 8; a++) {
					var q = { x: p.x + Math.cos(a * Math.PI / 4) * margin, y: p.y + Math.sin(a * Math.PI / 4) * margin };
					if (inPoly(q, z)) return true;
				}
				return false;
			});
		}

		if (count % 2 === 1) markers.push({ x: W / 2, y: H / 2 });
		var tries = 0;
		while (markers.length < count && tries < 4000) {
			tries++;
			var minGap = tries < 2500 ? 6 : 4.5;
			var p = { x: between(rnd, 3, W - 3), y: between(rnd, 3, H - 3) };
			var q = mirrorPoint(p, W, H);
			if (inZone(p, 1.5)) continue;
			if (Math.hypot(p.x - q.x, p.y - q.y) < minGap) continue;
			var ok = markers.every(function (m) { return Math.hypot(m.x - p.x, m.y - p.y) >= minGap && Math.hypot(m.x - q.x, m.y - q.y) >= minGap; });
			if (!ok) continue;
			markers.push(p, q);
		}
		markers = markers.slice(0, count);

		var kit = KITS[o.killzone];
		if (kit) {
			return generateKit(o, kit, rnd, W, H, style, zones, markers, objR);
		}

		// Pairs of pieces, each mirrored through the centre: Vantage towers first, then heavy
		// ruins and walls, then light cover
		var plan = {
			sparse: [[['tower'], 0], [['ruin', 'ruin', 'wall'], 2], [['barricade', 'crates', 'debris'], 2]],
			normal: [[['tower'], 1], [['ruin', 'ruin', 'wall'], 2], [['barricade', 'crates', 'debris'], 3]],
			dense: [[['tower'], 1], [['ruin', 'ruin', 'wall'], 3], [['barricade', 'barricade', 'crates', 'debris'], 4]]
		}[o.density] || [];
		var pieces = [];
		var placedRects = [];

		function centreOf(rects) {
			var x0 = Math.min.apply(null, rects.map(function (r) { return r.x; }));
			var y0 = Math.min.apply(null, rects.map(function (r) { return r.y; }));
			var x1 = Math.max.apply(null, rects.map(function (r) { return r.x + r.w; }));
			var y1 = Math.max.apply(null, rects.map(function (r) { return r.y + r.h; }));
			return { x: (x0 + x1) / 2, y: (y0 + y1) / 2 };
		}

		function placePair(types) {
			for (var attempt = 0; attempt < 800; attempt++) {
				var s = shape(pick(types, rnd), rnd);
				var qt = Math.floor(rnd() * 4);
				var c = { x: between(rnd, 2, W - 2), y: between(rnd, 2, H - 2) };
				var rects = s.rects.map(function (r) {
					r = rotateRect(r, qt);
					return { x: r.x + c.x, y: r.y + c.y, w: r.w, h: r.h };
				});
				var mirrored = rects.map(function (r) { return mirrorRect(r, W, H); });
				var all = rects.concat(mirrored);
				var inside = all.every(function (r) {
					return r.x >= 0.5 && r.y >= 0.5 && r.x + r.w <= W - 0.5 && r.y + r.h <= H - 0.5;
				});
				if (!inside) continue;
				if (rects.some(function (r) { return mirrored.some(function (m) { return overlaps(r, m, 1.2); }); })) continue;
				if (all.some(function (r) { return placedRects.some(function (p2) { return overlaps(r, p2, 1.2); }); })) continue;
				if (all.some(function (r) { return markers.some(function (m) { return distToRect(m, r) < objR + 0.6; }); })) continue;
				// Heavy terrain may reach into a drop zone, but not stand in the middle of one
				if (s.kind === 'heavy' && zones.some(function (z) { return inPoly(centreOf(rects), z) || inPoly(centreOf(mirrored), z); })) continue;
				placedRects = placedRects.concat(all);
				pieces.push({ kind: s.kind, vantage: !!s.vantage, rects: rects });
				pieces.push({ kind: s.kind, vantage: !!s.vantage, rects: mirrored });
				return true;
			}
			return false;
		}

		plan.forEach(function (step) {
			for (var n = 0; n < step[1]; n++) placePair(step[0]);
		});
		return { W: W, H: H, zones: style, zonePolys: zones, markers: markers, pieces: pieces, seed: o.seed };
	}

	/*
	 * A killzone laid out with the terrain set of one of the books' killzones (its features as
	 * pictured on the book maps). Features of the same kind go in pairs mirrored through the centre;
	 * the other features are paired by size; a feature marked as central (the furnace) goes in the
	 * middle. Standard terrain is the whole set; light terrain leaves out its smallest third; dense
	 * terrain adds more of its small features.
	 */
	function generateKit(o, kit, rnd, W, H, style, zones, markers, objR) {
		function area(p) { return p.w * p.h; }
		var list = kitPieces(kit).slice();
		list.sort(function (a, b) { return area(b) - area(a); });
		if (o.density === 'sparse') {
			list = list.slice(0, Math.max(2, Math.ceil(list.length * 0.67)));
		} else if (o.density === 'dense') {
			var small = list.filter(function (p) { return area(p) < 10; });
			for (var e = 0; e < Math.ceil(list.length * 0.3) && small.length; e++) list.push(small[e % small.length]);
		}
		var byKind = {};
		list.forEach(function (p) { (byKind[p.image] = byKind[p.image] || []).push(p); });
		var units = [], singles = [];
		Object.keys(byKind).forEach(function (k) {
			var a = byKind[k];
			while (a.length >= 2) units.push([a.pop(), a.pop()]);
			if (a.length) singles.push(a.pop());
		});
		singles.sort(function (a, b) { return area(b) - area(a); });
		var centre = null;
		for (var c0 = 0; c0 < singles.length && !kit.nocentre; c0++) {
			if (singles[c0].centre) {
				centre = singles.splice(c0, 1)[0];
				break;
			}
		}
		if (!centre && !kit.nocentre && singles.length % 2 === 1) centre = singles.pop();   // the smallest one
		while (singles.length >= 2) units.push([singles.shift(), singles.shift()]);
		units.sort(function (u, v) { return area(v[0]) + area(v[1]) - area(u[0]) - area(u[1]); });

		// Features are placed on a grid of half-inch cells using their footprints (not their
		// bounding boxes), keeping 1" between large features and 0.5" otherwise, and clear of the
		// objective markers.
		var S = (DATA.terrain && DATA.terrain.cell) || 0.5;
		var GC = Math.round(W / S), GR = Math.round(H / S);
		var near = [new Uint8Array(GC * GR), new Uint8Array(GC * GR)];   // within 0.5" and 1" of a feature
		var taken = new Uint8Array(GC * GR);                              // under a feature
		var onMarker = new Uint8Array(GC * GR);
		for (var gy0 = 0; gy0 < GR; gy0++) {
			for (var gx0 = 0; gx0 < GC; gx0++) {
				var cellRect = { x: gx0 * S, y: gy0 * S, w: S, h: S };
				if (markers.some(function (m) { return distToRect(m, cellRect) < objR + 0.3; })) onMarker[gy0 * GC + gx0] = 1;
			}
		}
		var shapes = {};
		function footprint(p, q) {
			var key = p.image + ':' + q;
			if (shapes[key]) return shapes[key];
			var rows = p.cells || [];
			var h0 = rows.length, w0 = h0 ? rows[0].length : 0;
			if (!h0) {   // no footprint: the whole box
				w0 = Math.max(1, Math.round(p.w / S));
				h0 = Math.max(1, Math.round(p.h / S));
				rows = [];
				for (var r0 = 0; r0 < h0; r0++) rows.push(new Array(w0 + 1).join('1'));
			}
			var list = [];
			for (var j = 0; j < h0; j++) {
				for (var i = 0; i < w0; i++) {
					if (rows[j].charAt(i) !== '1') continue;
					// turned q quarter turns clockwise, as the picture is drawn
					if (q === 0) list.push([i, j]);
					else if (q === 1) list.push([h0 - 1 - j, i]);
					else if (q === 2) list.push([w0 - 1 - i, h0 - 1 - j]);
					else list.push([j, w0 - 1 - i]);
				}
			}
			shapes[key] = { w: q % 2 ? h0 : w0, h: q % 2 ? w0 : h0, list: list };
			return shapes[key];
		}
		// the area a feature really covers (a diagonal crane covers far less than its box)
		function cover(p) { return footprint(p, 0).list.length * S * S; }
		function big(p) { return cover(p) > 12; }
		function fits(p, f, gx, gy, mayCoverMarkers) {
			if (gx < 0 || gy < 0 || gx + f.w > GC || gy + f.h > GR) return false;
			// gantries can be joined to other features; everything else keeps its distance
			var grid = p.touch ? taken : near[big(p) ? 1 : 0];
			// large structures may stand under objective markers (on their roofs, as on the books' maps)
			var coverOk = mayCoverMarkers || cover(p) > 40;
			for (var k = 0; k < f.list.length; k++) {
				var idx = (gy + f.list[k][1]) * GC + gx + f.list[k][0];
				if (grid[idx]) return false;
				if (onMarker[idx] && !coverOk) return false;
			}
			return true;
		}
		function inDropZone(p, f, gx, gy) {
			var c = { x: (gx + f.w / 2) * S, y: (gy + f.h / 2) * S };
			return cover(p) > 10 && zones.some(function (z) { return inPoly(c, z); });
		}
		function put(p, q, f, gx, gy) {
			f.list.forEach(function (c) {
				var x = gx + c[0], y = gy + c[1];
				taken[y * GC + x] = 1;
				for (var d = 0; d < 2; d++) {
					var r = d + 1;   // cells: 0.5" and 1"
					for (var yy = Math.max(0, y - r); yy <= Math.min(GR - 1, y + r); yy++) {
						for (var xx = Math.max(0, x - r); xx <= Math.min(GC - 1, x + r); xx++) near[d][yy * GC + xx] = 1;
					}
				}
			});
			pieces.push({ image: p.image, name: p.name, traits: traitsOf(p, kit), w: p.w, h: p.h, cx: (gx + f.w / 2) * S, cy: (gy + f.h / 2) * S, q: q });
		}
		// the cell where a feature goes so that its centre is mirrored from another one's
		function mirrorCell(f, gx, gy, f2) {
			return [Math.round(GC - gx - f.w / 2 - f2.w / 2), Math.round(GR - gy - f.h / 2 - f2.h / 2)];
		}
		var pieces = [], unplaced = [];
		if (centre) {
			var ok = false;
			for (var t = 0; t < 4 && !ok; t++) {
				var qc = (Math.floor(rnd() * 4) + t) % 4;
				var fc = footprint(centre, qc);
				var gxc = Math.round(GC / 2 - fc.w / 2), gyc = Math.round(GR / 2 - fc.h / 2);
				// the central feature may carry objective markers, as the books' furnace does
				if (fits(centre, fc, gxc, gyc, true)) {
					put(centre, qc, fc, gxc, gyc);
					ok = true;
				}
			}
			if (!ok) singles.push(centre);
		}
		var alone = [];
		units.forEach(function (u) {
			for (var attempt = 0; attempt < 3000; attempt++) {
				var q = Math.floor(rnd() * 4);
				var fa = footprint(u[0], q), fb = footprint(u[1], (q + 2) % 4);
				var gx = Math.floor(rnd() * (GC - fa.w + 1)), gy = Math.floor(rnd() * (GR - fa.h + 1));
				var m2 = mirrorCell(fa, gx, gy, fb);
				if (!fits(u[0], fa, gx, gy) || !fits(u[1], fb, m2[0], m2[1])) continue;
				if (inDropZone(u[0], fa, gx, gy) || inDropZone(u[1], fb, m2[0], m2[1])) continue;
				// the two may not touch each other either
				var ax = (gx + fa.w / 2) * S, ay = (gy + fa.h / 2) * S;
				if (Math.abs(W - 2 * ax) < (fa.w + fb.w) * S / 2 + 1 && Math.abs(H - 2 * ay) < (fa.h + fb.h) * S / 2 + 1) continue;
				put(u[0], q, fa, gx, gy);
				put(u[1], (q + 2) % 4, fb, m2[0], m2[1]);
				return;
			}
			// no room for them face to face: each on its own, if it fits
			alone.push(u[0], u[1]);
		});
		// a feature left over without a partner goes wherever it fits
		alone.concat(singles).forEach(function (p) {
			for (var attempt = 0; attempt < 3000; attempt++) {
				var q = Math.floor(rnd() * 4);
				var f = footprint(p, q);
				var gx = Math.floor(rnd() * (GC - f.w + 1)), gy = Math.floor(rnd() * (GR - f.h + 1));
				if (fits(p, f, gx, gy) && !inDropZone(p, f, gx, gy)) {
					put(p, q, f, gx, gy);
					return;
				}
			}
			unplaced.push(p.name);
		});
		return { W: W, H: H, zones: style, zonePolys: zones, markers: markers, pieces: pieces, seed: o.seed, kit: kit, unplaced: unplaced };
	}

	function drawGenerated(g, parent, ox, oy) {
		var root = el('g', { transform: 'translate(' + ox + ' ' + oy + ')', 'class': 'mt-gen' }, parent);
		el('rect', { x: -ox, y: -oy, width: g.W + ox * 2, height: g.H + oy * 2, 'class': 'mt-gen-outside' }, root);
		el('rect', { x: 0, y: 0, width: g.W, height: g.H, 'class': 'mt-gen-board', 'stroke-width': 0.08 }, root);
		var grid = el('g', { 'class': 'mt-gen-grid' }, root);
		for (var i = 1; i < g.W; i++) el('line', { x1: i, y1: 0, x2: i, y2: g.H, 'stroke-width': i % 6 === 0 ? 0.05 : 0.025 }, grid);
		for (var j = 1; j < g.H; j++) el('line', { x1: 0, y1: j, x2: g.W, y2: j, 'stroke-width': j % 6 === 0 ? 0.05 : 0.025 }, grid);
		el('line', { x1: 0, y1: g.H / 2, x2: g.W, y2: g.H / 2, 'class': 'mt-gen-centre', 'stroke-width': 0.06 }, root);
		el('line', { x1: g.W / 2, y1: 0, x2: g.W / 2, y2: g.H, 'class': 'mt-gen-centre', 'stroke-width': 0.06 }, root);
		g.zonePolys.forEach(function (z, k) {
			el('polygon', {
				points: z.map(function (p) { return p.x + ',' + p.y; }).join(' '),
				'class': k === 0 ? 'mt-gen-zone-a' : 'mt-gen-zone-b',
				'stroke-width': 0.06
			}, root);
			var cx = z.reduce(function (s, p) { return s + p.x; }, 0) / z.length;
			var cy = z.reduce(function (s, p) { return s + p.y; }, 0) / z.length;
			var t = el('text', { x: cx, y: cy, 'font-size': 0.7, 'text-anchor': 'middle', 'dominant-baseline': 'central', 'class': 'mt-gen-label' }, root);
			t.textContent = (k === 0 ? 'Player A' : 'Player B') + (edition === 'kt18' ? ' deployment zone' : ' drop zone');
		});
		g.pieces.forEach(function (p) {
			if (p.image) {
				// a terrain feature as pictured on the book maps, turned a quarter turn at a time
				var im = el('image', {
					x: p.cx - p.w / 2, y: p.cy - p.h / 2, width: p.w, height: p.h, preserveAspectRatio: 'none',
					transform: 'rotate(' + p.q * 90 + ' ' + p.cx + ' ' + p.cy + ')', 'class': 'mt-gen-feature'
				}, root);
				im.setAttributeNS(XLINK, 'xlink:href', 'maps/' + p.image);
				im.setAttribute('href', 'maps/' + p.image);
				el('title', {}, im).textContent = p.name + (p.traits ? ': ' + p.traits : '');
				return;
			}
			p.rects.forEach(function (r) {
				el('rect', {
					x: r.x, y: r.y, width: r.w, height: r.h, rx: p.kind === 'light' ? 0.15 : 0.05,
					'class': p.vantage ? 'mt-gen-vantage' : (p.kind === 'heavy' ? 'mt-gen-heavy' : 'mt-gen-light'),
					'stroke-width': 0.06
				}, root);
			});
			if (p.vantage) {
				var r0 = p.rects[0];
				var tv = el('text', { x: r0.x + r0.w / 2, y: r0.y + r0.h / 2, 'font-size': 0.8, 'text-anchor': 'middle', 'dominant-baseline': 'central', 'class': 'mt-gen-vtext' }, root);
				tv.textContent = 'V';
			}
		});
		var objR = OBJECTIVE_MM * INCH_PER_MM / 2;
		g.markers.forEach(function (m, n) {
			el('circle', { cx: m.x, cy: m.y, r: objR, 'class': 'mt-gen-obj', 'stroke-width': 0.08 }, root);
			var t = el('text', { x: m.x, y: m.y, 'font-size': 0.75, 'text-anchor': 'middle', 'dominant-baseline': 'central', 'class': 'mt-gen-objtext' }, root);
			t.textContent = String(n + 1);
		});
	}

	// ------------------------------------------------------------------
	// Roster tokens
	// ------------------------------------------------------------------
	function initials(name) {
		var words = String(name || '').split(/[\s-]+/).filter(Boolean);
		if (!words.length) return '?';
		if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
		return (words[0].charAt(0) + words[1].charAt(0)).toUpperCase();
	}

	function openRosterDialog() {
		if (!cur) return;
		var sel = $('mtRosterSelect');
		var rosters = global.KTLocal ? global.KTLocal.listRosters() : [];
		if (!rosters.length) {
			toast('You have no rosters yet');
			return;
		}
		sel.innerHTML = rosters.map(function (r) {
			return '<option value="' + esc(r.rosterid) + '">' + esc(r.rostername) + ' (' + esc(r.killteamname) + ')</option>';
		}).join('');
		if (global.jQuery) global.jQuery('#mtRosterModal').modal('show');
	}

	function addRoster() {
		var r = global.KTLocal.getRoster($('mtRosterSelect').value);
		if (!r) return;
		var side = $('mtRosterSide').value;
		var onlyDeployed = $('mtRosterDeployed').checked;
		var ops = (r.operatives || []).filter(function (op) { return !onlyDeployed || !parseInt(op.hidden, 10); });
		if (!ops.length) {
			toast('No operatives to add');
			return;
		}
		var y = side === 'enemy' ? 1.2 : cur.inches.h - 1.2;
		var x = 1.2;
		ops.forEach(function (op) {
			var mm = parseInt(op.basesize, 10) || 32;
			var rad = mm * INCH_PER_MM / 2;
			if (x + rad > cur.inches.w - 0.5) {
				x = 1.2;
				y += side === 'enemy' ? 2.2 : -2.2;
			}
			x += rad;
			st.tokens.push({ id: uid(), x: x, y: y, mm: mm, side: side, label: initials(op.opname), name: op.opname + ' (' + (op.optype || '') + ')' });
			x += rad + 0.4;
		});
		saveState();
		drawTokens();
		showInfo();
		if (global.jQuery) global.jQuery('#mtRosterModal').modal('hide');
		toast(ops.length + ' operatives added');
	}

	// ------------------------------------------------------------------
	// Start
	// ------------------------------------------------------------------
	var closing = false; // the map list was closed since the finger came down last
	function closeSideOnSmall() {
		if (global.innerWidth < 992) {
			if ($('mtWrap').classList.contains('side-open')) closing = true;
			$('mtWrap').classList.remove('side-open');
			$('mtSideToggle').setAttribute('aria-expanded', 'false');
		}
	}

	function setTool(t) {
		tool = t;
		Array.prototype.forEach.call(document.querySelectorAll('.mt-tool'), function (b) {
			b.classList.toggle('active', b.getAttribute('data-tool') === t);
		});
		stage.setAttribute('data-tool', t);
		if (t !== 'measure' && measure) {
			measure = null;
			drawMeasure();
			showInfo();
		}
	}

	function init() {
		// The board fills the window below the nav, whose height depends on the screen and the font
		function fitWrap() {
			var nav = document.querySelector('nav.navbar');
			$('mtWrap').style.height = (global.innerHeight - (nav ? nav.offsetHeight : 64)) + 'px';
		}
		fitWrap();
		global.addEventListener('resize', fitWrap);
		global.addEventListener('load', fitWrap);

		svg = $('mtSvg');
		stage = $('mtStage');
		readout = $('mtReadout');
		main = document.querySelector('.mt-main');

		$('mtGenKillzone').addEventListener('change', legend);

		$('mtKillzone').addEventListener('change', renderList);
		$('mtPack').addEventListener('change', renderList);
		$('mtSearch').addEventListener('input', renderList);
		$('mtList').addEventListener('click', function (e) {
			var a = e.target.closest ? e.target.closest('.mt-item') : null;
			if (!a) return;
			e.preventDefault();
			openBookMap(a.getAttribute('data-id'));
			closeSideOnSmall();
		});

		Array.prototype.forEach.call(document.querySelectorAll('.mt-tab'), function (b) {
			b.addEventListener('click', function () {
				Array.prototype.forEach.call(document.querySelectorAll('.mt-tab'), function (x) { x.classList.toggle('active', x === b); });
				$('mtPanelLibrary').classList.toggle('hidden', b.getAttribute('data-tab') !== 'library');
				$('mtPanelRandom').classList.toggle('hidden', b.getAttribute('data-tab') !== 'random');
				$('mtPanelTemplates').classList.toggle('hidden', b.getAttribute('data-tab') !== 'templates');
				showTemplates(b.getAttribute('data-tab') === 'templates');
			});
		});
		Array.prototype.forEach.call(document.querySelectorAll('.mt-tool'), function (b) {
			b.addEventListener('click', function () { setTool(b.getAttribute('data-tool')); });
		});

		$('mtRandomMap').addEventListener('click', randomMap);
		$('mtRandomCritOps').addEventListener('click', randomCritOps);
		$('mtGenerate').addEventListener('click', function () {
			openGenerated(genOptions(true));
			closeSideOnSmall();
		});
		$('mtGenerateSeed').addEventListener('click', function () {
			openGenerated(genOptions(false));
			closeSideOnSmall();
		});

		$('mtSideToggle').addEventListener('click', function (e) {
			var open = $('mtWrap').classList.toggle('side-open');
			this.setAttribute('aria-expanded', open ? 'true' : 'false');
			// opened from the keyboard: go into the list, which comes before the toolbar
			if (open && e.detail === 0) document.querySelector('#mtSide .mt-tab.active').focus();
		});
		// On small screens a tap outside the panel only closes it (no token, ring or measure on the board)
		document.addEventListener('pointerdown', function (e) {
			closing = false;
			if (global.innerWidth < 992 && $('mtWrap').classList.contains('side-open') && !e.target.closest('#mtSide, #mtSideToggle')) {
				closeSideOnSmall();
				if (e.target.closest('#mtStage')) e.stopPropagation();
			}
		}, true);
		// A trembling second tap would fall on the board under the list, and a double tap takes a token away: the guard of
		// js/offline-boot.js. From the click on, so that the tap that closed the list still works what it was on
		document.addEventListener('click', function (e) {
			if (closing && e.detail) KTLocal.closedByTap(e);
			closing = false;
		});
		// Focus that leaves the open list, or its button, for anything outside the list (Tab) closes the list,
		// so that it covers no focused button
		document.addEventListener('focusout', function (e) {
			if (e.relatedTarget && e.target.closest('#mtSide, #mtSideToggle') && !$('mtSide').contains(e.relatedTarget)) closeSideOnSmall();
		});
		$('mtZoomIn').addEventListener('click', function () { if (cur) zoomAt(vb.x + vb.w / 2, vb.y + vb.h / 2, 0.8); });
		$('mtZoomOut').addEventListener('click', function () { if (cur) zoomAt(vb.x + vb.w / 2, vb.y + vb.h / 2, 1.25); });
		$('mtFit').addEventListener('click', fit);
		$('mtGrid').classList.toggle('active', showGrid);
		$('mtGrid').addEventListener('click', function () {
			showGrid = !showGrid;
			store('grid', showGrid);
			$('mtGrid').classList.toggle('active', showGrid);
			if (cur) drawGrid();
		});
		$('mtCalibrate').addEventListener('click', function () {
			if (!cur) return;
			if (cur.kind !== 'image') {
				toast('Generated killzones are always exact');
				return;
			}
			calib = calib ? null : { board: JSON.parse(JSON.stringify(cur.board)) };
			$('mtCalibrate').classList.toggle('active', !!calib);
			drawCalib();
			showInfo();
		});
		$('mtClear').addEventListener('click', function () {
			if (!cur || (!st.tokens.length && !st.rings.length)) return;
			if (!global.confirm('Remove all tokens and rings from this map?')) return;
			st = { tokens: [], rings: [] };
			selected = null;
			saveState();
			drawRings();
			drawTokens();
			showInfo();
		});
		$('mtAddRoster').addEventListener('click', openRosterDialog);
		$('mtRosterAdd').addEventListener('click', addRoster);

		svg.addEventListener('pointerdown', onDown);
		svg.addEventListener('pointermove', onMove);
		svg.addEventListener('pointerup', onUp);
		svg.addEventListener('pointercancel', onUp);
		svg.addEventListener('wheel', onWheel, { passive: false });
		svg.addEventListener('dblclick', onDblClick);
		document.addEventListener('keydown', onKey);
		readout.addEventListener('click', onReadoutClick);
		readout.addEventListener('input', onReadoutInput);

		fromHash();
		global.addEventListener('hashchange', fromHash);
	}

	function openSide() {
		$('mtWrap').classList.add('side-open');
		$('mtSideToggle').setAttribute('aria-expanded', 'true');
	}

	function openTab(name) {
		document.querySelector('.mt-tab[data-tab="' + name + '"]').click();
		openSide();
	}

	/* The address: #kt18, #kt21 or #kt24 for the edition, and after it, or on its own, random, library,
	   templates or search=words, which open that part of the panel. A search on its own is in all editions. */
	function fromHash() {
		var hash = global.location.hash.slice(1);
		var ed = hash.split('/')[0];
		if (EDITIONS.indexOf(ed) >= 0) {
			hash = hash.slice(ed.length + 1);
		} else {
			ed = hash.indexOf('search=') === 0 ? '' : 'kt21';
		}
		setEdition(ed);
		if (hash === 'random' || hash === 'library' || hash === 'templates') {
			openTab(hash);
		} else if (hash.indexOf('search=') === 0) {
			try {
				$('mtSearch').value = decodeURIComponent(hash.slice(7));
			} catch (e) { /* malformed address */ }
			renderList();
			openTab('library');
		}
	}

	function setEdition(ed) {
		edition = ed;
		$('mtSearch').value = '';
		Array.prototype.forEach.call(document.querySelectorAll('[data-edition]'), function (a) {
			if (a.getAttribute('data-edition') === ed) a.setAttribute('aria-current', 'true');
			else a.removeAttribute('aria-current');
		});
		// The name at the top left: the landing page of the edition on show
		document.querySelector('.navbar-brand').setAttribute('href', ed === 'kt18' || ed === 'kt24' ? 'app/index.html#' + ed : 'index.html');
		// the menu's other pages, in the edition on show (KT18 and KT24 have theirs in app/)
		Array.prototype.forEach.call(document.querySelectorAll('#navbarNav [data-page]'), function (a) {
			if (!a.getAttribute('data-kt21')) a.setAttribute('data-kt21', a.getAttribute('href'));
			var page = a.getAttribute('data-page');
			var other = ed === 'kt18' || ed === 'kt24';
			a.setAttribute('href', !other ? a.getAttribute('data-kt21') : page === 'maps' ? 'maps.html#' + ed : 'app/index.html#' + ed + '/' + page);
			a.parentNode.classList.toggle('hidden', other && page === 'names');
		});
		document.title = 'Maps | KT Primer \u00b7 Kill Team 20' + (ed || 'kt21').slice(2);
		$('mtCritOps').classList.toggle('hidden', ed === 'kt18' || ed === 'kt24');
		$('mtZonesLabel').textContent = ed === 'kt18' ? 'Deployment zones' : 'Drop zones';
		fillFilters();
		renderList();
		result('');
		var sel = $('mtGenKillzone');
		sel.innerHTML = '<option value="">Any terrain (shapes)</option>' + kits(true).map(function (k) {
			return '<option value="' + esc(k.id) + '">' + esc(k.name) + '</option>';
		}).join('');
		legend();
		if (global.KTTemplates) global.KTTemplates.setKits(kits(false), KITS, traitsOf);
		openLast();
	}

	/* The map this edition was left on, or its first one */
	function openLast() {
		var last = load(lastKey(), null);
		if (last && last.id && byId[last.id] && inEdition(byId[last.id])) {
			openBookMap(last.id);
			return;
		}
		if (last && last.gen) {
			$('mtGenSeed').value = last.gen.seed;
			$('mtGenDensity').value = last.gen.density;
			$('mtGenZones').value = last.gen.zones;
			$('mtGenObjectives').value = last.gen.objectives;
			var kit = KITS[last.gen.killzone];
			if (kit && kits(true).indexOf(kit) >= 0) {
				$('mtGenKillzone').value = last.gen.killzone;
				legend();
			} else {
				last.gen.killzone = '';
			}
			openGenerated(last.gen);
			return;
		}
		var first = DATA.maps.filter(inEdition)[0];
		if (first) openBookMap(first.id);
		else openGenerated(genOptions(true));
	}

	/* The template sheets take the place of the board while their tab is open */
	function showTemplates(on) {
		$('mtWrap').classList.toggle('templates', on);
		if (on && global.KTTemplates) global.KTTemplates.draw();
		if (!on && !$('mtPanelTemplates').classList.contains('hidden')) {
			document.querySelector('.mt-tab[data-tab="library"]').click();
		}
	}

	if (document.readyState === 'loading') {
		document.addEventListener('DOMContentLoaded', init);
	} else {
		init();
	}

	global.KTMapTool = { generate: generate };
})(window);
