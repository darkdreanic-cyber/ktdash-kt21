/*
 * KTDash Offline: terrain template sheets of the map tool (maps.html, Templates tab).
 *
 * Lays the true-size footprints of a terrain set (data/maps.js, "outline" in inches) out on
 * Letter or A4 sheets. A piece larger than a sheet is split over several, to be joined.
 */
(function (global) {
	'use strict';

	// the part of each paper that every printer reaches, in inches, and the paper itself
	var PAPERS = {
		letter: { w: 7.7, h: 10.1, page: '8.5in 11in', margin: '0.4in' },
		a4: { w: 7.47, h: 10.75, page: '210mm 297mm', margin: '10mm' }
	};
	var HEAD = 0.55, LABEL = 0.24, GAP = 0.14;
	var list = [], byId = {}, traitsOf = function (p) { return p.traits; };
	var counts = {};
	var clip = 0;

	function $(id) { return document.getElementById(id); }

	function esc(s) {
		return String(s === undefined || s === null ? '' : s).replace(/[&<>"']/g, function (c) {
			return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
		});
	}

	function n2(v) { return String(Math.round(v * 100) / 100); }

	function kit() { return byId[$('mtTplKit').value]; }

	function pieces(k) {
		return (k.base ? byId[k.base].pieces : []).concat(k.pieces);
	}

	function key(k, p) { return k.id + '/' + p.id; }

	function countOf(k, p) {
		var v = counts[key(k, p)];
		return v === undefined ? p.count : v;
	}

	/*
	 * Sheets for a list of { piece, copies }: each piece upright or on its side, whichever takes fewer
	 * sheets, then in rows, the tallest first. Returns [[{ piece, turned, part, parts, sx, sy, w, h, x, y }]].
	 */
	function layout(items, paper) {
		var W = paper.w, H = paper.h - HEAD;
		var tiles = [];
		items.forEach(function (it) {
			var p = it.piece;
			function grid(w, h) { return { nx: Math.max(1, Math.ceil(w / W - 1e-6)), ny: Math.max(1, Math.ceil(h / (H - LABEL) - 1e-6)) }; }
			var a = grid(p.w, p.h), b = grid(p.h, p.w);
			var turned = b.nx * b.ny < a.nx * a.ny || (b.nx * b.ny === a.nx * a.ny && p.h > p.w);
			var g = turned ? b : a, w = turned ? p.h : p.w, h = turned ? p.w : p.h;
			for (var c = 0; c < it.copies; c++) {
				for (var j = 0; j < g.ny; j++) {
					for (var i = 0; i < g.nx; i++) {
						tiles.push({
							piece: p, turned: turned, part: j * g.nx + i + 1, parts: g.nx * g.ny,
							sx: w / g.nx * i, sy: h / g.ny * j, w: w / g.nx, h: h / g.ny,
							cut: { l: i > 0, r: i < g.nx - 1, t: j > 0, b: j < g.ny - 1 }
						});
					}
				}
			}
		});
		tiles.sort(function (s, t) { return t.h - s.h; });
		var sheets = [];
		tiles.forEach(function (t) {
			var room = t.h + LABEL;
			var width = Math.max(t.w, Math.min(W, 1.3));   // room for the name of a small piece
			for (var s = 0; s < sheets.length; s++) {
				var sh = sheets[s];
				for (var r = 0; r < sh.rows.length; r++) {
					var row = sh.rows[r];
					if (row.h >= room - 1e-6 && row.x + width <= W + 1e-6) {
						t.x = row.x;
						t.y = row.y;
						row.x += width + GAP;
						sh.tiles.push(t);
						return;
					}
				}
				if (sh.y + room <= H + 1e-6) {
					t.x = 0;
					t.y = sh.y;
					sh.rows.push({ x: width + GAP, y: sh.y, h: room });
					sh.y += room + GAP;
					sh.tiles.push(t);
					return;
				}
			}
			t.x = 0;
			t.y = 0;
			sheets.push({ y: room + GAP, rows: [{ x: width + GAP, y: 0, h: room }], tiles: [t] });
		});
		return sheets.map(function (s) { return s.tiles; });
	}

	function ruler(x, y) {
		var s = '<path d="M' + x + ' ' + y + 'h3v-.16m-1 .16v-.16m-1 .16v-.16m-1 .16v-.16" fill="none" stroke="#000" stroke-width=".015"/>';
		return s + '<text x="' + (x + 3.1) + '" y="' + (y + 0.02) + '" font-size=".13">must measure 3"</text>';
	}

	function sheetSvg(tiles, k, paper, n, all, picture) {
		var out = '<svg class="mt-sheet" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + paper.w + ' ' + paper.h + '" style="--w:' + paper.w + 'in;--h:' + paper.h + 'in" ' +
			'font-family="Arial, sans-serif" fill="#000" role="img" aria-label="Sheet ' + n + ' of ' + all + '">';
		out += '<text x="0" y=".17" font-size=".18" font-weight="bold">' + esc(k.name) + '</text>' +
			'<text x="' + paper.w + '" y=".17" font-size=".13" text-anchor="end">Sheet ' + n + ' of ' + all + '</text>' +
			'<text x="' + paper.w + '" y=".38" font-size=".1" text-anchor="end">' + esc(k.credit || k.book) + '</text>' + ruler(0, 0.42);
		tiles.forEach(function (t) {
			var p = t.piece, id = 'mtc' + (++clip);
			var y = t.y + HEAD;
			var pts = (p.outline || [[0, 0], [p.w, 0], [p.w, p.h], [0, p.h]]).map(function (q) { return q[0] + ',' + q[1]; }).join(' ');
			// on its side: a quarter turn clockwise
			var place = 'translate(' + n2(t.x - t.sx) + ' ' + n2(y - t.sy) + ')' + (t.turned ? ' translate(' + p.h + ' 0) rotate(90)' : '');
			out += '<clipPath id="' + id + '"><rect x="' + n2(t.x - 0.02) + '" y="' + n2(y - 0.02) + '" width="' + n2(t.w + 0.04) + '" height="' + n2(t.h + 0.04) + '"/></clipPath>' +
				'<g clip-path="url(#' + id + ')"><g transform="' + place + '">' +
				(picture ? '<image href="maps/' + esc(p.image) + '" width="' + p.w + '" height="' + p.h + '" preserveAspectRatio="none"/>' : '') +
				'<polygon points="' + pts + '" fill="' + (picture ? 'none' : '#f1f1ef') + '" stroke="#000" stroke-width=".02" stroke-linejoin="round"/></g></g>';
			[['l', 0, 0, 0, t.h], ['r', t.w, 0, t.w, t.h], ['t', 0, 0, t.w, 0], ['b', 0, t.h, t.w, t.h]].forEach(function (c) {
				if (t.cut[c[0]]) {
					out += '<line x1="' + n2(t.x + c[1]) + '" y1="' + n2(y + c[2]) + '" x2="' + n2(t.x + c[3]) + '" y2="' + n2(y + c[4]) + '" stroke="#c0392b" stroke-width=".015" stroke-dasharray=".08 .06"/>';
				}
			});
			out += '<text x="' + n2(t.x) + '" y="' + n2(y + t.h + 0.13) + '" font-size=".11">' + esc(p.name) + (t.parts > 1 ? ', part ' + t.part + ' of ' + t.parts : '') + '</text>' +
				'<text x="' + n2(t.x) + '" y="' + n2(y + t.h + 0.22) + '" font-size=".075" fill="#555">' + n2(p.w) + '" × ' + n2(p.h) + '"</text>';
		});
		return out + '</svg>';
	}

	function draw() {
		var k = kit();
		if (!k) return;
		var paper = PAPERS[$('mtTplPaper').value];
		var items = pieces(k).map(function (p) { return { piece: p, copies: countOf(k, p) }; });
		var sheets = layout(items, paper);
		$('mtSheets').innerHTML = sheets.map(function (t, i) {
			return sheetSvg(t, k, paper, i + 1, sheets.length, $('mtTplFill').value === 'picture');
		}).join('') || '<div class="mt-none">Nothing to print: every piece is set to 0.</div>';
		$('mtTplPrint').innerHTML = '<i class="fas fa-print fa-fw"></i> Print ' + sheets.length + (sheets.length === 1 ? ' sheet' : ' sheets');
		$('mtTplPrint').disabled = !sheets.length;
		$('mtTplPage').textContent = '@page { size: ' + paper.page + '; margin: ' + paper.margin + '; }';
	}

	function fill() {
		var k = kit();
		if (!k) return;
		$('mtTplList').innerHTML = pieces(k).map(function (p) {
			var t = traitsOf(p, k);
			return '<label class="mt-tpl"><img src="maps/' + esc(p.image) + '" alt="" loading="lazy"><span><strong>' + esc(p.name) + '</strong><br><small>' + n2(p.w) + '" × ' + n2(p.h) + '"' +
				(t ? ' · ' + esc(t) : '') + '</small></span><input type="number" class="form-control form-control-sm" min="0" max="20" inputmode="numeric" value="' + countOf(k, p) +
				'" data-key="' + esc(key(k, p)) + '" aria-label="Copies of ' + esc(p.name) + '"></label>';
		}).join('');
		$('mtTplNote').textContent = [k.note, k.credit].filter(Boolean).join(' ');
	}

	function setKits(kits, all, traits) {
		var before = $('mtTplKit').value;
		list = kits;
		byId = all;
		traitsOf = traits;
		$('mtTplKit').innerHTML = list.map(function (k) { return '<option value="' + esc(k.id) + '">' + esc(k.name) + '</option>'; }).join('');
		if (list.some(function (k) { return k.id === before; })) $('mtTplKit').value = before;
		fill();
	}

	function init() {
		var style = document.createElement('style');
		style.id = 'mtTplPage';
		document.head.appendChild(style);
		// A4 everywhere but where Letter is used
		$('mtTplPaper').value = /-(US|CA|MX|PH)\b/i.test(global.navigator.language || '') ? 'letter' : 'a4';
		$('mtTplKit').addEventListener('change', function () { fill(); draw(); });
		$('mtTplPaper').addEventListener('change', draw);
		$('mtTplFill').addEventListener('change', draw);
		$('mtTplList').addEventListener('input', function (e) {
			counts[e.target.getAttribute('data-key')] = Math.max(0, Math.min(20, parseInt(e.target.value, 10) || 0));
			draw();
		});
		$('mtTplPrint').addEventListener('click', function () {
			$('mtWrap').classList.remove('side-open');
			global.print();
		});
	}

	if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
	else init();

	global.KTTemplates = { setKits: setKits, draw: draw, layout: layout, PAPERS: PAPERS };
})(window);
