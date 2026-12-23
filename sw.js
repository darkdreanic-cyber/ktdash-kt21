/*
 * KTDash Offline service worker. Keeps the app working without a connection when it
 * is served from a web server. Not used when the files are opened straight from disk.
 */
var CACHE = 'ktdash21-9ade0e746bcb';
var CORE = [
 "app/assets/Painting-Bw-D5VN3.js",
 "app/assets/Scheme-ChNdth6Y.js",
 "app/assets/index-Dws4e-B2.js",
 "app/assets/index-tLxcPyWM.css",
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
		return Promise.all(keys.filter(function (k) {
			return k.indexOf('ktdash21-') === 0 && k !== CACHE;
		}).map(function (k) {
			return caches.delete(k);
		}));
	}).then(function () {
		return self.clients.claim();
	}));
});

self.addEventListener('fetch', function (e) {
	var req = e.request;
	if (req.method !== 'GET') return;
	var url = new URL(req.url);
	if (url.origin !== self.location.origin) return;
	// The server answers a folder address with its index.html; the cache only knows the file
	var wanted = url.pathname.slice(-1) === '/' ? new URL('index.html', url).href : req;
	e.respondWith(caches.match(wanted, { ignoreSearch: true }).then(function (hit) {
		if (hit) return hit;
		return fetch(req).then(function (res) {
			if (res && res.ok && (url.pathname.indexOf('/img/') >= 0 || url.pathname.indexOf('/maps/') >= 0)) {
				var copy = res.clone();
				caches.open(CACHE).then(function (c) { c.put(req, copy); });
			}
			return res;
		});
	}));
});
