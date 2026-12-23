/*
 * KTDash: old or new Kill Team 2021 pages. The pages move into the app (app/index.html) one at a
 * time; `shipped` below lists the ones that have. An old page that has moved hands its visitor to
 * the new one, unless they chose the old pages (kept in localStorage under KEY, on this device).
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
