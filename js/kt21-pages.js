/*
 * KTDash: old or new Kill Team 2021 pages. The pages move into the app (app/index.html) one at a
 * time; `shipped` below lists the ones that have. An old page that has moved hands its visitor to
 * the new one, unless they chose the old pages (kept in localStorage under KEY, on this device).
 *
 * Once a page is in `shipped`, the script also offers that choice: it shows the setting on
 * settings.html (#kt21Pages) and adds a line under the title of the old page, with a link to the new
 * one. The line on the new page, which leads back here, is kt-app/src/ui/components/OldPageLink.tsx.
 * A page opened from disk gets neither, because the new pages can't be shown from there.
 *
 * To put an old page back for everyone: set its entry in `shipped` to false, run
 * node kt-app/scripts/site-sw.ts, and commit both files (this one and sw.js). Visitors get it on
 * their second visit.
 *
 * It has to be the first script in the <head> of the old pages, so that they hand over before they
 * load the game data. An address with old=1 never hands over: whatever sends people from the app to
 * an old page must add it, or the two could send them back and forth when storage is blocked.
 */
(function () {
	'use strict';

	var KEY = 'ktdash.kt21-pages';
	var shipped = { rules: false, factions: false };
	// compendium, faction and killteam link to each other, so they move together
	var PAGES = { rules: 'rules', compendium: 'factions', faction: 'factions', killteam: 'factions' };

	function choice() {
		try {
			return window.localStorage.getItem(KEY) === 'old' ? 'old' : 'new';
		} catch (e) {
			return 'new'; // storage is blocked
		}
	}

	function choose(which) {
		if (which !== 'old' && which !== 'new') return;
		try {
			window.localStorage.setItem(KEY, which);
		} catch (e) { /* storage is blocked */ }
	}

	function isNew(page) {
		return shipped[page] === true && choice() !== 'old' && window.location.protocol !== 'file:';
	}

	// "/rules.html" or "/rules" gives "rules"; the web server answers to both
	function nameOf(pathname) {
		return pathname.slice(pathname.lastIndexOf('/') + 1).replace(/\.html$/, '');
	}

	function pageOf(pathname) {
		var name = nameOf(pathname);
		return PAGES.hasOwnProperty(name) ? PAGES[name] : undefined;
	}

	// Part of an address, encoded again for the app; empty when it is malformed
	function part(text) {
		try {
			return encodeURIComponent(decodeURIComponent(text));
		} catch (e) {
			return '';
		}
	}

	// The first value of a parameter, read as GetQS in js/utils.js does
	function param(search, name) {
		var found = new RegExp('[?&]' + name + '=([^&]*)').exec(search);
		return found ? part(found[1].replace(/\+/g, ' ')) : '';
	}

	// Where the app shows what this old address shows
	function appAddress(pathname, search, hash) {
		var name = nameOf(pathname);
		var app = 'app/index.html#kt21/';
		if (name === 'rules') {
			var key = part(hash.replace(/^#/, ''));
			return app + 'rules' + (key && '/' + key);
		}
		var fa = name === 'compendium' ? '' : param(search, 'fa');
		var kt = name === 'killteam' ? param(search, 'kt') : '';
		if (!fa) return app + 'factions';
		return app + (kt ? 'team/' + fa + '-' + kt : 'faction/' + fa);
	}

	window.KT21Pages = {
		KEY: KEY,
		shipped: shipped,
		choice: choice,
		choose: choose,
		isNew: isNew,
		pageOf: pageOf,
		appAddress: appAddress
	};

	// What a visitor can touch, once a page has moved. Here, above the hand-over, which leaves the script on
	// every page that has nothing to hand over: settings.html among them.
	function offer(doc) {
		var here = window.location;

		function mark() {
			var buttons = doc.querySelectorAll('[data-kt21-pages]');
			for (var i = 0; i < buttons.length; i++) {
				var on = buttons[i].getAttribute('data-kt21-pages') === choice();
				buttons[i].classList.toggle('btn-primary', on);
				buttons[i].classList.toggle('btn-secondary', !on);
				buttons[i].setAttribute('aria-pressed', String(on));
			}
		}

		// The old Rules page changes its #rule without an event, so the address is worked out when it is wanted
		function newAddress() {
			return appAddress(here.pathname, here.search, here.hash);
		}

		function addLine() {
			var title = doc.querySelector('h1.orange');
			if (!title) return false;
			var line = doc.createElement('p');
			line.className = 'kt-switch-line small greytext center noprint m-0';
			var link = doc.createElement('a');
			link.textContent = 'Try the new page';
			link.setAttribute('href', newAddress());
			link.setAttribute('data-kt21-try', '');
			line.appendChild(doc.createTextNode('This is the old page. '));
			line.appendChild(link);
			title.parentNode.insertBefore(line, title.nextSibling);
			return true;
		}

		// One listener on the document, so that AngularJS drawing the page can't drop it
		function press(event) {
			var button = event.type === 'click' && event.target.closest('[data-kt21-pages]');
			if (button) {
				choose(button.getAttribute('data-kt21-pages'));
				mark();
				return;
			}
			var link = event.target.closest('[data-kt21-try]');
			if (!link) return;
			link.setAttribute('href', newAddress());
			// A new tab or window (auxclick is the middle button) is left to the browser
			if (event.type !== 'click' || event.ctrlKey || event.metaKey || event.shiftKey) return;
			event.preventDefault();
			choose('new');
			here.replace(link.getAttribute('href'));
		}

		doc.addEventListener('DOMContentLoaded', function () {
			var setting = doc.getElementById('kt21Pages');
			if (setting) {
				setting.hidden = false;
				mark();
				// Back to this page from the browser's memory, the choice may have changed
				window.addEventListener('pageshow', mark);
			}
			var added = shipped[pageOf(here.pathname)] === true && addLine();
			if (!setting && !added) return;
			doc.addEventListener('click', press);
			doc.addEventListener('auxclick', press);
		});
	}

	var moved = Object.keys(shipped).some(function (p) { return shipped[p] === true; });
	if (window.document && moved && window.location.protocol !== 'file:') offer(window.document);

	var at = window.location;
	var page = pageOf(at.pathname);
	if (!page) return;
	var params = at.search.replace(/^\?/, '').split('&');
	var others = params.filter(function (p) { return p !== 'old=1'; });
	var stay = others.length < params.length;
	if (isNew(page)) {
		if (!stay) at.replace(appAddress(at.pathname, at.search, at.hash));
	} else if (stay) {
		// This is the page they get anyway: leave the address as it was before old=1
		try {
			window.history.replaceState(null, '', at.pathname.slice(at.pathname.lastIndexOf('/') + 1) +
				(others.length ? '?' + others.join('&') : '') + at.hash);
		} catch (e) { /* opened from disk: some browsers refuse */ }
	}
})();
