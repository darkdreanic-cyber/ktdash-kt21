// A test browser built on WebKit, the engine under Safari, with the calls of edge.mjs. It is NOT an iPhone and NOT Safari: README.md, "The stand-in for Safari".
//   import { startWebkit } from './webkit.mjs'; the rest as in a script with edge.mjs: newContext, page, open, click, read, close
// The engine and Playwright, which drives it, live outside both repositories (ENGINE). This file never fetches them.
import { existsSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { loosened, readLimits, waitForRoom } from './edge.mjs';
import { end, forget, look, record, say, scratch, sleep, stillThere, take, withChildren } from './common.mjs';

/** Where the engine lives; KTDASH_WEBKIT names another folder, for the self-test. */
export const ENGINE = 'G:/Claude Code Environment/webkit-env';
/** The sentence a report may use, word for word; who looked at the pictures puts the number in the gap, 0 too. "Checked on Safari", "works on the iPhone" and "no Safari-only fault" are wrong. */
export const MAY_SAY = ({ version, pages, sizes, looks, compared }) => `Compared with Edge in a test browser on Windows (WebKit ${version}, not Safari and not an iPhone): ${pages} pages at ${sizes.join(' and ')}, look ${looks.join(' and ')}; ${compared} pairs measured, ___ pairs of pictures looked at by eye. It says nothing about the Home Screen app, iOS, its fonts and text size, a real finger, or the offline worker.`;
const LATE = 60_000;

const fromHere = (url) => !/^(https?|wss?):/i.test(url) || new URL(url).hostname === '127.0.0.1';
const late = (promise, what, ms = LATE) => {
  let clock;
  return Promise.race([promise, new Promise((_, no) => { clock = setTimeout(() => no(new Error(`WebKit did not answer ${what} within ${ms / 1000} seconds`)), ms); })]).finally(() => clearTimeout(clock));
};

/** Playwright from the engine's folder; an error that says what is missing and that nothing is fetched. PrintDeps.exe is Playwright's own, used once a month: without it its text tells the reader to download it. */
export function findWebkit(folder = process.env.KTDASH_WEBKIT || ENGINE) {
  const missing = ['node_modules/playwright/package.json', 'browsers/winldd-1007/PrintDeps.exe'].filter((f) => !existsSync(`${folder}/${f}`));
  if (missing.length) throw new Error(`The stand-in for Safari is not on this PC: ${folder} has no ${missing.join(' and no ')}. Nothing is fetched: ask the architect.`);
  process.env.PLAYWRIGHT_BROWSERS_PATH = `${folder}/browsers`;
  const { webkit } = createRequire(`${folder}/`)('playwright');
  if (!existsSync(webkit.executablePath())) throw new Error(`The stand-in for Safari is not whole: ${webkit.executablePath()} is missing. Nothing is fetched: ask the architect.`);
  return webkit;
}

/**
 * The way out. WebKit is told that every address but 127.0.0.1 lies behind a proxy, and the proxy is this: it writes down what was
 * asked for, refuses it and passes nothing on. So pages, frames, workers and the offline worker are held. Sound and film are not:
 * on Windows a player of Windows fetches them, and it does not know the proxy. They are refused before that, our own too, by two
 * locks. The policy (NO_MEDIA) holds every document, a film opened as a page or a frame too. And no page gets a real player: with
 * NO_PLAYER a tag is a plain element, and NO_MEDIA puts a plain one in the place of `new Audio()`, which that setting leaves alone.
 */
async function wall(outside) {
  const sockets = new Set();
  const note = (url) => outside.push({ url, by: 'the wall' });
  const server = createServer((q, r) => { note(q.url); r.writeHead(403, { connection: 'close' }).end(); });
  server.on('connect', (q, socket) => { note(`https://${q.url}`); socket.on('error', () => {}); socket.end('HTTP/1.1 403 Forbidden\r\nconnection: close\r\n\r\n'); });
  server.on('upgrade', (q, socket) => { note(q.url); socket.on('error', () => {}); socket.end('HTTP/1.1 403 Forbidden\r\n\r\n'); });
  server.on('connection', (s) => { sockets.add(s); s.on('close', () => sockets.delete(s)); });
  await new Promise((done, no) => { server.once('error', no); server.listen(0, '127.0.0.1', done); });
  return { address: `http://127.0.0.1:${server.address().port}`, close: () => new Promise((done) => { server.close(done); for (const s of sockets) s.destroy(); }) };
}

const NO_PLAYER = '--webkit-settings={"MediaEnabled":false}';
const ASKS = 'ktdash-media-asks ';
/* Runs in each document before anything of it is read. The tags are plain elements (NO_PLAYER), so the browser says nothing of them: this tells their addresses, through the console */
const NO_MEDIA = `(() => {
  const tell = console.debug.bind(console);
  const make = (name) => document.createElementNS('http://www.w3.org/1999/xhtml', name);
  const say = (src) => { try { tell('${ASKS}' + new URL(src, document.baseURI).href); } catch { /* no address */ } };
  globalThis.Audio = function Audio(src) { const e = make('audio'); if (src !== undefined) { e.setAttribute('src', src); say(src); } return e; };
  // A policy counts only from the head of a page, and a drawing, an XML file or a film has none. So the document gets a page with a head for a moment; the policy stays when that is gone
  const rule = make('meta'), head = make('head'), page = make('html'), was = document.documentElement;
  rule.httpEquiv = 'Content-Security-Policy'; rule.content = "media-src 'none'"; page.append(head);
  if (was) was.replaceWith(page); else document.append(page);
  head.append(rule);
  if (was) page.replaceWith(was); else page.remove();
  const told = new WeakMap();
  new MutationObserver(() => {
    for (const e of document.querySelectorAll('audio[src], video[src], audio source[src], video source[src]')) {
      const src = e.getAttribute('src'); if (told.get(e) === src) continue;
      told.set(e, src); say(src);
    }
  }).observe(document, { childList: true, subtree: true, attributes: true, attributeFilter: ['src'] });
})()`;
/** The address that a line of NO_MEDIA in the console tells */
const mediaIn = (text) => (text.startsWith(ASKS) ? text.slice(ASKS.length) : undefined);

/** Starts the browser: one at a time on the whole PC, and only when edge.mjs would start one too. */
export async function startWebkit({ scratch: label, limits = {}, measure } = {}) {
  const folder = scratch(label);
  const wanted = readLimits(limits);
  const webkit = findWebkit();
  let free; let told = false;
  for (const start = performance.now(); !(free = await take('webkit'));) {
    if ((performance.now() - start) / 1000 > wanted.giveUp) throw new Error('No browser was started: another stand-in for Safari is running on this PC, and there is never more than one.');
    if (!told) { told = true; say('Waiting: another stand-in for Safari is running on this PC, and there is never more than one.'); }
    await sleep(500);
  }
  let room; let out; let core;
  try {
    room = await waitForRoom(wanted, measure, undefined, folder);
    const loose = loosened(wanted, measure);
    if (loose.length) say(`WARNING: the guard that keeps this PC from freezing is loosened for this browser: ${loose.join('; ')}.`);
    const outside = [];
    out = await wall(outside);
    // Of this process, not only of the browser: Playwright itself makes the profile, and would make it on drive C
    process.env.TEMP = process.env.TMP = `${folder}/tmp`;
    core = await webkit.launch({ args: [NO_PLAYER], proxy: { server: out.address, bypass: '127.0.0.1' }, timeout: LATE });
    const root = (await look()).processes.find((p) => p.parent === process.pid && p.name === 'Playwright.exe');
    if (!root) throw new Error('The process of WebKit was not found, so it could not be put on the list');
    await record(folder, root.pid, 'webkit');
    const guard = { limits: { processes: wanted.processes, memory: wanted.memory }, saw: { processes: room.browsers, memory: room.memory }, waited: room.waited, ...(loose.length ? { LOOSENED: loose } : {}) };
    return new Browser({ core, root, out, free, folder, guard, outside, version: `WebKit ${core.version()}` });
  } catch (e) {
    await core?.close().catch(() => {});
    await out?.close();
    await free();
    throw e;
  } finally { await room?.release(); }
}

class Browser {
  pages = new Set();
  /** Which folder a server serves is asked by edge.mjs; here nobody asks, so nothing is claimed */
  servers = [];
  constructor(given) { Object.assign(this, given); }
  foreign() { return []; }
  async newContext() { return { own: undefined }; }
  async page({ context = this.usual ??= { own: undefined }, ...size } = {}) {
    const page = new Page(this, context);
    this.pages.add(page);
    if (size.width) await page.size(size.width, size.height, size);
    return page;
  }
  async closeContext(context) {
    await context.own?.close();
    for (const p of this.pages) if (p.context === context) this.pages.delete(p);
  }
  async close() { return this.closed ??= this.#finish(); }
  async #finish() {
    const seen = await look();
    const list = seen.processes.some((p) => p.pid === this.root.pid && p.started === this.root.started) ? withChildren(this.root, seen.processes) : [];
    await late(this.core.close(), 'its end', 10_000).catch(() => {});
    let after = await look();
    for (let i = 0; i < 5 && stillThere(list, after.processes).length; i++) { await sleep(300); after = await look(); }
    const left = await end(list, after);
    await this.out.close();
    await this.free();
    if (left.length) throw new Error(`These processes of WebKit could not be stopped: ${left.map((p) => p.pid).join(', ')}`);
    forget(this.folder, this.root.pid);
    return { processes: list.map((p) => p.pid).sort((a, b) => a - b), left: 0, guard: this.guard, outside: this.outside, servers: [] };
  }
}

const KEYS = { ' ': 'Space' };

export class Page {
  errors = []; requests = new Map(); outside = []; workerErrors = []; dialogs = [];
  answer = true;
  #first = []; #busy = new Set(); #bypass = false; #n = 0;
  constructor(browser, context) { Object.assign(this, { browser, context }); }

  /** Finger or mouse, and past the offline worker or not, belong to a context from its first page on: here they cannot change later. */
  async size(width, height, { touch = false, scale = 1 } = {}) {
    if (this.tab && touch !== this.touch) throw new Error('This context has begun with the other kind of input (finger or mouse): give each size a context of its own (--lanes 2, or one size in a run)');
    Object.assign(this, { width, height, touch, scale });
    if (this.tab) await this.tab.setViewportSize({ width, height });
  }
  async before(script) { if (this.tab) await this.tab.addInitScript(script); else this.#first.push(script); }
  async bypassWorker(bypass = true) { if (this.tab && bypass !== this.#bypass) throw new Error('Say bypassWorker before the first open'); this.#bypass = bypass; }

  async #make() {
    if (this.tab) return;
    if (!this.context.own) { this.context.own = await this.browser.core.newContext({ viewport: { width: this.width ?? 1280, height: this.height ?? 800 }, hasTouch: !!this.touch, isMobile: !!this.touch, deviceScaleFactor: this.scale ?? 1, serviceWorkers: this.#bypass ? 'block' : 'allow' }); await this.context.own.addInitScript(NO_MEDIA); }
    const tab = this.tab = await this.context.own.newPage();
    tab.setDefaultTimeout(LATE);
    for (const s of this.#first) await tab.addInitScript(s);
    tab.on('pageerror', (e) => this.errors.push(`${e.name}: ${e.message}`.split('\n')[0]));
    const away = (url) => { this.outside.push(url); this.browser.outside.push({ url, by: this.address }); };
    tab.on('console', (m) => { const media = mediaIn(m.text()); if (media && !fromHere(media)) away(media); if (m.type() === 'error') this.errors.push(`${m.text()} ${m.location()?.url ?? ''}`.trim()); });
    tab.on('dialog', (d) => { this.dialogs.push(d.message()); const a = typeof this.answer === 'function' ? this.answer(d.message()) : this.answer; (a === false ? d.dismiss() : d.accept(typeof a === 'string' ? a : undefined)).catch(() => {}); });
    tab.on('request', (q) => { const url = q.url(); if (!/^(http|ws)/.test(url)) return; const entry = { url, type: q.resourceType(), main: q.isNavigationRequest() && q.frame() === tab.mainFrame() }; this.requests.set(q, entry); this.#busy.add(q); this.heard = performance.now(); if (!fromHere(url)) away(url); });
    tab.on('response', (r) => { Object.assign(this.requests.get(r.request()) ?? {}, { status: r.status(), worker: r.fromServiceWorker() }); });
    const over = (q, failed) => { if (failed) Object.assign(this.requests.get(q) ?? {}, { failed }); this.#busy.delete(q); this.heard = performance.now(); };
    tab.on('requestfinished', (q) => over(q));
    tab.on('requestfailed', (q) => over(q, q.failure()?.errorText ?? 'failed'));
    tab.on('crash', () => { this.crashed = true; });
  }

  async evaluate(what, ...args) {
    await this.#make();
    if (this.crashed) throw new Error('The page was closed or crashed');
    return late(this.tab.evaluate(typeof what === 'function' ? `(${what})(...${JSON.stringify(args)})` : what), String(what).slice(0, 80));
  }
  /** Playwright gives no world of its own to scripts from outside: this reads in the page's own, unlike edge.mjs */
  read(what, ...args) { return this.evaluate(what, ...args); }

  async open(address, options = {}) {
    if (!URL.canParse(address) || new URL(address).protocol !== 'http:' || new URL(address).hostname !== '127.0.0.1') throw new Error(`${address} is not an address on http://127.0.0.1: a check opens nothing else`);
    await this.#make();
    await this.tab.goto('about:blank');
    this.errors.length = this.outside.length = 0; this.requests.clear(); this.#busy.clear();
    this.address = address;
    await this.tab.goto(address, { waitUntil: 'commit' }).catch((e) => { throw new Error(`${address} did not load: ${e.message.split('\n')[0]}`); });
    return this.quiet(options);
  }
  async reload(options = {}) { this.errors.length = this.outside.length = 0; this.requests.clear(); this.#busy.clear(); await this.tab.reload({ waitUntil: 'commit' }); return this.quiet(options); }

  /** As in edge.mjs: complete, fonts there, no request under way, nothing changing for `ms`, no line "Loading ...". */
  async quiet({ ms = 400, timeout = 20_000, status = true } = {}) {
    const start = performance.now();
    for (let why = ''; ;) {
      const asked = performance.now();
      const now = await this.evaluate(`(() => { const k = Symbol.for('ktdash-quiet'); if (!globalThis[k]) { const m = globalThis[k] = { at: performance.now() }; new MutationObserver(() => { m.at = performance.now(); }).observe(document, { subtree: true, childList: true, attributes: true, characterData: true }); }
        return { ready: document.readyState === 'complete' && document.fonts.status === 'loaded', still: performance.now() - globalThis[k].at, at: location.href, loading: (document.body?.innerText.match(/^\\s*Loading( [\\w ]+)?(\\.\\.\\.|…)\\s*$/m) ?? [''])[0].trim() }; })()`).catch((e) => { if (/crashed|WebKit did not/.test(e.message)) throw e; return { why: 'its document is being replaced' }; });
      why = now.why ?? (!now.ready ? 'its document is not complete' : now.loading ? `it says "${now.loading}"` : this.#busy.size ? `it waits for ${[...this.#busy].slice(0, 3).map((q) => q.url()).join(', ')}` : now.still < ms ? 'it keeps changing' : asked - (this.heard ?? 0) < ms ? 'it keeps asking for files' : '');
      if (!why) {
        const main = [...this.requests.values()].findLast((r) => r.main);
        if (status && (!main?.status || main.status >= 400)) throw new Error(`${this.address} did not load: ${main ? `${main.url} answered ${main.status ?? main.failed}` : 'no answer was seen'}`);
        this.at = now.at;
        return { at: now.at, status: main?.status };
      }
      if (performance.now() - start > timeout) throw new Error(`${this.address} did not become quiet in ${timeout / 1000} seconds: ${why}`);
      await sleep(60);
    }
  }
  workerSettled() { return this.until('(async () => !(await navigator.serviceWorker?.getRegistrations() ?? []).some((r) => r.installing))()', { timeout: LATE }); }
  async until(expression, { timeout = 15_000 } = {}) {
    const start = performance.now();
    for (let error; ;) {
      try { const value = await this.evaluate(expression); if (value) return value; error = undefined; } catch (e) { error = e; if (/crashed|WebKit did not/.test(e.message)) throw e; }
      if (performance.now() - start > timeout) throw new Error(`Never came true: ${expression}${error ? ` (${error.message})` : ''}`);
      await sleep(50);
    }
  }
  async front() { await this.#make(); await this.tab.bringToFront(); }
  async scrollThrough() {
    await this.evaluate(async () => {
      const step = () => new Promise((done) => { requestAnimationFrame(() => requestAnimationFrame(done)); });
      for (let y = 0; y < document.documentElement.scrollHeight; y += innerHeight) { scrollTo({ top: y, behavior: 'instant' }); await step(); }
      scrollTo({ top: 0, behavior: 'instant' });
      await step();
    });
  }
  picture(clip) { return this.tab.screenshot({ type: 'png', ...(clip ? { clip } : {}) }); }
  /** One picture of the whole page; of one higher than 32,000 points, which WebKit refuses, a picture of each window height (what stays at its place on the window is then in each). */
  async wholePicture() {
    const high = await this.evaluate('document.documentElement.scrollHeight');
    if (high <= 32_000) return [{ y: 0, png: await this.tab.screenshot({ type: 'png', fullPage: true }) }];
    const parts = [];
    for (let y = 0; y < high; y += this.height) { await this.evaluate(`scrollTo({ top: ${y}, behavior: 'instant' })`); parts.push({ y, png: await this.picture() }); }
    await this.evaluate("scrollTo({ top: 0, behavior: 'instant' })");
    return parts;
  }

  async clickAt(x, y) { await this.front(); if (this.touch) await this.tab.touchscreen.tap(x, y); else await this.tab.mouse.click(x, y); }
  /** Scrolls the target to the middle, waits until it stands still, refuses a covered one, and taps its middle. Unlike edge.mjs it does not say what was hit. */
  async click(what) {
    const element = typeof what === 'function' ? `(${what})()` : /^[(\[]?(document|window|\[\.\.\.)/.test(what) ? what : `document.querySelector(${JSON.stringify(what)})`;
    const at = await this.evaluate(`(async () => { const frame = () => new Promise((done) => { requestAnimationFrame(() => requestAnimationFrame(done)); });
      let e, r, last = '', calm = 0;
      for (let i = 0; calm < 3; i++) { if (i > 100) return { no: 'it keeps moving' }; e = ${element}; if (!e) return { no: 'it is not there' }; e.scrollIntoView({ block: 'center', behavior: 'instant' }); await frame();
        r = [...e.getClientRects()].find((r) => r.width && r.height); if (!r) return { no: 'it is not visible' }; const now = [r.x, r.y, r.width, r.height].map(Math.round).join(); calm = now === last ? calm + 1 : 0; last = now; }
      const x = r.x + r.width / 2, y = r.y + r.height / 2, top = document.elementFromPoint(x, y);
      if (!top || !(e.contains(top) || top.contains(e))) return { no: 'something lies over it: ' + (top ? top.outerHTML.slice(0, 100) : 'the edge of the window') };
      return { x, y }; })()`);
    if (at.no) throw new Error(`Cannot click ${what}: ${at.no}`);
    await this.clickAt(at.x, at.y);
    await sleep(60);
  }
  async type(text) { await this.tab.keyboard.type(text); }
  async key(name) { await this.tab.keyboard.press(KEYS[name] ?? name); }
  /** Print look, or more contrast: `{ media: 'print' }`, `{ contrast: 'more' }`, `{ reducedMotion: 'reduce' }`; `null` takes it back. */
  async look(media) { await this.#make(); await this.tab.emulateMedia(media); }
  send(method) { throw new Error(`The stand-in for Safari does not know ${method}: that call belongs to Edge's own protocol. Do this check in Edge`); }
  async close() { this.browser.pages.delete(this); await this.tab?.close(); }
}
for (const name of ['hold', 'fail', 'slow']) Page.prototype[name] = function () { return this.send(`page.${name}`); };
