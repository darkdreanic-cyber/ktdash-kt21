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
			if ((waiting || window.KTBacks && window.KTBacks.busy) && Date.now() - started < 6000) {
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
	var registering = null; // the service worker's registration, see the end of this file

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
			if (!worker) return 'Getting ready...';
			if (kept === null) return '\u2026';
			var count = kept + ' of ' + urls.length + ' saved';
			if (phase === 'saving') return count;
			if (kept >= urls.length) return 'All saved';
			if (!navigator.onLine) return count + '. Needs a connection.';
			if (phase === 'stopped') return 'Stopped at ' + kept + ' of ' + urls.length + '.';
			if (phase === 'failed') return (urls.length - kept) + ' could not be saved. Check your connection and the free space on this device, then try again.';
			if (phase === 'full') return 'Not enough room on this device.';
			if (phase === 'noRoom') return 'Not enough room on this device: about ' + need + ' MB needed.';
			return count;
		}
		function draw() {
			// Looked up each time: AngularJS may have drawn the page again
			var now = document.getElementById('picturesBox');
			function part(name) { return now.querySelector('[data-pictures="' + name + '"]'); }
			var busy = !worker || kept === null || phase === 'saving' || phase === 'removing' || !navigator.onLine;
			// A screen reader is told the result, not every number on the way
			part('status').setAttribute('aria-live', phase === 'saving' ? 'off' : 'polite');
			if (part('status').textContent !== status()) part('status').textContent = status();
			part('save').textContent = /stopped|failed|full|noRoom/.test(phase) ? 'Try Again' : 'Save All';
			part('save').disabled = busy || kept >= urls.length;
			part('remove').disabled = busy;
			part('save').hidden = part('remove').hidden = unable;
		}

		// How many are kept: the names in the cache, read once, against the list
		var counts = 0;
		var counted = 0;
		var entries = 0; // in the whole pictures cache
		var moved = 0; // when that number was last seen to change: while it does, the worker is alive
		function count() {
			var mine = ++counts;
			return caches.has(PICTURES_CACHE).then(function (there) {
				return there ? caches.open(PICTURES_CACHE).then(function (c) { return c.keys(); }) : [];
			}).then(function (reqs) {
				if (mine < counted) return;
				counted = mine;
				unable = false;
				if (reqs.length !== entries) moved = Date.now();
				entries = reqs.length;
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

		// Counts for as long as pictures come in: a save of the app, or of this page before it was loaded again, may still run
		var following = false;
		function follow() {
			moved = Date.now();
			if (following) return;
			following = true;
			(function next() {
				setTimeout(function () {
					count().catch(failedToCount).then(function () {
						following = Date.now() - moved < 12000;
						if (following) next();
					});
				}, 3000);
			})();
		}

		// What the browser allows, as sw.js reads it: nothing is stored above 90%
		function hasRoom(bytes) {
			if (!navigator.storage || !navigator.storage.estimate) return Promise.resolve(true);
			return navigator.storage.estimate().then(function (s) { return !(s.usage + bytes > s.quota * 0.9); }).catch(function () { return true; });
		}

		// Whether the device really stores something the size of a picture: the estimate can show room where there is none
		function canStore() {
			var probe = fullAddress('room-test');
			return caches.open(PICTURES_CACHE).then(function (c) {
				return c.put(probe, new Response(new Uint8Array(50000))).then(function () {
					return c.delete(probe).catch(function () { /* the next one replaces it */ });
				});
			}).then(function () { return true; }, function () { return false; });
		}

		function go(to) {
			phase = to;
			draw();
		}
		// Waits `ms`; stopped when neither the worker nor the cache has moved for `quiet`
		function listen(ms, quiet) {
			quiet = quiet || ms;
			clearTimeout(timer);
			timer = setTimeout(function () {
				var mine = port;
				count().catch(failedToCount).then(function () {
					if (port !== mine || phase !== 'saving') return;
					// Pictures still come in, those of a save this one waits behind
					var left = moved + quiet - Date.now();
					if (kept < urls.length && left > 0) return listen(left, quiet);
					go(kept >= urls.length ? 'idle' : 'stopped');
				});
			}, ms);
		}
		function end() {
			clearTimeout(timer);
			if (port) port.close();
			port = null;
			count().catch(failedToCount).then(function () {
				if (kept >= urls.length) return go('idle');
				return hasRoom(0).then(function (room) { return room && canStore(); }).then(function (room) { go(room ? 'failed' : 'full'); });
			});
		}
		function save() {
			go('saving');
			if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(function () { /* not granted */ });
			need = Math.max(5, Math.round((urls.length - kept) * 50000 / 5e6) * 5);
			hasRoom(need * 1.2e6).then(function (room) {
				return room ? canStore().then(function (stores) { return stores ? '' : 'full'; }) : 'noRoom';
			}).then(function (why) {
				if (why) return go(why);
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
			}).then(count).catch(failedToCount).then(function () {
				go('idle');
				follow();
			});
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
		function noWorker() {
			if (!worker) failedToCount();
		}
		// A first visit on a slow connection: being installed takes its time and is no failure
		function watch(reg) {
			var next = reg.installing || reg.waiting;
			if (reg.active) return;
			if (!next) return noWorker();
			next.addEventListener('statechange', function () { if (next.state === 'redundant') watch(reg); });
		}
		registering.then(watch).catch(noWorker);
		navigator.serviceWorker.ready.then(function (reg) {
			unable = false;
			worker = reg;
			recount = countSoon;
			follow();
			return count();
		}).catch(failedToCount);
	}

	// A trembling hand after a tap the list behind the three lines heard (threeLines, below). The list closes at once, or
	// the next page comes, and a second tap would fall on what lay under it: on Maps a double tap takes a token away, on
	// the Dashboard it moves the Turning Point on. So the page hears none on that spot for 0.35 s, each refused one starting
	// the time anew, and no double tap for 0.6 s. A tap elsewhere and a key work at once. On the next page the time runs
	// from when that page is drawn: until then nobody can mean what is on it
	var gone = { at: -Infinity, x: 0, y: 0, away: false }; // the tap: when, where, and whether it led to another page
	var drawn = function () {}; // set where a list led to this page
	var LIST_TAP = 'ktdash.list-tap'; // sessionStorage: the same tap, for the page it led to

	// When this page's clock read 0, by the clock all pages share
	function began() { return Date.now() - performance.now(); }

	function leaveNote() {
		try {
			sessionStorage.setItem(LIST_TAP, JSON.stringify({ at: began() + gone.at, x: gone.x, y: gone.y }));
		} catch (e) { /* storage is blocked: the next page is not guarded */ }
	}

	function after(e) {
		var double = e.type === 'dblclick';
		if (e.type === 'click' && !e.detail) return; // a key
		if (e.timeStamp - gone.at >= (double ? 600 : 350)) return;
		if (Math.abs(e.clientX - gone.x) > 24 || Math.abs(e.clientY - gone.y) > 24) return;
		if (!double) {
			gone.at = Math.max(gone.at, e.timeStamp);
			if (gone.away) leaveNote(); // the next page has not come yet: it counts from this tap
		}
		e.preventDefault();
		e.stopPropagation();
	}

	// On the window and in the capture phase: before the page and Bootstrap hear the tap. Added once, however often called
	function guard() {
		['pointerdown', 'click', 'dblclick'].forEach(function (type) { window.addEventListener(type, after, true); });
	}

	// On the page the list led to. Run as this script is read, before anything on the page answers a tap
	function cameFromTheList() {
		try {
			var note = JSON.parse(sessionStorage.getItem(LIST_TAP));
			sessionStorage.removeItem(LIST_TAP);
			// A tap of 10 s ago, or one from a clock set back, did not lead here
			if (!note || !(Math.abs(Date.now() - note.at) < 10000)) return;
			var mine = gone = { at: Infinity, x: note.x, y: note.y, away: false }; // Infinity: shut until the page is drawn
			drawn = function look() {
				var ng = window.angular;
				var scope = ng && ng.element(document.body).scope();
				// Some pages (the Dashboard, My Rosters) get their saved data only after boot(), and say "Loading" until then
				if (scope && scope.loading && mine.at === Infinity) setTimeout(look, 50);
				else mine.at = performance.now();
			};
			guard();
			// Should the page never be drawn, the spot opens all the same
			setTimeout(function () { if (mine.at === Infinity) mine.at = performance.now(); }, 10000);
		} catch (e) { /* storage is blocked, or this is no note of ours */ }
	}

	// Maps and About & Help: the sections stand behind the three lines at every width (.kt-three-lines in css/offline.css).
	// Bootstrap opens and closes the list; this adds what it leaves out
	function threeLines() {
		var list = document.getElementById('navbarNav');
		if (!list || !list.classList.contains('dropdown-menu')) return; // every other page
		var bar = list.parentNode;
		var button = bar.querySelector('.navbar-toggler');
		var opened = 0; // when the finger opened the list, or made the tap refused last
		var pressed = 0; // when the finger tapped the three lines, until the list has answered
		var inList = false;
		// A trembling hand, as in the app (kt-app/src/ui/steady.ts): a tap within 0.35 s does nothing and starts the time
		// anew. The finger's time counts, not the page's, which on a slow phone hears a tap late. Bootstrap's events do
		// not carry it: it is noted before Bootstrap hears the tap. A key that sends no click leaves the event's own
		window.addEventListener('click', function (e) { if (button.contains(e.target)) pressed = e.timeStamp; }, true);
		function when(e) {
			var at = pressed || e.timeStamp;
			pressed = 0;
			return at;
		}
		function tooSoon(e, at) {
			if (at - opened >= 350) return false;
			opened = Math.max(opened, at);
			e.preventDefault();
			return true;
		}
		guard();
		function measure() {
			bar.style.setProperty('--kt-bar', bar.offsetHeight + 'px');
		}
		window.addEventListener('resize', measure);
		bar.addEventListener('show.bs.dropdown', measure);
		// An iPhone shows an entry as pressed (:active) only where something listens for the finger
		list.addEventListener('touchstart', function () {}, { passive: true });
		bar.addEventListener('shown.bs.dropdown', function (e) { opened = when(e); });
		// A tap on the list that soon chooses nothing, and Bootstrap does not hear it. Not a key (it has no detail), nor
		// a tap beside the list, on what covers the page
		list.addEventListener('click', function (e) {
			var box = list.getBoundingClientRect();
			var on = e.clientX >= box.left && e.clientX <= box.right && e.clientY >= box.top && e.clientY <= box.bottom;
			if (e.detail && on && tooSoon(e, e.timeStamp)) e.stopPropagation();
			else if (e.detail) {
				var link = e.target.closest && e.target.closest('a[href]');
				gone = { at: e.timeStamp, x: e.clientX, y: e.clientY, away: !!link && link.pathname !== location.pathname };
				if (gone.away) leaveNote();
			}
		}, true);
		bar.addEventListener('hide.bs.dropdown', function (e) {
			// A second tap on the button. A tap elsewhere comes with its clickEvent
			if (!e.clickEvent && tooSoon(e, when(e))) return;
			inList = list.contains(document.activeElement);
		});
		// The focus would be lost with the entry it was on
		bar.addEventListener('hidden.bs.dropdown', function () { if (inList) button.focus(); });
	}

	var booted = false;
	function boot() {
		if (booted) return;
		booted = true;
		setTimeout(function () { drawn(); }, 0); // once all of this is done, and also when it fails
		KTLocal.installJQuery(window.jQuery);
		angular.bootstrap(document.body, ['kt']);
		// Spec Ops tools (js/specops.js) work on the page's ktCtrl scope
		var scope = angular.element(document.body).scope();
		if (window.KTSpecOps && scope && typeof scope.commitRosterOp === 'function') {
			window.KTSpecOps.attach(scope);
		}
		if (window.KTFill && scope) window.KTFill.attach(scope);
		if (window.KTBacks && scope && scope.myRoster && window.KTLocal.preloaded.cardsize) window.KTBacks.fit(scope); // before autoPrint
		if (document.body.getAttribute('data-autoprint') === '1') {
			autoPrint();
		}
		homeScreenHint();
		picturesForOffline(); // before the scroll: it may go there
		scrollToHash();
		keepPictures();
	}

	cameFromTheList();

	// For the map list of js/maptool.js, which closes under the finger too: the click of the tap that closed it
	KTLocal.closedByTap = function (e) {
		gone = { at: e.timeStamp, x: e.clientX, y: e.clientY, away: false };
		guard();
	};

	function start() {
		threeLines();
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
		registering = new Promise(function (resolve, reject) {
			window.addEventListener('load', function () {
				navigator.serviceWorker.register('sw.js').then(resolve, reject);
				setTimeout(function () { reject(new Error('no answer')); }, 60000);
			});
		});
		registering.catch(function (e) {
			console.warn('KTDash Offline: service worker not registered', e);
		});
	}
})();
