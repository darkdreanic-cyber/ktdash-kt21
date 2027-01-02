// A fresh Edge on the live site, reading only: does the offline worker start, and do six addresses open with no network at all?
//   node live.mjs https://<owner>.github.io/<repository>/
// The last line says what was seen. Exit code 0: everything opened. 1: something did not. 2: not looked (no Edge, no answer in time).
// publish.mjs starts it when the release is confirmed. edge.mjs of the check tools cannot do this: it lets no page leave this computer.
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, realpathSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

/** Opened with no network, each after the first visit to index.html alone */
export const PAGES = ['index.html', 'rosters.html', 'dashboard.html', 'killteam.html?fa=IMP&kt=KAS', 'rules.html#cover', 'app/index.html#kt18/rules'];
const LIMIT = 180_000;
// Nothing may ask a question: no first-run page, no sign-in, no permission box, no offer to restore or to save
const FLAGS = ['--headless=new', '--remote-debugging-port=0', '--no-first-run', '--no-default-browser-check', '--disable-sync', '--deny-permission-prompts',
  '--disable-session-crashed-bubble', '--disable-save-password-bubble', '--window-size=390,844'];
/** No name is found and every connection goes to a port where nobody listens, this computer's own addresses included */
const NO_NETWORK = ['--host-resolver-rules=MAP * ~NOTFOUND', '--proxy-server=127.0.0.1:9', '--proxy-bypass-list=<-loopback>'];

/** What the looks come to: { code, line }. `seen` is { worker, cut, pages: [{ page, title, text }] }; `text` is the number of characters on the page */
export function verdict(seen) {
  if (seen.worker !== 'activated') return { code: 1, line: `live look: the offline worker did not start (${seen.worker ?? 'none'})` };
  if (!seen.cut) return { code: 2, line: 'live look: NOT LOOKED without a network, because an address outside the offline list still answered' };
  const bad = PAGES.filter((p) => !seen.pages.some((x) => x.page === p && x.title && x.text > 200));
  if (bad.length) return { code: 1, line: `live look: without a network these did not open: ${bad.join(', ')}` };
  return { code: 0, line: `live look: worker active, ${PAGES.length} addresses opened with no network (Edge, not an iPhone)` };
}

const wait = (ms) => new Promise((go) => { setTimeout(go, ms); });
const findEdge = () => [process.env['ProgramFiles(x86)'], process.env.ProgramFiles].filter(Boolean).map((p) => join(p, 'Microsoft/Edge/Application/msedge.exe')).find((p) => existsSync(p));

/** The Edge that runs now: at the time limit it has to go too */
let running = null;
/** Starts Edge on this profile, gives `work` its page, and ends it again. Every answer has thirty seconds */
async function withEdge(edge, profile, extra, work) {
  const port = join(profile, 'DevToolsActivePort');
  rmSync(port, { force: true });
  const child = spawn(edge, [...FLAGS, `--user-data-dir=${profile}`, ...extra, 'about:blank'], { stdio: 'ignore', windowsHide: true });
  running = child;
  const ended = new Promise((go) => { child.on('exit', go); });
  try {
    for (let i = 0; i < 80 && !existsSync(port); i++) await wait(250);
    const at = `http://127.0.0.1:${readFileSync(port, 'utf8').split('\n')[0]}`;
    const target = (await (await fetch(`${at}/json`)).json()).find((t) => t.type === 'page');
    const ws = new WebSocket(target.webSocketDebuggerUrl);
    await new Promise((go, fail) => { ws.onopen = go; ws.onerror = fail; });
    const open = new Map();
    let id = 0;
    ws.onmessage = (m) => { const d = JSON.parse(m.data); open.get(d.id)?.(d.result); open.delete(d.id); };
    const send = (method, params = {}) => Promise.race([new Promise((go) => { open.set(++id, go); ws.send(JSON.stringify({ id, method, params })); }), wait(30_000).then(() => { throw new Error(`no answer to ${method}`); })]);
    const ask = async (expression) => (await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }))?.result?.value;
    await work({ ask, go: async (url) => { await send('Page.navigate', { url }); await wait(5000); } });
    await send('Browser.close').catch(() => {});
  } finally {
    await Promise.race([ended, wait(8000)]);
    child.kill();
  }
}

async function look(site, edge, profile) {
  const seen = { worker: null, cut: false, pages: [] };
  await withEdge(edge, profile, [], async ({ ask, go }) => {
    await go(new URL('index.html', site).href);
    for (let i = 0; i < 30 && seen.worker !== 'activated'; i++) {
      seen.worker = await ask('navigator.serviceWorker.getRegistration().then((r) => r?.active?.state ?? null)');
      if (seen.worker !== 'activated') await wait(1500);
    }
  });
  if (seen.worker !== 'activated') return seen;
  await withEdge(edge, profile, NO_NETWORK, async ({ ask, go }) => {
    await go(new URL('index.html', site).href);
    // A file the worker does not keep: with a network the server answers, if only with 404
    seen.cut = await ask(`fetch('not-there-${Date.now()}.txt').then((r) => r.type === 'error' || r.status >= 500, () => true)`) === true;
    for (const page of PAGES) {
      await go('about:blank');
      await go(new URL(page, site).href);
      seen.pages.push({ page, ...(await ask("({ title: location.protocol === 'chrome-error:' ? '' : document.title, text: document.body.innerText.trim().length })")) });
    }
  });
  return seen;
}

if (process.argv[1] && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url))) {
  const [site] = process.argv.slice(2);
  const edge = findEdge();
  const say = ({ code, line }) => { console.log(line); process.exitCode = code; };
  if (!/^https?:\/\/.+\/$/.test(site ?? '')) say({ code: 2, line: 'live look: NOT LOOKED, the address of the site must end with a slash' });
  else if (!edge) say({ code: 2, line: 'live look: NOT LOOKED, there is no Edge here' });
  else {
    const profile = mkdtempSync(join(tmpdir(), 'ktdash-live-'));
    const tidy = () => { try { rmSync(profile, { recursive: true, force: true, maxRetries: 8, retryDelay: 500 }); } catch { console.error(`The profile ${profile} could not be removed.`); } };
    // process.exit skips every `finally`, so Edge and its profile go here
    const late = setTimeout(async () => { running?.kill(); console.log('live look: NOT LOOKED to the end, three minutes were over'); await wait(1000); tidy(); process.exit(2); }, LIMIT);
    try { say(verdict(await look(site, edge, profile))); } catch (e) { say({ code: 2, line: `live look: NOT LOOKED to the end, ${e.message}` }); }
    clearTimeout(late);
    tidy();
  }
}
