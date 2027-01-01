/*
 * KTDash: what the Kill Team 2021 pages at the root and the app (app/index.html) share while the pages move into the app.
 *
 * Rules, Factions, a faction and a kill team are in the app, for good. Their old addresses stay as four tiny pages (rules.html,
 * compendium.html, faction.html, killteam.html), which hand over at once to what appAddress() says. They must go on working
 * for ever: bookmarks, links from outside and the pages that have not moved use them. The other pages are still the old ones.
 *
 * canRunApp() says whether a browser is new enough for the app. The app's own page asks it (kt-app/cannot-start.html) and shows
 * a sentence where it is not: there is no old page to fall back on. Nothing may hand a visitor over and back again.
 *
 * One device can try a page before it is turned on for everyone (the trial, kept in localStorage under TRIAL_KEY: '1' or
 * nothing). The setting for it is built here and is in no page. It shows on settings.html in three ways: with try=1 in the
 * address and after five taps on the title, both only while `canTry` lists a page, and for as long as the trial is on, so that
 * it can be turned off. `canTry` is empty now. To let the next page be tried: list it there, let the old page hand over and
 * the app show the page (isHere in kt-app/src/rulesets/kt21/oldPages.ts) where onTrial() says so, and give it an address in
 * appAddress(). How that was done for Rules and Factions: this file and its test before WP-159.
 *
 * In old syntax: the oldest phones read this file. It has to be the first script in the <head> of the tiny pages.
 */
(function () {
	'use strict';

	var TRIAL_KEY = 'ktdash.kt21-trial';
	// Built and showing something, not yet turned on for everyone: such a page can be tried on one device
	var canTry = {};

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

	// Whether this browser can run the app. In doubt it cannot: it then reads a sentence, not an empty page.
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

	// A page that this device gets before the others, because it asked
	function onTrial(page) {
		return canTry[page] === true && window.location.protocol !== 'file:' && trying() && canRunApp();
	}

	// "/rules.html" or "/rules" gives "rules"; the web server answers to both
	function nameOf(pathname) {
		return pathname.slice(pathname.lastIndexOf('/') + 1).replace(/\.html$/, '');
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
		TRIAL_KEY: TRIAL_KEY,
		canTry: canTry,
		trying: trying,
		tryOut: tryOut,
		onTrial: onTrial,
		canRunApp: canRunApp,
		// A copy of the app from before WP-159 may ask these two, for one page load after the update: it then keeps its own pages
		isNew: function (page) { return page === 'rules' || page === 'factions'; },
		choose: function () { /* there is nothing left to choose */ },
		appAddress: appAddress
	};

	// The setting of the trial. It is built here and is in no page, so nobody meets it by accident: it shows on
	// settings.html to whoever has try=1 in the address or taps the title five times (the Home Screen app has no
	// address bar), and for as long as the trial is on, so that it can always be turned off.
	function offerTrial(doc) {
		var here = window.location;
		var open = Object.keys(canTry).some(function (p) { return canTry[p] === true; });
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
})();
