/*
 * KTDash Offline service worker. Keeps the app working without a connection when it
 * is served from a web server. Not used when the files are opened straight from disk.
 */
var CACHE = 'ktdash21-330686d705d8';
var CORE = [
 "app/assets/Painting-bKrVy1pV.js",
 "app/assets/Scheme-M5NCwyRe.js",
 "app/assets/index-BvGH5wM2.js",
 "app/assets/index-cZy9XVNj.css",
 "app/assets/photos-BZlR6Unc.js",
 "app/index.html",
 "data/index.json",
 "data/kt18-battlescribe.json",
 "data/kt24-ktdash.json",
 "about.html",
 "compendium.html",
 "css/bootstrap.min.css",
 "css/maptool.css",
 "css/offline.css",
 "css/rules.css",
 "css/styles.css",
 "dashboard.html",
 "data/kt21.js",
 "data/kt21-drawings.js",
 "data/kt21-sources.js",
 "data/maps.js",
 "faction.html",
 "gallery.html",
 "img/homesplash_5.jpg",
 "img/icons/android-chrome-192x192.png",
 "img/icons/android-chrome-512x512.png",
 "img/icons/apple-touch-icon.png",
 "img/icons/ConcealOrange.png",
 "img/icons/ConcealWhite.png",
 "img/icons/EngageOrange.png",
 "img/icons/EngageWhite.png",
 "img/icons/favicon-16x16.png",
 "img/icons/favicon-32x32.png",
 "img/icons/favicon.ico",
 "img/icons/icon-128x128.png",
 "img/icons/icon-144x144.png",
 "img/icons/icon-152x152.png",
 "img/icons/icon-192x192.png",
 "img/icons/icon-384x384.png",
 "img/icons/icon-48x48.png",
 "img/icons/icon-512x512.png",
 "img/icons/icon-72x72.png",
 "img/icons/icon-96x96.png",
 "img/icons/kt21-conceal.svg",
 "img/icons/kt21-engage.svg",
 "img/icons/kt21-injured.svg",
 "img/icons/weptypeE.png",
 "img/icons/weptypeE_Black.png",
 "img/icons/weptypeM.png",
 "img/icons/weptypeM_Black.png",
 "img/icons/weptypeP.png",
 "img/icons/weptypeP_Black.png",
 "img/icons/weptypeR.png",
 "img/icons/weptypeR_Black.png",
 "img/noimg.jpg",
 "img/portraithelp.jpg",
 "img/RosterHelp.jpg",
 "img/RostersHelp.jpg",
 "img/tokens/ap-minus-blue.webp",
 "img/tokens/ap-minus-red.webp",
 "img/tokens/ap-plus-blue.webp",
 "img/tokens/ap-plus-red.webp",
 "img/tokens/conceal-activated.webp",
 "img/tokens/conceal-ready.webp",
 "img/tokens/engage-activated.webp",
 "img/tokens/engage-ready.webp",
 "img/tokens/initiative.webp",
 "img/tokens/injured-blue.webp",
 "img/tokens/injured-red.webp",
 "img/tokens/kt18/advance.webp",
 "img/tokens/kt18/aura-tactic.webp",
 "img/tokens/kt18/charge.webp",
 "img/tokens/kt18/fall-back.webp",
 "img/tokens/kt18/move.webp",
 "img/tokens/kt18/objective.webp",
 "img/tokens/kt18/psychic-power.webp",
 "img/tokens/kt18/ready.webp",
 "img/tokens/kt18/shaken.webp",
 "img/tokens/kt18/shoot.webp",
 "img/tokens/kt18/wound.webp",
 "img/tokens/kt24/ammo.webp",
 "img/tokens/kt24/apl.webp",
 "img/tokens/kt24/comms.webp",
 "img/tokens/kt24/conceal.webp",
 "img/tokens/kt24/engage.webp",
 "img/tokens/kt24/frag.webp",
 "img/tokens/kt24/generic.webp",
 "img/tokens/kt24/guard.webp",
 "img/tokens/kt24/infiltration.webp",
 "img/tokens/kt24/initiative.webp",
 "img/tokens/kt24/injured.webp",
 "img/tokens/kt24/krak.webp",
 "img/tokens/kt24/mine.webp",
 "img/tokens/kt24/objective.webp",
 "img/tokens/kt24/recon.webp",
 "img/tokens/kt24/security.webp",
 "img/tokens/kt24/seek-destroy.webp",
 "img/tokens/kt24/smoke.webp",
 "img/tokens/kt24/stun.webp",
 "img/tokens/objective-back.webp",
 "img/tokens/objective.webp",
 "img/tokens/status-alert-blue.webp",
 "img/tokens/status-alert-red.webp",
 "img/tokens/status-crosshair-blue.webp",
 "img/tokens/status-crosshair-red.webp",
 "img/tokens/status-flame-blue.webp",
 "img/tokens/status-flame-red.webp",
 "img/tokens/status-hazard-blue.webp",
 "img/tokens/status-hazard-red.webp",
 "img/tokens/tacop-banner-blue.webp",
 "img/tokens/tacop-banner-red.webp",
 "img/tokens/tacop-beacon-blue.webp",
 "img/tokens/tacop-beacon-red.webp",
 "img/tokens/tacop-device-blue.webp",
 "img/tokens/tacop-device-red.webp",
 "img/tokens/tacop-item-blue.webp",
 "img/tokens/tacop-item-red.webp",
 "img/tokens/tacop-scan-blue.webp",
 "img/tokens/tacop-scan-red.webp",
 "index.html",
 "js/app.js",
 "js/bootstrap.bundle.min.js",
 "js/jquery-3.6.0.min.js",
 "js/local-api.js",
 "js/maptool.js",
 "js/templates.js",
 "js/names.js",
 "js/fill-team.js",
 "js/offline-boot.js",
 "js/screen-on.js",
 "js/kt21-pages.js",
 "js/rules.js",
 "js/specops.js",
 "js/utils.js",
 "killteam.html",
 "manifest.webmanifest",
 "maps.html",
 "name.html",
 "printcards.html",
 "printroster.html",
 "roster.html",
 "rosters.html",
 "rules.html",
 "settings.html",
 "vendor/angular/angular-sanitize.min.js",
 "vendor/angular/angular.min.js",
 "vendor/fontawesome/css/all.min.css",
 "vendor/fontawesome/webfonts/fa-brands-400.woff2",
 "vendor/fontawesome/webfonts/fa-regular-400.woff2",
 "vendor/fontawesome/webfonts/fa-solid-900.woff2",
 "vendor/fonts/1Ptgg87LROyAm3K8-C8QSw.woff2",
 "vendor/fonts/1Ptgg87LROyAm3K9-C8QSw.woff2",
 "vendor/fonts/1Ptgg87LROyAm3Kz-C8.woff2",
 "vendor/fonts/fonts.css",
 "vendor/fonts/TK3iWkUHHAIjg752FD8Ghe4.woff2",
 "vendor/fonts/TK3iWkUHHAIjg752Fj8Ghe4.woff2",
 "vendor/fonts/TK3iWkUHHAIjg752Fz8Ghe4.woff2",
 "vendor/fonts/TK3iWkUHHAIjg752GT8G.woff2",
 "vendor/fonts/TK3iWkUHHAIjg752HT8Ghe4.woff2"
];

// Pictures and maps. A release leaves this cache alone, so a picture replaced under the same name is not fetched again:
// give it a new name. Raising the number makes every device start over.
var MEDIA = 'ktdash-media-v1';

var CORE_FILES = new Set(CORE.map(function (u) { return new URL(u, self.registration.scope).href; }));

// A picture or map of this site that is not one of the site files
function isPicture(href) {
	var scope = self.registration.scope;
	return (href.indexOf(scope + 'img/') === 0 || href.indexOf(scope + 'maps/') === 0) && !CORE_FILES.has(href.split('?')[0]);
}

self.addEventListener('install', function (e) {
	e.waitUntil(caches.open(CACHE).then(function (c) {
		// Fetch fresh copies, not ones the browser may still hold from an older version
		return c.addAll(CORE.map(function (u) { return new Request(u, { cache: 'reload' }); }));
	}).then(function () {
		return self.skipWaiting();
	}));
});

self.addEventListener('activate', function (e) {
	e.waitUntil(caches.keys().then(function (keys) {
		var old = keys.filter(function (k) { return k.indexOf('ktdash21-') === 0 && k !== CACHE; });
		var oldMedia = keys.filter(function (k) { return k.indexOf('ktdash-media-') === 0 && k !== MEDIA; });
		return Promise.all(old.map(carryOver)).then(function () {
			return Promise.all(old.concat(oldMedia).map(function (k) { return caches.delete(k); }));
		});
	}).catch(function () { /* the next release tries again */ }).then(function () {
		return self.clients.claim();
	}));
});

// Before there was a cache for pictures, the ones a device had kept were among the site files
function carryOver(name) {
	return caches.open(name).then(function (from) {
		return from.keys().then(function (reqs) {
			// One after the other: a device can hold a hundred MB of maps
			return reqs.reduce(function (before, req) {
				return before.then(function () {
					if (!isPicture(req.url)) return;
					return from.match(req).then(function (res) { return res && store(req.url, res); });
				}).catch(function () { /* this one is left out */ });
			}, Promise.resolve());
		});
	}).catch(function () { /* a copy that fails never stops the release */ });
}

self.addEventListener('fetch', function (e) {
	var req = e.request;
	if (req.method !== 'GET') return;
	var url = new URL(req.url);
	if (url.origin !== self.location.origin) return;
	var answer;
	if (isPicture(url.href)) {
		answer = picture(req, url.href);
		e.respondWith(answer);
		// The worker is kept running until the picture is stored; this ends at once when there is nothing to store
		e.waitUntil(answer.then(function () { return loading.get(url.href); }, function () { /* no picture */ }));
		return;
	}
	// The server answers a folder address with its index.html; the cache only knows the file
	var wanted = url.pathname.slice(-1) === '/' ? new URL('index.html', url).href : req;
	e.respondWith(siteFile(wanted).then(function (hit) { return hit || fetch(req); }));
});

function siteFile(wanted) {
	return caches.open(CACHE).then(function (c) {
		return c.match(wanted, { ignoreSearch: true });
	}).catch(function () { /* no storage: ask the network */ });
}

// By its exact address: with ignoreSearch the browser reads the whole cache for every picture
function keptPicture(href) {
	return caches.open(MEDIA).then(function (c) { return c.match(href); }).catch(function () { /* no storage */ });
}

// Says whether it worked, never fails
function store(href, res) {
	return caches.open(MEDIA).then(function (c) { return c.put(href, res); }).then(function () { return true; }, function () { return false; });
}

// Downloads under way: address -> a promise that says whether the picture was stored
var loading = new Map();

function share(href, stored) {
	var shared = stored.catch(function () { return false; }).then(function (ok) {
		loading.delete(href);
		return ok;
	});
	loading.set(href, shared);
	return shared;
}

// For a page that shows a picture
function picture(req, href) {
	return keptPicture(href).then(function (hit) {
		if (hit || !loading.has(href)) return hit;
		return loading.get(href).then(function () { return keptPicture(href); });
	}).then(function (hit) {
		if (hit) return hit;
		var got = fetch(req);
		share(href, got.then(function (res) {
			if (!res.ok) return false;
			var copy = res.clone();
			return roomLately().then(function (room) { return room && store(href, copy); });
		}));
		return got.catch(function (err) {
			if (href.indexOf(self.registration.scope + 'img/portraits/') !== 0) throw err;
			return siteFile(new URL('img/noimg.jpg', self.registration.scope).href).then(function (none) {
				if (none) return none;
				throw err;
			});
		});
	});
}

// Whether there is room: false once more than 90% of what the browser allows this site is used. Not a limit on the pictures.
function askRoom() {
	var storage = self.navigator && self.navigator.storage;
	if (!storage || !storage.estimate) return Promise.resolve(true);
	return storage.estimate().then(function (s) { return !(s.usage > s.quota * 0.9); }).catch(function () { return true; });
}

var lastRoom = null;
var lastAsked = 0;
function roomLately() {
	if (!lastRoom || Date.now() - lastAsked > 10000) {
		lastAsked = Date.now();
		lastRoom = askRoom();
	}
	return lastRoom;
}

// A page sends { type: 'keep-pictures', urls: [full addresses] } with a port. The answers on it are { done, total, failed } after
// each picture and once more, with finished: true, at the end; when there is nothing to download only that last one.
self.addEventListener('message', function (e) {
	if (!e.data || e.data.type !== 'keep-pictures') return;
	e.waitUntil(keepAll(e.data.urls, e.ports && e.ports[0]));
});

function keepAll(urls, port) {
	var wanted = Array.from(new Set((Array.isArray(urls) ? urls : []).filter(function (u) {
		// A relative address is left out: the worker would read it from its own place, not from the page's
		try {
			return typeof u === 'string' && new URL(u).href === u && isPicture(u);
		} catch (err) {
			return false;
		}
	})));
	var done = 0;
	var failed = 0;
	var room = null;
	function roomOnce() { return room || (room = askRoom()); }
	function tell(finished) {
		var now = { done: done, total: wanted.length, failed: failed };
		if (finished) now.finished = true;
		try {
			port.postMessage(now);
		} catch (err) { /* no port, or the page is gone: go on */ }
	}
	return Promise.all(wanted.map(keptPicture)).then(function (hits) {
		var missing = wanted.filter(function (_, i) { return !hits[i]; });
		done = wanted.length - missing.length;
		return Promise.all(missing.map(function (href) {
			return keep(href, roomOnce).then(function (ok) {
				if (ok) done++; else failed++;
				tell(false);
			});
		}));
	}).then(function () { tell(true); });
}

// One queue for all jobs: an address waits in it once, and four are downloaded at a time
var AT_ONCE = 4;
var queue = [];
var queued = new Map();
var running = 0;

function keep(href, hasRoom) {
	if (!queued.has(href)) {
		queued.set(href, new Promise(function (resolve) {
			queue.push(function () {
				return download(href, hasRoom).catch(function () { return false; }).then(function (ok) {
					queued.delete(href);
					resolve(ok);
				});
			});
		}));
		runQueue();
	}
	return queued.get(href);
}

function runQueue() {
	while (running < AT_ONCE && queue.length) {
		running++;
		queue.shift()().then(function () {
			running--;
			runQueue();
		});
	}
}

function download(href, hasRoom) {
	return hasRoom().then(function (room) {
		return keptPicture(href).then(function (hit) {
			if (hit) return true;
			// A page is downloading it. When that fails (the page was left), try here
			if (loading.has(href)) return loading.get(href).then(function (ok) { return ok || download(href, hasRoom); });
			if (!room) return false;
			return share(href, fetch(href).then(function (res) { return res.ok && store(href, res); }));
		});
	});
}
