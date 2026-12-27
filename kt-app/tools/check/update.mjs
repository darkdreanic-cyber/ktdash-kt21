// A phone that has the site, while the site is updated: one profile and the real offline worker, on one address that serves
// the first folder and then the second.
//   node update.mjs <first folder> <second folder> [--at app/index.html] [--script <file.js>] [--ignore <path>]... [--out <name>] [--port <port>]
// --port: both builds are served on this port or the next free one (5743 without it)
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { LIMIT_OPTIONS, limitsFrom, readSize, startEdge } from './edge.mjs';
import { checkOut, cli, say, scratch } from './common.mjs';
import { fileFor, readPort, serve } from './serve.mjs';
import { diff, dump } from './store.mjs';

const hash = (bytes) => createHash('sha256').update(bytes).digest('hex');

/**
 * Waits until the offline worker of the page is installed and in charge, and no other one is on its way. `asked(path)` tells
 * whether the browser has asked the server for the worker's file since the page opened: it does so once, about two seconds later.
 */
export async function workerReady(page, { control = true, patience = 45, asked = () => true } = {}) {
  const state = () => page.read(`(async () => { const r = await navigator.serviceWorker.getRegistration(); return r ? { script: (r.active ?? r.installing ?? r.waiting)?.scriptURL, active: r.active?.state, coming: (r.installing ?? r.waiting)?.state, control: !!navigator.serviceWorker.controller } : {}; })()`);
  const start = performance.now();
  for (let s, calm = 0; ;) {
    s = await state();
    calm = s.active === 'activated' && !s.coming && (s.control || !control) && asked(new URL(s.script).pathname) ? calm + 1 : 0;
    if (calm === 3) return;
    if (s.coming === 'installed' && performance.now() - start > Math.min(10, patience / 2) * 1000) return s;
    if (performance.now() - start > patience * 1000) throw new Error(`The offline worker did not take charge of ${page.address}: ${s.active || s.coming ? JSON.stringify(s) : 'the page has none, so this is no test of an update'}${s.script && !asked(new URL(s.script).pathname) ? '; the browser never asked for its file again' : ''}`);
    await new Promise((done) => { setTimeout(done, 500); });
  }
}

/** Which folder each file of the last load came from, told by its bytes. */
async function answeredBy(page, folders) {
  const files = [];
  for (const [id, r] of page.requests) {
    if (!r.status || r.failed || r.status >= 300 || !['Document', 'Script', 'Stylesheet', 'Fetch', 'XHR'].includes(r.type)) continue;
    const { body, base64Encoded } = await page.send('Network.getResponseBody', { requestId: id }).catch(() => ({}));
    const path = new URL(r.url).pathname;
    if (body === undefined) { files.push({ path, from: 'not read', worker: r.worker }); continue; }
    const got = hash(Buffer.from(body, base64Encoded ? 'base64' : 'utf8'));
    const [first, second] = folders.map((f) => { const { file } = fileFor(f, r.url); return Boolean(file) && hash(readFileSync(file)) === got; });
    files.push({ path, from: first && second ? 'both' : first ? 'first' : second ? 'second' : 'neither', worker: Boolean(r.worker) });
  }
  const from = (kind) => files.filter((f) => f.from === kind).map((f) => f.path);
  const [first, second, neither, unread] = ['first', 'second', 'neither', 'not read'].map(from);
  const build = neither.length || (first.length && second.length) ? 'MIXED' : first.length ? 'first' : second.length ? 'second' : 'cannot be told: every file is the same in both folders';
  return { build, files: files.length, byWorker: files.filter((f) => f.worker).length, ...(build === 'MIXED' ? { first, second, neither } : {}), ...(unread.length ? { unread } : {}) };
}

/**
 * What is not as an update should be, in plain sentences: the second load must be the new build, and neither may be a mixture.
 * That the first load is still the old build is as it should be: the offline worker answers it and fetches the new one meanwhile.
 */
export function whatIsWrong({ loads, differences, workerErrors, outside }) {
  const after = loads.slice(1);
  return [
    ...after.flatMap((l, i) => [
      ...(l.build === 'second' || (i === 0 && l.build === 'first') ? [] : [`${l.load}: the build is ${l.build}${i ? ', not the second' : ''}`]),
      ...(l.waiting ? [`${l.load}: ${l.waiting}`] : []),
      ...(l.unread ? [`${l.load}: which build these files are from could not be read: ${l.unread.join(', ')}`] : []),
      ...l.errors.map((e) => `${l.load}: an error in the console: ${e}`),
    ]),
    ...(differences.length ? [`${differences.length} stored values changed`] : []),
    ...workerErrors.map((e) => `an error of the offline worker: ${e}`),
    ...outside.map((o) => `a request to another host: ${o.url}`),
  ];
}

/** Options: `first`, `second` (folders), `at` (the address), `script` (run in the page to store data), `ignore` (paths of stored data), `size`, `port`, `out`,
 * `patience` (how many seconds to wait for an offline worker). */
export async function updatePhone({ first, second, at = 'app/index.html', script, ignore = [], size = '390x844', port = 5743, out = 'update', patience, scratch: label, limits }) {
  checkOut(out);
  for (const f of [first, second]) if (!f || !existsSync(f)) throw new Error(`There is no folder ${f}`);
  const folder = `${scratch(label)}/out/${out}`;
  const server = await serve(first, port, { next: true });
  const folders = [server.folder];
  let browser;
  let answer;
  try {
    browser = await startEdge({ scratch: label, limits });
    const page = await browser.page(readSize(size));
    const address = new URL(at, server.address).href;
    await page.open(address);
    await workerReady(page, { control: false, patience });
    const open = async () => {
      const from = server.requests.length;
      await page.open(address);
      return { patience, asked: (path) => server.requests.slice(from).some((q) => q.path === path) };
    };
    // Also here until the browser has looked for a new worker: if it looked only after the swap, the update would come before the first load
    const ready = await open();
    const loads = [{ load: 'before the update', ...await answeredBy(page, [first, second]), errors: [...page.errors] }];
    await workerReady(page, ready);
    if (loads[0].build !== 'first') throw new Error(`Before the update the page is not the first folder's: ${loads[0].build}`);
    if (script) { await page.evaluate(script); await page.quiet(); }
    const stored = [(await dump(page))];
    server.swap(second);
    folders.push(server.folder);
    for (const load of ['first load after the update', 'second load after the update']) {
      const ready = await open();
      // Told before the wait: a new worker may load the page anew, or take over the files, while it is waited for
      const by = await answeredBy(page, folders);
      const waiting = await workerReady(page, ready);
      loads.push({ load, ...by, ...(waiting ? { waiting: 'a new offline worker is installed but waits until every page is closed' } : {}), errors: [...page.errors] });
      stored.push(await dump(page));
      say(`${load}: ${by.build} (${by.files} files, ${by.byWorker} from the offline worker)`);
    }
    mkdirSync(folder, { recursive: true });
    const names = ['stored-before.json', 'stored-after-first-load.json', 'stored-after-second-load.json'];
    stored.forEach(({ data }, i) => writeFileSync(`${folder}/${names[i]}`, JSON.stringify(data, null, 1)));
    // The offline caches are renamed by every release: told by name, not counted as a change of what the visitor stored
    const steps = [1, 2].map((i) => { const d = diff(stored[i - 1].data, stored[i].data, { ignore }); return { ...d, differences: d.differences.filter((x) => !x.path.startsWith('caches/')) }; });
    answer = {
      address, loads, stored: stored[0].counts, caches: stored.map(({ data }) => data.caches), compared: steps[0].compared,
      differences: steps.flatMap((s, i) => s.differences.map(({ path, a, b }) => ({ load: loads[i + 1].load, path, before: a, after: b }))),
      ignored: steps.flatMap((s) => s.ignored.map((d) => d.path)), unused: ignore.filter((p) => steps.every((s) => s.unused.includes(p))),
      workerErrors: page.workerErrors, outside: browser.outside, folder,
    };
    answer.wrong = whatIsWrong(answer);
    for (const w of answer.wrong) say(`WRONG: ${w}`);
  } finally {
    const closed = await browser?.close();
    await server.close();
    if (answer) answer.browser = { processes: closed.processes, left: closed.left, account: closed.account, guard: closed.guard };
  }
  return answer;
}

await cli(import.meta, async (args) => {
  const { values, positionals: [first, second] } = parseArgs({ args, allowPositionals: true, options: { at: { type: 'string' }, script: { type: 'string' }, ignore: { type: 'string', multiple: true }, size: { type: 'string' }, port: { type: 'string' }, out: { type: 'string' }, ...LIMIT_OPTIONS } });
  if (!first || !second) throw new Error('Which two folders? node update.mjs <first folder> <second folder> --at app/index.html#kt24 --script store.js');
  const port = values.port === undefined ? undefined : readPort(values.port);
  const answer = await updatePhone({ ...values, first, second, script: values.script && readFileSync(values.script, 'utf8'), port, limits: limitsFrom(values) });
  return { tool: 'update', ...answer, code: answer.wrong.length ? 1 : 0 };
});
