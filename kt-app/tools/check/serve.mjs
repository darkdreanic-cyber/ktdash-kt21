// A server for one folder on 127.0.0.1, which answers as the live site does: right content types, exact upper and lower case.
//   node serve.mjs <folder> <port>, or --port <port>   serves until it is stopped (run it in the background; stop it with stop.mjs)
//   node serve.mjs <folder> --next [<port>] the same on the next free port from this one up (5743 without a number): the answer names it
//   node serve.mjs --swap <folder> <port>   from now on the server on that port serves this folder: the site was updated
import { existsSync, readFileSync, realpathSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { connect, createServer as createPipe } from 'node:net';
import { extname, join } from 'node:path';
import { parseArgs } from 'node:util';
import { cli, forget, look, plain, record, recorded, scratch, slashes, stillThere } from './common.mjs';

const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.webmanifest': 'application/manifest+json', '.txt': 'text/plain; charset=utf-8', '.md': 'text/markdown; charset=utf-8',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.gif': 'image/gif', '.svg': 'image/svg+xml', '.ico': 'image/x-icon',
  '.woff': 'font/woff', '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.pdf': 'application/pdf',
};

const realFolder = (folder) => {
  if (!folder || !existsSync(folder) || !statSync(folder).isDirectory()) throw new Error(`There is no folder ${folder}`);
  return slashes(realpathSync.native(folder)).replace(/\/$/, '');
};

/** The file an address stands for, or why there is none. */
export function fileFor(root, address) {
  let path;
  try { path = decodeURIComponent(new URL(address, 'http://x').pathname); } catch { return { status: 400 }; }
  const file = join(root, path);
  if (path.includes('\0') || !`${slashes(file)}/`.startsWith(`${root}/`) || !existsSync(file)) return { status: 404 };
  const real = slashes(realpathSync.native(file));
  // Windows finds IMG/A.png for img/a.png; the live site does not, so neither does this server. It also hands out nothing from outside the folder.
  if (real !== slashes(file).replace(/\/$/, '')) return { status: 404 };
  if (!statSync(file).isDirectory()) return path.endsWith('/') ? { status: 404 } : { status: 200, file: real };
  return path.endsWith('/') ? fileFor(root, `${encodeURI(path)}index.html`) : { status: 301, to: `${encodeURI(path)}/` };
}

/** Serves a folder from this process. `port` is tried first, then the next free ones when `next` is set. */
export async function serve(folder, port = 5743, { next = false } = {}) {
  let root = realFolder(folder);
  const requests = [];
  const server = createServer((request, response) => {
    const { status, file, to } = fileFor(root, request.url);
    requests.push({ path: request.url, status });
    // No header about caching, no date and no tag: the browser has nothing to keep a file by
    const answer = (code, headers, body = '') => { response.sendDate = false; response.writeHead(code, { ...headers, 'content-length': Buffer.byteLength(body) }); response.end(request.method === 'HEAD' ? undefined : body); };
    if (!['GET', 'HEAD'].includes(request.method)) return answer(405, {});
    if (status === 301) return answer(301, { location: to });
    if (status !== 200) return answer(status, { 'content-type': TYPES['.html'] }, `<!doctype html><title>${status}</title><p>${status}: this address has no file`);
    try { answer(200, { 'content-type': TYPES[extname(file).toLowerCase()] ?? 'application/octet-stream' }, readFileSync(file)); } catch { answer(500, {}); }
  });
  for (let at = port; ; at++) {
    const error = await new Promise((done) => { server.once('error', done); server.listen(at, '127.0.0.1', () => { server.off('error', done); done(); }); });
    if (!error) break;
    // With `next`, a port that Windows keeps for itself (EACCES) is passed over like a taken one
    if (error.code !== 'EADDRINUSE' && !(next && error.code === 'EACCES')) throw error;
    if (!next) throw new Error(`Port ${at} is taken: another server is on it. Take the next free one, and never stop a server you did not start.`);
    if (at > port + 50 || at >= 65535) throw new Error(`No free port from ${port} to ${at}. Start from another number, and never stop a server you did not start.`);
  }
  return {
    port: server.address().port,
    address: `http://127.0.0.1:${server.address().port}/`,
    requests,
    get folder() { return root; },
    swap(other) { root = realFolder(other); },
    close: () => new Promise((done) => { server.close(done); server.closeAllConnections(); }),
  };
}

/** The port of a server of this file, by its entry on the list of started processes; nothing for another entry. */
export const portOf = ({ what }) => { const [, port] = /^serve http:\/\/127\.0\.0\.1:(\d+)\/$/.exec(what) ?? []; return port && Number(port); };

const wire = (port) => `\\\\.\\pipe\\ktdash-check-serve-${port}`;

/** One question to the server on a port: its answer, or nothing when none hears it within two seconds. */
function ask(port, question) {
  return new Promise((done) => {
    const pipe = connect(wire(port), () => pipe.write(`${JSON.stringify(question)}\n`));
    const over = (answer) => { clearTimeout(late); pipe.destroy(); done(answer); };
    const late = setTimeout(over, 2000);
    pipe.on('error', () => over());
    pipe.on('data', (data) => { try { over(JSON.parse(data)); } catch { over(); } });
  });
}

/** Which folder the server on a port serves and whose it is; only an `error` from an older copy of these tools; nothing when no serve.mjs is there. */
export const whoServes = (port) => ask(port, { who: true });

/** Asks the server on a port to end by itself, which it does with exit code 0, when it is the process `pid` of the scratch folder `place`. Whether it said yes: an older copy of these tools answers with an error, and changes nothing. */
export const askToEnd = async (port, place, pid) => (await ask(port, { end: true, scratch: place, pid }))?.ending === true;

/** Tells a server started from the command line, by this scratch folder (`place`), to serve another folder. */
export async function swap(folder, port, place = scratch()) {
  const root = realFolder(folder);
  // The caller's own list first: a server of an older copy of these tools would take any folder from anybody
  const listed = recorded(place).filter((e) => portOf(e) === port);
  if (!listed.length || !stillThere(listed, (await look()).processes).length) throw new Error(`Port ${port} is not served by a server of this scratch folder (${place}): it was not touched. Start your own.`);
  const answer = await ask(port, { folder: root, scratch: place });
  if (!answer) throw new Error(`No server of this toolkit is on port ${port}`);
  if (answer.error) throw new Error(answer.error);
  return answer;
}

export const readPort = (text) => {
  const port = Number(text);
  if (!Number.isInteger(port) || port < 1024 || port > 65535) throw new Error(`"${text}" is not a port (1024 to 65535)`);
  return port;
};

await cli(import.meta, async (args) => {
  const { values, positionals } = parseArgs({ args, allowPositionals: true, options: { swap: { type: 'string' }, next: { type: 'boolean' }, port: { type: 'string' }, scratch: { type: 'string' } } });
  const number = positionals[values.swap ? 0 : 1];
  if (number !== undefined && values.port !== undefined) throw new Error('The port stands there twice: give it once, as a number or with --port');
  const port = values.port ?? number;
  if (values.swap) return { tool: 'serve', ...await swap(values.swap, readPort(port), scratch(values.scratch)) };
  const [folder] = positionals;
  const place = scratch(values.scratch);
  const server = await serve(folder, values.next && port === undefined ? undefined : readPort(port), { next: values.next });
  const control = createPipe((pipe) => pipe.on('error', () => {}).on('data', (data) => {
    try {
      const asked = JSON.parse(data);
      if (asked.who) { pipe.write(JSON.stringify({ folder: server.folder, scratch: place, pid: process.pid })); return; }
      if (!asked.scratch || plain(asked.scratch) !== plain(place)) throw new Error(`This server is of ${place}: it was not touched. Start your own.`);
      if (asked.end) {
        if (asked.pid !== process.pid) throw new Error(`This server is process ${process.pid}, not ${asked.pid}: it was not touched.`);
        pipe.end(JSON.stringify({ ending: true }), () => process.exit(0));
        return;
      }
      server.swap(asked.folder);
      pipe.write(JSON.stringify({ pid: process.pid, address: server.address, folder: server.folder })); } catch (e) { pipe.write(JSON.stringify({ error: e.message })); }
  }));
  await new Promise((done, no) => { control.once('error', no); control.listen(wire(server.port), done); });
  await record(place, process.pid, `serve ${server.address}`);
  process.on('exit', () => forget(place, process.pid));
  for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(signal, () => process.exit(0));
  return { tool: 'serve', pid: process.pid, port: server.port, address: server.address, folder: server.folder, stay: true };
});
