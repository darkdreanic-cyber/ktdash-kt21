// Headless Microsoft Edge for checks: a throwaway profile in the scratch folder, signed in to nothing, and never too many at once.
//   node edge.mjs <address> [--size 390x844] [--picture <file.png>] [--scratch <label>] [--max-edge 120] [--max-memory 75]
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { ROOT, browserProcesses, cli, end, forget, isInside, isTaken, look, plain, profileOf, real, record, recorded, say, scratch, slashes, sleep, stillThere, take, withChildren } from './common.mjs';
import { isAbsolute } from 'node:path';
import { whoServes } from './serve.mjs';

/** When a browser may start: at most `processes` Edge processes on the PC and `memory` per cent of its memory promised. Looks again every `every` seconds, for `giveUp` seconds. */
export const LIMITS = { processes: 120, memory: 75, every: 30, giveUp: 600 };
const AT_ONCE = 2;
// The frames and workers of a page. Its offline worker is left out: the browser reports that one itself, and it belongs to no single page
const BELOW_PAGE = { autoAttach: true, waitForDebuggerOnStart: true, flatten: true, filter: [{ type: 'service_worker', exclude: true }, {}] };
const WORLD = 'ktdash-check';
/**
 * The flags of every start. Without the first three the throwaway profile signs in to the Windows account and syncs with
 * Lawrence's own Edge. The other three features turned off are what Edge itself did on the network past the host rule below:
 * its library for accounts (OneAuth) held a connection to Microsoft open, and it listened for screens to cast to.
 */
export const FLAGS = [
  '--disable-sync', '--disable-features=msImplicitSignin,msEdgeImplicitSignin,msOneAuthWAM,msForceOneAuthWAM,MediaRouter', '--no-first-run',
  '--headless=new', '--no-default-browser-check', '--disable-background-networking', '--disable-component-update',
  // Edge's own built-in extensions: without them a browser is 8 processes, not 15
  '--disable-component-extensions-with-background-pages',
  // A page or worker that asks for another host by its name gets no answer, and the request is reported in `outside`. What Edge asks for
  // by itself is not in `outside`; this rule stops only the part of it that goes through the web engine
  '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1', '--force-color-profile=srgb', '--remote-debugging-pipe',
];

export function findEdge() {
  const places = [process.env['ProgramFiles(x86)'], process.env.ProgramFiles, process.env.LOCALAPPDATA].filter(Boolean).map((p) => `${p}/Microsoft/Edge/Application/msedge.exe`);
  const found = places.find((p) => existsSync(p));
  if (!found) throw new Error(`Microsoft Edge is not on this PC (looked in ${places.join(', ')})`);
  return found;
}

/** The limits of a start: the usual ones, with those the caller gives in their place. An error when one is not a number. */
export function readLimits(limits = {}) {
  const l = { ...LIMITS };
  for (const [k, v] of Object.entries(limits)) if (v !== undefined) l[k] = v === '' || v === null ? NaN : Number(v);
  for (const [k, v] of Object.entries(l)) if (!(k in LIMITS) || !Number.isFinite(v)) throw new Error(`"${k}: ${v}" is not a limit`);
  return l;
}

/** In what way a start is guarded less than usual; empty when it is not. */
export const loosened = (limits, measure = look) => [
  ...(limits.processes > LIMITS.processes ? [`up to ${limits.processes} Edge processes instead of ${LIMITS.processes}`] : []),
  ...(limits.memory > LIMITS.memory ? [`up to ${limits.memory}% of the memory instead of ${LIMITS.memory}%`] : []),
  ...(measure === look ? [] : ['the PC was looked at by a function of the caller, not by this tool']),
];

/**
 * How many of the Edge processes belong to browsers whose profile lies in the scratch folder, with their children, and how
 * many do not. Nothing when the look holds no processes or no folder is given. The paths are compared as text, with a slash
 * at the end of the folder, so that `WP-6` does not take the browsers of `WP-63`.
 */
function whose(processes, folder) {
  if (!processes || !folder) return undefined;
  const edges = processes.filter((p) => p.name.toLowerCase() === 'msedge.exe');
  const base = `${plain(folder)}/`;
  const roots = edges.filter((p) => { const at = profileOf(p.command); return at && isAbsolute(at) && plain(at).startsWith(base); });
  const own = new Set(roots.flatMap((p) => withChildren(p, processes)).filter((p) => p.name.toLowerCase() === 'msedge.exe').map((p) => p.pid));
  return { own: own.size, others: edges.length - own.size };
}

/**
 * Waits until the PC has room for a browser and gives back what it saw, with `release()` to call once the browser is up:
 * until then no other start on this PC gets past here, so two starts cannot both count the room the other is about to take.
 * `gate` is the name of the lock all starts share. `folder` is the scratch folder, to say whose the Edge processes are.
 */
export async function waitForRoom(limits = {}, measure = look, gate = 'start', folder) {
  const l = readLimits(limits);
  const start = performance.now();
  for (let looks = 1; ; looks++) {
    const release = await take(gate);
    let why = ['another check is starting its browser'];
    let next = 0.5;
    let counted = '';
    if (release) {
      try {
        const { browsers, memory, processes } = await measure();
        if (!Number.isFinite(browsers) || !Number.isFinite(memory)) throw new Error('The processes and the memory of this PC could not be read');
        why = [
          ...(browsers > l.processes ? [`${browsers} Edge processes are running (the limit is ${l.processes})`] : []),
          ...(memory > l.memory ? [`${memory}% of the memory Windows can promise is in use (the limit is ${l.memory}%)`] : []),
        ];
        const edges = whose(processes, folder);
        if (!why.length) return { looks, browsers, memory, ...edges, waited: Math.round((performance.now() - start) / 1000), release };
        if (edges) counted = ` Edge processes: ${edges.own} of this scratch folder, ${edges.others} of others.`;
        next = l.every;
      } catch (e) {
        await release();
        throw e;
      }
      await release();
    }
    if ((performance.now() - start) / 1000 + next > l.giveUp) throw new Error(`No browser was started: ${why.join(' and ')}, and that did not change in ${l.giveUp} seconds. Try again later, or see what is running.${counted}`);
    if (release) say(`Waiting ${next} seconds: ${why.join(' and ')}.${counted}`);
    await sleep(next * 1000);
  }
}

/** At most two browsers at once for one scratch folder, whichever tool or process starts them. */
const mine = new Set();
async function takeSlot(folder, giveUp) {
  const name = folder.toLowerCase().replace(/[^\w.-]+/g, '-');
  const start = performance.now();
  for (;;) {
    for (let n = 1; n <= AT_ONCE; n++) {
      const free = await take(`${name}-browser-${n}`);
      if (!free) continue;
      mine.add(name + n);
      // A command that passed its time limit runs on where nobody looks, and no tool can know that nobody waits for it: so it is said, and nothing is stopped
      for (let m = 1; m <= AT_ONCE; m++) if (!mine.has(name + m) && await isTaken(`${name}-browser-${m}`)) say(`NOTE: another browser of ${folder} is running, started by another process. A command that passed its time limit runs on in the background: see node stop.mjs --list`);
      return async () => { mine.delete(name + n); await free(); };
    }
    const why = `${AT_ONCE} browsers of the scratch folder ${folder} are running, and that is the most there may be. Close one first.`;
    if ([...mine].filter((m) => m.startsWith(name)).length >= AT_ONCE || (performance.now() - start) / 1000 > giveUp) throw new Error(`No browser was started: ${why}`);
    await sleep(500);
  }
}

/** Signs of a signed-in account in a profile, and which of its two files are not written yet. */
export function accountIn(profile) {
  const signs = [];
  const missing = [];
  for (const file of ['Local State', 'Default/Preferences']) {
    let data;
    try { data = JSON.parse(readFileSync(`${profile}/${file}`, 'utf8')); } catch { missing.push(file); continue; }
    const holds = (v) => (Array.isArray(v) ? v.length > 0 : Boolean(v));
    if (holds(data.account_info)) signs.push(`${file} holds account_info`);
    for (const [name, p] of Object.entries(data.profile?.info_cache ?? {})) {
      if (['user_name', 'gaia_id', 'is_consented_primary_account', 'edge_account_cid', 'edge_account_oid'].some((k) => holds(p[k]))) signs.push(`${file}: the profile ${name} is signed in`);
    }
  }
  return { signs, missing };
}

const matcher = (pattern) => (pattern instanceof RegExp ? (url) => pattern.test(url) : (url) => url.includes(pattern));
/** An error when the profile is signed in to an account, or when a file that would show it is missing. */
export function checkClean(profile) {
  const { signs, missing } = accountIn(profile);
  if (signs.length) throw Object.assign(new Error(`The throwaway profile was signed in to an account: ${signs.join('; ')}`), { signed: true });
  if (missing.length) throw new Error(`Whether the profile was signed in is not known: Edge left no ${missing.join(' and no ')}`);
}

/** The full path of the profile to use: a new one, or the caller's own, which must lie inside the scratch folder. */
export function profileFolder(folder, profile) {
  if (profile === undefined) return `${folder}/profiles/throwaway-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
  if (typeof profile !== 'string' || !profile.trim()) throw new Error('The profile has no name: give a folder inside the scratch folder, or leave it out');
  if (!isInside(profile, folder)) throw new Error(`The profile ${profile} is not inside the scratch folder ${folder}. A check never touches another profile, least of all Lawrence's own.`);
  return slashes(real(profile));
}

const fromHere = (url) => !/^(https?|wss?):/i.test(url) || new URL(url).hostname === '127.0.0.1';

/**
 * Starts a browser. Options: `scratch` (label), `limits`, `profile` (a folder inside the scratch folder to keep and use again;
 * otherwise a new one that is removed at the end), `args` (more flags).
 */
export async function startEdge({ scratch: label, limits = {}, profile, args = [], measure } = {}) {
  const folder = scratch(label);
  const dir = profileFolder(folder, profile);
  const wanted = readLimits(limits);
  const flag = args.find((a) => /^-+(user-data-dir|profile-directory|remote-debugging|enable-features|disable-features|enable-sync|host-(resolver-)?rules|no-headless|headless|proxy|no-proxy|app=)/i.test(a) || !/^--?\w/.test(a));
  if (flag) throw new Error(`The flag ${flag} is not allowed: the profile, the sign-in and the way to the network are set by this tool`);
  const edge = findEdge();
  const giveBack = await takeSlot(folder, wanted.giveUp);
  let room;
  try {
    room = await waitForRoom(wanted, measure, undefined, folder);
    const loose = loosened(wanted, measure);
    if (loose.length) say(`WARNING: the guard that keeps this PC from freezing is loosened for this browser: ${loose.join('; ')}.`);
    const guard = { limits: { processes: wanted.processes, memory: wanted.memory }, saw: { processes: room.browsers, memory: room.memory, ...(room.own === undefined ? {} : { own: room.own, others: room.others }) }, waited: room.waited, ...(loose.length ? { LOOSENED: loose } : {}) };
    mkdirSync(dir, { recursive: true });
    const browser = new Browser({ folder, dir, keep: profile !== undefined, guard, giveBack });
    await browser.start(edge, args);
    return browser;
  } catch (e) {
    await giveBack();
    throw e;
  } finally {
    await room?.release();
  }
}

class Browser {
  /** Requests to any host but 127.0.0.1, of every page and worker since the start. There must be none. */
  outside = [];
  /**
   * Which build answered: one entry for each answer of a server of serve.mjs whose page was opened, in the order they came, a folder that
   * changed included. { address, folder, what (the words), foreign: true for a server of another label, 'unknown' for one of an older
   * copy of these tools that is not on this label's list }. A server inside a tool's own process has nobody to ask, so it is not here.
   */
  servers = [];
  #olderCopies = new Map();
  pages = new Set();
  #sessions = new Map();
  #targets = new Map();
  #waiting = new Map();
  #id = 0;
  #over;

  constructor(given) { Object.assign(this, given); }

  async start(edge, args) {
    const temp = `${this.folder}/tmp`;
    const child = spawn(edge, [`--user-data-dir=${this.dir}`, ...FLAGS, ...args, 'about:blank'], { stdio: ['ignore', 'ignore', 'ignore', 'pipe', 'pipe'], env: { ...process.env, TEMP: temp, TMP: temp } });
    this.child = child;
    this.pid = child.pid;
    child.on('error', (e) => this.#stopAll(e));
    child.on('exit', () => this.#stopAll(new Error('Edge has ended')));
    child.stdio[3].on('error', () => {});
    child.stdio[4].on('error', () => {});
    let text = [];
    child.stdio[4].on('data', (data) => {
      let from = 0;
      for (let at; (at = data.indexOf(0, from)) >= 0; from = at + 1) {
        text.push(data.subarray(from, at));
        const message = JSON.parse(Buffer.concat(text).toString('utf8'));
        text = [];
        this.#hear(message);
      }
      text.push(data.subarray(from));
    });
    try {
      this.version = (await this.send('Browser.getVersion')).product;
      this.#checkAccount();
      // Edge writes Preferences only after some ten seconds, so the profile is read again while it runs, and once more when it has closed
      this.watch = setInterval(() => { try { this.#checkAccount(); } catch { /* the calls under way fail with it */ } }, 2000);
      this.watch.unref();
      await this.send('Target.setAutoAttach', { autoAttach: true, waitForDebuggerOnStart: true, flatten: true });
      this.listed = record(this.folder, this.pid, `edge ${this.dir}`);
      this.listed.catch(() => {});
      await this.listed;
    } catch (e) {
      child.kill();
      await this.#finish().catch(() => {});
      throw this.#over ?? e;
    }
  }

  #checkAccount() {
    const { signs } = accountIn(this.dir);
    if (!signs.length) return;
    this.child.kill();
    this.#stopAll(new Error(`Edge was stopped: its throwaway profile is signed in to an account (${signs.join('; ')})`));
    throw this.#over;
  }

  #stopAll(error) {
    this.#over ??= error;
    for (const { no } of this.#waiting.values()) no(this.#over);
    this.#waiting.clear();
  }

  /** One call of the DevTools protocol. */
  send(method, params = {}, sessionId = undefined) {
    if (this.#over) return Promise.reject(this.#over);
    return new Promise((done, no) => {
      const id = ++this.#id;
      const late = setTimeout(() => { this.#waiting.delete(id); no(new Error(`Edge did not answer ${method} within 60 seconds`)); }, 60_000);
      this.#waiting.set(id, { sessionId, done: (r) => { clearTimeout(late); done(r); }, no: (e) => { clearTimeout(late); no(e); }, method });
      this.child.stdio[3].write(`${JSON.stringify({ id, method, params, sessionId })}\0`);
    });
  }

  #hear({ id, method, params, result, error, sessionId }) {
    if (id) {
      const call = this.#waiting.get(id);
      this.#waiting.delete(id);
      if (error) call?.no(new Error(`${call.method}: ${error.message}`));
      else call?.done(result);
    } else if (method === 'Target.attachedToTarget') {
      this.#attach(params, sessionId).catch(() => { /* the target was gone before it could be set up */ });
    } else if (method === 'Target.detachedFromTarget') {
      this.#sessions.delete(params.sessionId);
      for (const [n, call] of this.#waiting) if (call.sessionId === params.sessionId) { this.#waiting.delete(n); call.no(new Error('The page was closed or crashed')); }
    } else if (sessionId) {
      this.#sessions.get(sessionId)?.(method, params);
    }
  }

  async #attach({ sessionId, targetInfo }, parent) {
    const send = (method, params) => this.send(method, params, sessionId);
    const { type, targetId, browserContextId } = targetInfo;
    // A frame or a worker belongs to the page that made it, the offline worker to every page of its context
    const owner = type === 'page' ? undefined : [...this.pages].find((p) => p.session === parent || p.children.has(parent));
    if (type === 'page') {
      const waiting = this.#targets.get(targetId) ?? {};
      this.#targets.set(targetId, waiting);
      waiting.page = new Page(this, { targetId, sessionId, context: browserContextId });
      this.#sessions.set(sessionId, (m, p) => waiting.page.hear(m, p));
      this.pages.add(waiting.page);
      await waiting.page.prepare();
      waiting.ready?.();
      return;
    }
    if (owner) {
      owner.children.add(sessionId);
      this.#sessions.set(sessionId, (m, p) => owner.hear(m, p, { child: true, send }));
    } else {
      const near = () => [...this.pages].filter((p) => p.context === browserContextId);
      this.#sessions.set(sessionId, (m, p) => {
        // The browser has started this worker again, in the same session, and holds it at its start as it does a new one
        if (m === 'Inspector.targetReloadedAfterCrash') setUp();
        if (m === 'Network.requestWillBeSent') this.leaves(p.request.url, targetInfo.url);
        if (m === 'Fetch.requestPaused') void ((near().find((q) => q.rules.some((r) => r.matches(p.request.url))) ?? near()[0])?.paused(p, send) ?? send('Fetch.continueRequest', { requestId: p.requestId }).catch(() => {}));
        if (m === 'Runtime.exceptionThrown' || (m === 'Runtime.consoleAPICalled' && p.type === 'error')) for (const q of near()) q.workerErrors.push(sentence(m, p));
      });
      this.workers.set(sessionId, { send, context: browserContextId });
    }
    // Sent in order but not waited for: an offline worker that is held at its start answers only once it runs
    const optional = (method, params) => { send(method, params).catch(() => { /* this kind of target has no such part */ }); };
    const setUp = () => {
      optional('Runtime.enable');
      optional('Network.enable');
      if (owner) optional('Target.setAutoAttach', BELOW_PAGE);
      if ((owner ? [owner] : [...this.pages].filter((p) => p.context === browserContextId)).some((p) => p.rules.length)) optional('Fetch.enable', { patterns: [{ urlPattern: '*' }] });
      optional('Runtime.runIfWaitingForDebugger');
    };
    setUp();
  }

  workers = new Map();

  /** Notes a request to another host; tells whether it was one. */
  leaves(url, by) {
    if (fromHere(url)) return false;
    this.outside.push({ url, by });
    return true;
  }

  /** Asks the server of an address which folder it serves and whose it is, and keeps the answer when it is a new one. */
  async asks(url) {
    const { port, origin } = new URL(url);
    const answer = port && await whoServes(port);
    if (!answer) return;
    const address = `${origin}/`;
    const at = { address, ...(answer.folder ? { folder: answer.folder } : {}) };
    let entry;
    if (answer.scratch) {
      entry = plain(answer.scratch) === plain(this.folder) ? { ...at, what: `${address} serves ${answer.folder}` }
        : { ...at, foreign: true, what: `WARNING: ${address} is the server of ${plain(answer.scratch).startsWith(`${plain(ROOT)}/`) ? answer.scratch.slice(ROOT.length + 1) : answer.scratch}, not yours: it serves ${answer.folder}` };
    } else {
      // An older copy answers with an error. It is this label's own when it runs and stands on its list; a look at the PC takes long, so once for each record
      const listed = recorded(this.folder).filter((e) => e.what === `serve ${address}`);
      const key = `${port} ${listed.map((e) => `${e.pid} ${e.started}`)}`;
      if (!this.#olderCopies.has(key)) this.#olderCopies.set(key, listed.length ? look().then(({ processes }) => stillThere(listed, processes).length > 0, () => false) : false);
      entry = await this.#olderCopies.get(key) ? { ...at, what: `${address} is a server of this scratch folder, started by an older copy of these tools: which folder it serves is not known` }
        : { ...at, foreign: 'unknown', what: `WARNING: ${address} is a server of an older copy of these tools that is not on your list: whose it is and which folder it serves is not known` };
    }
    if (this.servers.some((s) => s.what === entry.what)) return;
    this.servers.push(entry);
    if (entry.foreign) say(entry.what);
  }

  /** The words on every foreign server among these addresses, or among all: for the answer of a tool, where people read. */
  foreign(bases) {
    const asked = bases?.map((b) => `${new URL(b).origin}/`);
    return this.servers.filter((s) => s.foreign && (!asked || asked.includes(s.address))).map((s) => s.what);
  }

  /** A new page. Pages with the same `context` share what they store; `newContext()` gives an empty one. */
  async page({ context, ...size } = {}) {
    const { targetId } = await this.send('Target.createTarget', { url: 'about:blank', browserContextId: context });
    const waiting = this.#targets.get(targetId) ?? {};
    this.#targets.set(targetId, waiting);
    if (!waiting.page?.ready) await new Promise((done) => { waiting.ready = done; });
    const { page } = waiting;
    if (size.width) await page.size(size.width, size.height, size);
    return page;
  }

  async newContext() { return (await this.send('Target.createBrowserContext')).browserContextId; }

  /** Ends a context: its pages, its offline worker, what it stored and the processes of all that. Closing its pages alone keeps the rest until the browser closes. */
  async closeContext(context) {
    await this.send('Target.disposeBrowserContext', { browserContextId: context });
    for (const p of this.pages) if (p.context === context) this.pages.delete(p);
  }

  /** Closes the browser and makes sure of it: gives back the numbers of its processes; an error when one is left, or when the profile was signed in. */
  async close() {
    if (this.closed) return this.closed;
    this.closed = this.#finish();
    return this.closed;
  }

  async #finish() {
    clearInterval(this.watch);
    const entry = await this.listed?.catch(() => undefined);
    const seen = await look();
    const over = this.child.exitCode !== null || this.child.signalCode !== null;
    // Not on the list yet when its start failed: its number is its own only as long as it runs
    const started = entry?.started ?? (over ? undefined : seen.processes.find((p) => p.pid === this.pid)?.started);
    const list = browserProcesses({ pid: this.pid, started, dir: this.dir }, seen.processes);
    const gone = over ? true : new Promise((done) => { this.child.once('exit', () => done(true)); });
    const problem = this.#over;
    if (gone !== true) {
      this.send('Browser.close').catch(() => {});
      if (!await Promise.race([gone, sleep(5000)])) this.child.kill();
    }
    let after = await look();
    for (let i = 0; i < 3 && stillThere(list, after.processes).length; i++) { await sleep(300); after = await look(); }
    const left = await end(list, after);
    if (left.length) throw new Error(`These processes of the browser could not be stopped: ${left.map((p) => p.pid).join(', ')}`);
    forget(this.folder, this.pid);
    await this.giveBack();
    let account;
    try { checkClean(this.dir); } catch (e) { account = e; }
    if (!this.keep) rmSync(this.dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
    if (account?.signed) throw account;
    if (problem) throw problem;
    if (account) throw account;
    return { processes: list.map((p) => p.pid).sort((a, b) => a - b), left: 0, account: 'none', guard: this.guard, outside: this.outside, servers: this.servers };
  }
}

const sentence = (method, p) => {
  if (method === 'Runtime.exceptionThrown') return (p.exceptionDetails.exception?.description ?? p.exceptionDetails.text).split('\n')[0];
  if (method === 'Log.entryAdded') return `${p.entry.text}${p.entry.url ? ` ${p.entry.url}` : ''}`;
  return p.args.map((a) => String(a.value ?? a.description ?? a.type).split('\n')[0]).join(' ');
};

const KEYS = { Enter: [13, '\r'], Tab: [9], Escape: [27], Backspace: [8], Delete: [46], ArrowLeft: [37], ArrowUp: [38], ArrowRight: [39], ArrowDown: [40], Home: [36], End: [35], PageUp: [33], PageDown: [34], ' ': [32, ' '] };
// Runs in every document before the page's own scripts, in a world of its own that the page cannot see
const WATCH = 'globalThis.changed = performance.now(); new MutationObserver(() => { changed = performance.now(); }).observe(document, { subtree: true, childList: true, attributes: true, characterData: true });';

export class Page {
  /** Since the last `open`: errors in the console, every request, requests to another host. */
  errors = [];
  requests = new Map();
  outside = [];
  /** Errors of the offline worker, which is shared by the pages of a context; not emptied by `open` */
  workerErrors = [];
  /** What the page asked in a pop-up of the browser (alert, confirm, prompt), answered with `answer` */
  dialogs = [];
  answer = true;
  rules = [];
  children = new Set();
  #busy = new Set();

  constructor(browser, { targetId, sessionId, context }) { Object.assign(this, { browser, id: targetId, session: sessionId, context }); }

  send(method, params) { return this.browser.send(method, params, this.session); }

  async prepare() {
    for (const part of ['Page', 'Runtime', 'Log', 'Network']) await this.send(`${part}.enable`);
    await this.send('Target.setAutoAttach', BELOW_PAGE);
    await this.send('Page.addScriptToEvaluateOnNewDocument', { source: WATCH, worldName: WORLD });
    await this.send('Runtime.runIfWaitingForDebugger');
    this.ready = true;
  }

  hear(method, p, { child = false, send = (m, q) => this.send(m, q) } = {}) {
    if (method === 'Runtime.exceptionThrown' || method === 'Runtime.consoleAPICalled' || method === 'Log.entryAdded') {
      if (method === 'Runtime.exceptionThrown' || p.type === 'error' || p.entry?.level === 'error') this.errors.push(sentence(method, p));
    } else if (method === 'Runtime.executionContextCreated') {
      if (!child && p.context.name === WORLD && p.context.auxData.frameId === this.id) this.world = p.context.id;
    } else if (method === 'Runtime.executionContextsCleared') {
      if (!child) this.world = undefined;
    } else if (method === 'Page.frameNavigated') {
      // Another document has taken the place of the last one (a page may send the visitor on while it loads): nobody answers for what the old one still asked for
      if (!child && p.frame.id === this.id) for (const id of this.#busy) if (this.requests.get(id)?.loader !== p.frame.loaderId) this.#busy.delete(id);
    } else if (method === 'Network.requestWillBeSent') {
      const { url } = p.request;
      if (!/^http/.test(url)) return;
      if (this.browser.leaves(url, this.address) || !fromHere(url)) this.outside.push(url);
      this.requests.set(p.requestId, { url, type: p.type, frame: p.frameId, loader: p.loaderId });
      this.#busy.add(p.requestId);
      this.heard = performance.now();
    } else if (method === 'Network.responseReceived') {
      Object.assign(this.requests.get(p.requestId) ?? {}, { status: p.response.status, worker: p.response.fromServiceWorker });
    } else if (method === 'Network.loadingFinished' || method === 'Network.loadingFailed') {
      if (p.errorText) Object.assign(this.requests.get(p.requestId) ?? {}, { failed: p.errorText });
      this.#busy.delete(p.requestId);
      this.heard = performance.now();
    } else if (method === 'Network.webSocketCreated') {
      if (this.browser.leaves(p.url, this.address)) this.outside.push(p.url);
    } else if (method === 'Fetch.requestPaused') {
      this.paused(p, send);
    } else if (method === 'Page.javascriptDialogOpening') {
      this.dialogs.push(p.message);
      const answer = typeof this.answer === 'function' ? this.answer(p.message) : this.answer;
      this.send('Page.handleJavaScriptDialog', { accept: answer !== false, promptText: typeof answer === 'string' ? answer : undefined }).catch(() => {});
    }
  }

  /** The window: `touch` makes it a phone or tablet (finger, mobile layout), `scale` its pixels per point. */
  async size(width, height, { touch = false, scale = 1 } = {}) {
    await this.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: scale, mobile: touch });
    await this.send('Emulation.setTouchEmulationEnabled', { enabled: touch, maxTouchPoints: touch ? 5 : 1 });
    Object.assign(this, { width, height, touch });
  }

  /** Makes the processor `times` times slower. */
  slow(times) { return this.send('Emulation.setCPUThrottlingRate', { rate: times }); }

  /** A script to run before the page's own, from the next `open` on, such as `delete Array.prototype.at`. The offline worker does not get it. */
  before(script) { return this.send('Page.addScriptToEvaluateOnNewDocument', { source: script }); }

  /** `true`: requests go past the offline worker and the browser's cache, straight to the server. */
  async bypassWorker(bypass = true) {
    await this.send('Network.setBypassServiceWorker', { bypass });
    await this.send('Network.setCacheDisabled', { cacheDisabled: bypass });
  }

  /** Holds back every request whose address holds the pattern (text or RegExp), also those of the offline worker. `held` counts them; `release()` lets them go on. */
  hold(pattern) { return this.#rule(pattern, 'hold'); }

  /** Fails every such request, as a lost connection does. `hits` counts them. */
  fail(pattern) { return this.#rule(pattern, 'fail'); }

  async #rule(pattern, kind) {
    const rule = { kind, pattern, matches: matcher(pattern), hits: 0, waiting: [] };
    rule.release = async () => {
      this.rules = this.rules.filter((r) => r !== rule);
      for (const go of rule.waiting.splice(0)) await go();
    };
    this.rules.push(rule);
    const all = { patterns: [{ urlPattern: '*' }] };
    await this.send('Fetch.enable', all);
    for (const w of this.browser.workers.values()) if (w.context === this.context) await w.send('Fetch.enable', all).catch(() => {});
    return rule;
  }

  paused({ requestId, networkId, request }, send) {
    const rule = this.rules.find((r) => r.matches(request.url));
    const go = () => send('Fetch.continueRequest', { requestId }).catch(() => { /* the page has gone on */ });
    if (!rule) { go(); return true; }
    rule.hits++;
    if (rule.kind === 'fail') send('Fetch.failRequest', { requestId, errorReason: 'InternetDisconnected' }).catch(() => {});
    else {
      // A held request does not keep the page from being quiet
      this.#busy.delete(networkId);
      rule.waiting.push(() => { if (networkId && this.requests.has(networkId)) this.#busy.add(networkId); return go(); });
    }
    return true;
  }

  async #run(params, what) {
    const { result, exceptionDetails: wrong } = await this.send('Runtime.evaluate', { awaitPromise: true, returnByValue: true, userGesture: true, ...params });
    if (wrong) throw new Error(`${wrong.exception?.description ?? wrong.exception?.value ?? wrong.text} (in ${String(what).slice(0, 120)})`);
    return result.value;
  }

  /** Runs an expression, or a function with arguments, in the page and gives back its value. */
  evaluate(what, ...args) {
    return this.#run({ expression: typeof what === 'function' ? `(${what})(...${JSON.stringify(args)})` : what }, what);
  }

  /** The same in a world the page's own scripts cannot see or change: for reading. */
  async read(what, ...args) {
    for (let i = 0; !this.world; i++) { if (i > 200) throw new Error('The page has no document to read'); await sleep(25); }
    return this.#run({ contextId: this.world, expression: typeof what === 'function' ? `(${what})(...${JSON.stringify(args)})` : what }, what);
  }

  /** Opens an address as a new visit (also when only the part after # differs) and waits until it is quiet. An error when it does not load. */
  async open(address, options = {}) {
    if (!URL.canParse(address) || new URL(address).protocol !== 'http:' || new URL(address).hostname !== '127.0.0.1') throw new Error(`${address} is not an address on http://127.0.0.1: a check opens nothing else`);
    await this.browser.asks(address);
    await this.send('Page.navigate', { url: 'about:blank' });
    await this.#loaded('about:blank');
    this.errors.length = this.outside.length = 0;
    this.requests.clear();
    this.#busy.clear();
    this.address = address;
    const { errorText } = await this.send('Page.navigate', { url: address });
    if (errorText) throw new Error(`${address} did not load: ${errorText}`);
    return this.quiet(options);
  }

  async reload(options = {}) {
    await this.read('globalThis.old = true');
    this.errors.length = this.outside.length = 0;
    this.requests.clear();
    this.#busy.clear();
    await this.send('Page.reload');
    await this.until('!globalThis.old', { world: true });
    return this.quiet(options);
  }

  async #loaded(address) {
    await this.until(`location.href === ${JSON.stringify(address)} && document.readyState === 'complete'`, { world: true });
  }

  /**
   * Waits until nothing has happened for `ms`: the document is complete, no request is under way, nothing in it changes, its
   * fonts are there and no line says "Loading ...". An error, never a guess, when that does not come within `timeout`, or
   * when the document itself came with an error.
   */
  async quiet({ ms = 400, timeout = 20_000, status = true } = {}) {
    const start = performance.now();
    for (let why = ''; ;) {
      const asked = performance.now();
      const now = await this.read(`({ ready: document.readyState === 'complete' && document.fonts.status === 'loaded', still: performance.now() - changed, at: location.href,
        loading: (document.body?.innerText.match(/^\\s*Loading( [\\w ]+)?(\\.\\.\\.|…)\\s*$/m) ?? [''])[0].trim() })`).catch((e) => {
        if (/closed or crashed|Edge/.test(e.message)) throw e;
        return { why: 'its document is being replaced' };
      });
      const silent = asked - (this.heard ?? 0);
      why = now.why ?? (!now.ready ? 'its document is not complete' : now.loading ? `it says "${now.loading}"`
        : this.#busy.size ? `it waits for ${[...this.#busy].slice(0, 3).map((id) => this.requests.get(id)?.url).join(', ')}` : now.still < ms ? 'it keeps changing' : silent < ms ? 'it keeps asking for files' : '');
      if (!why) {
        const main = [...this.requests.values()].findLast((r) => r.type === 'Document' && r.frame === this.id);
        if (status && (!main?.status || main.status >= 400)) throw new Error(`${this.address} did not load: ${main ? `${main.url} answered ${main.status ?? main.failed}` : 'no answer was seen'}`);
        this.at = now.at;
        return { at: now.at, status: main?.status };
      }
      if (performance.now() - start > timeout) throw new Error(`${this.address} did not become quiet in ${timeout / 1000} seconds: ${why}`);
      await sleep(60);
    }
  }

  /** Waits until no offline worker is being installed (it fills its cache then). Nothing to wait for when the page has none. */
  workerSettled() {
    return this.until('(async () => !(await navigator.serviceWorker?.getRegistrations() ?? []).some((r) => r.installing))()', { world: true, timeout: 60_000 });
  }

  /** Waits until an expression is true in the page; an error when it does not become true, and at once when it gives an element that the browser cannot hand over, as none that React drew. */
  async until(expression, { timeout = 15_000, world = false } = {}) {
    const start = performance.now();
    for (let error; ;) {
      try {
        const value = world ? await this.read(expression) : await this.evaluate(expression);
        if (value) return value;
        error = undefined;
      } catch (e) { error = e; if (/closed or crashed|^Edge/.test(e.message)) throw e; }
      if (/Object reference chain is too long/.test(error?.message)) throw new Error(`Cannot wait for ${expression}: it gives an element, not true or false: put !! before it, as in !!document.querySelector('p')`);
      if (performance.now() - start > timeout) throw new Error(`Never came true: ${expression}${error ? ` (${error.message})` : ''}`);
      await sleep(50);
    }
  }

  /** Puts this page before the other tabs of its window. A tab behind another draws nothing, so a tap there, or a wait for a frame, never gets an answer. */
  front() { return this.send('Page.bringToFront'); }

  /** Scrolls to the end and back, so that pictures which load when they come near the window are asked for. */
  async scrollThrough() {
    await this.front();
    await this.read(async () => {
      const step = () => new Promise((done) => { requestAnimationFrame(() => requestAnimationFrame(done)); });
      for (let y = 0; y < document.documentElement.scrollHeight; y += innerHeight) { scrollTo({ top: y, behavior: 'instant' }); await step(); }
      scrollTo({ top: 0, behavior: 'instant' });
      await step();
    });
  }

  /** A picture (PNG) of the window. */
  async picture(clip) {
    const { data } = await this.send('Page.captureScreenshot', { format: 'png', ...(clip ? { clip: { scale: 1, ...clip }, captureBeyondViewport: true } : {}) });
    return Buffer.from(data, 'base64');
  }

  /**
   * Pictures of the whole page from top to end, in parts of at most 4000 points high. At least as wide as the window: the
   * page's own width leaves out the scroll bar, which goes while the picture is taken, and the page is then laid out wider.
   */
  async wholePicture() {
    const { cssContentSize: { width, height } } = await this.send('Page.getLayoutMetrics');
    const wide = Math.max(Math.ceil(width), this.width ?? 0);
    const parts = [];
    for (let y = 0; y < height; y += 4000) parts.push({ y, png: await this.picture({ x: 0, y, width: wide, height: Math.min(4000, Math.ceil(height) - y) }) });
    if (!parts.length) throw new Error(`${this.address} has no height: no picture could be taken`);
    return parts;
  }

  /** A click at a point of the window; a tap when the window is a touch screen. Brings the page to the front first, as every input does. */
  async clickAt(x, y) {
    await this.front();
    if (this.touch) {
      await this.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
      await this.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      return;
    }
    await this.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y });
    for (const type of ['mousePressed', 'mouseReleased']) await this.send('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1 });
  }

  /**
   * Scrolls to what a selector, an expression or a function names, waits until it stands still, and clicks its middle. Gives back
   * the words of what the click landed on; nothing when another document was there before they were read, or when no click was
   * seen (a page that makes no click of the touch), and then says which of the two. An error when it is not there, is not visible,
   * keeps moving, something lies over it, or the click landed elsewhere.
   */
  async click(what) {
    const element = typeof what === 'function' ? `(${what})()` : /^[([]?(document|window|\[\.\.\.)/.test(what) ? what : `document.querySelector(${JSON.stringify(what)})`;
    await this.front();
    // Rows further up may take their real height only once they come near the window, so the place is measured until it is the same four times
    const at = await this.evaluate(`(async () => {
      const frame = () => new Promise((done) => { requestAnimationFrame(() => requestAnimationFrame(done)); });
      let e, r, last = '', calm = 0;
      for (let i = 0; calm < 3; i++) {
        if (i > 100) return { no: 'it keeps moving' };
        e = ${element}; if (!e) return { no: 'it is not there' };
        e.scrollIntoView({ block: 'center', behavior: 'instant' });
        await frame();
        r = [...e.getClientRects()].find((r) => r.width && r.height); if (!r) return { no: 'it is not visible' };
        const now = [r.x, r.y, r.width, r.height].map(Math.round).join(); calm = now === last ? calm + 1 : 0; last = now;
      }
      const x = r.x + r.width / 2, y = r.y + r.height / 2, top = document.elementFromPoint(x, y);
      if (!top || !(e.contains(top) || top.contains(e))) return { no: 'something lies over it: ' + (top ? top.outerHTML.slice(0, 100) : 'the edge of the window') };
      // A click on something that merely holds the target is a miss, unless that is what lay at the point before the click
      const land = (c) => { const t = c.target, right = e.contains(t) || t === top, w = right ? e : t; seen.on = { right, words: (w.innerText || t.innerText || w.getAttribute?.('aria-label') || w.outerHTML || '').trim().slice(0, 80) }; };
      const seen = globalThis[Symbol.for('ktdash-check')] = { stop: () => { removeEventListener('click', land, true); delete globalThis[Symbol.for('ktdash-check')]; } };
      addEventListener('click', land, { capture: true, once: true });
      return { x, y }; })()`);
    if (at.no) throw new Error(`Cannot click ${what}: ${at.no}`);
    const unknown = () => say(`No click was seen on ${what}: not known whether it was hit. Look at the page.`);
    try {
      await this.clickAt(at.x, at.y);
      // Nothing to read when the click opened another document, or when the page made no click of the touch. A document that
      // has lost the mark of click, or that cannot be read, is another one: its address is read now, `page.at` still holds the old one
      for (let i = 0; i < 10; i++) {
        const now = await this.evaluate("(() => { const seen = globalThis[Symbol.for('ktdash-check')]; return { gone: !seen, on: seen?.on ?? null, at: location.href }; })()").catch(() => undefined);
        if (now?.on && !now.on.right) throw new Error(`Clicked something else than ${what}: "${now.on.words}"`);
        if (now?.on) return now.on.words;
        if (!now || now.gone) { say(`After the click on ${what} another document is there: ${now?.at ?? 'not readable yet'}. Look whether it is the right one.`); return undefined; }
        await sleep(30);
      }
      unknown();
      return undefined;
    } finally { await this.evaluate("globalThis[Symbol.for('ktdash-check')]?.stop()").catch(() => { /* another document is there by now */ }); }
  }

  /** Types text with real key events into what has the focus. An error when nothing there takes text. */
  async type(text) {
    if (!await this.evaluate(`(() => { const e = document.activeElement; return !!e && (e.isContentEditable || e.tagName === 'TEXTAREA' || (e.tagName === 'INPUT' && !/^(button|checkbox|radio|submit|file|range|color)$/.test(e.type))) && !e.disabled && !e.readOnly; })()`)) throw new Error('Nothing that takes text has the focus: click it first');
    for (const letter of text) await this.key(letter);
  }

  /** One key: a character, or a name such as Enter, Tab, Escape, ArrowDown, Shift+Tab. */
  async key(name) {
    const shift = name.startsWith('Shift+');
    const key = shift ? name.slice(6) : name;
    if (!KEYS[key] && [...key].length !== 1) throw new Error(`The key ${name} is not known here`);
    const [code, text] = KEYS[key] ?? [/^[a-z0-9]$/i.test(key) ? key.toUpperCase().charCodeAt(0) : 0, key];
    const event = { key, code: /^[a-z]$/i.test(key) ? `Key${key.toUpperCase()}` : /^\d$/.test(key) ? `Digit${key}` : key === ' ' ? 'Space' : KEYS[key] ? key : '', windowsVirtualKeyCode: code, modifiers: shift ? 8 : 0 };
    await this.front();
    await this.send('Input.dispatchKeyEvent', { type: text ? 'keyDown' : 'rawKeyDown', text, ...event });
    await this.send('Input.dispatchKeyEvent', { type: 'keyUp', ...event });
  }

  async close() {
    this.browser.pages.delete(this);
    await this.browser.send('Target.closeTarget', { targetId: this.id });
  }
}

/** `390x844` as numbers. Narrower than 700 is a phone (finger); `:touch` or `:mouse` says otherwise. */
export function readSize(text) {
  const [, width, height, how] = /^(\d{2,5})x(\d{2,5})(?::(touch|mouse))?$/.exec(text) ?? [];
  if (!width) throw new Error(`"${text}" is not a window size: write 390x844, 1024x1366:touch or 390x844:mouse`);
  return { width: Number(width), height: Number(height), touch: how ? how === 'touch' : Number(width) < 700 };
}

export const LIMIT_OPTIONS = { scratch: { type: 'string' }, 'max-edge': { type: 'string' }, 'max-memory': { type: 'string' }, 'give-up': { type: 'string' } };
export const limitsFrom = (values) => ({ processes: values['max-edge'], memory: values['max-memory'], giveUp: values['give-up'] });

await cli(import.meta, async (args) => {
  const { values, positionals: [address] } = parseArgs({ args, allowPositionals: true, options: { size: { type: 'string', default: '390x844' }, picture: { type: 'string' }, ...LIMIT_OPTIONS } });
  if (!address) throw new Error('Which address? node edge.mjs http://127.0.0.1:5743/index.html');
  const browser = await startEdge({ scratch: values.scratch, limits: limitsFrom(values) });
  let seen;
  try {
    const page = await browser.page(readSize(values.size));
    const { at, status } = await page.open(address);
    if (values.picture) writeFileSync(values.picture, await page.picture());
    seen = { at, status, title: await page.read('document.title'), letters: await page.read('document.body.innerText.length'), sideways: await page.read('document.documentElement.scrollWidth - document.documentElement.clientWidth'), errors: page.errors };
  } finally {
    seen = { ...seen, ...await browser.close() };
  }
  return { tool: 'edge', version: browser.version, ...seen, code: seen.outside.length ? 1 : 0 };
});
