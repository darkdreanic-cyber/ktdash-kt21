/*
 * Keeps the screen on while the site is in view, on every page, until it is turned off. One button in the bar at the top:
 * this script puts it into KTDash's own pages; the app draws its own (kt-app/src/ui/components/ScreenOn.tsx) and asks here.
 * Old syntax on purpose: older phones read this file too. Where the browser lacks it, nothing is asked and the words say so.
 *
 * The choice is kept on this device in localStorage under KEY ('1' or nothing). Not in a backup file.
 *
 * The browser ends the lock whenever the page is hidden or left, and may refuse one that comes without a tap. So it is asked
 * for when a page opens, when it comes back into view, and at a tap or key while it is not held: never in a loop. A finger sends
 * touchend and click, so a tap can ask twice where the first was refused or is not answered yet; a second lock is given back.
 * The page's taps are only listened to. A refusal is not reported; the button shows it.
 */
(function () {
	'use strict';

	var KEY = 'ktdash.screen-on';
	var WORDS = {
		button: 'Keep the screen on',
		tapOnce: 'Keep the screen on: tap once',
		on: 'The screen should stay on. After opening a page or unlocking, tap the page once. Uses more battery.',
		off: 'The screen goes dark by itself again.',
		waiting: 'Tap the page once to keep the screen on.',
		refused: 'Your device did not allow this just now, so the screen can go dark. Tap the bulb to try again.',
		home: "In the Home Screen app this needs iOS or iPadOS 18.4 or newer. Until then, choose a longer time in your device's own Settings: Display & Brightness, then Auto-Lock.",
		none: "This browser can't keep the screen on. Newer software may help. On an iPhone or iPad you can choose a longer time in the device's own Settings: Display & Brightness, then Auto-Lock."
	};

	var lock = null;
	var wanted = read();
	var watchers = [];
	var lastTap = -Infinity;
	var unsaved = false; // on, but the device could not store it (full, or storage is blocked): until the page is left

	function read() {
		try {
			return window.localStorage.getItem(KEY) === '1';
		} catch (e) {
			return false; // storage is blocked
		}
	}

	// Why it can't work here, or '' when it can. The Home Screen app of an iPhone or iPad has the call from 16.4 on, but it does
	// nothing there before 18.4. An iPad does not tell its version: cookieStore came with the same 18.4
	function missing() {
		if (!navigator.wakeLock || typeof navigator.wakeLock.request !== 'function') return navigator.standalone === true ? 'home' : 'none';
		return navigator.standalone === true && !window.cookieStore ? 'home' : '';
	}

	function holding() { return !!lock && !lock.released; }

	function state() {
		if (missing()) return 'cannot';
		if (!wanted) return 'off';
		return holding() ? 'on' : 'waiting';
	}

	function says() { return WORDS[missing() || state()]; }

	function tell() {
		watchers.slice().forEach(function (hear) { hear(); });
	}

	function letGo(one) {
		try { one.release().catch(function () { /* it was gone */ }); } catch (e) { /* the same */ }
	}

	function ask(done) {
		function end() {
			tell();
			if (done) done(holding());
		}
		if (!wanted || holding() || missing() || document.visibilityState !== 'visible') return end();
		var answer;
		try {
			answer = navigator.wakeLock.request('screen');
		} catch (e) {
			return end();
		}
		answer.then(function (got) {
			if (!wanted || holding()) {
				letGo(got); // turned off meanwhile, or a tap was faster
			} else {
				lock = got;
				got.addEventListener('release', function () {
					if (lock === got) lock = null;
					tell();
				});
			}
			end();
		}, end.bind(null));
	}

	function keep(on) {
		wanted = on;
		try {
			if (on) window.localStorage.setItem(KEY, '1');
			else window.localStorage.removeItem(KEY);
			unsaved = false;
		} catch (e) { unsaved = on; }
		if (!on && lock) {
			letGo(lock);
			lock = null;
		}
		tell();
	}

	// By a tap on a control of ours. `say` gets the sentence once the device has answered
	function set(on, say) {
		if (missing()) return say(says());
		if (!on) {
			keep(false);
			return say(WORDS.off);
		}
		keep(true);
		ask(function (held) {
			if (!held) keep(false); // refused to a tap on the button itself: it is off, and does not pretend
			say(held ? WORDS.on : WORDS.refused);
		});
	}

	// The button: off turns on, on turns off, and one that waits for a tap has it now. A second tap within 0.35 s is a trembling hand
	function press(e, say) {
		if (e.detail) {
			var soon = e.timeStamp - lastTap < 350;
			lastTap = e.timeStamp; // a refused one starts the time anew
			if (soon) return;
		}
		set(state() !== 'on', say);
	}

	function look() {
		var now = unsaved || read();
		if (now !== wanted) keep(now);
		ask();
	}

	// Any tap or key, heard first and never stopped. Our own controls ask for themselves
	function touched(e) {
		if (!wanted || holding()) return;
		if (e.target && e.target.closest && e.target.closest('[data-kt-screen]')) return;
		ask();
	}

	window.KTScreenOn = {
		KEY: KEY,
		WORDS: WORDS,
		state: state,
		says: says,
		set: set,
		press: press,
		watch: function (hear) {
			watchers.push(hear);
			return function () { watchers = watchers.filter(function (w) { return w !== hear; }); };
		}
	};

	if (!missing()) {
		['touchend', 'click', 'keydown'].forEach(function (type) { window.addEventListener(type, touched, { capture: true, passive: true }); });
		document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible') look(); });
		window.addEventListener('pageshow', function (e) { if (e.persisted) look(); });
		window.addEventListener('storage', function (e) { if (e.key === KEY || e.key === null) look(); });
		ask();
	}

	// ---- KTDash's own pages. In the app there is no #navbarNav, and React draws the button

	var told = null; // on the page from the start: a screen reader can miss one that comes together with its words
	var timer = null;
	function sentence(words) {
		told.textContent = '';
		var box = told.appendChild(document.createElement('div'));
		box.className = 'kt-screen-told';
		box.textContent = words;
		clearTimeout(timer);
		timer = setTimeout(function () { told.textContent = ''; }, Math.max(6000, words.length * 90)); // time to read the long ones
	}

	function start() {
		var list = document.getElementById('navbarNav');
		var bar = list && list.parentNode;
		if (!bar) return; // the print pages and the app
		told = document.createElement('div');
		told.className = 'noprint';
		told.setAttribute('role', 'status');
		document.body.appendChild(told);
		var button = document.createElement('button');
		button.setAttribute('type', 'button');
		button.setAttribute('data-kt-screen', 'press');
		button.appendChild(document.createElement('i')).setAttribute('aria-hidden', 'true');
		bar.insertBefore(button, bar.querySelector('.navbar-toggler'));

		function draw() {
			var now = state();
			var on = now === 'on' || now === 'waiting';
			var words = now === 'waiting' ? WORDS.tapOnce : WORDS.button;
			button.className = 'kt-screen kt-screen-' + now;
			button.setAttribute('aria-pressed', String(on));
			button.setAttribute('aria-label', words);
			button.setAttribute('title', words);
			button.firstChild.className = (on ? 'fas' : 'far') + ' fa-lightbulb fa-fw';
			// On the Settings page, looked up each time: AngularJS may have drawn it again
			var halves = document.querySelectorAll('[data-kt-screen="on"], [data-kt-screen="off"]');
			for (var i = 0; i < halves.length; i++) {
				var mine = (halves[i].getAttribute('data-kt-screen') === 'on') === on;
				halves[i].classList.toggle('btn-primary', mine);
				halves[i].classList.toggle('btn-secondary', !mine);
				halves[i].setAttribute('aria-pressed', String(mine));
				halves[i].disabled = now === 'cannot';
			}
			var line = document.getElementById('ktScreenSays');
			if (line) line.textContent = now === 'off' ? '' : says();
		}
		watchers.push(draw);
		draw();
		document.addEventListener('click', function (e) {
			var tapped = e.target.closest && e.target.closest('[data-kt-screen]');
			if (!tapped) return;
			var what = tapped.getAttribute('data-kt-screen');
			if (what === 'press') press(e, sentence);
			else set(what === 'on', sentence);
		});
	}
	if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
	else start();
})();
