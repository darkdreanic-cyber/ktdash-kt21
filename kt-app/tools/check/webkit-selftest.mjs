// node webkit-selftest.mjs: proves webkit.mjs and safari.mjs. Needs the engine (README.md, "The stand-in for Safari") and Edge; about a minute. One browser of each kind at a time.
// It is apart from selftest.mjs, which proves the other tools and does not need the engine.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { dirname } from 'node:path';
import { cli, look, recorded, say, scratch, sleep, stillThere, withChildren } from './common.mjs';
import { compareEngines, compareSafari, safariExit } from './safari.mjs';
import { serve } from './serve.mjs';
import { stop } from './stop.mjs';
import { dump } from './store.mjs';
import { findWebkit, startWebkit } from './webkit.mjs';

const page = (style, body) => `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>x</title><link rel="icon" href="data:,"><style>body { font: 16px sans-serif; margin: 8px } ${style}</style></head><body>${body}</body></html>`;
// Styles and a call that Edge knows and WebKit 27.2 does not (seen on 31 December 2026). `knows` says so again at each run: when WebKit has learnt one, take another
const KNOWS = { clone: "CSS.supports('box-decoration-break', 'clone')", flow: "CSS.supports('reading-flow', 'flex-visual')", vibrate: "'vibrate' in navigator" };
const SITE = {
  'same.html': page('', '<h1>The same</h1><p>Seven operatives stand ready.</p><button>Go</button>'),
  'cut.html': page('.name { width: 90px; overflow: hidden; white-space: nowrap } @supports (box-decoration-break: clone) { .name { width: auto } }', '<div class="name">Kasrkin Recon-Trooper</div>'),
  'wide.html': page('.row { width: 620px } @supports (reading-flow: flex-visual) { .row { width: auto } }', '<div class="row">A row of weapons</div>'),
  'error.html': page('', '<p id="said">Not ready</p><script>navigator.vibrate(1); document.querySelector("#said").textContent = "Ready";</script>'),
  // One picture that does not come, and one in whose place the page puts noimg.jpg, as the site does; both asked for late, both in WebKit only
  'picture.html': page('', `<img loading="lazy" width="80" height="80" alt="One"><img loading="lazy" width="80" height="80" alt="Two"><script>const [a, b] = document.images; const good = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="80" height="80"/>'); const edge = 'vibrate' in navigator; b.onerror = () => { b.onerror = null; b.src = 'noimg.jpg'; }; a.src = edge ? good : 'no-such.png'; b.src = edge ? good : 'no-such-either.png';</script>`),
  'field.html': page('', '<input aria-label="Search"><button>All</button>'),
  'store.html': page('', '<p>Stored</p><script>localStorage.setItem("a", "1"); const o = indexedDB.open("d", 1); o.onupgradeneeded = () => o.result.createObjectStore("t").put("v", "k"); navigator.serviceWorker.register("sw.js");</script>'),
  'sw.js': 'addEventListener("install", (e) => e.waitUntil(caches.open("c-1").then((c) => c.addAll(["store.html"])).then(() => skipWaiting()))); addEventListener("activate", (e) => e.waitUntil(clients.claim())); addEventListener("fetch", (e) => e.respondWith(caches.match(e.request).then((hit) => hit || fetch(e.request))));',
  'high.html': page('', '<div style="height:33000px">High</div>'),
  'asks.html': page('', `<img src="http://127.0.0.2:PORT/img"><iframe src="http://127.0.0.2:PORT/frame"></iframe><script>const at = 'http://127.0.0.2:PORT/'; fetch(at + 'fetch').catch(() => {}); fetch('http://outside.invalid/name').catch(() => {}); navigator.sendBeacon(at + 'beacon', 'x'); new WebSocket('ws://127.0.0.2:PORT/socket').onerror = () => {}; new Worker('asks.js'); navigator.serviceWorker.register('asks-sw.js');</script>`),
  // Sound and film: Windows would fetch them with a player of its own, which knows no proxy
  'media.html': page('', `<img src="https://127.0.0.2:PORT/secure"><audio src="http://127.0.0.2:PORT/audio" preload="auto"></audio><video src="http://127.0.0.2:PORT/video" autoplay muted></video><video autoplay muted><source src="http://127.0.0.2:PORT/source" type="video/mp4"></video><iframe src="drawn.svg"></iframe><script>new Audio('http://127.0.0.2:PORT/new-audio'); setTimeout(() => { const v = document.createElement('video'); v.setAttribute('src', 'http://127.0.0.2:PORT/late'); document.body.append(v); }, 200);</script>`),
  'drawn.svg': '<svg xmlns="http://www.w3.org/2000/svg" width="99" height="99"><foreignObject width="99" height="99"><audio xmlns="http://www.w3.org/1999/xhtml" src="http://127.0.0.2:PORT/drawn" preload="auto"></audio></foreignObject><script>new Audio("http://127.0.0.2:PORT/drawn-new")</script></svg>',
  'film.html': page('', '<p>Film</p><iframe src="FILM"></iframe>'),
  'asks-one.html': page('', '<p>One</p><img width="20" height="20" alt="One" src="http://127.0.0.2:PORT/one">'),
  'leads.html': page('', `<p>Seven</p><script>if (!('vibrate' in navigator)) location.replace('same.html');</script>`),
  'asks.js': "fetch('http://127.0.0.2:PORT/worker').catch(() => {});",
  'asks-sw.js': "addEventListener('install', (e) => e.waitUntil(fetch('http://127.0.0.2:PORT/offline-worker').catch(() => {})));",
};
const MEDIA = ['audio', 'video', 'source', 'drawn', 'drawn-new', 'new-audio', 'late'];
const PARTS = ['img', 'frame', 'fetch', 'beacon', 'socket', 'worker', 'offline-worker'];

await cli(import.meta, async (args) => {
  const folder = scratch();
  const port = Number(args[0] ?? 5743);
  const failed = []; let checks = 0;
  const check = async (name, run) => { checks++; try { await run(); say(`ok   ${name}`); } catch (e) { failed.push({ name, error: e.message.slice(0, 600) }); say(`FAIL ${name}: ${e.message.slice(0, 600)}`); } };
  // Stands for another host: an address of this PC, so nothing leaves it even when the wall is broken, and it sees itself what arrives
  const arrived = [];
  const other = createServer((q, r) => { arrived.push(q.url); r.end('x'); }).on('upgrade', (q, s) => { arrived.push(q.url); s.end(); });
  await new Promise((done) => { other.listen(0, '127.0.0.2', done); });
  // A film of our own whose server sends everybody on to the other host who asks for it a second time: that is the player of Windows, the engine asked first
  let asked = 0;
  const film = createServer((q, r) => { if (asked++) r.writeHead(302, { location: `http://127.0.0.2:${other.address().port}/sent-on` }).end(); else r.writeHead(200, { 'content-type': 'video/mp4' }).end(Buffer.alloc(4000)); });
  await new Promise((done) => { film.listen(0, '127.0.0.1', done); });
  const root = `${folder}/webkit-site`;
  rmSync(root, { recursive: true, force: true });
  for (const [f, text] of Object.entries(SITE)) { mkdirSync(dirname(`${root}/${f}`), { recursive: true }); writeFileSync(`${root}/${f}`, text.replaceAll('PORT', String(other.address().port)).replace('FILM', `http://127.0.0.1:${film.address().port}/film.mp4`)); }
  writeFileSync(`${root}/noimg.jpg`, Buffer.from('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7', 'base64')); // a picture of one point; browsers go by what is in it, not by its name

  await check('an engine that is not there is an error that says nothing is fetched', () => { assert.throws(() => findWebkit(`${folder}/no-such-engine`), /is not on this PC.*Nothing is fetched/); });
  await check('an engine of which a file is missing is an error of ours, not Playwright\'s, which tells the reader to fetch it', () => {
    const half = `${folder}/half-engine`;
    mkdirSync(`${half}/node_modules/playwright`, { recursive: true }); mkdirSync(`${half}/browsers`, { recursive: true });
    writeFileSync(`${half}/node_modules/playwright/package.json`, '{}');
    assert.throws(() => findWebkit(half), /PrintDeps\.exe.*Nothing is fetched/);
  });
  await check('the verdict: nothing 0, a difference 1, an error or a request to another host 2', () => {
    const r = (d, e, o) => safariExit({ differences: d, errors: e, outside: o });
    assert.deepEqual([r([], [], []), r([1], [], []), r([1], [1], []), r([], [], [1])], [0, 1, 2, 2]);
  });
  await check('a place just inside the slack is no difference, one just past it is', () => {
    const side = (x, width, height) => ({ text: 'a', errors: [], cut: [], off: [], broken: [], small: [], sideways: 0, high: 100, items: [{ tag: 'P', words: 'a', x, y: 0, width, height }] });
    const kinds = (...b) => compareEngines(side(0, 100, 20), side(...b)).map((f) => f.kind);
    assert.deepEqual([kinds(6, 108, 25), kinds(7, 100, 20), kinds(0, 109, 20), kinds(0, 100, 26)], [[], ['place or size'], ['place or size'], ['place or size']]);
  });

  await check('two things on top of each other, one far too low, or in another order: named; one line more or less: not', () => {
    const side = (...ys) => ({ text: 'ab', errors: [], cut: [], off: [], broken: [], small: [], sideways: 0, high: 400, items: ys.map((y, i) => ({ tag: 'P', words: 'ab'[i], x: 0, y, width: 100, height: 20 })) });
    const kinds = (...b) => compareEngines(side(0, 40), side(...b)).map((f) => f.kind);
    const name = ['higher or lower than the element before it'];
    assert.deepEqual([kinds(0, 0), kinds(0, 340), kinds(40, 0), kinds(0, 60), kinds(300, 340)], [name, name, name, [], []]);
  });

  await check('scrolling sideways alike in both is not a matter of the engine, in one of them it is', () => {
    const side = (sideways) => ({ text: '', errors: [], cut: [], off: [], broken: [], small: [], sideways, high: 1, items: [] });
    assert.deepEqual([[8, 8], [0, 8], [8, 0]].map(([a, b]) => compareEngines(side(a), side(b)).map((f) => f.kind)), [[], ['sideways scroll'], ['sideways scroll']]);
  });

  const report = await compareSafari({ side: root, at: ['same.html', 'cut.html', 'wide.html', 'error.html', 'field.html', 'picture.html'], sizes: ['390x844'], out: 'webkit-selftest', port }).catch((e) => ({ differences: [], errors: [{ error: e.message }], compared: 0, outside: [], pages: [] }));
  const kinds = (name) => report.differences.filter((d) => d.name === name).map((d) => d.kind);
  await check('all six pages were looked at in both', () => assert.deepEqual([report.compared, report.errors, report.outside], [6, [], []]));
  await check('where each look ended is told', () => assert.deepEqual(report.pages.map((p) => p.at), ['same.html', 'cut.html', 'wide.html', 'error.html', 'field.html', 'picture.html']));
  await check('the sentence for a report says what it is not, how much was measured, and leaves a gap for what was looked at', () => assert.match(report.maySay, /not Safari and not an iPhone\): 6 pages at 390x844, look plain; 6 pairs measured, ___ pairs/));
  await check('a page without a fault: nothing', () => assert.deepEqual(kinds('same.html'), []));
  await check('a style only Edge knows cuts a name off: named', () => assert.ok(kinds('cut.html').includes('cut-off text')));
  await check('... makes the page scroll sideways: named', () => assert.ok(kinds('wide.html').includes('sideways scroll')));
  await check('a call only Edge knows: the error and the missing word are named', () => assert.deepEqual(kinds('error.html').filter((k) => ['console errors', 'words'].includes(k)), ['words', 'console errors']));
  await check('a field that WebKit draws wider by itself: named', () => assert.ok(kinds('field.html').includes('place or size')));

  await check('a late picture that did not come, and noimg.jpg in the place of one: both named', () => assert.deepEqual(report.differences.find((d) => d.name === 'picture.html' && d.kind === 'picture missing')?.onlyWebkit, ['no-such.png', 'noimg.jpg']));

  const again = (at) => compareSafari({ side: root, at, sizes: ['390x844'], out: 'webkit-selftest-2', port }).catch((e) => ({ differences: [], errors: [{ error: e.message }], compared: 0, outside: [], pages: [] }));
  const asking = await again(['asks-one.html', 'leads.html']);
  await check('a page that asks another host: the comparison names it for WebKit too, and its verdict is 2', () => {
    assert.deepEqual([asking.compared, asking.errors], [2, []]);
    assert.ok(asking.outside.some((o) => /^webkit: .*\/one$/.test(o)), `named: ${asking.outside}`);
    assert.equal(safariExit(asking), 2);
  });
  await check('a page that leads elsewhere in one engine only: another address is named', () => {
    const { edge, webkit } = asking.differences.find((d) => d.name === 'leads.html' && d.kind === 'another address') ?? {};
    assert.deepEqual([edge, webkit], ['leads.html', 'same.html']);
  });
  const gone = await again(['no-such-page.html', 'same.html']);
  await check('an address that does not exist is an error, the one beside it is looked at, and the verdict is 2', () => {
    assert.deepEqual([gone.compared, gone.errors.map((e) => e.name), gone.pages.map((p) => p.at), safariExit(gone)], [1, ['no-such-page.html'], ['same.html'], 2]);
    assert.match(gone.errors[0].error, /edge: .*404.*webkit: .*404/);
  });

  const site = await serve(root, port, { next: true });
  let browser;
  try {
    browser = await startWebkit();
    const p = await browser.page({ width: 390, height: 844, touch: true });
    await p.open(`${site.address}same.html`);
    await check('WebKit still lacks what the planted faults lean on', async () => { for (const [k, ask] of Object.entries(KNOWS)) assert.equal(await p.evaluate(ask), false, `${k}: WebKit knows it now, take another for the fault`); });
    await check('only one at a time on the whole PC, and the one that waits says so', async () => {
      const write = process.stderr.write; let heard = '';
      process.stderr.write = function (text, ...rest) { heard += text; return write.call(this, text, ...rest); };
      try { await assert.rejects(startWebkit({ limits: { giveUp: 1 } }), /No browser was started: another stand-in/); } finally { process.stderr.write = write; }
      assert.match(heard, /Waiting: another stand-in for Safari is running/);
    });
    await check('a call of Edge\'s own protocol is refused, not passed over', () => { assert.throws(() => p.hold('x'), /Do this check in Edge/); assert.throws(() => p.send('Network.enable'), /Do this check in Edge/); });
    await check('another kind of input in a context that has begun is refused', () => assert.rejects(p.size(1366, 1024, { touch: false }), /--lanes 2/));
    await check('an address that is not on 127.0.0.1 is not opened', () => assert.rejects(p.open('http://127.0.0.2/'), /opens nothing else/));
    await check('a page higher than WebKit can picture at once comes in parts', async () => { await p.open(`${site.address}high.html`); assert.ok((await p.wholePicture()).length > 30); });
    await check('what a page stored is read, and it opens with the server gone', async () => {
      const c = await browser.newContext();
      const s = await browser.page({ context: c, width: 390, height: 844, touch: true });
      const own = await serve(root, port, { next: true });
      try {
        await s.open(`${own.address}store.html`);
        await s.until('navigator.serviceWorker.ready.then((r) => !!r.active)');
        const { data } = await dump(s);
        assert.deepEqual([data.localStorage, data.indexedDB.d.tables.t.rows, data.caches], [{ a: '1' }, { k: 'v' }, ['c-1']]);
        await own.close();
        await s.open(`${own.address}store.html`);
        assert.equal(await s.evaluate("document.querySelector('p').textContent"), 'Stored');
      } finally { await own.close().catch(() => {}); await browser.closeContext(c); }
    });
    assert.deepEqual(browser.outside, [], 'nothing was asked of another host so far');
    await p.open(`${site.address}asks.html`, { ms: 1200 });
    await check('the wall: seven ways of asking another host, none arrives, each is named', async () => {
      for (let i = 0; i < 40 && !browser.outside.some((o) => /offline-worker/.test(o.url)); i++) await sleep(100);
      assert.deepEqual(arrived, []);
      const walled = browser.outside.filter((o) => o.by === 'the wall').map((o) => o.url).join(' ');
      for (const part of PARTS) assert.ok(new RegExp(`/${part}( |$)`).test(walled), `${part} is not named: ${walled}`);
      assert.match(walled, /outside\.invalid/);
    });
    await check('sound and film go past the wall, so they are refused: none arrives, and each that names another host is named, so is a picture by https', async () => {
      browser.outside.length = 0;
      await p.open(`${site.address}media.html`);
      await sleep(2500); // the player of Windows would ask after the page is quiet
      assert.deepEqual(arrived, []);
      const named = browser.outside.map((o) => o.url);
      assert.ok(browser.outside.some((o) => o.by === 'the wall' && o.url.startsWith('https://127.0.0.2')), `the wall does not name the https picture: ${named}`);
      for (const part of MEDIA) assert.ok(named.some((u) => u.endsWith(`/${part}`)), `${part} is not named: ${named}`);
    });
    await check('the first lock: a film opened as a frame, which only the policy holds, does not reach the other host its server sends on to', async () => {
      await p.open(`${site.address}film.html`);
      await sleep(2500);
      assert.ok(asked, 'the engine did not ask for the film, so this proves nothing');
      assert.deepEqual(arrived, []);
    });
    await check('the second lock: no page gets a real player, by a tag or by new Audio(), a drawing neither', async () => {
      for (const at of ['same.html', 'drawn.svg']) {
        await p.open(`${site.address}${at}`);
        assert.deepEqual(await p.evaluate("[...['audio', 'video'].map((n) => document.createElementNS('http://www.w3.org/1999/xhtml', n)), new Audio()].map((e) => typeof e.load)"), ['undefined', 'undefined', 'undefined'], at);
      }
    });
    await check('closing leaves no process and no record', async () => {
      const pids = (await browser.close()).processes;
      assert.ok(pids.length >= 2);
      assert.ok(!recorded(folder).some((e) => e.pid === browser.root.pid));
    });
  } finally { await browser?.close().catch((e) => failed.push({ name: 'the end of the browser', error: e.message })); await site.close(); for (const s of [other, film]) { s.close(); s.closeAllConnections(); } }

  const elsewhere = `${folder}/temp-elsewhere`;
  rmSync(elsewhere, { recursive: true, force: true }); mkdirSync(elsewhere);
  let written;
  await check('a script that is cut off takes its browser with it, or stop.mjs ends it', async () => {
    const before = recorded(folder).map((e) => e.pid);
    const child = spawn(process.execPath, ['-e', `import(${JSON.stringify(new URL('./webkit.mjs', import.meta.url).href)}).then(async (m) => { const b = await m.startWebkit(); await (await b.page()).evaluate('1'); console.log('up'); setInterval(() => {}, 1000); })`], { stdio: ['ignore', 'pipe', 'inherit'], env: { ...process.env, KTDASH_CHECK: folder, TEMP: elsewhere, TMP: elsewhere } });
    await new Promise((done, no) => { child.stdout.once('data', done); child.once('exit', () => no(new Error('it did not start'))); });
    const entry = recorded(folder).find((e) => e.what === 'webkit' && !before.includes(e.pid));
    const { processes } = await look();
    const list = withChildren(processes.find((p) => p.pid === entry.pid), processes);
    written = readdirSync(elsewhere);
    assert.ok(list.length > 1, 'a page was open, so there is more than one process');
    child.kill('SIGKILL');
    await sleep(1500);
    const left = stillThere(list, (await look()).processes).length;
    say(`     ${left} of ${list.length} processes outlived the script`);
    await stop(folder, entry.pid);
    assert.equal(stillThere(list, (await look()).processes).length, 0);
  });
  await check('what a run writes lies in the scratch folder, also when TEMP names another place', () => assert.deepEqual(written, []));
  await check('a start that is guarded less than usual is said aloud', async () => {
    const write = process.stderr.write; let heard = '';
    process.stderr.write = function (text, ...rest) { heard += text; return write.call(this, text, ...rest); };
    try { await (await startWebkit({ measure: () => look() })).close(); } finally { process.stderr.write = write; }
    assert.match(heard, /WARNING: the guard .* loosened/);
  });
  return { tool: 'webkit-selftest', checks, failed, code: failed.length ? 1 : 0 };
});
