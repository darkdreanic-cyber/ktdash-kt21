/*
 * KTDash Offline: starts the AngularJS app once the page, jQuery and saved portraits are ready.
 * The original pages started Angular with ng-app; here it is started by hand so that the
 * local API (js/local-api.js) is in place before the app asks for any data.
 */
(function () {
	'use strict';

	KTLocal.installAngular(angular.module('kt'));

	// Print pages: open the print dialog once the cards and their pictures are on screen
	function autoPrint() {
		var started = Date.now();
		function check() {
			var waiting = Array.prototype.some.call(document.images, function (img) {
				return img.getAttribute('src') && !img.complete;
			});
			if (waiting && Date.now() - started < 6000) {
				setTimeout(check, 200);
				return;
			}
			setTimeout(function () { window.print(); }, 300);
		}
		setTimeout(check, 500);
	}

	// A link to a part of a page (settings.html#backup): the browser starts its (smooth) scroll
	// before Angular has drawn the page, and drawing it moves that part, so scroll there again
	// once the page is drawn. The Rules page (js/rules.js) handles its own links.
	function scrollToHash() {
		var el = null;
		try {
			el = location.hash.length > 1 ? document.getElementById(decodeURIComponent(location.hash.slice(1))) : null;
		} catch (e) { /* malformed address */ }
		if (el && !document.getElementById('rulesContent')) {
			setTimeout(function () { el.scrollIntoView({ block: 'start' }); }, 0);
		}
	}

	// Safari on an iPhone or iPad can delete saved rosters; the Home Screen app is safe (kt-app/src/ui/components/Keep.tsx has the same)
	function homeScreenHint() {
		var hint = document.getElementById('homeScreenHint');
		var ios = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
		if (!hint || !ios || navigator.standalone) return;
		try {
			if (localStorage.getItem('ktdash.home-screen-hint')) return;
		} catch (e) { /* private mode */ }
		hint.hidden = false;
		document.getElementById('homeScreenHintHide').addEventListener('click', function (e) {
			e.preventDefault();
			hint.hidden = true;
			try {
				localStorage.setItem('ktdash.home-screen-hint', '1');
			} catch (err) { /* private mode */ }
		});
	}

	// Whether this page can have the service worker keep pictures
	function canKeep() {
		return 'serviceWorker' in navigator && /^https?:$/.test(location.protocol);
	}

	// Full addresses: the worker would read a relative one from its own place
	function fullAddress(file) {
		return new URL(file, location.href).href;
	}

	// Saves pictures on the device ahead of time, for a place without a connection: those of the Factions pages, and those
	// of the kill teams this page has shown. The service worker (sw.js) downloads only what it does not have yet.
	function keepPictures() {
		if (!canKeep()) return;
		function send(files) {
			navigator.serviceWorker.ready.then(function (reg) {
				if (!files.length || !navigator.onLine) return;
				var channel = new MessageChannel();
				channel.port1.onmessage = function (e) { if (e.data.finished && recount) recount(); };
				reg.active.postMessage({ type: 'keep-pictures', urls: files.map(fullAddress) }, [channel.port2]);
			}).catch(function (e) {
				console.warn('KTDash Offline: pictures not saved ahead', e);
			});
		}
		// Maps, About and Names (name.html) belong to every edition, and a print page is only printed
		if (!/\/(maps|about|name|printcards|printroster)(\.html)?$/.test(location.pathname)) send(KTLocal.picturesOf());

		var sent = 0;
		var timer = null;
		function teamsSoon() {
			clearTimeout(timer);
			timer = setTimeout(function () {
				var teams = KTLocal.teamsSeen.slice(sent);
				sent += teams.length;
				send([].concat.apply([], teams.map(function (t) { return KTLocal.picturesOf.apply(null, t.split('/')); })));
			}, 2000);
		}
		KTLocal.onTeam = teamsSoon;
		if (KTLocal.teamsSeen.length) teamsSoon();
	}

	// "Pictures for Offline" on the Settings page: saves every Kill Team 2021 picture, says how many are there, and removes them.
	// kt-app/src/ui/offline.ts and kt-app/src/core/pictures.ts are the same for the app.
	var PICTURES_CACHE = 'ktdash-media-v1'; // MEDIA in sw.js
	var QUIET = 30000; // no word from the worker for so long: it was stopped
	var BACK = 5000; // the same, once the page is on screen again
	var recount = null;

	function picturesForOffline() {
		var box = document.getElementById('picturesBox');
		if (!box || !canKeep()) return;
		try {
			if (!window.caches) return;
		} catch (e) { return; /* storage is blocked */ }

		var urls = KTLocal.picturesOf('all').map(fullAddress);
		var worker = null; // its registration: a release can put another worker in charge
		var unable = false;
		var kept = null;
		var phase = 'idle'; // saving, stopped, failed, full, noRoom, removing
		var need = 0;
		var port = null;
		var timer = null;

		function status() {
			if (unable) return "Pictures can't be saved in this browser.";
			if (kept === null) return '\u2026';
			var count = kept + ' of ' + urls.length + ' saved';
			if (phase === 'saving') return count;
			if (kept >= urls.length) return 'All saved';
			if (!navigator.onLine) return count + '. Needs a connection.';
			if (phase === 'stopped') return 'Stopped at ' + kept + ' of ' + urls.length + '.';
			if (phase === 'failed') return (urls.length - kept) + ' could not be saved. Try again with a better connection.';
			if (phase === 'full') return 'Not enough room on this device.';
			if (phase === 'noRoom') return 'Not enough room on this device: about ' + need + ' MB needed.';
			return count;
		}
		function draw() {
			// Looked up each time: AngularJS may have drawn the page again
			var now = document.getElementById('picturesBox');
			function part(name) { return now.querySelector('[data-pictures="' + name + '"]'); }
			var busy = !worker || kept === null || phase === 'saving' || phase === 'removing' || !navigator.onLine;
			part('status').textContent = status();
			part('save').textContent = /stopped|failed|full|noRoom/.test(phase) ? 'Try Again' : 'Save All';
			part('save').disabled = busy || kept >= urls.length;
			part('remove').disabled = busy;
			part('save').hidden = part('remove').hidden = unable;
		}

		// How many are kept: the names in the cache, read once, against the list
		var counts = 0;
		var counted = 0;
		function count() {
			var mine = ++counts;
			return caches.has(PICTURES_CACHE).then(function (there) {
				return there ? caches.open(PICTURES_CACHE).then(function (c) { return c.keys(); }) : [];
			}).then(function (reqs) {
				if (mine < counted) return;
				counted = mine;
				unable = false;
				var there = new Set(reqs.map(function (r) { return r.url; }));
				kept = urls.filter(function (u) { return there.has(u); }).length;
				draw();
			});
		}
		function failedToCount() {
			unable = true;
			draw();
		}
		var soon = null;
		function countSoon() {
			if (!soon) soon = setTimeout(function () { soon = null; count().catch(failedToCount); }, 300);
		}

		// What the browser allows, as sw.js reads it: nothing is stored above 90%
		function hasRoom(bytes) {
			if (!navigator.storage || !navigator.storage.estimate) return Promise.resolve(true);
			return navigator.storage.estimate().then(function (s) { return !(s.usage + bytes > s.quota * 0.9); }).catch(function () { return true; });
		}

		function go(to) {
			phase = to;
			draw();
		}
		function listen(ms) {
			clearTimeout(timer);
			timer = setTimeout(function () {
				var mine = port;
				count().catch(failedToCount).then(function () {
					if (port === mine && phase === 'saving') go(kept >= urls.length ? 'idle' : 'stopped');
				});
			}, ms);
		}
		function end() {
			clearTimeout(timer);
			if (port) port.close();
			port = null;
			count().catch(failedToCount).then(function () {
				if (kept >= urls.length) return go('idle');
				return hasRoom(0).then(function (room) { go(room ? 'failed' : 'full'); });
			});
		}
		function save() {
			go('saving');
			if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(function () { /* not granted */ });
			need = Math.max(5, Math.round((urls.length - kept) * 50000 / 5e6) * 5);
			hasRoom(need * 1.2e6).then(function (room) {
				if (!room) return go('noRoom');
				if (port) port.close();
				var channel = new MessageChannel();
				var mine = port = channel.port1;
				mine.onmessage = function (e) {
					if (port !== mine) return;
					if (e.data.finished) return end();
					if (phase === 'stopped') go('saving'); // it was only slow
					listen(QUIET);
					countSoon();
				};
				worker.active.postMessage({ type: 'keep-pictures', urls: urls }, [channel.port2]);
				listen(QUIET);
			}).catch(end);
		}

		function remove() {
			if (!window.confirm('Remove every picture saved for offline, of all editions and Painting? Maps you have opened, rosters, games and schemes stay.')) return;
			var ours = [fullAddress('img/portraits/'), fullAddress('img/painting/')];
			if (port) port.close(); // of a save that had stopped
			port = null;
			go('removing');
			caches.open(PICTURES_CACHE).then(function (c) {
				return c.keys().then(function (reqs) {
					return Promise.all(reqs.filter(function (r) {
						return ours.some(function (o) { return r.url.indexOf(o) === 0; });
					}).map(function (r) { return c.delete(r); }));
				});
			}).catch(function (e) {
				console.warn('KTDash Offline: pictures not removed', e);
			}).then(count).catch(failedToCount).then(function () { go('idle'); });
		}

		document.addEventListener('click', function (e) {
			var button = e.target.closest && e.target.closest('[data-pictures]');
			var what = button && button.getAttribute('data-pictures');
			if (what === 'save') save();
			else if (what === 'remove') remove();
		});
		document.addEventListener('visibilitychange', function () {
			if (document.visibilityState !== 'visible' || !worker) return;
			if (phase === 'saving' && port) listen(BACK);
			countSoon();
		});
		window.addEventListener('online', draw);
		window.addEventListener('offline', draw);

		box.hidden = false;
		draw();
		var late = setTimeout(failedToCount, 5000);
		navigator.serviceWorker.ready.then(function (reg) {
			clearTimeout(late);
			unable = false; // also when it answers after all: a first visit on a slow connection
			worker = reg;
			recount = countSoon;
			return count();
		}).catch(failedToCount);
	}

	var booted = false;
	function boot() {
		if (booted) return;
		booted = true;
		KTLocal.installJQuery(window.jQuery);
		angular.bootstrap(document.body, ['kt']);
		// Spec Ops tools (js/specops.js) work on the page's ktCtrl scope
		var scope = angular.element(document.body).scope();
		if (window.KTSpecOps && scope && typeof scope.commitRosterOp === 'function') {
			window.KTSpecOps.attach(scope);
		}
		if (window.KTFill && scope) window.KTFill.attach(scope);
		if (document.body.getAttribute('data-autoprint') === '1') {
			autoPrint();
		}
		homeScreenHint();
		picturesForOffline(); // before the scroll: it may go there
		scrollToHash();
		keepPictures();
	}

	function start() {
		KTLocal.ready.then(boot, boot);
	}

	if (document.readyState === 'loading') {
		document.addEventListener('DOMContentLoaded', start);
	} else {
		start();
	}

	// Install support and offline cache for when the app is served from a web server
	// (neither is needed when the files are opened straight from disk)
	if (/^https?:$/.test(location.protocol)) {
		var manifest = document.createElement('link');
		manifest.rel = 'manifest';
		manifest.href = 'manifest.webmanifest';
		document.head.appendChild(manifest);
	}
	if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
		window.addEventListener('load', function () {
			navigator.serviceWorker.register('sw.js').catch(function (e) {
				console.warn('KTDash Offline: service worker not registered', e);
			});
		});
	}
})();
