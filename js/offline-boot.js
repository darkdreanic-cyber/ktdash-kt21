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

	// Saves pictures on the device ahead of time, for a place without a connection: those of the Factions pages, and those
	// of the kill teams this page has shown. The service worker (sw.js) downloads only what it does not have yet.
	function keepPictures() {
		if (!('serviceWorker' in navigator) || !/^https?:$/.test(location.protocol)) return;
		function send(files) {
			navigator.serviceWorker.ready.then(function (reg) {
				if (!files.length || !navigator.onLine) return;
				reg.active.postMessage({
					type: 'keep-pictures',
					urls: files.map(function (f) { return new URL(f, location.href).href; })
				}, [new MessageChannel().port2]);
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
