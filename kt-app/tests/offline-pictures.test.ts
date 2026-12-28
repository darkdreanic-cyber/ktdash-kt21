// Pictures without a connection: which ones the service worker (../../sw.js) keeps, that a release leaves them alone, and which
// ones the old Kill Team 2021 pages and the app ask it to keep. The worker runs here against made-up caches and a made-up network.
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { test } from 'node:test';
import { setImmediate as turn } from 'node:timers/promises';
import vm from 'node:vm';
import { MessageChannel, type MessagePort } from 'node:worker_threads';
import { aboutMB, allPictures, indexPictures, PAINTING_BYTES, pictureStatus, PORTRAIT_BYTES, teamPictures } from '../src/core/pictures.ts';
import type { DataPack } from '../src/core/types.ts';
import { photoFiles } from '../src/data/presets/photos.ts';

const file = (p: string) => new URL(`../../${p}`, import.meta.url);
const read = (p: string) => readFileSync(file(p), 'utf8');
const SW = read('sw.js');

const SITE = 'http://site.test/ktdash-kt21/';
const CACHE = /var CACHE = '([^']*)';/.exec(SW)![1];
const MEDIA = 'ktdash-media-v1';
const portrait = (name: string | number) => `${SITE}img/portraits/T/${name}.jpg`;

// ---------- the worker, with everything around it made up ----------

type Stored = Map<string, Response>;
interface Lookup { cache: string; url: string; options: unknown }
interface Progress { done: number; total: number; failed: number; finished?: boolean }
interface FetchResult { answer: Promise<Response> | undefined; waits: Promise<unknown>[] }

/** The worker is another context: what it throws is no `Error` of ours. */
const why = (e: unknown) => String((e as Error).message);

function worker({ caches: before = {}, navigator = {}, online = () => new Response('from the network') }: {
  caches?: Record<string, Record<string, string>>; navigator?: object; online?: (url: string) => Response | Promise<Response>;
} = {}) {
  const all = new Map<string, Stored>(Object.entries(before).map(([name, files]) => [
    name, new Map(Object.entries(files).map(([url, body]) => [new URL(url, SITE).href, new Response(body)])),
  ]));
  const lookups: Lookup[] = [];
  const requests: string[] = [];
  const seen = { claimed: 0, atOnce: 0, most: 0, refusePut: (_: string): boolean => false };
  const urlOf = (r: string | Request) => (typeof r === 'string' ? new URL(r, SITE).href : r.url);
  const open = (cache: string) => {
    if (!all.has(cache)) all.set(cache, new Map());
    const files = all.get(cache)!;
    return {
      match: async (r: string | Request, options?: { ignoreSearch?: boolean }) => {
        const url = urlOf(r);
        lookups.push({ cache, url, options });
        const bare = (u: string) => (options?.ignoreSearch ? u.split('?')[0] : u);
        return [...files].find(([key]) => bare(key) === bare(url))?.[1].clone();
      },
      put: async (r: string | Request, res: Response) => {
        if (seen.refusePut(urlOf(r))) throw new Error('QuotaExceededError');
        files.set(urlOf(r), new Response(await res.arrayBuffer()));
      },
      keys: async () => [...files.keys()].map((url) => new Request(url)),
      delete: async (r: string | Request) => files.delete(urlOf(r)),
    };
  };
  const handlers: Record<string, (e: object) => void> = {};
  const self: Record<string, unknown> = {
    URL, Request, Response, navigator, console, setTimeout,
    location: new URL('sw.js', SITE),
    registration: { scope: SITE },
    addEventListener: (name: string, fn: (e: object) => void) => { handlers[name] = fn; },
    skipWaiting: async () => undefined,
    clients: { claim: async () => { seen.claimed += 1; } },
    caches: {
      open: async (name: string) => open(name),
      keys: async () => [...all.keys()],
      delete: async (name: string) => all.delete(name),
      match: () => { throw new Error('look in one named cache, not in all of them'); },
    },
    fetch: async (r: string | Request) => {
      requests.push(urlOf(r));
      seen.atOnce += 1;
      seen.most = Math.max(seen.most, seen.atOnce);
      try {
        await turn();
        return await online(urlOf(r));
      } finally {
        seen.atOnce -= 1;
      }
    },
  };
  self.self = self;
  vm.runInContext(SW, vm.createContext(self));

  const run = (name: string, e: object): Promise<unknown>[] => {
    const waits: Promise<unknown>[] = [];
    let open = true;
    handlers[name]({ ...e, waitUntil: (p: Promise<unknown>) => { assert.ok(open, 'waitUntil is called at once'); waits.push(Promise.resolve(p)); } });
    open = false;
    return waits;
  };
  /** The worker's answer to a request, without waiting for what it does after it. */
  const ask = (url: string): FetchResult => {
    let answer: Promise<Response> | undefined;
    const waits = run('fetch', { request: new Request(new URL(url, SITE)), respondWith: (p: Promise<Response>) => { answer = p; } });
    return { answer, waits };
  };
  /** Its answer as text, or why it failed, once everything given to waitUntil has ended. */
  const get = async (url: string) => {
    const { answer, waits } = ask(url);
    const text = await answer!.then((r) => r.text(), (e) => `failed: ${why(e)}`);
    await Promise.all(waits);
    return text;
  };
  /** Sends a "keep" message and collects what comes back on the port. */
  const keep = async (urls: unknown, type = 'keep-pictures'): Promise<Progress[]> => {
    const { port1, port2 } = new MessageChannel();
    const got: Progress[] = [];
    port1.on('message', (m: Progress) => got.push(m));
    await Promise.all(run('message', { data: { type, urls }, ports: [port2] }));
    await turn();
    await turn();
    port1.close();
    return got;
  };
  /** Until the first download has begun. */
  const begun = async () => {
    for (let i = 0; !requests.length; i += 1) { assert.ok(i < 100, 'nothing was downloaded'); await turn(); }
  };
  return {
    ask, get, keep, run, begun, requests, lookups, seen,
    activate: () => Promise.all(run('activate', {})),
    names: () => [...all.keys()].sort(),
    inCache: (name: string) => [...(all.get(name) ?? new Map()).keys()].map((u) => u.replace(SITE, '')).sort(),
  };
}

// ---------- looking at a picture ----------

test('a picture from the network goes into the pictures cache, not into that of the site files', async () => {
  const sw = worker();
  for (const url of ['img/portraits/T/A.jpg', 'maps/kt24/1.jpg']) {
    const { answer, waits } = sw.ask(url);
    assert.equal(waits.length, 1, 'the browser is asked to wait until it is stored');
    assert.equal(await (await answer!).text(), 'from the network');
    await Promise.all(waits);
  }
  assert.deepEqual(sw.inCache(MEDIA), ['img/portraits/T/A.jpg', 'maps/kt24/1.jpg']);
  assert.deepEqual(sw.inCache(CACHE), []);
});

test('a picture that is one of the site files never goes into the pictures cache', async () => {
  const core = ['img/noimg.jpg', 'img/tokens/engage-ready.webp'];
  const sw = worker({ caches: { 'ktdash21-old': Object.fromEntries(core.map((f) => [f, 'old'])) } });
  for (const f of core) {
    assert.ok(SW.includes(` "${f}"`), f);
    assert.equal(await sw.get(f), 'from the network');
    assert.equal(await sw.get(`${f}?v=2`), 'from the network');
  }
  await sw.activate();
  assert.deepEqual(await sw.keep(core.map((f) => SITE + f)), [{ done: 0, total: 0, failed: 0, finished: true }]);
  assert.deepEqual(sw.inCache(MEDIA), []);
});

test('site files come from their own cache, pictures from theirs, by exact address', async () => {
  const sw = worker({
    caches: {
      [CACHE]: { 'index.html': 'page', 'js/app.js': 'script', 'img/noimg.jpg': 'none' },
      [MEDIA]: { 'img/noimg.jpg': 'an old picture', 'img/portraits/T/A.jpg': 'kept' },
    },
  });
  assert.equal(await sw.get('index.html?rid=1'), 'page');
  assert.equal(await sw.get(SITE), 'page');
  assert.equal(await sw.get('js/app.js'), 'script');
  assert.equal(await sw.get('img/noimg.jpg'), 'none');
  assert.equal(await sw.get('img/portraits/T/A.jpg'), 'kept');
  assert.deepEqual(sw.requests, []);
  assert.equal(await sw.get('img/portraits/T/B.jpg'), 'from the network');
  assert.equal(await sw.get('nothing.json'), 'from the network');
  assert.deepEqual(sw.requests, [portrait('B'), `${SITE}nothing.json`]);
  // A look-up with ignoreSearch reads the whole cache: 0.4 s for each picture once there are a few thousand
  const inMedia = sw.lookups.filter((l) => l.cache === MEDIA);
  assert.ok(inMedia.length > 0 && inMedia.every((l) => l.options === undefined && l.url.includes('/img/portraits/')));
});

test('other sites and anything but GET are left to the browser', () => {
  const sw = worker();
  assert.equal(sw.ask('http://other.test/ktdash-kt21/img/portraits/a.jpg').answer, undefined);
  let answered = false;
  void sw.run('fetch', { request: new Request(portrait('A'), { method: 'POST' }), respondWith: () => { answered = true; } });
  assert.equal(answered, false);
});

test('without a connection a missing portrait is the "no image" picture; a missing painting photo still fails', async () => {
  const online = () => { throw new Error('offline'); };
  const sw = worker({ online, caches: { [CACHE]: { 'img/noimg.jpg': 'no image' } } });
  assert.equal(await sw.get('img/portraits/T/A.jpg'), 'no image');
  assert.equal(await sw.get('img/painting/x.webp'), 'failed: offline');
  assert.equal(await sw.get('maps/kt24/1.jpg'), 'failed: offline');
  assert.deepEqual(sw.inCache(MEDIA), []);
  assert.equal(await worker({ online }).get('img/portraits/T/A.jpg'), 'failed: offline');
});

test('what the browser is asked to wait for always ends, and a picture that cannot be stored is still shown', async () => {
  // get() waits for everything given to waitUntil: a promise that never ends would hang this test
  const kept = worker({ caches: { [MEDIA]: { 'img/portraits/T/A.jpg': 'kept' }, [CACHE]: { 'img/noimg.jpg': 'none' } } });
  assert.equal(await kept.get('img/portraits/T/A.jpg'), 'kept');
  assert.equal(await kept.get('img/noimg.jpg'), 'none');
  const missing = worker({ online: () => new Response('not here', { status: 404 }) });
  assert.equal(await missing.get('img/portraits/T/A.jpg'), 'not here');
  assert.deepEqual(missing.inCache(MEDIA), []);
  const full = worker();
  full.seen.refusePut = () => true;
  assert.equal(await full.get('img/portraits/T/A.jpg'), 'from the network');
  assert.deepEqual(full.inCache(MEDIA), []);
});

// ---------- a release ----------

test('a release carries the pictures over and deletes only the old site files', async () => {
  const sw = worker({
    caches: {
      'ktdash21-old': { 'index.html': 'old', 'img/noimg.jpg': 'old', 'img/portraits/T/A.jpg': 'a', 'maps/kt21/1.jpg': 'b' },
      [CACHE]: { 'index.html': 'new' },
      [MEDIA]: { 'img/portraits/T/C.jpg': 'c' },
      'ktdash-media-v0': { 'img/portraits/T/Z.jpg': 'z' },
      'another-site': {},
    },
  });
  await sw.activate();
  assert.deepEqual(sw.names(), ['another-site', MEDIA, CACHE].sort());
  assert.deepEqual(sw.inCache(MEDIA), ['img/portraits/T/A.jpg', 'img/portraits/T/C.jpg', 'maps/kt21/1.jpg']);
  assert.equal(await sw.get('img/portraits/T/A.jpg'), 'a');
  assert.equal(sw.seen.claimed, 1);
  assert.deepEqual(sw.requests, []);
});

test('a picture that cannot be carried over does not stop the release', async () => {
  const sw = worker({ caches: { 'ktdash21-old': { 'img/portraits/T/A.jpg': 'a', 'img/portraits/T/B.jpg': 'b', 'img/portraits/T/C.jpg': 'c' } } });
  sw.seen.refusePut = (url) => url === portrait('B');
  await sw.activate();
  assert.deepEqual(sw.inCache(MEDIA), ['img/portraits/T/A.jpg', 'img/portraits/T/C.jpg']);
  assert.ok(!sw.names().includes('ktdash21-old'));
  assert.equal(sw.seen.claimed, 1);
});

// ---------- "keep these pictures" ----------

test('a keep job downloads what is missing, says how far it is, and goes on after a failure', async () => {
  const sw = worker({
    caches: { [MEDIA]: { 'img/portraits/T/A.jpg': 'kept' } },
    online: (url) => { if (url === portrait('B')) throw new Error('lost'); return new Response('x', { status: url === portrait('C') ? 404 : 200 }); },
  });
  const got = await sw.keep(['A', 'B', 'C', 'D', 'D', 'E'].map(portrait));
  assert.deepEqual(sw.requests.sort(), ['B', 'C', 'D', 'E'].map(portrait));
  assert.equal(got.length, 5);
  assert.deepEqual(got.map((p) => p.done + p.failed), [2, 3, 4, 5, 5]);
  assert.ok(got.every((p) => p.total === 5));
  assert.deepEqual(got.at(-1), { done: 3, total: 5, failed: 2, finished: true });
  assert.ok(got.slice(0, -1).every((p) => !p.finished));
  assert.deepEqual(sw.inCache(MEDIA), ['A', 'D', 'E'].map((n) => `img/portraits/T/${n}.jpg`));
  // The next time only the two that failed are tried again; a job with nothing left answers once
  sw.requests.length = 0;
  await sw.keep(['A', 'B', 'D'].map(portrait));
  assert.deepEqual(sw.requests, [portrait('B')]);
  assert.deepEqual(await sw.keep(['A', 'D'].map(portrait)), [{ done: 2, total: 2, failed: 0, finished: true }]);
});

test('a keep job takes only full addresses of this site\'s own pictures', async () => {
  const sw = worker();
  const got = await sw.keep([
    'http://other.test/ktdash-kt21/img/a.jpg', 'http://site.test/img/portraits/x.jpg', 'img/portraits/T/A.jpg', '../img/portraits/T/A.jpg',
    `${SITE}index.html`, `${SITE}data/kt21.js`, `${SITE}img/../data/kt21.js`, `${SITE}img/noimg.jpg`, '', null, 7, {}, portrait('A'), `${SITE}maps/1.jpg`,
  ]);
  assert.deepEqual(sw.requests.sort(), [portrait('A'), `${SITE}maps/1.jpg`]);
  assert.deepEqual(got.at(-1), { done: 2, total: 2, failed: 0, finished: true });
});

test('any other message is ignored, and a keep message without a port or a list does no harm', async () => {
  const sw = worker();
  assert.deepEqual(await sw.keep([portrait('A')], 'something-else'), []);
  assert.deepEqual(sw.requests, []);
  assert.deepEqual(await sw.keep('no list'), [{ done: 0, total: 0, failed: 0, finished: true }]);
  for (const e of [{ data: null }, { data: undefined, ports: [] }, { data: 'text' }]) await Promise.all(sw.run('message', e));
  await Promise.all(sw.run('message', { data: { type: 'keep-pictures', urls: [portrait('A')] }, ports: [] }));
  assert.deepEqual(sw.inCache(MEDIA), ['img/portraits/T/A.jpg']);
  const closed: Partial<MessagePort> = { postMessage() { throw new Error('gone'); } };
  await Promise.all(sw.run('message', { data: { type: 'keep-pictures', urls: [portrait('B')] }, ports: [closed] }));
  assert.deepEqual(sw.inCache(MEDIA), ['img/portraits/T/A.jpg', 'img/portraits/T/B.jpg']);
});

test('two jobs for the same pictures, and a page that shows them, share one download of each, four at a time', async () => {
  const sw = worker({ online: async () => { await turn(); await turn(); return new Response('x'); } });
  const urls = Array.from({ length: 12 }, (_, i) => portrait(i));
  const jobs = [sw.keep(urls)];
  await sw.begun();
  jobs.push(sw.keep(urls));
  assert.equal(await sw.get(urls[0]), 'x'); // on its way already: the page waits for that one
  const [first, second] = await Promise.all(jobs);
  assert.deepEqual([...sw.requests].sort(), [...urls].sort());
  assert.equal(sw.seen.most, 4);
  for (const got of [first, second]) assert.deepEqual(got.at(-1), { done: 12, total: 12, failed: 0, finished: true });
});

test('a keep job tries itself when the page that was downloading a picture gave up', async () => {
  let n = 0;
  const sw = worker({ online: async () => { n += 1; if (n === 1) { await turn(); await turn(); throw new Error('page left'); } return new Response('x'); } });
  const page = sw.get('img/portraits/T/A.jpg');
  await sw.begun();
  assert.deepEqual((await sw.keep([portrait('A')])).at(-1), { done: 1, total: 1, failed: 0, finished: true });
  assert.equal(await page, 'failed: page left');
});

test('nothing more is stored once 90% of the allowance is used', async () => {
  let asked = 0;
  const storage = (usage: number) => ({ storage: { estimate: async () => { asked += 1; return { usage, quota: 100 }; } } });
  const full = worker({ navigator: storage(91), caches: { [MEDIA]: { 'img/portraits/T/K.jpg': 'kept' } } });
  assert.equal(await full.get('img/portraits/T/A.jpg'), 'from the network');
  assert.equal(await full.get('img/portraits/T/B.jpg'), 'from the network');
  assert.equal(asked, 1, 'asked at most every ten seconds');
  assert.deepEqual((await full.keep(['K', 'C', 'D', 'E'].map(portrait))).at(-1), { done: 1, total: 4, failed: 3, finished: true });
  assert.deepEqual(full.inCache(MEDIA), ['img/portraits/T/K.jpg']);
  assert.ok(asked <= 2);
  const refuses = { storage: { estimate: async () => { throw new Error('no'); } } };
  for (const navigator of [storage(90), {}, { storage: {} }, refuses]) {
    const sw = worker({ navigator });
    await sw.get('img/portraits/T/A.jpg');
    await sw.keep([portrait('B')]);
    assert.deepEqual(sw.inCache(MEDIA), ['img/portraits/T/A.jpg', 'img/portraits/T/B.jpg']);
  }
});

test('the release script still finds its two places in sw.js', () => {
  // As in scripts/site-sw.ts, which does not export them
  const LIST = /var CORE = (\[[\s\S]*?\]);/;
  const NAME = /var CACHE = '[^']*';/;
  assert.equal(SW.match(new RegExp(LIST, 'g'))?.length, 1);
  assert.equal(SW.match(new RegExp(NAME, 'g'))?.length, 1);
  assert.ok((JSON.parse(LIST.exec(SW)![1]) as string[]).includes('img/noimg.jpg'));
  assert.match(CACHE, /^ktdash21-[0-9a-f]{12}$/);
  assert.ok(SW.includes(`var MEDIA = '${MEDIA}';`));
});

// ---------- which pictures the old pages ask for ----------

interface OldPages {
  picturesOf(fa?: string, kt?: string): string[];
  teamsSeen: string[];
  onTeam?: () => void;
  getKillteam(fa: string, kt: string): unknown;
  getRoster(rid: string): unknown;
  factions(): unknown;
  listRosters(): unknown;
}

const roster = (rosterid: string, killteamid: string) => ({ rosterid, userid: 'local', seq: 0, rostername: rosterid, factionid: 'IMP', killteamid });

/** js/local-api.js in a bare page: no navigator, no document, and no way to save. */
function oldPages(extra: object = {}): { page: Record<string, unknown>; KTLocal: OldPages } {
  const saved = JSON.stringify({ rosters: [roster('R1', 'KAS'), roster('R2', 'NOV')], operatives: [], tacops: [] });
  const page: Record<string, unknown> = {
    localStorage: { getItem: (k: string) => (k === 'ktdash21.db' ? saved : null), setItem: () => { throw new Error('no saving'); } },
    setTimeout: () => 0,
    ...extra,
  };
  page.window = page;
  vm.createContext(page);
  for (const f of ['data/kt21.js', 'js/local-api.js']) vm.runInContext(read(f), page);
  return { page, KTLocal: page.KTLocal as OldPages };
}
/** Out of the other context: an array made there is never deepEqual to one of ours. */
const own = <T>(x: T): T => JSON.parse(JSON.stringify(x)) as T;

test('kt21: the Factions pictures and those of a team, each once and each there', () => {
  const { KTLocal } = oldPages();
  const index = own(KTLocal.picturesOf());
  const kasrkin = own(KTLocal.picturesOf('IMP', 'KAS'));
  assert.equal(index.length, 51);
  assert.equal(kasrkin.length, 8);
  for (const list of [index, kasrkin]) {
    assert.equal(new Set(list).size, list.length);
    for (const p of list) assert.ok(/^img\/portraits\/.+\.jpg$/.test(p) && existsSync(file(p)), p);
  }
  assert.deepEqual(own(KTLocal.picturesOf('IMP', 'NOPE')), []);
});

test('kt21: the team of a page or of a roster drawn is noted, once', () => {
  const { KTLocal } = oldPages();
  KTLocal.factions();
  KTLocal.listRosters();
  KTLocal.getKillteam('IMP', 'NOPE');
  assert.deepEqual(own(KTLocal.teamsSeen), []);
  KTLocal.getKillteam('IMP', 'KAS');
  let told = 0;
  KTLocal.onTeam = () => { told += 1; };
  KTLocal.getRoster('R1');
  assert.equal(told, 0, 'a roster of a team already noted');
  KTLocal.getRoster('R2');
  KTLocal.getRoster('R2');
  assert.equal(told, 1);
  assert.deepEqual(own(KTLocal.teamsSeen), ['IMP/KAS', 'IMP/NOV']);
});

/** The page's end of a job's channel: the test answers on it in the worker's place. */
interface Port { close(): void; onmessage?: (e: { data: Progress }) => void }
interface Posted { urls: string[]; port: Port }

// js/offline-boot.js on one page: what it sends to the worker, and when
async function boot(name: string, { onLine = true, protocol = 'http:', serviceWorker = true, extra = {} as object, ids = {} as Record<string, unknown> } = {}) {
  const sent: { at: number; urls: string[] }[] = [];
  const timers = new Map<number, { at: number; fn: () => void }>();
  let now = 0;
  let id = 0;
  const noop = () => { /* nothing to do */ };
  const any: unknown = new Proxy(function () { /* any call */ }, { get: (_, k) => (k === Symbol.toPrimitive || k === 'then' ? undefined : any), apply: () => any });
  const listeners: Record<string, ((e: object) => void)[]> = {};
  const active = { postMessage: (m: { type: string; urls: string[] }, ports: unknown[]) => {
    assert.equal(m.type, 'keep-pictures');
    assert.equal(ports.length, 1);
    sent.push({ at: now, urls: own(m.urls) });
  } };
  const { page, KTLocal } = oldPages({
    URL, Response, console, angular: any,
    addEventListener: (type: string, fn: (e: object) => void) => { (listeners[type] ??= []).push(fn); },
    Date: class extends Date { static now() { return now; } },
    jQuery: any, MessageChannel: class { port1: Port = { close: noop }; port2 = this.port1; },
    location: { protocol, hash: '', pathname: `/ktdash-kt21/${name}`, href: `${SITE}${name}?rid=1` },
    navigator: { onLine, userAgent: '', ...(serviceWorker && { serviceWorker: { ready: Promise.resolve({ active }), register: async () => undefined } }) },
    document: {
      readyState: 'complete', visibilityState: 'visible', images: [], getElementById: (n: string) => ids[n] ?? null,
      addEventListener: (type: string, fn: (e: object) => void) => { (listeners[type] ??= []).push(fn); }, head: { appendChild: noop }, createElement: () => ({}),
      body: { getAttribute: () => null, setAttribute: noop },
    },
    setTimeout: (fn: () => void, ms = 0) => { id += 1; timers.set(id, { at: now + ms, fn }); return id; },
    clearTimeout: (n: number) => timers.delete(n),
    ...extra,
  });
  Object.assign(KTLocal, { ready: Promise.resolve(), installAngular: noop, installJQuery: noop });
  /** Lets `ms` go by on the page's clock. */
  const pass = async (ms: number) => {
    for (const end = now + ms; now < end;) {
      now += 100;
      for (const [n, t] of [...timers]) if (t.at <= now) { timers.delete(n); t.fn(); }
      await turn();
    }
  };
  const happens = async (type: string, e: object = {}) => { for (const fn of listeners[type] ?? []) fn(e); for (let i = 0; i < 20; i += 1) await turn(); };
  return { KTLocal, sent, pass, happens, start: async () => { vm.runInContext(read('js/offline-boot.js'), page); await pass(100); } };
}

test('kt21: a Kill Team 2021 page asks for the 51 Factions pictures; shared and print pages do not', async () => {
  for (const name of ['index.html', 'compendium.html', 'roster.html', 'rules.html', '']) {
    const p = await boot(name);
    await p.start();
    assert.equal(p.sent.length, 1, name);
    assert.equal(p.sent[0].urls.length, 51);
    assert.ok(p.sent[0].urls.every((u) => u.startsWith(`${SITE}img/portraits/`)));
  }
  for (const name of ['maps.html', 'about.html', 'about', 'name.html', 'printcards.html', 'printroster.html']) {
    const p = await boot(name);
    await p.start();
    await p.pass(5000);
    assert.deepEqual(p.sent, [], name);
  }
});

test('kt21: the teams on a page are asked for two seconds after the last new one, on every page', async () => {
  const p = await boot('printcards.html');
  p.KTLocal.getRoster('R1'); // before the page has started, as its own script does
  await p.start();
  await p.pass(1500);
  p.KTLocal.getRoster('R2');
  await p.pass(1500);
  assert.equal(p.sent.length, 0);
  // The Dashboard asks for the opponent's roster once a second: that must not put it off for ever
  for (let i = 0; i < 3; i += 1) { p.KTLocal.getRoster('R2'); await p.pass(1000); }
  assert.equal(p.sent.length, 1);
  const both = [...own(p.KTLocal.picturesOf('IMP', 'KAS')), ...own(p.KTLocal.picturesOf('IMP', 'NOV'))].map((f) => SITE + f);
  assert.deepEqual(p.sent[0].urls, both);
});

test('kt21: nothing is asked for offline, from disk, or without a service worker', async () => {
  for (const how of [{ onLine: false }, { protocol: 'file:' }, { serviceWorker: false }]) {
    const p = await boot('killteam.html', how);
    p.KTLocal.getKillteam('IMP', 'KAS');
    await p.start();
    await p.pass(5000);
    assert.deepEqual(p.sent, [], JSON.stringify(how));
  }
});

// ---------- which pictures the app asks for ----------

test('the app: the pictures of the Factions page, each once and each there', () => {
  for (const [name, count] of [['kt18-battlescribe', 33], ['kt24-ktdash', 62]] as const) {
    const pack = JSON.parse(read(`data/${name}.json`)) as DataPack;
    const index = indexPictures([pack]);
    assert.equal(index.length, count);
    assert.equal(new Set(index).size, count);
    assert.deepEqual(indexPictures([pack, pack]), index);
    for (const team of pack.teams) {
      const own = teamPictures(team);
      assert.equal(new Set(own).size, own.length);
      assert.equal(new Set(team.operatives.map((o) => o.portrait).filter(Boolean)).size, own.length);
      for (const p of own) assert.ok(existsSync(file(`img/portraits/${p}`)), p);
    }
    for (const p of index) assert.ok(existsSync(file(`img/portraits/${p}`)), p);
  }
  assert.deepEqual(indexPictures([]), []);
});

// ---------- "Save All" in Settings ----------

const PACKS = { kt18: 'kt18-battlescribe', kt24: 'kt24-ktdash' };
const packOf = (e: keyof typeof PACKS) => JSON.parse(read(`data/${PACKS[e]}.json`)) as DataPack;
/** Every file under a folder, spelled as it is on disk: Windows finds a name in the wrong case, the live site does not. */
const onDisk = (dir: string) => new Set(readdirSync(file(dir), { recursive: true }).map((f) => String(f).replaceAll('\\', '/')));
const bytesOf = (files: string[]) => files.reduce((sum, f) => sum + statSync(file(f)).size, 0);
const nearest5 = (bytes: number) => Math.round(bytes / 5e6) * 5;

test('every picture of an edition, each once, spelled as on disk, and its size about right', () => {
  const portraits = onDisk('img/portraits/');
  const lists = {
    kt18: allPictures([packOf('kt18')]).map((p) => `img/portraits/${p}`),
    kt24: allPictures([packOf('kt24')]).map((p) => `img/portraits/${p}`),
    kt21: own(oldPages().KTLocal.picturesOf('all')),
  };
  assert.deepEqual(Object.values(lists).map((l) => l.length), [455, 588, 488]);
  for (const list of Object.values(lists)) {
    assert.equal(new Set(list).size, list.length);
    for (const p of list) assert.ok(portraits.has(p.replace('img/portraits/', '')), p);
    assert.equal(aboutMB(list.length, PORTRAIT_BYTES), nearest5(bytesOf(list)));
  }
  for (const e of ['kt18', 'kt24'] as const) {
    const pack = packOf(e);
    const listed = new Set(lists[e]);
    for (const p of [...indexPictures([pack]), ...pack.teams.flatMap(teamPictures)]) assert.ok(listed.has(`img/portraits/${p}`), p);
  }
  const { KTLocal } = oldPages();
  const kt21 = new Set(lists.kt21);
  for (const p of [...own(KTLocal.picturesOf()), ...own(KTLocal.picturesOf('IMP', 'KAS'))]) assert.ok(kt21.has(p), p);
  // The old page has its numbers written into its text
  assert.ok(read('settings.html').includes(`Every picture of Kill Team 2021: ${lists.kt21.length} pictures, about ${aboutMB(lists.kt21.length, PORTRAIT_BYTES)} MB`));
});

test('the Painting list is the photos in img/painting, and its size about right', () => {
  const files = photoFiles().map((f) => `${f}.webp`);
  assert.deepEqual([...files].sort(), [...onDisk('img/painting/')].sort());
  assert.equal(aboutMB(files.length, PAINTING_BYTES), nearest5(bytesOf(files.map((f) => `img/painting/${f}`))));
});

test('a size is rounded to the nearest 5 MB, and never to nothing', () => {
  assert.deepEqual([454, 490, 580].map((n) => aboutMB(n, PORTRAIT_BYTES)), [25, 25, 30]);
  assert.equal(aboutMB(860, PAINTING_BYTES), 30);
  assert.equal(aboutMB(3, PORTRAIT_BYTES), 5);
});

test('the pages and the worker mean the same pictures cache', () => {
  for (const f of ['kt-app/src/ui/offline.ts', 'js/offline-boot.js']) {
    assert.deepEqual([...read(f).matchAll(/'(ktdash-media-[^']*)'/g)].map((m) => m[1]), [MEDIA], f);
  }
});

test('what a row says', () => {
  const say = (kept: number | null, phase: Parameters<typeof pictureStatus>[0]['phase'], online = true) => pictureStatus({ kept, phase, total: 580, need: 30 }, online);
  assert.equal(say(null, 'idle'), '…');
  assert.equal(say(0, 'idle'), '0 of 580 saved');
  assert.equal(say(132, 'saving'), '132 of 580 saved');
  assert.equal(say(132, 'saving', false), '132 of 580 saved');
  assert.equal(say(580, 'idle'), 'All saved');
  assert.equal(say(580, 'idle', false), 'All saved');
  assert.equal(say(132, 'idle', false), '132 of 580 saved. Needs a connection.');
  assert.equal(say(568, 'failed'), '12 could not be saved. Check your connection and the free space on this device, then try again.');
  assert.equal(say(568, 'full'), 'Not enough room on this device.');
  assert.equal(say(0, 'noRoom'), 'Not enough room on this device: about 30 MB needed.');
  assert.equal(say(132, 'stopped'), 'Stopped at 132 of 580.');
});

/** The old Settings page with its block, a pictures cache, and a worker the test plays itself. */
async function oldSettings({ onLine = true, estimate = { usage: 0, quota: 1e10 }, kept = [] as string[], ready = true, register = async (): Promise<unknown> => undefined } = {}) {
  const el = () => ({ hidden: false, disabled: false, textContent: '', live: '', setAttribute(name: string, to: string) { assert.equal(name, 'aria-live'); this.live = to; } });
  const parts = { status: el(), save: el(), remove: el() };
  type Part = keyof typeof parts;
  const box = { hidden: true, querySelector: (q: string) => parts[/^\[data-pictures="(\w+)"\]$/.exec(q)![1] as Part] };
  const store = new Set([`${SITE}maps/1.jpg`, `${SITE}img/painting/x.webp`, ...kept]);
  const jobs: Posted[] = [];
  const asked: string[] = [];
  /** What the page itself tries to store, and whether the device refuses it. */
  const device = { full: false, tried: [] as string[] };
  const page = await boot('settings.html', {
    ids: { picturesBox: box },
    extra: {
      confirm: (q: string) => { asked.push(q); return asked.length > 1; }, // the first time: Cancel
      caches: { has: async () => true, open: async () => ({ 
        keys: async () => [...store].map((url) => ({ url })),
        delete: async (r: string | { url: string }) => store.delete(typeof r === 'string' ? r : r.url),
        put: async (url: string) => { device.tried.push(url); if (device.full) throw new Error('QuotaExceededError'); store.add(url); },
      }) },
      navigator: {
        onLine, userAgent: '', storage: { estimate: async () => estimate, persist: async () => true },
        serviceWorker: { register, ready: ready ? Promise.resolve({ active: { postMessage: (m: { urls: string[] }, ports: Port[]) => jobs.push({ urls: own(m.urls), port: ports[0] }) } }) : new Promise(() => undefined) },
      },
    },
  });
  await page.start();
  await page.happens('load');
  const press = (part: 'save' | 'remove') => (parts[part].disabled ? assert.fail(`${part} is disabled`) : page.happens('click', { target: { closest: () => ({ getAttribute: () => part }) } }));
  const tell = async (job: Posted, data: Progress) => { job.port.onmessage?.({ data }); await page.pass(500); };
  return { ...page, box, parts, store, jobs, asked, device, press, tell, all: own(page.KTLocal.picturesOf('all')).map((f) => SITE + f) };
}

test('kt21 Settings: Save All sends every picture, counts what is kept, and offers what is missing again', async () => {
  const p = await oldSettings();
  assert.equal(p.box.hidden, false);
  assert.equal(p.parts.status.textContent, '0 of 488 saved');
  p.jobs.length = 0; // the Factions pictures
  await p.press('save');
  assert.equal(p.jobs.length, 1);
  assert.deepEqual(p.jobs[0].urls, p.all);
  assert.equal(p.parts.save.disabled, true);
  assert.equal(p.parts.remove.disabled, true);
  p.all.slice(0, 132).forEach((u) => p.store.add(u));
  await p.tell(p.jobs[0], { done: 132, total: 488, failed: 0 });
  assert.equal(p.parts.status.textContent, '132 of 488 saved');
  p.all.slice(0, 476).forEach((u) => p.store.add(u));
  await p.tell(p.jobs[0], { done: 476, total: 488, failed: 12, finished: true });
  assert.equal(p.parts.status.textContent, '12 could not be saved. Check your connection and the free space on this device, then try again.');
  assert.equal(p.parts.save.textContent, 'Try Again');
  await p.press('save');
  assert.deepEqual(p.jobs[1].urls, p.all);
  p.all.forEach((u) => p.store.add(u));
  await p.tell(p.jobs[1], { done: 488, total: 488, failed: 0, finished: true });
  assert.equal(p.parts.status.textContent, 'All saved');
  assert.equal(p.parts.save.disabled, true);
});

test('kt21 Settings: a save that goes quiet is "stopped", and goes on when the worker answers after all', async () => {
  const p = await oldSettings();
  await p.press('save');
  const job = p.jobs.at(-1)!;
  p.store.add(p.all[0]);
  await p.pass(29000);
  assert.equal(p.parts.save.disabled, true);
  await p.pass(5000); // 30 seconds after the picture was seen to arrive
  assert.equal(p.parts.status.textContent, 'Stopped at 1 of 488.');
  assert.equal(p.parts.save.textContent, 'Try Again');
  p.store.add(p.all[1]);
  await p.tell(job, { done: 2, total: 488, failed: 0 });
  assert.equal(p.parts.status.textContent, '2 of 488 saved');
  // Back from another app: a few seconds are enough to see whether the worker still lives
  await p.happens('visibilitychange');
  await p.pass(6000);
  assert.equal(p.parts.status.textContent, 'Stopped at 2 of 488.');
});

test('kt21 Settings: no save without room or a connection, and no buttons without a worker', async () => {
  const full = await oldSettings({ estimate: { usage: 6e7, quota: 1e8 } }); // 60 + 30 of 90 MB would just fit, 60 + 30.0001 not
  await full.press('save');
  assert.equal(full.parts.save.disabled, true, 'exactly 90% is allowed');
  const over = await oldSettings({ estimate: { usage: 6.1e7, quota: 1e8 } });
  over.jobs.length = 0;
  await over.press('save');
  assert.equal(over.jobs.length, 0);
  assert.equal(over.parts.status.textContent, 'Not enough room on this device: about 25 MB needed.');
  const offline = await oldSettings({ onLine: false });
  assert.equal(offline.parts.status.textContent, '0 of 488 saved. Needs a connection.');
  assert.ok(offline.parts.save.disabled && offline.parts.remove.disabled);
  const none = await oldSettings({ ready: false, register: async () => { throw new Error('refused'); } });
  assert.equal(none.parts.status.textContent, "Pictures can't be saved in this browser.");
  assert.ok(none.parts.save.hidden && none.parts.remove.hidden);
});

test('kt21 Settings: Remove asks first, and leaves maps alone', async () => {
  const p = await oldSettings({ kept: [portrait('A')] });
  await p.press('remove');
  assert.equal(p.store.size, 3);
  await p.press('remove');
  assert.match(p.asked[0], /of all editions and Painting\? Maps you have opened, rosters, games and schemes stay\.$/);
  assert.deepEqual([...p.store], [`${SITE}maps/1.jpg`]);
  assert.equal(p.parts.status.textContent, '0 of 488 saved');
});

test('kt21 Settings: a device that refuses to store is told apart from a bad connection, and nothing is downloaded for it again', async () => {
  const p = await oldSettings(); // the estimate shows plenty of room
  p.jobs.length = 0;
  await p.press('save');
  p.device.full = true;
  await p.tell(p.jobs[0], { done: 0, total: 488, failed: 488, finished: true });
  assert.equal(p.parts.status.textContent, 'Not enough room on this device.');
  await p.press('save');
  assert.equal(p.jobs.length, 1);
  assert.equal(p.parts.status.textContent, 'Not enough room on this device.');
  p.device.full = false;
  await p.press('save');
  assert.equal(p.jobs.length, 2);
  // What was tried is no picture, and it is gone again
  assert.ok(p.device.tried.length > 0 && p.device.tried.every((u) => u.startsWith(SITE) && !/\/(img|maps)\//.test(u) && !p.store.has(u)));
});

test('kt21 Settings: the number follows a save this page did not start, also after Remove', async () => {
  const p = await oldSettings();
  p.store.add(p.all[0]);
  await p.pass(4000);
  assert.equal(p.parts.status.textContent, '1 of 488 saved');
  await p.pass(20000); // quiet: it stops looking
  p.store.add(p.all[1]);
  await p.pass(20000);
  assert.equal(p.parts.status.textContent, '1 of 488 saved');
  p.asked.push('cancelled before');
  await p.press('remove');
  assert.equal(p.parts.status.textContent, '0 of 488 saved');
  for (let i = 0; i < 6; i += 1) { p.store.add(p.all[i]); await p.pass(7000); }
  assert.equal(p.parts.status.textContent, '6 of 488 saved');
});

test('kt21 Settings: a save that waits behind one of the app is not "stopped" while pictures keep coming', async () => {
  const p = await oldSettings();
  await p.pass(20000);
  await p.press('save');
  for (let i = 0; i < 4; i += 1) { p.store.add(`${SITE}img/painting/${i}.webp`); await p.pass(25000); }
  assert.equal(p.parts.status.textContent, '0 of 488 saved');
  assert.equal(p.parts.save.disabled, true);
  await p.pass(40000);
  assert.equal(p.parts.status.textContent, 'Stopped at 0 of 488.');
});

test('kt21 Settings: "can\'t be saved" only once the worker has failed, not while it is being installed', async () => {
  const states: (() => void)[] = [];
  const installing = { state: 'installing', addEventListener: (_: string, fn: () => void) => { states.push(fn); } };
  const reg: { installing: object | null } = { installing };
  const p = await oldSettings({ ready: false, register: async () => reg });
  await p.pass(120000);
  assert.equal(p.parts.status.textContent, 'Getting ready...');
  assert.ok(p.parts.save.disabled && !p.parts.save.hidden);
  installing.state = 'redundant';
  reg.installing = null;
  states.forEach((fn) => fn());
  assert.equal(p.parts.status.textContent, "Pictures can't be saved in this browser.");
  // A browser that never answers at all
  const silent = await oldSettings({ ready: false, register: () => new Promise(() => undefined) });
  await silent.pass(50000);
  assert.equal(silent.parts.status.textContent, 'Getting ready...');
  await silent.pass(15000);
  assert.equal(silent.parts.status.textContent, "Pictures can't be saved in this browser.");
});

test('kt21 Settings: a screen reader is not read every number during a save', async () => {
  const p = await oldSettings();
  assert.equal(p.parts.status.live, 'polite');
  await p.press('save');
  assert.equal(p.parts.status.live, 'off');
  await p.tell(p.jobs.at(-1)!, { done: 0, total: 488, failed: 488, finished: true });
  assert.equal(p.parts.status.live, 'polite');
});
