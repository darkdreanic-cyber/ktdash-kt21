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
 * A browser too old for the app gets none of this either (canRunApp below): for it no page is new, whatever
 * `shipped` and the stored keys say. The old pages stay as they are, nothing is offered and nothing is stored.
 *
 * One device can try a page before it is shipped (the trial, kept in localStorage under TRIAL_KEY: '1' or nothing).
 * A page that `canTry` lists and `shipped` does not is then new for that device, as if it were shipped, and says
 * that it is not finished. The setting that turns the trial on is built here and is in no page. It shows on
 * settings.html in three ways: with try=1 in the address and after five taps on the title, both only while a page
 * is left to try, and for as long as the trial is on, so that it can be turned off. To let a page be tried, set
 * its entry in `canTry` to true, and only once the app shows something for it on the published site.
 *
 * To put an old page back for everyone: set its entry in `shipped` to false, and say so in the first test of
 * kt-app/tests/kt21-pages.test.ts (its name and its first line; no other test follows this file). At the release,
 * run node kt-app/scripts/site-sw.ts and commit sw.js too. The app need not be built again. Visitors get it on their
 * second visit; until then "Use the old page" under the new page's title works at once, on each device.
 *
 * It has to be the first script in the <head> of the old pages, so that they hand over before they
 * load the game data. An address with old=1 never hands over: whatever sends people from the app to
 * an old page must add it, or the two could send them back and forth when storage is blocked.
 */
(function () {
	'use strict';

	var KEY = 'ktdash.kt21-pages';
	var TRIAL_KEY = 'ktdash.kt21-trial';
	var shipped = { rules: true, factions: true };
	// Built and showing something: such a page can be tried on one device until it is in `shipped`, where its entry here does nothing (see the header)
	var canTry = { rules: true, factions: true };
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

	function trying() {
		try {
			return window.localStorage.getItem(TRIAL_KEY) === '1';
		} catch (e) {
			return false; // storage is blocked
		}
	}

	function tryOut(on) {
		try {
			if (on === true) window.localStorage.setItem(TRIAL_KEY, '1');
			else window.localStorage.removeItem(TRIAL_KEY);
		} catch (e) { /* storage is blocked */ }
	}

	// What the app needs of a browser and an older one lacks. All three came with Safari 15.4 (iOS and iPadOS 15.4).
	// The app's own page asks canRunApp() too, so this is the one list. kt-app/tests/can-run-app.test.ts reads it and
	// searches the app for anything newer: when the app comes to need more, it is added here, or that test stops it.
	var NEEDS = ['BroadcastChannel', 'structuredClone', 'Array.prototype.at'];

	// Whether this browser can run the app. In doubt it cannot: the old pages work everywhere.
	function canRunApp() {
		try {
			for (var i = 0; i < NEEDS.length; i++) {
				var found = window;
				var names = NEEDS[i].split('.');
				for (var j = 0; j < names.length; j++) found = found[names[j]];
				if (typeof found !== 'function') return false;
			}
			return true;
		} catch (e) {
			return false; // a name on the way is missing
		}
	}

	// A page that is not shipped, and that this device gets anyway because it asked
	function onTrial(page) {
		return shipped[page] !== true && canTry[page] === true && window.location.protocol !== 'file:' && trying() && canRunApp();
	}

	function isNew(page) {
		return (shipped[page] === true || onTrial(page)) && choice() !== 'old' && window.location.protocol !== 'file:' && canRunApp();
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
		TRIAL_KEY: TRIAL_KEY,
		shipped: shipped,
		canTry: canTry,
		choice: choice,
		choose: choose,
		trying: trying,
		tryOut: tryOut,
		onTrial: onTrial,
		isNew: isNew,
		canRunApp: canRunApp,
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
			link.textContent = onTrial(pageOf(here.pathname)) ? 'Try the new page (not finished)' : 'Try the new page';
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
			var mine = pageOf(here.pathname);
			var added = (shipped[mine] === true || onTrial(mine)) && addLine();
			if (!setting && !added) return;
			doc.addEventListener('click', press);
			doc.addEventListener('auxclick', press);
		});
	}

	var moved = Object.keys(shipped).some(function (p) { return shipped[p] === true || onTrial(p); });
	if (window.document && moved && window.location.protocol !== 'file:' && canRunApp()) offer(window.document);

	// The setting of the trial. It is built here and is in no page, so nobody meets it by accident: it shows on
	// settings.html to whoever has try=1 in the address or taps the title five times (the Home Screen app has no
	// address bar), and for as long as the trial is on, so that it can always be turned off.
	function offerTrial(doc) {
		var here = window.location;
		var open = Object.keys(canTry).some(function (p) { return canTry[p] === true && shipped[p] !== true; });
		if (!open && !trying()) return;
		var asked = here.search.replace(/^\?/, '').split('&').indexOf('try=1') >= 0;

		function button(which, icon, label) {
			var b = doc.createElement('button');
			var on = (which === 'on') === trying();
			b.setAttribute('type', 'button');
			b.className = 'btn h3 ' + (on ? 'btn-primary' : 'btn-secondary');
			b.setAttribute('style', 'width: 120px;');
			b.setAttribute('aria-pressed', String(on));
			b.setAttribute('data-kt21-trial', which);
			var i = doc.createElement('i');
			i.className = 'pointer fas ' + icon + ' fa-fw';
			b.appendChild(i);
			b.appendChild(doc.createElement('br'));
			b.appendChild(doc.createTextNode(label));
			return b;
		}

		function show() {
			var after = doc.getElementById('kt21Pages');
			if (!after || doc.getElementById('kt21Trial')) return;
			var block = doc.createElement('div');
			block.className = 'col-12 col-md-6 m-0 p-0';
			block.setAttribute('id', 'kt21Trial');
			var title = doc.createElement('h5');
			title.textContent = 'Unfinished Pages';
			block.appendChild(title);
			block.appendChild(doc.createTextNode('For testing, on this device only. On opens the new Kill Team 2021 pages that are not finished: they can be wrong or incomplete. Off puts everything back as it was. Your rosters are the same either way.'));
			block.appendChild(doc.createElement('br'));
			block.appendChild(button('off', 'fa-times', 'Off'));
			block.appendChild(doc.createTextNode(' '));
			block.appendChild(button('on', 'fa-flask', 'On'));
			block.appendChild(doc.createElement('br'));
			block.appendChild(doc.createElement('br'));
			after.parentNode.insertBefore(block, after.nextSibling);
			doc.addEventListener('click', function (event) {
				var pressed = event.target.closest('[data-kt21-trial]');
				if (!pressed) return;
				tryOut(pressed.getAttribute('data-kt21-trial') === 'on');
				here.reload(); // the whole page again: the setting above and the buttons follow the new state
			});
		}

		doc.addEventListener('DOMContentLoaded', function () {
			if (trying() || asked) return show();
			// On the title itself: an iPhone sends no click from a heading to a listener on the document
			var title = doc.querySelector('h1.orange');
			var taps = 0;
			if (title) title.addEventListener('click', function () { if (++taps === 5) show(); });
		});
	}

	if (window.document && nameOf(window.location.pathname) === 'settings' && window.location.protocol !== 'file:' && canRunApp()) offerTrial(window.document);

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
