// npm run check:tools: proves that these tools find what they are for. Every comparing tool gets two copies that are the same
// (nothing may be found) and copies with one planted difference (it must be found, and named). Needs Microsoft Edge, so it is not
// part of `npm test`. Never more than two browsers at once.
// The checks wait for what must happen, not for a time in which it should, and compare the scratch folder with what it held before:
// a busy PC, another agent's browser, a taken port or a profile that was kept must not turn this red.
//   node selftest.mjs [guard] [tools] [pages] [lanes] [driver] [update] [targets] [commands] [taps] [changes] [fingers] [--max-edge <number>] [--only "<words>"]     only these groups; without a name all of them.
// --only: of these groups only the checks whose name holds the words. One that lives from an earlier check of its group can then fail by itself
import assert from 'node:assert/strict';
import { execFile, spawn } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { createServer, get } from 'node:http';
import { connect, createServer as createPipe } from 'node:net';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseArgs, promisify } from 'node:util';
import { runInNewContext } from 'node:vm';
import { Worker } from 'node:worker_threads';
import { crc32, deflateSync } from 'node:zlib';
import { ROOT, browserProcesses, cli, forget, look, profileOf, record, recorded, say, scratch, scratchPath, slashes, sleep, stillThere, take, withChildren, words } from './common.mjs';
import { CASES } from './changes-cases.mjs';
import { changesExit, compareChanges, readPlan } from './changes.mjs';
import { prepare } from './env.mjs';
import { FLAGS, LIMITS, Page, accountIn, checkClean, loosened, profileFolder, readLimits, readSize, startEdge as startEdgeWith, waitForRoom } from './edge.mjs';
import { PAGE_PROCESSES } from './lanes.mjs';
import { mainCopy } from './main-copy.mjs';
import { LARGE, NOISE, comparePages as comparePagesWith, exitCode, level, renumber, sameBar } from './pages.mjs';
import { checkIgnore, compare as comparePhones, phoneExit, saveAll, savedInto, whatIsMissing, withSaved } from './phone.mjs';
import { compareTakes, decode, pictureDiff } from './picture.mjs';
import { done, swipe, taps as tapAt, watch } from './fingers.mjs';
import { fileFor, serve } from './serve.mjs';
import { stop, stopPort, sweep } from './stop.mjs';
import { cacheNames, diff, dump } from './store.mjs';
import { checkTaps as checkTapsWith, tapsExit } from './taps.mjs';
import { measureTargets as measureTargetsWith, targetsExit } from './targets.mjs';
import { updatePhone as updatePhoneWith, whatIsWrong } from './update.mjs';

const run = promisify(execFile);
const HERE = import.meta.dirname;
const tool = (name) => join(HERE, `${name}.mjs`);

/* ---- The limit of Edge processes, for every browser this run starts, itself or through a tool ---- */

// Empty, or what --max-edge says; set once, before the first group. The rows on made-up looks at the PC do not read it: there the usual 120 is asserted
const limits = {};
// A limit that a row gives itself comes last and so counts
const within = (start, l = limits) => (options = {}) => start({ ...options, limits: { ...l, ...options.limits } });
const [startEdge, comparePages, checkTaps, measureTargets, updatePhone] = [startEdgeWith, comparePagesWith, checkTapsWith, measureTargetsWith, updatePhoneWith].map((start) => within(start));
/** The same for a tool run as a command: nothing for one that starts no browser. */
const limitArgs = (name, l) => (l.processes !== undefined && existsSync(tool(name)) && /\.\.\.LIMIT_OPTIONS\b/.test(readFileSync(tool(name), 'utf8')) ? ['--max-edge', String(l.processes)] : []);
const loose = () => { const l = loosened(readLimits(limits)); return l.length ? l : undefined; };
/** A browser was started with the limits of this run, and says so when they are higher than usual. */
const guardIs = (guard) => assert.deepEqual([guard.limits, guard.LOOSENED], [{ processes: readLimits(limits).processes, memory: LIMITS.memory }, loose()]);

/* ---- The fixture: three pages (one of three pictures high), a script that stores two keys and two databases, an offline worker ---- */

const SITE = {
  'index.html': `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>One</title><link rel="icon" href="low.svg">
<link rel="stylesheet" href="app/style.css"><script type="module" src="app/assets/index-AAAA_aaa.js"></script></head><body>
<h1>First page</h1><p id="words" data-kind="plain">Seven operatives stand ready.</p><input id="name"><button id="go">Go</button><output id="said"></output>
<i id="dot"></i><details><summary>More</summary><img src="hidden.svg" loading="lazy" alt=""></details><div style="height:3000px"></div><img src="low.svg" loading="lazy" width="40" height="40" alt="low"><script src="extra.js"></script></body></html>`,
  'two.html': '<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Two</title><link rel="icon" href="low.svg"><link rel="stylesheet" href="app/style.css"></head><body><p>Second page.</p></body></html>',
  'long.html': '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Long</title><link rel="icon" href="low.svg"><link rel="stylesheet" href="app/long.css"></head><body><div id="tall">Long page.<i id="low"></i></div></body></html>',
  'app/long.css': 'body { margin: 0; background: #111; color: #eee } #tall { position: relative; height: 8200px; overflow: hidden } #low { position: absolute; left: 100px; top: 8100px; width: 1px; height: 1px; background: #204060 }',
  'app/style.css': 'body { background: #111; color: #eee; font: 16px sans-serif } #dot { position: absolute; left: 200px; top: 300px; width: 1px; height: 1px; background: #204060 }',
  'app/assets/index-AAAA_aaa.js': `localStorage.setItem('settings', JSON.stringify({ size: 'large', portraits: true })); localStorage.setItem('last', 'kt24');
const open = indexedDB.open('fixture', 1); open.onupgradeneeded = () => { open.result.createObjectStore('games'); open.result.createObjectStore('rosters', { keyPath: 'id' }).createIndex('by', 'points'); };
open.onsuccess = () => { const t = open.result.transaction(['games', 'rosters'], 'readwrite'); t.objectStore('games').put('won', 'g1'); t.objectStore('rosters').put({ id: 'r1', name: 'Kasrkin', points: 7 }); t.oncomplete = () => open.result.close(); };
const old = indexedDB.open('archive', 1); old.onupgradeneeded = () => old.result.createObjectStore('all').put('kept', 'k'); old.onsuccess = () => old.result.close();
navigator.serviceWorker.register('/sw.js');
document.querySelector('#go').addEventListener('click', () => { document.querySelector('#said').textContent = 'Hello ' + document.querySelector('#name').value; });`,
  'sw.js': `const NAME = 'fixture-1'; const FILES = ['index.html', 'two.html', 'app/style.css', 'app/assets/index-AAAA_aaa.js', 'extra.js'];
addEventListener('install', (e) => e.waitUntil(caches.open(NAME).then((c) => c.addAll(FILES)).then(() => skipWaiting())));
addEventListener('activate', (e) => e.waitUntil(caches.keys().then((all) => Promise.all(all.filter((n) => n !== NAME).map((n) => caches.delete(n)))).then(() => clients.claim())));
addEventListener('fetch', (e) => { if (new URL(e.request.url).origin === location.origin) e.respondWith(caches.open(NAME).then((c) => c.match(e.request)).then((hit) => hit || fetch(e.request))); });`,
  'low.svg': '<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40"><rect width="40" height="40" fill="#336699"/></svg>',
  'hidden.svg': '<svg xmlns="http://www.w3.org/2000/svg" width="4" height="4"/>',
  'extra.js': '',
};

// Rows that grow only when they come into the window: a place measured once, before they grew, is a row or four too high
const LATE = `<!doctype html><meta name="viewport" content="width=device-width"><title>Late</title><link rel="icon" href="data:,"><style>body{margin:0}.row{display:block;width:100%;height:52px;overflow-anchor:none}#list{overflow-anchor:none}.row.big{height:90px}</style>
<p id="said">none</p><div id="list"></div><script>const see=new IntersectionObserver(l=>{for(const e of l)if(e.isIntersecting)e.target.classList.add('big')});for(let n=0;n<450;n++){const b=document.createElement('button');b.className='row';b.id='r'+n;b.textContent='Row '+n;b.onclick=()=>{said.textContent=(said.textContent==='none'?'':said.textContent+',')+n};list.append(b);see.observe(b)}</script>`;
const PLAIN = '<!doctype html><meta name="viewport" content="width=device-width"><title>Tap</title><link rel="icon" href="data:,">';
// Never stands still: at an even speed, because with the usual easing it rests long enough at each turn to be tapped
const MOVING = `${PLAIN}<style>@keyframes go { from { transform: translateX(0) } to { transform: translateX(150px) } } #t { animation: go 1s linear infinite alternate }</style><button id="t">Moving</button>`;
// Another button takes its place as soon as a finger comes down
const SWAP = `${PLAIN}<button id="t" style="width:200px;height:60px">First</button><script>document.querySelector('#t').addEventListener('pointerdown', (e) => { const u = document.createElement('button'); u.textContent = 'Other'; u.style.cssText = 'width:200px;height:60px'; e.target.replaceWith(u); })</script>`;
const DEAD = `${PLAIN}<button id="t" disabled style="width:200px;height:60px">Off</button><button id="wipe" style="width:200px;height:60px" onclick="delete globalThis[Symbol.for('ktdash-check')]">Wipe</button><p><a id="away" href="two.html" style="display:inline-block;height:60px">Away</a></p>`;

/** Writes the site, with changes: { file: [text, new text] } or { file: whole text } or { file: null }. */
function build(folder, changes = {}) {
  for (const [name, text] of Object.entries(SITE)) {
    const change = changes[name];
    if (change === null) continue;
    if (Array.isArray(change)) assert(text.includes(change[0]), `${name} holds no "${change[0]}"`);
    mkdirSync(join(folder, name, '..'), { recursive: true });
    writeFileSync(join(folder, name), Array.isArray(change) ? text.replace(...change) : change ?? text);
  }
  return folder;
}

/* ---- The frame ---- */

/** Whether an error says that a check got no browser: from the guard itself, or through a tool run as a command. Such a check was not made, which is no fault of what it checks. */
const gotNoBrowser = (message) => /^([\w-]+\.mjs could not do its work: )?No browser was started: /.test(message);

/**
 * Runs the checks and the groups, and holds what came of them. With `given.only` a check whose name does not hold these words (upper and
 * lower case are the same) is passed over, is not counted, and gives back true; one with `always` runs and counts whatever was asked for.
 * `given` is read at each check, so the words can still be set after this was made. `tell` takes the notes.
 */
function frame(given = {}, tell = say) {
  const results = [];
  let [skipped, met] = [0, 0];
  async function check(name, act, always = false) {
    if (given.only !== undefined && !always) {
      if (!name.toLowerCase().includes(given.only.toLowerCase())) { skipped++; return true; }
      met++;
    }
    const start = performance.now();
    try {
      const more = await act();
      results.push({ name, ok: true });
      tell(`ok    ${name}${more ? `: ${more}` : ''} (${((performance.now() - start) / 1000).toFixed(1)} s)`);
    } catch (e) {
      results.push({ name, ok: false, error: e.message, noBrowser: gotNoBrowser(e.message) });
      tell(`FAIL  ${name}\n      ${e.stack.split('\n').slice(0, 40).join('\n      ')}`);
    }
    return results.at(-1).ok;
  }
  return {
    results, check,
    /** A group that broke off is named whatever words were asked for: the checks after that point did not run. */
    group: (name, act) => act().catch((e) => check(`the group ${name} ran to its end`, () => { throw e; }, true)),
    /** 1: a check failed. 2: words were asked for and no check has them, so nothing of what was asked was looked at. */
    code: () => (given.only !== undefined && !met ? 2 : results.some((r) => !r.ok) ? 1 : 0),
    counts: () => (given.only === undefined ? {} : { only: given.only, skipped }),
  };
}
// Holds the words of --only, set once, before the first group, as the limits are
const asked = {};
const { results, check, group: runGroup, code: exitOf, counts } = frame(asked);
// What Edge itself reached for, seen by netstat. Lawrence has accepted that it calls Microsoft (decision M61), so this is told and is no fault
let edgeItself = [];
const sums = {};
const refuses = async (act, words) => {
  let error;
  try { await act(); } catch (e) { error = e; }
  assert(error, 'it was not refused');
  assert.match(error.message, words);
  return error.message;
};
// Given to startEdge where it must refuse: should the refusal ever break, this stops it before a browser is started
const measure = () => { throw new Error('IT WAS NOT REFUSED'); };
// Another agent may be starting its browser at this moment: that is not the refusal that was asked for, so the question is asked again
const refusesInTurn = async (act, words) => {
  for (let i = 0; ; i++) {
    const said = await refuses(act, /./);
    if (i < 20 && /another check is starting its browser/.test(said)) continue;
    assert.match(said, words);
    return said;
  }
};
/** Waits until something is so; an error when it does not come. */
const comes = async (what, act, seconds = 30) => {
  for (const start = performance.now(); ;) {
    const value = await act();
    if (value) return value;
    assert(performance.now() - start < seconds * 1000, `it did not come in ${seconds} seconds: ${what}`);
    await sleep(100);
  }
};
/** Runs a tool as a command: its exit code, the JSON line and the notes. */
const commandWith = (l) => async (name, ...args) => {
  const { code = 0, stdout, stderr } = await run(process.execPath, [tool(name), ...limitArgs(name, l), ...args]).catch((e) => e);
  let answer;
  try { answer = JSON.parse(stdout); } catch { throw new Error(`${name}.mjs gave no answer (exit code ${code}): ${(stderr ?? '').trim().slice(-1500) || 'and no word on stderr'}`); }
  return { code, answer, notes: stderr };
};
const command = commandWith(limits);
/** The same where the tool must do its work: when it could not (no browser, no folder), its own reason is the error, not a value that is missing later on. */
const works = async (name, ...args) => {
  const r = await command(name, ...args);
  assert.equal(r.answer.error, undefined, `${name}.mjs could not do its work: ${r.answer.error}`);
  return r;
};
/** A port that is free now. */
const freePort = async (site, from = 5790) => { const free = await serve(site, from, { next: true }); await free.close(); return free.port; };
/** One far from all the others: a check that gives its port back and takes it again must not find that a check beside it, or another self-test, has taken it meanwhile. */
const portAway = (site) => freePort(site, 20_000 + Math.floor(Math.random() * 20_000));
/** Starts serve.mjs as a command on this port, or on one that is free now. */
const serveCommand = async (site, place, given) => {
  const port = given ?? await freePort(site);
  // Both ways of naming a port: `given` with --port
  const child = spawn(process.execPath, [tool('serve'), site, ...(given ? ['--port'] : []), String(port), '--scratch', place], { stdio: ['ignore', 'pipe', 'inherit'] });
  return { child, port, ...JSON.parse(await new Promise((done, no) => { child.stdout.once('data', done); child.once('exit', () => no(new Error('the server ended'))); })) };
};
/** Starts serve.mjs --next as a command: the line it prints says which port it took. */
const serveNext = async (site, place, ...from) => {
  const child = spawn(process.execPath, [tool('serve'), site, '--next', ...from, '--scratch', place], { stdio: ['ignore', 'pipe', 'inherit'] });
  return { child, ...JSON.parse(await new Promise((done, no) => { child.stdout.once('data', done); child.once('exit', () => no(new Error('the server ended'))); })) };
};
const count = (compared) => { for (const [k, v] of Object.entries(compared)) sums[k] = (sums[k] ?? 0) + v; };
/** The name a server of serve.mjs hears questions under, and one question put to it by hand, as an older copy of the tools does. */
const wire = (port) => `\\\\.\\pipe\\ktdash-check-serve-${port}`;
const byHand = (port, question) => new Promise((done, no) => { const pipe = connect(wire(port), () => pipe.write(`${JSON.stringify(question)}\n`)); pipe.on('error', no).on('data', (d) => { pipe.destroy(); done(JSON.parse(d)); }); });
/** A server of an older copy of these tools, as far as its pipe goes: it takes every folder from anybody. `heard` holds what it was asked. */
const olderPipe = async (port) => {
  const heard = [];
  const server = createPipe((pipe) => pipe.on('error', () => {}).on('data', (d) => { const { folder } = JSON.parse(d); heard.push(folder); pipe.write(JSON.stringify(folder ? { pid: 1, address: `http://127.0.0.1:${port}/`, folder } : { error: `There is no folder ${folder}` })); }));
  await new Promise((done, no) => { server.once('error', no); server.listen(wire(port), done); });
  return { heard, close: () => new Promise((done) => { server.close(done); }) };
};
const fetchRaw = (address, path) => new Promise((done, no) => { get(`${address.slice(0, -1)}${path}`, (r) => { let text = ''; r.setEncoding('utf8').on('data', (d) => { text += d; }).on('end', () => done({ status: r.statusCode, headers: r.headers, text })); }).on('error', no); });

/* ---- The tools without a browser ---- */

async function plainTools(folder, at) {
  await check('--only runs and counts the checks with these words, a group that broke off is named all the same, and words no check has end with 2', async () => {
    const made = async (only) => {
      const f = frame({ only }, () => {});
      await f.check('the flags', () => {}, true);
      const said = [];
      await f.group('one', async () => { said.push(await f.check('names a cover', () => {}), await f.check('another', () => { throw new Error('no'); })); });
      await f.group('two', async () => { throw new Error('No browser was started: x'); });
      return [f.code(), f.results.map((r) => `${r.name}: ${r.ok}`), said, f.counts()];
    };
    const broken = 'the group two ran to its end: false';
    assert.deepEqual(await made('A Cover'), [1, ['the flags: true', 'names a cover: true', broken], [true, true], { only: 'A Cover', skipped: 1 }]);
    assert.deepEqual(await made('nobody has these'), [2, ['the flags: true', broken], [true, true], { only: 'nobody has these', skipped: 2 }]);
    assert.deepEqual(await made(), [1, ['the flags: true', 'names a cover: true', 'another: false', broken], [true, false], {}]);
    const none = frame({ only: 'x' }, () => {});
    await none.check('the flags', () => {}, true);
    assert.equal(none.code(), 2);
    const good = frame({ only: 'x' }, () => {});
    await good.check('x', () => {});
    assert.equal(good.code(), 0);
  });

  await check('env.mjs makes the scratch folder on G and refuses drive C and every other place', async () => {
    const env = prepare(folder);
    for (const v of ['TEMP', 'TMP']) assert(env.set[v].startsWith(`${folder}/`) && existsSync(env.set[v]), v);
    assert.equal(env.set.npm_config_cache, `${ROOT}/npm-cache`);
    assert(existsSync(env.set.npm_config_cache));
    assert.equal(env.set.GIT_CEILING_DIRECTORIES, ROOT);
    assert(env.freeGb.C > 0 && env.freeGb.G > 0);
    for (const path of ['C:/check-tools', 'c:\\check-tools', 'C:/Users/Lawrence/AppData/Local/Temp/x']) await refuses(() => prepare(path), /drive C, which is nearly full/);
    for (const path of [ROOT, 'G:/check-tools', `${ROOT}/../WP-43`, `${ROOT}-2/x`, '../x', 'a/../../x', '..', '.', '\\\\127.0.0.1\\c$\\x']) await refuses(() => scratchPath(path), /not a folder in|not a label/);
    assert(!existsSync('C:/check-tools'));
    const { code, stdout } = await run(process.execPath, [tool('env'), 'C:/check-tools']).catch((e) => e);
    assert.equal(code, 2);
    assert.match(JSON.parse(stdout).error, /drive C/);
  });

  await check('env.mjs as a command writes env.sh and env.ps1; the file loads, also when the three old lines of the brief write it at the same time', async () => {
    const own = `${at}/env`;
    const BASH = 'C:/Program Files/Git/bin/bash.exe';
    const clean = { ...process.env };
    for (const k of Object.keys(clean)) if (k === 'KTDASH_CHECK' || /^npm_config_/i.test(k)) delete clean[k];
    const loaded = async (file) => (await run(BASH, ['-c', '. "$1" && printf "%s|%s|%s" "$KTDASH_CHECK" "$npm_config_cache" "$npm_config_prefer_offline"', 'load', file], { env: clean })).stdout;
    const r = await command('env', own);
    assert.equal(r.code, 0);
    assert.deepEqual(r.answer.files, { sh: `${own}/env.sh`, ps1: `${own}/env.ps1` });
    const want = `${own}|${ROOT}/npm-cache|true`;
    assert.equal(await loaded(r.answer.files.sh), want);
    // The file holds what is printed for bash, in the same order, and nothing else
    const printed = r.notes.split('\n').filter((l) => l.startsWith('export '));
    assert.equal(readFileSync(r.answer.files.sh, 'utf8'), `${printed.join('\n')}\n`);
    assert.match(readFileSync(r.answer.files.ps1, 'utf8'), /^\$env:TEMP = '/);
    assert.match(r.notes, /Load it in bash: \. ".*env\.sh"/);
    // The old way of the brief, which other agents still use while this runs
    const old = 'L="$1"; node "$2" "$1" 2>&1 >/dev/null | grep \'^export\' > "$L/env.sh"; echo \'export npm_config_update_notifier=false npm_config_audit=false npm_config_fund=false\' >> "$L/env.sh"';
    await run(BASH, ['-c', old, 'old', own, tool('env')], { env: { ...clean, PATH: `${process.env.PATH};${join(process.execPath, '..')}` } });
    assert.equal(await loaded(`${own}/env.sh`), want);
  });

  await check('serve.mjs: types, no word about caching, exact names, nothing from outside, --swap', async () => {
    const [one, two] = [build(`${at}/serve/one`, { 'extra.js': '1' }), build(`${at}/serve/two`, { 'extra.js': '2' })];
    writeFileSync(`${at}/serve/secret.txt`, 'secret');
    const { child, port, address, pid } = await serveCommand(one, folder);
    try {
      assert.equal(pid, child.pid);
      // This PC alone can reach it: another address of the PC gets no answer
      await refuses(() => fetchRaw(`http://127.0.0.2:${port}/`, '/'), /ECONNREFUSED/);
      const worker = await fetchRaw(address, '/sw.js');
      assert.match(worker.headers['content-type'], /^text\/javascript/);
      for (const h of ['cache-control', 'etag', 'last-modified', 'expires']) assert.equal(worker.headers[h], undefined, h);
      for (const [path, status] of [['/', 200], ['/two.html?x=1', 200], ['/app', 301], ['/Two.html', 404], ['/APP/style.css', 404], ['/none.html', 404], ['/%2e%2e/secret.txt', 404], ['/..%2fsecret.txt', 404], ['/..%5csecret.txt', 404], ['/%zz', 400]]) assert.equal((await fetchRaw(address, path)).status, status, path);
      assert.equal((await fetchRaw(address, '/extra.js')).text, '1');
      await run(process.execPath, [tool('serve'), '--swap', two, String(port), '--scratch', folder]);
      assert.equal((await fetchRaw(address, '/extra.js')).text, '2');
      await refuses(() => serve(one, port), /Port \d+ is taken/);
      await run(process.execPath, [tool('serve'), '--swap', one, '--port', String(port), '--scratch', folder]);
      assert.equal((await fetchRaw(address, '/extra.js')).text, '1');
      // stop.mjs: only what is on the list, and only when it is still the same process
      const other = spawn(process.execPath, ['-e', 'setTimeout(() => {}, 60000)'], { stdio: 'ignore' });
      try {
        await refuses(() => stop(folder, other.pid), /not on the list/);
        writeFileSync(`${folder}/processes/${other.pid}.json`, JSON.stringify({ pid: other.pid, started: '1', what: 'an old one with the same number' }));
        assert.deepEqual((await stop(folder, other.pid)).stopped, []);
        assert.equal(other.exitCode, null, 'a process with a number used before was stopped');
      } finally { other.kill(); }
      assert((await stop(folder, pid)).stopped.includes(pid));
      await refuses(() => fetchRaw(address, '/'), /ECONNREFUSED/);
      assert(!recorded(folder).some((e) => e.pid === pid));
    } finally { child.kill(); }
  });

  await check('serve.mjs --swap touches only a server of its own scratch folder: not that of another label, not for an older copy of the tools, not one of an older copy', async () => {
    const [one, two] = [build(`${at}/foreign/one`, { 'extra.js': '1' }), build(`${at}/foreign/two`, { 'extra.js': '2' })];
    const place = scratch(`${at}/foreign/label`);
    const { child, port, address, pid } = await serveCommand(one, folder);
    try {
      const bytes = async () => (await fetchRaw(address, '/extra.js')).text;
      const swapBy = (label, on) => command('serve', '--swap', two, String(on), '--scratch', label);
      const refusal = (label, on) => [2, `Port ${on} is not served by a server of this scratch folder (${label}): it was not touched. Start your own.`, '1'];
      const other = await swapBy(place, port);
      assert.deepEqual([other.code, other.answer.error, await bytes()], refusal(place, port));
      // Straight to the server: an older copy of the tools sends only the folder, another label its own
      for (const question of [{ folder: two }, { folder: two, scratch: place }]) assert.deepEqual([(await byHand(port, question)).error, await bytes()], [`This server is of ${folder}: it was not touched. Start your own.`, '1']);
      const own = await swapBy(folder, port);
      assert.deepEqual([own.code, own.answer.pid, own.answer.folder, await bytes()], [0, pid, slashes(two), '2']);
      // An older copy would take the folder, so it must not even be asked
      const free = await serve(one, 5790, { next: true });
      await free.close();
      const older = await olderPipe(free.port);
      try {
        const r = await swapBy(folder, free.port);
        assert.deepEqual([r.code, r.answer.error, older.heard], [...refusal(folder, free.port).slice(0, 2), []]);
      } finally { await older.close(); }
      // The number of a server that has ended still stands on the list, and another server may be on its port by now
      writeFileSync(`${place}/processes/1.json`, JSON.stringify({ pid: 1, started: '1', what: `serve ${address}` }));
      assert.deepEqual([(await swapBy(place, port)).answer.error, await bytes()], [refusal(place, port)[1], '2']);
    } finally { await stop(folder, pid).catch(() => {}); child.kill(); }
  });

  await check('stop.mjs --port stops the own server on that port: it ends with 0, the port is free at once, a process number stays a process number, another label is refused', async () => {
    const [one, two] = [build(`${at}/port/one`, { 'extra.js': '1' }), build(`${at}/port/two`, { 'extra.js': '2' })];
    const [place, other] = [scratch(`${at}/port/label`), scratch(`${at}/port/other`)];
    const ends = (child) => new Promise((done) => { child.once('exit', (code, signal) => done(code ?? signal)); });
    const { child, port, address, pid } = await serveCommand(one, place, await portAway(one));
    try {
      const refused = (label, on) => command('stop', '--port', String(on), '--scratch', label).then((r) => [r.code, r.answer.error]);
      const none = (label, on) => [2, `No server on port ${on} is on the list of ${label}: this toolkit did not start one there, so whatever is on it is left alone`];
      assert.deepEqual(await refused(other, port), none(other, port));
      // Straight to the server: another label, another process number, and never taken for a swap
      for (const [question, said] of [[{ end: true, scratch: other, pid }, `This server is of ${place}: it was not touched. Start your own.`], [{ end: true, scratch: place, pid: pid + 1, folder: two }, `This server is process ${pid}, not ${pid + 1}: it was not touched.`]]) assert.deepEqual([(await byHand(port, question)).error, (await fetchRaw(address, '/extra.js')).text], [said, '1']);
      // A number alone is a process number: the refusal says how a port is given
      const bare = await command('stop', String(port), '--scratch', place);
      assert.deepEqual([bare.code, bare.answer.error], [2, `Process ${port} is not on the list of ${place}: this toolkit did not start it, so it is left alone. To stop your server on port ${port}: node stop.mjs --port ${port}`]);
      assert.deepEqual([(await command('stop', '--port', String(port), '--all', '--scratch', place)).code, (await fetchRaw(address, '/extra.js')).text], [2, '1']);
      const both = await command('stop', String(pid), '--port', String(port), '--scratch', place);
      assert.deepEqual([both.code, both.answer.error, (await fetchRaw(address, '/extra.js')).text], [2, '--port stands alone: a process number or --all goes in a call of its own', '1']);
      const ended = ends(child);
      const r = await command('stop', '--port', String(port), '--scratch', place);
      assert.deepEqual([r.code, r.answer.done.map((d) => [d.pid, d.stopped.includes(pid), d.note]), await ended, recorded(place)], [0, [[pid, true, undefined]], 0, []]);
      assert.deepEqual(await refused(place, port), none(place, port));
    } finally { child.kill(); }
    for (let i = 0; i < 10; i++) {
      const next = await serveCommand(i % 2 ? one : two, place, port);
      try {
        assert.equal((await fetchRaw(next.address, '/extra.js')).text, i % 2 ? '1' : '2');
        const ended = ends(next.child);
        assert.deepEqual([(await stopPort(place, port)).map((d) => [d.pid, d.note]), await ended], [[[next.pid, undefined]], 0], `round ${i}`);
      } finally { next.child.kill(); }
    }
    const last = await serveCommand(one, place, port);
    try {
      const ended = ends(last.child);
      assert.deepEqual([(await command('stop', '--all', '--scratch', place)).answer.done.map((d) => d.pid), await ended], [[last.pid], 0]);
    } finally { last.child.kill(); }
  });

  await check('stop.mjs also stops a server that hears no question, gives no answer or answers with an error, and waits for its port', async () => {
    const place = scratch(`${at}/deaf`);
    const site = build(`${at}/deaf-site`);
    // What stands on the list as a server, with what its pipe does; it takes the port itself only where `own` says so
    const start = async (port, pipe, own = true) => {
      const child = spawn(process.execPath, ['-e', `const up = () => console.log('up'); ${pipe ? `require('net').createServer((p) => p.on('error', () => {}).on('data', () => { ${pipe} })).listen(${JSON.stringify(wire(port))}, go);` : 'go();'} function go() { ${own ? `require('http').createServer((q, r) => r.end('here')).listen(${port}, '127.0.0.1', up)` : 'up(); setInterval(() => {}, 1000)'} }`], { stdio: ['ignore', 'pipe', 'inherit'] });
      await new Promise((done, no) => { child.stdout.once('data', done); child.once('exit', () => no(new Error('it ended'))); });
      await record(place, child.pid, `serve http://127.0.0.1:${port}/`);
      return child;
    };
    for (const [what, pipe] of [['no pipe', ''], ['no answer', ';'], ['an error', "p.write(JSON.stringify({ error: 'There is no folder undefined' }))"], ['no sense', "p.write('what?')"]]) {
      const port = await portAway(site);
      const child = await start(port, pipe);
      try {
        const [d] = await stopPort(place, port);
        assert.deepEqual([d.pid, d.stopped.includes(child.pid), d.note, recorded(place)], [child.pid, true, undefined, []], what);
        await (await serve(site, port)).close();
      } finally { child.kill(); }
    }
    // The port is still taken once the process is gone: for a moment, and by somebody else for good
    for (const seconds of [1, undefined]) {
      const taken = await serve(site, await portAway(site));
      const child = await start(taken.port, '', false);
      let gone = false;
      const release = async () => { if (gone) return; gone = true; await taken.close(); };
      try {
        const stopped = stopPort(place, taken.port);
        if (seconds) void comes('the process to be gone', () => child.exitCode !== null || child.signalCode !== null).then(() => sleep(seconds * 1000)).then(release);
        const [d] = await stopped;
        assert.deepEqual([d.note, gone], seconds ? [undefined, true] : [`port ${taken.port} is taken by another process by now`, false]);
      } finally { child.kill(); await release(); }
    }
    // An ended record and a living server on one port: both go. The ended one stands first on the list, so a tool that takes only the first leaves the server running
    const shared = await portAway(site);
    const living = await start(shared, '');
    try {
      writeFileSync(`${place}/processes/1.json`, JSON.stringify({ pid: 1, started: '1', what: `serve http://127.0.0.1:${shared}/` }));
      assert.equal(recorded(place)[0].pid, 1);
      const gone = await stopPort(place, shared);
      assert.deepEqual([gone.map((d) => [d.pid, d.stopped.includes(living.pid), d.note]), recorded(place)], [[[1, false, 'it had ended already'], [living.pid, true, undefined]], []]);
      await (await serve(site, shared)).close();
    } finally { living.kill(); }
    // Ended long ago: said as before, and nobody waits for its port
    writeFileSync(`${place}/processes/1.json`, JSON.stringify({ pid: 1, started: '1', what: 'serve http://127.0.0.1:5790/' }));
    assert.deepEqual([await stopPort(place, 5790), recorded(place)], [[{ pid: 1, what: 'serve http://127.0.0.1:5790/', stopped: [], note: 'it had ended already' }], []]);
  });

  await check('stop.mjs --all stops a running server, also beside a record that is damaged, and names that record', async () => {
    // A list of its own: --all must not meet the browsers of the other checks
    const place = scratch(`${at}/stop`);
    const { child, address, pid } = await serveCommand(build(`${at}/stop-site`), place);
    try {
      for (const [name, text] of [['1.json', '{"pid": 1, "sta'], ['2.json', '{}'], ['3.json', '']]) writeFileSync(`${place}/processes/${name}`, text);
      mkdirSync(`${place}/profiles/throwaway-of-a-run-cut-off`);
      const list = await command('stop', '--list', '--scratch', place);
      assert.deepEqual([list.code, list.answer.list.map((e) => [e.pid, e.running]), list.answer.damaged], [2, [[pid, true]], ['1.json', '2.json', '3.json']]);
      const all = await command('stop', '--all', '--scratch', place);
      assert.deepEqual([all.code, all.answer.done.map((d) => d.pid), all.answer.damaged, all.answer.failed, all.answer.profilesRemoved], [2, [pid], ['1.json', '2.json', '3.json'], [], 1]);
      assert(all.answer.done[0].stopped.includes(pid));
      assert.match(all.notes, /1\.json cannot be read/);
      await refuses(() => fetchRaw(address, '/'), /ECONNREFUSED/);
      for (const n of [1, 2, 3]) rmSync(`${place}/processes/${n}.json`);
      assert.deepEqual(await command('stop', '--all', '--scratch', place).then((r) => [r.code, r.answer.done]), [0, []]);
    } finally { child.kill(); }
  });

  await check('serve.mjs --next: another port beside a taken one, two at once get two, and each answers for its own folder', async () => {
    const [one, two] = [build(`${at}/next/one`, { 'extra.js': '1' }), build(`${at}/next/two`, { 'extra.js': '2' })];
    const taken = await serve(one, 5830, { next: true });
    const started = [];
    try {
      // The number given is taken, so a later one is used
      const beside = await serveNext(one, folder, String(taken.port));
      started.push(beside);
      assert(beside.port > taken.port, `${beside.port} is not after ${taken.port}`);
      assert.equal(beside.address, `http://127.0.0.1:${beside.port}/`);
      assert.equal((await fetchRaw(beside.address, '/extra.js')).text, '1');
      // Without a number from 5743 up, and 9009 (which Windows may keep for itself) is passed over
      for (const [site, ...from] of [[one], [two], [two, '9009']]) started.push(await serveNext(site, folder, ...from));
      const [, a, b, c] = started;
      assert(a.port >= 5743 && b.port >= 5743 && c.port >= 9009 && a.port !== b.port, `${a.port}, ${b.port}, ${c.port}`);
      assert.deepEqual([(await fetchRaw(a.address, '/extra.js')).text, (await fetchRaw(b.address, '/extra.js')).text], ['1', '2']);
    } finally {
      await taken.close();
      for (const s of started) { await stop(folder, s.child.pid).catch(() => {}); s.child.kill(); }
    }
  });

  await check('serve.mjs: a named port that is taken ends with 2, a search from a taken 65535 ends with a plain error', async () => {
    const site = build(`${at}/next/named`);
    const taken = await serve(site, 5830, { next: true });
    try {
      const { code, stdout } = await run(process.execPath, [tool('serve'), site, String(taken.port), '--scratch', folder], { timeout: 20_000 }).catch((e) => e);
      assert.equal(code, 2);
      assert.match(JSON.parse(stdout).error, /is taken/);
    } finally { await taken.close(); }
    // Something else may be on 65535 already, or Windows may keep it: then it is taken all the same
    const last = await serve(site, 65535).catch(() => undefined);
    try { await refuses(() => serve(site, 65535, { next: true }), /^No free port from 65535 to 65535/); } finally { await last?.close(); }
  });

  await check('a command that got no browser says so in its answer (noBrowser), and the self-test knows such an error from every other', async () => {
    // At these limits nothing may start, whatever runs on this PC
    const { code, answer } = await command('edge', 'http://127.0.0.1:1/', '--scratch', folder, '--max-memory', '0', '--give-up', '0');
    assert.deepEqual([code, answer.noBrowser, /^No browser was started: /.test(answer.error)], [2, true, true], JSON.stringify(answer));
    const other = await command('edge', 'http://example.invalid/', '--scratch', folder, '--max-memory', 'many');
    assert.deepEqual([other.code, 'noBrowser' in other.answer], [2, false], JSON.stringify(other.answer));
    const said = 'No browser was started: 133 Edge processes are running (the limit is 120), and that did not change in 600 seconds.';
    assert.deepEqual([said, `pages.mjs could not do its work: ${said}`, 'There is no folder x', `the tool said: ${said}`].map(gotNoBrowser), [true, true, false, false]);
  });

  await check('serve.mjs, pages.mjs, targets.mjs, update.mjs and phone.mjs refuse what is no port, and serve.mjs a port given twice, before anything is looked at', async () => {
    const [one, two] = [`${at}/no-such-one`, `${at}/no-such-two`];
    for (const [name, ...args] of [['targets', one, '--at', 'index.html', '--size', '390x844'], ['update', one, two, '--at', 'index.html'], ['pages', one, two, '--at', 'index.html', '--size', '390x844'], ['phone', one, two], ['serve', one]]) {
      const r = await command(name, ...args, '--port', '80', '--scratch', folder);
      assert.deepEqual([r.code, /"80" is not a port/.test(r.answer.error)], [2, true], `${name}: ${r.answer.error}`);
    }
    for (const args of [[one, '5743', '--port', '5743'], ['--swap', one, '5743', '--port', '5744']]) {
      const r = await command('serve', ...args, '--scratch', folder);
      assert.deepEqual([r.code, r.answer.error], [2, 'The port stands there twice: give it once, as a number or with --port']);
    }
  });

  await check('kt18-game.js and kt24-game.js name their right address at once when they are started from another', async () => {
    for (const [edition, right] of [['kt18', '#kt18/rules'], ['kt24', '#kt24/rosters']]) for (const wrong of ['#kt18/rules', '#kt18/rosters', '#kt24/rosters', '#kt24', ''].filter((h) => h !== right)) {
      const waited = () => { throw new Error('it waited'); };
      await refuses(() => runInNewContext(readFileSync(join(HERE, `${edition}-game.js`), 'utf8'), { location: { hash: wrong }, document: {}, performance, setTimeout: waited }), new RegExp(`^${edition}-game\\.js works from app/index\\.html${right} only, not from `));
    }
  });

  await check('the self-test says why a command gave no answer, and hands its Edge limit to every tool that starts a browser', async () => {
    const [one, two] = [`${at}/no-such-one`, `${at}/no-such-two`];
    await refuses(() => works('pages', one, two, '--at', 'index.html', '--size', '390x844', '--scratch', folder), /^pages\.mjs could not do its work: There is no folder/);
    await refuses(() => command('no-such-tool'), /^no-such-tool\.mjs gave no answer \(exit code 1\): .*Cannot find module/s);
    const names = readdirSync(HERE).filter((f) => f.endsWith('.mjs') && f !== 'selftest.mjs').map((f) => f.slice(0, -4));
    const [asked, others] = [names.filter((n) => limitArgs(n, { processes: 7 }).length), names.filter((n) => !limitArgs(n, { processes: 7 }).length)];
    for (const n of ['changes', 'edge', 'pages', 'phone', 'store', 'taps', 'targets', 'update']) assert(asked.includes(n), `${n} starts a browser and gets no limit`);
    for (const n of ['changes-cases', 'common', 'env', 'main-copy', 'picture', 'serve', 'stop']) assert(others.includes(n), `${n} starts no browser and gets a limit`);
    // So that a new tool is not forgotten: whatever starts a browser takes the limit
    for (const n of names) assert.equal(asked.includes(n), /\bstartEdge\b/.test(readFileSync(tool(n), 'utf8')), `${n}.mjs starts a browser without ...LIMIT_OPTIONS, or takes them and starts none`);
    assert.deepEqual([limitArgs('pages', { processes: 100 }), limitArgs('pages', {}), limitArgs('stop', { processes: 100 })], [['--max-edge', '100'], [], []]);
    // The option is read by each of them: with a word in place of the number none gets as far as a browser
    const site = build(`${at}/limits`);
    const page = ['--at', 'index.html', '--size', '390x844'];
    writeFileSync(`${at}/limits-plan.json`, JSON.stringify({ groups: [{ sizes: ['390x844'], looks: ['index.html'] }], texts: [{ from: 'Seven', to: 'Eight', on: ['index.html'] }] }));
    const calls = { changes: [site, site, '--plan', `${at}/limits-plan.json`, '--port', '5820'], edge: ['http://127.0.0.1:1/'], pages: [site, site, ...page], store: ['dump', 'http://127.0.0.1:1/', '--out', `${at}/limits.json`], taps: ['http://127.0.0.1:1/', '--rows', 'p', '--plus', 'b', '--count', 'i'], phone: [site, site, '--port', '5820'], targets: [site, ...page], update: [site, site, '--at', 'index.html', '--port', '5820'] };
    for (const [name, args] of Object.entries(calls)) {
      const r = await commandWith({ processes: 'many' })(name, ...args, '--scratch', folder);
      assert.deepEqual([r.code, r.answer.error], [2, '"processes: NaN" is not a limit'], name);
    }
    await refuses(() => within(startEdgeWith, { processes: 'many' })({ scratch: folder, measure }), /^"processes: NaN" is not a limit/);
    return `${asked.join(', ')}; ${Object.keys(calls).length} tools refused a word`;
  });

  await check('the exit code of a comparison and what is wrong with an update, case by case', () => {
    assert.deepEqual([[[], []], [[], [1]], [[1], []], [[1], [1]]].map(([errors, differences]) => exitCode({ errors, differences })), [0, 1, 2, 2]);
    const good = () => ({ loads: ['first', 'first', 'second'].map((b, i) => ({ load: `load ${i}`, build: b, errors: [] })), differences: [], workerErrors: [], outside: [] });
    const wrong = (change) => { const r = good(); change(r); return whatIsWrong(r).join(' | '); };
    assert.equal(wrong(() => {}), '');
    assert.equal(wrong((r) => { r.loads[1].build = 'second'; }), '', 'the new build at once is no fault');
    assert.match(wrong((r) => { r.loads[1].build = 'MIXED'; }), /^load 1: the build is MIXED$/);
    for (const b of ['first', 'MIXED', 'cannot be told']) assert.match(wrong((r) => { r.loads[2].build = b; }), new RegExp(`^load 2: the build is ${b}, not the second$`));
    for (const i of [1, 2]) {
      assert.match(wrong((r) => { r.loads[i].waiting = 'it waits'; }), /^load \d: it waits$/);
      assert.match(wrong((r) => { r.loads[i].unread = ['/x']; }), /could not be read: \/x$/);
      assert.match(wrong((r) => { r.loads[i].errors = ['oh']; }), /an error in the console: oh$/);
    }
    assert.match(wrong((r) => { r.differences = [1, 2]; }), /^2 stored values changed$/);
    assert.match(wrong((r) => { r.workerErrors = ['oh']; }), /^an error of the offline worker: oh$/);
    assert.match(wrong((r) => { r.outside = [{ url: 'http://x' }]; }), /^a request to another host: http:\/\/x$/);
  });

  await check("pages.mjs: React's own ids count by their order in the page, and the height of the top bar is passed over where one side alone has it", () => {
    const form = (a, b, label = a) => `<label for="base-ui-${label}">Name</label><input id="base-ui-${a}"><p id="${b}">Note</p>`;
    const read = renumber(form('_r_d_', '_r_1f_'));
    assert.equal(read, form('_r_#1_', '_r_#2_'));
    assert.equal(read, renumber(form('_r_4_', '_r_5_')), 'the same page numbered another way');
    assert.notEqual(read, renumber(form('_r_4_', '_r_5_', '_r_5_')), 'a label that points to another control');
    assert.notEqual(read, renumber(form('_r_4_', '_r_4_')), 'two things with one id');
    assert.notEqual(renumber(form('mirror_r_d_', '_r_1_')), renumber(form('mirror_r_4_', '_r_1_')), "a name of the app's own");
    const nav = (style) => `<nav class="top"${style}>Maps</nav><p style="--kt-gap: 3px;">x</p>`;
    const [none, at44, at48] = [nav(''), nav(' style="--kt-bar: 44px;"'), nav(' style="--kt-bar: 48.5px;"')];
    for (const pair of [[none, at48], [at48, none], [none, none], [at48, at48]]) { const [a, b] = sameBar(...pair); assert.equal(a, b, 'on one side only, or the same on both'); }
    for (const pair of [[at44, at48], [none, nav(' style="--kt-bar: 48px; color: red;"')], [none, nav(' style="top: 48px;"')], [none, `${at48}!`]]) { const [a, b] = sameBar(...pair); assert.notEqual(a, b, pair.join(' against ')); }
  });

  await check('main-copy.mjs copies a commit byte for byte and says when it did not', async () => {
    const repo = `${at}/repo`;
    mkdirSync(repo, { recursive: true });
    const git = (...args) => run('git', ['-C', repo, '-c', 'user.name=Check', '-c', 'user.email=check@example.invalid', ...args]);
    await git('init', '-q');
    writeFileSync(`${repo}/a.txt`, 'one\ntwo\n');
    writeFileSync(`${repo}/é ö.txt`, 'x');
    await git('-c', 'core.autocrlf=false', 'add', '.');
    await git('commit', '-qm', 'one');
    await git('config', 'core.autocrlf', 'false');
    writeFileSync(`${at}/copy.tar`, 'somebody else\'s file');
    const copy = await mainCopy('HEAD', `${at}/copy`, { scratch: folder, repo });
    assert.equal(copy.files, 2);
    assert.equal(readFileSync(`${at}/copy.tar`, 'utf8'), 'somebody else\'s file');
    // From the app's own repository HEAD is main, whatever branch was meant: refused, and nothing made
    for (const commit of ['HEAD', 'head', '@', 'HEAD~1', 'head^', '@~2', 'HEAD@{0}', '@{0}']) await refuses(() => mainCopy(commit, `${at}/of-head`, { scratch: folder }), /is read in the main checkout, where it is main: give the branch's name or a commit/);
    assert(!existsSync(`${at}/of-head`));
    await refuses(() => mainCopy('HEAD', `${at}/copy`, { scratch: folder, repo }), /is not empty/);
    await refuses(() => mainCopy('HEAD', `${ROOT}/check-tools-copy`, { scratch: folder, repo }), /not inside the scratch folder/);
    await refuses(() => mainCopy('no-such-commit', `${at}/copy2`, { scratch: folder, repo }), /no-such-commit/);
    // Git set to write Windows line ends: every byte must still be the commit's, so this copy is refused
    await git('config', 'core.autocrlf', 'true');
    await refuses(() => mainCopy('HEAD', `${at}/copy3`, { scratch: folder, repo }), /1 of 2 files differ, such as a\.txt/);
  });

  await check('--out wants a name, not a path: refused by pages, update and targets before they look at anything', async () => {
    const [one, two] = [`${at}/no-such-one`, `${at}/no-such-two`];
    for (const out of ['G:/x', '../x', '/x', 'a\\b', '']) {
      for (const [name, ...args] of [['pages', one, two, '--at', 'index.html', '--size', '390x844'], ['update', one, two, '--at', 'index.html'], ['targets', one, '--at', 'index.html', '--size', '390x844']]) {
        const r = await command(name, ...args, `--out=${out}`, '--scratch', folder);
        assert.deepEqual([r.code, /is not a name for --out/.test(r.answer.error)], [2, true], `${name} ${out}: ${r.answer.error}`);
      }
    }
    await refuses(() => comparePages({ a: one, b: two, at: ['x'], sizes: ['390x844'], out: '..', scratch: folder }), /is not a name for --out/);
  });

  await check('picture.mjs: compareTakes names a change and a flash, and only calls noise what the older build drew itself', () => {
    const chunk = (kind, data) => { const o = Buffer.alloc(12 + data.length); o.writeUInt32BE(data.length, 0); o.write(kind, 4, 'latin1'); data.copy(o, 8); o.writeUInt32BE(crc32(o.subarray(4, 8 + data.length)), 8 + data.length); return o; };
    // A picture 8 wide, of one ground, with the points named painted: [x, y, colour]
    const png = (painted = [], height = 8) => {
      const head = Buffer.alloc(13);
      head.writeUInt32BE(8, 0);
      head.writeUInt32BE(height, 4);
      [head[8], head[9]] = [8, 2];
      const raw = Buffer.alloc((8 * 3 + 1) * height, 0);
      for (const [x, y, colour] of painted) raw.writeUIntBE(colour, y * 25 + 1 + x * 3, 3);
      return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
    };
    const [X, Y, Z, RED] = [0x204060, 0x2c4c6c, 0x305070, 0xff0000];
    const one = (colour) => png([[1, 1, colour]]);
    const judge = (a, b) => compareTakes(a, b);
    const keys = (r) => Object.keys(r).sort();
    assert.deepEqual(keys(judge([one(X), one(Y)], [one(Y), one(X)])), ['seen']);
    assert.deepEqual(keys(judge([one(X), one(X), one(X)], [one(Y), one(Y), one(Y)])), ['change']);
    assert.deepEqual(keys(judge([one(X), one(X), one(X), one(Y)], [one(Y), one(Y), one(Y)])), ['seen']);
    const two = (first, second) => png([[1, 1, first], [5, 5, second]]);
    assert.deepEqual(keys(judge([two(X, X), two(Y, Y)], [two(X, Y), two(Y, X)])), ['seen']);
    const third = judge([two(X, X), two(Y, Y)], [two(Z, X), two(Z, Y), two(Z, X)]);
    assert.deepEqual([keys(third), third.change.points, third.change.box], [['change', 'seen'], 1, [1, 1, 1, 1]]);
    const once = judge([one(X), one(Y)], [one(X), one(Z), one(Y)]);
    assert.deepEqual([keys(once), once.flash.take, once.flash.points], [['flash'], 2, 1]);
    const gone = judge([one(X), one(X), one(X)], [one(RED), one(RED), one(X)]);
    assert.deepEqual([keys(gone), gone.flash.each.map((m) => m > 24)], [['flash'], [true, true, false]]);
    const both = judge([one(X), one(X), one(X)], [one(RED), one(X + 1), one(X + 1)]);
    assert.deepEqual([keys(both), both.change.most, both.flash.take], [['change', 'flash'], 1, 1]);
    const tall = png([], 9);
    assert.match(judge([png(), png()], [tall, tall]).change.size, /8x8 against 8x9/);
    assert.deepEqual(judge([png(), png()], [tall, png()]).flash, { take: 1, takes: [1], size: '8x8 against 8x9' });
    assert.deepEqual(judge([png(), png()], [tall, tall, png()]).flash.takes, [1, 2]);
    // Three colours at one point, as some pages draw: all of them the older build's own, then one it never drew
    assert.deepEqual(keys(judge([one(X), one(Y), one(Z)], [one(Z), one(X), one(Y)])), ['seen']);
    const fourth = judge([one(X), one(Y), one(Z)], [one(RED), one(RED), one(RED)]);
    assert.deepEqual([keys(fourth), fourth.change.points], [['change'], 1]);
    // A lasting fault of the newer build that the older one showed on its first take only is a change, not noise: the older build's
    // own last take (its takes, not the control's) and the newer one's are further apart than STRONG
    const lasting = judge([one(RED), one(X), one(X)], [one(RED), one(RED), one(RED)]);
    assert.deepEqual([keys(lasting), lasting.change.points, lasting.change.most], [['change'], 1, 223]);
    assert.deepEqual(keys(judge([one(Y), one(X), one(X)], [one(Y), one(Y), one(Y)])), ['seen']);
    assert.deepEqual(keys(judge([one(RED), one(X), one(X)], [one(X), one(X), one(X)])), ['seen']);
    assert.deepEqual(keys(compareTakes([one(RED), one(X), one(X), one(RED)], [one(RED), one(RED), one(RED)], 3)), ['change']);
    assert.deepEqual(keys(judge([one(RED), one(X), one(X)], [one(X), one(RED), one(RED)])), ['change']);
    // The same when the fault makes the page longer or shorter, although the older build had the newer one's height on its first
    // take; also when the newer build had another height on a take of its own. Both heights are named
    assert.match(judge([tall, png(), png()], [tall, tall, tall]).change.size, /8x8 against 8x9/);
    assert.match(judge([png(), tall, tall], [png(), png(), png()]).change.size, /8x9 against 8x8/);
    assert.match(judge([png(), png(), png()], [png(), tall, tall]).change.size, /8x8 against 8x9/);
    assert.deepEqual(keys(judge([tall, two(X, X), two(Y, Y)], [two(Y, Y), two(X, X), two(X, X)])), ['seen']);
    // The same when the older build's first take was one step off the newer one's colour: the rule of 40 does not ask for exactly that colour
    const near = judge([one(0xdc1414), one(X), one(X)], [one(0xdd1414), one(0xdd1414), one(0xdd1414)]);
    assert.deepEqual([keys(near), near.change.points, near.change.most], [['change'], 1, 189]);
    const at = (red) => judge([one(X + red * 0x10000), one(X), one(X)], [one(X + red * 0x10000), one(X + red * 0x10000), one(X + red * 0x10000)]);
    assert.deepEqual([keys(at(40)), keys(at(41))], [['seen'], ['change']]);
  });

  await check('store.mjs: diff names every difference by its path, and hides only what it is told to', () => {
    const a = { localStorage: { s: '{"a":1,"b":{"c":2}}', t: 'x' }, indexedDB: { d: { rows: { 1: { at: 'now', n: 1 } } } }, list: [1, 2] };
    const change = (act) => { const b = structuredClone(a); act(b); return b; };
    const paths = (b, options) => diff(a, b, options).differences.map((d) => d.path);
    const nothing = diff(a, structuredClone(a));
    assert.deepEqual([nothing.differences, nothing.ignored, nothing.compared], [[], [], 6]);
    assert.deepEqual(paths(change((b) => { b.localStorage.s = '{"a":1,"b":{"c":3}}'; })), ['localStorage/s/b/c']);
    assert.deepEqual(paths(change((b) => { b.localStorage.s = '{"b":{"c":2},"a":1}'; })), ['localStorage/s/(the same values, written differently)']);
    assert.deepEqual(paths(change((b) => { b.localStorage['new/one'] = ''; })), ['localStorage/new~1one']);
    assert.deepEqual(paths(change((b) => { delete b.localStorage.t; })), ['localStorage/t']);
    assert.deepEqual(paths(change((b) => { b.list.push(3); })), ['list/2']);
    assert.deepEqual(paths(change((b) => { b.list = { 0: 1, 1: 2 }; })), ['list']);
    const later = change((b) => { b.indexedDB.d.rows[1].at = 'then'; b.indexedDB.d.rows[1].n = 2; });
    const hidden = diff(a, later, { ignore: ['indexedDB/*/rows/*/at', 'indexedDB/**/nothing', 'local'] });
    assert.deepEqual([hidden.differences.map((d) => d.path), hidden.ignored.map((d) => d.path), hidden.unused], [['indexedDB/d/rows/1/n'], ['indexedDB/d/rows/1/at'], ['indexedDB/**/nothing', 'local']]);
    return 'text that holds JSON, a new and a lost key, a longer list, two ignored paths';
  });

  await check('store.mjs: a renamed offline cache is a note, another number of caches a difference', () => {
    const data = (caches, name = 'Kasrkin') => ({ name, caches });
    const told = (b) => { const a = data(['x-1']); const r = cacheNames(a, b, diff(a, b).differences); return [r.differences.map((d) => d.path), r.notes]; };
    const note = { kind: 'cache name', a: ['x-1'], b: ['x-2'] };
    assert.deepEqual(told(data(['x-1'])), [[], []]);
    assert.deepEqual(told(data(['x-2'])), [[], [note]]);
    assert.deepEqual(told(data(['x-1', 'y'])), [['caches/1'], []]);
    assert.deepEqual(told(data(['x-2'], 'Kommandos')), [['name'], [note]]);
    // The site's two caches: a release renames "ktdash21-", the pictures a visitor saved are in "ktdash-media-", which must keep its name
    const site = (caches, cookie = 's=1') => ({ caches, cookies: [cookie] });
    const both = (a, b) => { const r = cacheNames(a, b, diff(a, b).differences); return [r.differences.map((d) => d.path), r.notes.length]; };
    const live = site(['ktdash-media-v1', 'ktdash21-aaa']);
    assert.deepEqual(both(live, site(['ktdash-media-v1', 'ktdash21-bbb'])), [[], 1], 'an ordinary release');
    assert.deepEqual(both(live, site(['ktdash-media-v2', 'ktdash21-aaa'])), [['caches/0'], 0], 'the picture cache renamed');
    assert.deepEqual(both(live, site(['extra', 'ktdash21-aaa'])), [['caches/0'], 0], 'the picture cache lost, another gained');
    assert.deepEqual(both(live, site(['ktdash-media-v2', 'ktdash21-bbb'])), [['caches/0', 'caches/1'], 0], 'the picture cache renamed beside a release');
    assert.deepEqual(both(live, site(['ktdash-media-v1', 'ktdash21-bbb'], 's=2')), [['cookies/0'], 1], 'a changed cookie beside a release');
  });

  await check('pages.mjs --ignore takes the path of one data pack and nothing else', async () => {
    const [one, two] = [`${at}/no-such-one`, `${at}/no-such-two`];
    const asked = (path) => command('pages', one, two, '--at', 'index.html', '--size', '390x844', '--ignore', path, '--scratch', folder);
    for (const path of ['**', 'caches', 'localStorage/settings', 'cookies/0', 'indexedDB/kt-app', 'indexedDB/kt-app/tables/packs', 'indexedDB/kt-app/tables/packs/rows/*', 'indexedDB/kt-app/tables/rosters/rows/r1', 'indexedDB/ktdash21/tables/portraits/rows/x', 'indexedDB/*/tables/packs/rows/kt18-battlescribe', 'indexedDB/kt-app/tables/packs/rows/kt18*']) {
      const r = await asked(path);
      assert.deepEqual([r.code, /is too wide/.test(r.answer.error)], [2, true], `${path}: ${r.answer.error}`);
    }
    // A right path gets as far as the folders, which are not there
    const r = await asked('indexedDB/kt-app/tables/packs/rows/kt18-battlescribe');
    assert.deepEqual([r.code, /There is no folder/.test(r.answer.error)], [2, true], r.answer.error);
  });

  // A phone as phone.mjs leaves it, made up: what it says it made, what the browser stored, and the words of each thing's own page
  const phone = () => {
    const op = (rosteropid, rosterid, opname, more) => ({ rosteropid, rosterid, opname, curW: 13, oporder: 'engage', activated: 0, eqids: '', notes: '', ...more });
    const old = {
      rosters: [{ rosterid: 'r0', rostername: 'Played', VP: 1, TP: 2, CP: 3, notes: 'mine', ployids: 'p1' }, ...['r1', 'r2', 'r3'].map((rosterid) => ({ rosterid, rostername: rosterid, VP: 2, ployids: '' }))],
      operatives: [op('o0', 'r0', 'Leader', { curW: 12, activated: 1, notes: 'mine' }), op('o1', 'r0', 'Fighter', { oporder: 'conceal', eqids: 'CH,ROP' }), op('o2', 'r1', 'Gunner'), op('o3', 'r2', 'Scout'), op('o4', 'r3', 'Medic')],
    };
    const made = { kt21: { ids: { 'ORK-KOM': 'r0', 'IMP-KAS': 'r1', 'AEL-MND': 'r2', 'IMP-SFJ': 'r3' }, battle: { rosterid: 'r0', hurt: { id: 'o0', name: 'Leader', wounds: 12 }, order: { id: 'o1', name: 'Fighter', order: 'conceal' }, cp: 3, gear: { id: 'o1', eqid: 'ROP' }, ploy: { id: 'p1', name: 'A PLOY' } } } };
    const tables = { rosters: { rows: {} }, matches: { rows: {} }, overrides: { rows: {} }, packs: { rows: { 'kt18-battlescribe': { teams: [1] } } } };
    const words = {
      '2021 Dashboard, operatives': ['"Wounds minus: Leader" stands beside 12', 'pressed: Conceal (Fighter: order)', '"VP minus" stands beside 1', '"Turn minus" stands beside 2', '"CP minus" stands beside 3', 'ticked: Activated', 'Climbing Rope (1 EP)'],
      '2021 Dashboard, ploys': ['ticked: A ploy'], '2021 Dashboard, notes': ['field: mine ()'],
      '2021 roster IMP-KAS': ['GUNNER'], '2021 roster AEL-MND': ['SCOUT'], '2021 roster IMP-SFJ': ['MEDIC'],
    };
    words['2021 My Rosters'] = ['PLAYED', 'R1', 'R2', 'R3'];
    // In 2018 a model carries its equipment, in 2024 the team; the game has a copy of its own
    for (const [e, year, carried, point] of [['kt18', '2018', 'Iron Will', 'Mission VP'], ['kt24', '2024', 'ticked: Foregrip', 'Crit Op']]) {
      const ids = (here) => ({ equipmentIds: here ? ['x'] : [] });
      const own = e === 'kt18';
      made[e] = { roster: `${e}-r`, game: `${e}-m`, hurt: { uid: '0-u', name: 'Rider', wounds: 3, flesh: 0 }, card: { id: `${e}-c`, team: 't', name: 'Rider', stat: 'M', value: 11 }, gear: { ...(own && { uid: 'g' }), id: 'x' } };
      tables.rosters.rows[`${e}-r`] = { id: `${e}-r`, edition: e, name: `Team of ${year}`, notes: 'mine', ...ids(!own), operatives: [{ uid: 'u', notes: 'mine', ...ids() }, { uid: 'g', ...ids(own) }] };
      tables.matches.rows[`${e}-m`] = {
        id: `${e}-m`, edition: e, title: `Team of ${year} vs Opponent`, turn: 2, sides: [{ vp: { [own ? 'mission' : 'crit']: 1 }, ...ids(!own) }, { vp: {} }],
        operatives: [{ uid: '0-u', name: 'Rider', wounds: 3, fleshWounds: 0, activated: true, ...ids() }, { uid: '0-g', name: 'Porter', wounds: 1, activated: false, ...ids(own) }],
      };
      tables.overrides.rows[`${e}-c`] = { packId: `${e}-pack`, operative: { stats: { M: 11 }, notes: 'mine' } };
      Object.assign(words, {
        [`${year} roster`]: [`TEAM OF ${year}`, carried, 'field: mine (Notes on Rider)', 'field: mine (Roster notes)'], [`${year} edited card`]: ['11"', 'mine'],
        [`${year} game`]: ['"Rider: 1 damage" stands beside 3 / 4', '2/6', `SCORE ${point} 1 · Other 0`, 'ticked: Rider: acted', own ? carried : 'Equip'],
        [`${year} My Rosters`]: [`TEAM OF ${year}`], [`${year} saved games`]: [`Team of ${year} vs Opponent`],
      });
    }
    return { made, words, data: { caches: ['ktdash-media-v1', 'ktdash21-aaa'], cookies: [], localStorage: { 'ktdash21.db': JSON.stringify(old) }, indexedDB: { 'kt-app': { tables } } } };
  };
  const onOld = (p, act) => { const db = JSON.parse(p.data.localStorage['ktdash21.db']); act(db); p.data.localStorage['ktdash21.db'] = JSON.stringify(db); };
  const table = (p, name) => p.data.indexedDB['kt-app'].tables[name].rows;

  await check('phone.mjs: whatever was not stored, or does not show on its own page, is named, and the run ends with 2', () => {
    const told = (act) => { const p = phone(); act(p); return whatIsMissing(p.made, p.data, p.words); };
    assert.deepEqual(told(() => {}), [], 'a full phone');
    assert.deepEqual(told((p) => { p.made.kt18.hurt.flesh = 1; table(p, 'matches')['kt18-m'].operatives[0].fleshWounds = 1; p.words['2018 game'].push('1 FLESH WOUND'); }), [], 'a flesh wound in place of a lost one');
    const faults = [
      [(p) => { p.made.kt21.ids = {}; }, /^No roster of Kill Team 2021 was made/],
      [(p) => onOld(p, (db) => { db.rosters.pop(); }), /^The 2021 roster IMP-SFJ is not in what the browser stored/],
      [(p) => onOld(p, (db) => { db.operatives.pop(); }), /^The 2021 roster IMP-SFJ .*has no operatives/],
      [(p) => { p.words['2021 roster AEL-MND'] = ['Roster not found']; }, /^The 2021 roster AEL-MND: its page .* does not show Scout/],
      [(p) => onOld(p, (db) => { db.operatives[0].curW = 13; }), /^The lost wound of the 2021 game is not in/],
      [(p) => { p.words['2021 Dashboard, operatives'][0] = '"Wounds minus: Leader" stands beside 13'; }, /^The lost wound of the 2021 game: its page/],
      [(p) => onOld(p, (db) => { db.operatives[1].oporder = 'engage'; }), /^The changed order of the 2021 game is not in/],
      [(p) => { p.words['2021 Dashboard, operatives'][1] = 'pressed: Engage (Fighter: order)'; }, /^The changed order of the 2021 game: its page/],
      [(p) => onOld(p, (db) => { db.rosters[0].VP = 2; }), /^The victory point of the 2021 game is not in/],
      [(p) => { p.words['2021 Dashboard, operatives'][2] = '"VP minus" stands beside 12'; }, /^The victory point of the 2021 game: its page/],
      [(p) => onOld(p, (db) => { db.rosters[0].ployids = ''; }), /^The ticked ploy of the 2021 game is not in/],
      [(p) => { p.words['2021 Dashboard, ploys'] = ['empty box: A ploy']; }, /^The ticked ploy of the 2021 game: its page/],
      [(p) => { p.words['2021 My Rosters'][3] = 'R3 and more'; }, /^The 2021 roster IMP-SFJ: its page .2021 My Rosters. does not show/],
      [(p) => { p.made.kt18.hurt.flesh = 1; }, /^The lost wound of the 2018 game is not in/],
      [(p) => { p.made.kt18.hurt.flesh = 1; p.words['2018 game'].push('11 flesh wounds'); }, /^The lost wound of the 2018 game: its page/],
      [(p) => onOld(p, (db) => { for (const o of db.operatives) o.eqids = ''; }), /^The equipment of the 2021 game is not in/],
      [(p) => onOld(p, (db) => { db.operatives[1].eqids = 'CH,ROPE'; }), /^The equipment of the 2021 game is not in/],
      [(p) => { p.words['2021 Dashboard, operatives'].splice(6, 1); }, /^The equipment of the 2021 game: its page/],
      [(p) => onOld(p, (db) => { db.rosters[0].TP = 1; }), /^The Turning Point of the 2021 game is not in/],
      [(p) => { p.words['2021 Dashboard, operatives'][3] = '"Turn minus" stands beside 1'; }, /^The Turning Point of the 2021 game: its page/],
      [(p) => onOld(p, (db) => { db.rosters[0].CP = 2; }), /^The Command Point of the 2021 game is not in/],
      [(p) => { p.words['2021 Dashboard, operatives'][4] = '"CP minus" stands beside 2'; }, /^The Command Point of the 2021 game: its page/],
      [(p) => onOld(p, (db) => { db.operatives[0].activated = 0; }), /^The activated operative of the 2021 game is not in/],
      [(p) => { p.words['2021 Dashboard, operatives'][5] = 'empty box: Activated'; }, /^The activated operative of the 2021 game: its page/],
      [(p) => onOld(p, (db) => { db.rosters[0].notes = ''; }), /^The note on the 2021 roster is not in/],
      [(p) => { p.words['2021 Dashboard, notes'] = ['field:  ()']; }, /^The note on the 2021 roster: its page/],
      [(p) => onOld(p, (db) => { db.operatives[0].notes = ''; }), /^The note on an operative of 2021 is not in/],
      ...[['kt18', '2018'], ['kt24', '2024']].flatMap(([e, year]) => [
        [(p) => { p.words[`${year} My Rosters`] = []; }, new RegExp(`^The ${year} roster: its page .${year} My Rosters`)],
        [(p) => { p.words[`${year} saved games`] = []; }, new RegExp(`^The ${year} game: its page`)],
        // The game is there, and only what was done in it is not
        [(p) => { table(p, 'matches')[`${e}-m`].operatives[0].wounds = 4; }, new RegExp(`^The lost wound of the ${year} game is not in`)],
        [(p) => { table(p, 'matches')[`${e}-m`].turn = 1; }, new RegExp(`^The turn of the ${year} game is not in`)],
        [(p) => { p.words[`${year} game`][1] = '1/6'; }, new RegExp(`^The turn of the ${year} game: its page`)],
        [(p) => { table(p, 'matches')[`${e}-m`].sides[0].vp = {}; }, new RegExp(`^The victory point of the ${year} game is not in`)],
        [(p) => { p.words[`${year} game`][2] = 'SCORE Mission VP 0 · Crit Op 0'; }, new RegExp(`^The victory point of the ${year} game: its page`)],
        [(p) => { table(p, 'matches')[`${e}-m`].operatives[0].activated = false; }, new RegExp(`^The activated operative of the ${year} game is not in`)],
        [(p) => { p.words[`${year} game`][3] = 'empty box: Rider: acted'; }, new RegExp(`^The activated operative of the ${year} game: its page`)],
        [(p) => { const r = table(p, 'rosters')[`${e}-r`]; for (const x of [r, ...r.operatives]) x.equipmentIds = []; }, new RegExp(`^The equipment of the ${year} roster is not in`)],
        [(p) => { p.words[`${year} roster`][1] = 'empty box: Foregrip'; }, new RegExp(`^The equipment of the ${year} roster: its page`)],
        [(p) => { const m = table(p, 'matches')[`${e}-m`]; for (const x of [...m.sides, ...m.operatives]) x.equipmentIds = []; }, new RegExp(`^The equipment of the ${year} game is not in`)],
        [(p) => { p.words[`${year} game`].pop(); }, new RegExp(`^The equipment of the ${year} game: its page`)],
        [(p) => { delete table(p, 'rosters')[`${e}-r`].notes; }, new RegExp(`^The note on the ${year} roster is not in`)],
        [(p) => { table(p, 'rosters')[`${e}-r`].operatives[0].notes = ''; }, new RegExp(`^The note on an operative of ${year} is not in`)],
        [(p) => { p.words[`${year} roster`].splice(2, 1); }, new RegExp(`^The note on an operative of ${year}: its page`)],
        [(p) => { p.words[`${year} roster`].pop(); }, new RegExp(`^The note on the ${year} roster: its page`)],
        [(p) => { delete table(p, 'rosters')[`${e}-r`]; }, new RegExp(`^The ${year} roster is not in`)],
        [(p) => { p.words[`${year} roster`] = ['New roster']; }, new RegExp(`^The ${year} roster: its page`)],
        [(p) => { delete table(p, 'matches')[`${e}-m`]; }, new RegExp(`^The lost wound of the ${year} game is not in`)],
        [(p) => { p.words[`${year} game`][0] = '"Rider: 1 damage" stands beside 4 / 4'; }, new RegExp(`^The lost wound of the ${year} game: its page`)],
        [(p) => { table(p, 'overrides')[`${e}-c`].operative.stats.M = 4; }, new RegExp(`^The edited card of ${year} is not in`)],
        [(p) => { p.words[`${year} edited card`][0] = '4"'; }, new RegExp(`^The edited card of ${year}: its page`)],
        [(p) => { delete p.words[`${year} edited card`]; }, new RegExp(`^The edited card of ${year}: its page`)],
      ]),
    ];
    for (const [act, words] of faults) { const said = told(act); assert(said.some((m) => words.test(m)), `${words}: ${said.join(' | ') || 'nothing was said'}`); }
    assert.equal(phoneExit({ errors: told((p) => { delete table(p, 'rosters')['kt18-r']; }), differences: [{}], byLooking: [], bySaving: [], words: [] }), 2, 'before a difference');
    return `${faults.length} things taken away one by one`;
  });

  await check('phone.mjs: a lost roster, a changed wound and changed words are named; a renamed site cache is a note, a renamed picture cache a difference', () => {
    // `updated` changes the phone at the update, `looked` when its pages are opened again, `saved` at the tap after that
    const told = (updated = () => {}, looked = () => {}, ignore = [], saved = () => {}) => {
      const [before, after, last, tapped] = [phone(), phone(), phone(), phone()];
      for (const p of [after, last, tapped]) updated(p);
      for (const p of [last, tapped]) looked(p);
      saved(tapped);
      const r = comparePhones({ before: before.data, after: after.data, looked: last.data, saved: tapped.data, words: { before: before.words, after: last.words }, ignore });
      return { code: phoneExit({ ...r, errors: [] }), paths: r.differences.map((d) => d.path), byLooking: r.byLooking.map((d) => d.path), bySaving: r.bySaving.map((d) => d.path), words: r.words, notes: r.notes.map((n) => n.kind), ignored: r.ignored, unused: r.unused };
    };
    const same = { code: 0, paths: [], byLooking: [], bySaving: [], words: [], notes: [], ignored: [], unused: [] };
    assert.deepEqual(told(), same);
    const row = 'indexedDB/kt-app/tables';
    assert.deepEqual(told((p) => { delete table(p, 'rosters')['kt24-r']; }), { ...same, code: 1, paths: [`${row}/rosters/rows/kt24-r`] });
    assert.deepEqual(told((p) => onOld(p, (db) => { db.rosters[1].rostername = 'Another'; })), { ...same, code: 1, paths: ['localStorage/ktdash21.db/rosters/r1/rostername'] });
    // One lost entry is one difference: those behind it have moved up, and are the same
    assert.deepEqual(told((p) => onOld(p, (db) => { db.operatives.splice(1, 1); })), { ...same, code: 1, paths: ['localStorage/ktdash21.db/operatives/o1'] });
    assert.deepEqual(told((p) => onOld(p, (db) => { db.rosters.shift(); })).paths, ['localStorage/ktdash21.db/rosters/r0']);
    assert.deepEqual(told((p) => { table(p, 'rosters')['kt24-r'].operatives.shift(); table(p, 'matches')['kt18-m'].operatives.shift(); }).paths, [`${row}/rosters/rows/kt24-r/operatives/u`, `${row}/matches/rows/kt18-m/operatives/0-u`]);
    assert.deepEqual(told((p) => { table(p, 'rosters')['kt24-r'].operatives.reverse(); }).paths, [`${row}/rosters/rows/kt24-r/operatives/(order)`], 'the order is the visitor\'s too');
    assert.deepEqual(told((p) => onOld(p, (db) => { db.operatives.reverse(); })).paths, ['localStorage/ktdash21.db/operatives/(order)']);
    assert.deepEqual(told((p) => onOld(p, (db) => { db.operatives.push({ ...db.operatives[0] }); })).paths, ['localStorage/ktdash21.db/operatives/o0 (entry 5)'], 'one that is there twice');
    assert.deepEqual(told((p) => { p.data.localStorage['ktdash21.db'] = JSON.stringify(JSON.parse(p.data.localStorage['ktdash21.db']), null, 1); }).paths, ['localStorage/ktdash21.db/(the same values, written differently)']);
    assert.deepEqual(told((p) => { p.data.localStorage['ktdash21.db'] = '{'; }).paths, ['localStorage/ktdash21.db'], 'no longer readable');
    const counts = comparePhones({ before: phone().data, after: (() => { const p = phone(); onOld(p, (db) => { db.operatives.pop(); }); delete table(p, 'matches')['kt24-m']; return p.data; })(), looked: phone().data, words: { before: {}, after: {} } });
    assert.deepEqual([counts.stored, counts.storedAfter], [5, 4].map((operatives, i) => ({ kt21: { rosters: 4, operatives }, kt18: { rosters: 1, operatives: 2, games: 1, editedCards: 1 }, kt24: { rosters: 1, operatives: 2, games: 1 - i, editedCards: 1 } })));
    assert.deepEqual(told((p) => { table(p, 'matches')['kt18-m'].operatives[0].wounds = 4; }), { ...same, code: 1, paths: [`${row}/matches/rows/kt18-m/operatives/0-u/wounds`] });
    assert.deepEqual(told((p) => { p.words['2024 game'].unshift('New Game'); }), { ...same, code: 1, words: [{ page: '2024 game', before: [], after: ['New Game'] }] });
    assert.deepEqual(told((p) => { p.words['2024 edited card'].reverse(); }).words, [{ page: '2024 edited card', before: [], after: [], note: 'the same lines in another order' }]);
    // A line that stood there twice and now once is gone, though its words are still on the page
    assert.deepEqual(comparePhones({ before: {}, after: {}, looked: {}, words: { before: { x: ['a', 'a'] }, after: { x: ['a'] } } }).words, [{ page: 'x', before: ['a'], after: [] }]);
    assert.deepEqual(told(undefined, (p) => { table(p, 'overrides')['kt18-c'].operative.notes = ''; }), { ...same, code: 1, byLooking: [`${row}/overrides/rows/kt18-c/operative/notes`] });
    // What the newer build no longer read stood there until the first tap wrote the rest back
    assert.deepEqual(told(undefined, undefined, [], (p) => onOld(p, (db) => { db.operatives = db.operatives.filter((o) => o.rosterid !== 'r2'); })), { ...same, code: 1, bySaving: ['localStorage/ktdash21.db/operatives/o3'] });
    assert.deepEqual(told((p) => { p.data.caches[1] = 'ktdash21-bbb'; }), { ...same, notes: ['cache name'] }, 'an ordinary release');
    assert.deepEqual(told((p) => { p.data.caches[0] = 'ktdash-media-v2'; }), { ...same, code: 1, paths: ['caches/0'] }, 'the picture cache renamed');
    const pack = `${row}/packs/rows/kt18-battlescribe`;
    assert.deepEqual(told((p) => { table(p, 'packs')['kt18-battlescribe'].teams = [2]; }), { ...same, code: 1, paths: [`${pack}/teams/0`] });
    assert.deepEqual(told((p) => { table(p, 'packs')['kt18-battlescribe'].teams = [2]; }, undefined, [pack]), { ...same, ignored: [`${pack}/teams/0`] });
    assert.deepEqual(told(undefined, undefined, [pack]), { ...same, unused: [pack] });
    for (const [key, code] of [['consoleErrors', 1], ['workerErrors', 1], ['outside', 1], ['errors', 2]]) assert.equal(phoneExit({ errors: [], differences: [], byLooking: [], bySaving: [], words: [], [key]: ['x'] }), code, key);
  });

  await check('phone.mjs saves once in the game of each edition: one where nothing was seen stored, or that could not be saved, is named', async () => {
    const EDITIONS = ['kt21', 'kt18', 'kt24'];
    const made = { kt21: { of: 'kt21' }, kt18: { of: 'kt18' }, kt24: { of: 'kt24' } };
    const good = async (page, at, own, edition) => { assert.deepEqual([page, at, own], ['page', 'at', { of: edition }]); return { before: 'a', tapped: 'b', back: 'a', consoleErrors: [`said in ${edition}`] }; };
    const clean = () => ({ errors: [], differences: [], byLooking: [], bySaving: [], words: [], consoleErrors: [], workerErrors: [], outside: [], saved: [] });
    const run2 = (acts) => saveAll('page', 'at', made, { ...Object.fromEntries(EDITIONS.map((e) => [e, good])), ...acts });
    assert.deepEqual(await run2({}), { saved: EDITIONS, errors: [], consoleErrors: EDITIONS.map((e) => `said in ${e}`) });
    const bad = {
      'nothing given back': async () => {}, 'an error': async () => { throw new Error('oh dear'); }, 'nothing stored by the tap': async () => ({ before: 'a', tapped: 'a', back: 'a' }),
      'the taking back never seen': async () => ({ before: 'a', tapped: 'b' }), 'another game after the taking back': async () => ({ before: 'a', tapped: 'b', back: 'c' }), 'nobody to do it': undefined,
    };
    for (const e of EDITIONS) for (const [what, act] of Object.entries(bad)) {
      const r = await run2({ [e]: act });
      assert.deepEqual([r.saved, r.errors.length, r.errors[0].includes({ kt21: '2021', kt18: '2018', kt24: '2024' }[e])], [EDITIONS.filter((x) => x !== e), 1, true], `${e}, ${what}: ${r.errors}`);
      // From the answer of saving to the exit code, through the function the whole run uses
      const whole = withSaved(clean(), r);
      assert.deepEqual([phoneExit(whole), whole.saved, whole.errors], [2, r.saved, r.errors], `${e}, ${what}`);
    }
    const [fine, before] = [withSaved({ ...clean(), consoleErrors: [] }, { ...await run2({}), consoleErrors: [] }), withSaved({ ...clean(), errors: ['found before'] }, await run2({}))];
    assert.deepEqual([phoneExit(fine), fine.saved, phoneExit(before), before.errors, before.consoleErrors], [0, EDITIONS, 2, ['found before'], EDITIONS.map((e) => `said in ${e}`)]);
    assert.equal(phoneExit(withSaved(clean(), await run2({}))), 1, 'an error in the console while saving');
    // The step of the whole run that saves and gives the answer: a real failure of saving reaches the exit code, and the rest is asked for after the saving
    for (const [e, code] of [[undefined, 1], ...EDITIONS.map((x) => [x, 2])]) {
      const order = [];
      const acts = Object.fromEntries(EDITIONS.map((x) => [x, async (...given) => { order.push(x); return x === e ? undefined : good(...given); }]));
      const whole = await savedInto('page', 'at', made, async () => { order.push('rest'); return { ...clean(), errors: [] }; }, acts);
      assert.deepEqual([phoneExit(whole), whole.saved, whole.errors.length, order], [code, EDITIONS.filter((x) => x !== e), e ? 1 : 0, [...EDITIONS, 'rest']], e ?? 'all saved');
    }
  });

  await check('phone.mjs --ignore takes the path of one data pack: a roster, a game and an edited card are refused', async () => {
    const rows = 'indexedDB/kt-app/tables';
    for (const path of ['**', 'caches', 'localStorage/ktdash21.db', 'localStorage/ktdash21.db/rosters/0', 'indexedDB/kt-app', `${rows}/rosters/rows/r1`, `${rows}/matches/rows/m1`, `${rows}/overrides/rows/o1`, `${rows}/packs`, `${rows}/packs/rows/*`, 'indexedDB/*/tables/packs/rows/kt18-battlescribe']) assert.throws(() => checkIgnore([path]), /is refused: it takes the path of one data pack only/, path);
    checkIgnore([]);
    const asked = (path) => command('phone', `${at}/no-such-one`, `${at}/no-such-two`, '--ignore', path, '--scratch', folder);
    const [wrong, right] = [await asked(`${rows}/rosters/rows/r1`), await asked(`${rows}/packs/rows/kt18-battlescribe`)];
    assert.deepEqual([wrong.code, /is refused/.test(wrong.answer.error)], [2, true], wrong.answer.error);
    // A right path gets as far as the folders, which are not there
    assert.deepEqual([right.code, /is no copy of the site/.test(right.answer.error)], [2, true], right.answer.error);
  });

  await check('edge.mjs knows a signed-in profile, and does not know one it cannot read', () => {
    const write = (name, local, preferences) => {
      mkdirSync(`${at}/${name}/Default`, { recursive: true });
      if (local) writeFileSync(`${at}/${name}/Local State`, JSON.stringify(local));
      if (preferences) writeFileSync(`${at}/${name}/Default/Preferences`, JSON.stringify(preferences));
      return accountIn(`${at}/${name}`);
    };
    const clean = { profile: { info_cache: { Default: { user_name: '', gaia_id: '', is_consented_primary_account: false } } } };
    assert.deepEqual(write('p1', clean, { account_info: [] }), { signs: [], missing: [] });
    assert.match(write('p2', clean, { account_info: [{ email: 'someone@example.invalid' }] }).signs.join(), /Preferences holds account_info/);
    assert.match(write('p3', { ...clean, account_info: [{}] }, {}).signs.join(), /Local State holds account_info/);
    assert.match(write('p4', { profile: { info_cache: { Default: { user_name: 'someone' } } } }, {}).signs.join(), /signed in/);
    assert.deepEqual(write('p5', clean).missing, ['Default/Preferences']);
    checkClean(`${at}/p1`);
    for (const p of ['p2', 'p3', 'p4']) assert.throws(() => checkClean(`${at}/${p}`), /was signed in to an account/);
    assert.throws(() => checkClean(`${at}/p5`), /is not known: Edge left no Default\/Preferences/);
  });

  await check('edge.mjs refuses a profile outside the scratch folder, and flags that would undo its own', async () => {
    for (const profile of ['G:/check-tools-profile', `${process.env.LOCALAPPDATA}/check-tools-profile`, `${ROOT}/other/profile`, `${folder}/../other`, folder]) await refuses(() => startEdge({ scratch: folder, profile, measure }), /is not inside the scratch folder/);
    for (const profile of ['', ' ', null, 7]) await refuses(() => startEdge({ scratch: folder, profile, measure }), /The profile has no name/);
    for (const args of [['--user-data-dir=G:/x'], ['--disable-features=Translate'], ['--enable-features=msImplicitSignin'], ['--remote-debugging-port=9222'], ['--host-resolver-rules='], ['--proxy-server=127.0.0.1:9'], ['http://127.0.0.1/']]) await refuses(() => startEdge({ scratch: folder, args, measure }), /is not allowed/);
    assert(!existsSync(`${ROOT}/other`));
  });

  await lateRows();
}

/* ---- The wait for a page while the pictures of another are compared ---- */

// Made-up pages in a thread, so that they go on while this process is busy. The last file of page i ends i * 12 ms before that of
// page 0, and its row is drawn 300 ms after its file. Each answer holds what was so when it was asked for, and comes 40 ms later
const LATE_ROWS = `const { parentPort } = require('node:worker_threads');
const pages = Array.from({ length: 24 }, (_, i) => {
  const page = { row: false, changed: performance.now() }, ends = 700 - i * 12, tell = (...event) => parentPort.postMessage({ i, event });
  setTimeout(tell, 20, 'Network.requestWillBeSent', { requestId: '1', type: 'Fetch', request: { url: 'http://127.0.0.1:1/last.json' } });
  setTimeout(() => { tell('Network.loadingFinished', { requestId: '1' }); setTimeout(() => { page.row = true; page.changed = performance.now(); }, 300); }, ends);
  return page;
});
parentPort.on('message', ({ i, id }) => { const { row, changed } = pages[i]; const value = { ready: true, still: performance.now() - changed, at: '', loading: '', row }; setTimeout(() => parentPort.postMessage({ i, id, value }), 40); });`;

async function lateRows() {
  await check('a page is not called quiet before its last row is drawn, at whichever moment the pictures of another page are compared', async () => {
    const [wide, high] = [390, 4000];
    const chunk = (kind, data) => { const b = Buffer.alloc(12 + data.length); b.writeUInt32BE(data.length, 0); b.write(kind, 4, 'latin1'); data.copy(b, 8); b.writeUInt32BE(crc32(b.subarray(4, 8 + data.length)), 8 + data.length); return b; };
    const picture = (shade) => {
      const head = Buffer.from([0, 0, 0, 0, 0, 0, 0, 0, 8, 2, 0, 0, 0]);
      head.writeUInt32BE(wide, 0);
      head.writeUInt32BE(high, 4);
      const raw = Buffer.alloc((wide * 3 + 1) * high, shade);
      for (let y = 0; y < high; y++) raw[y * (wide * 3 + 1)] = 0;
      return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', deflateSync(raw, { level: 1 })), chunk('IEND', Buffer.alloc(0))]);
    };
    const [a, b] = [picture(10), picture(20)];
    const thread = new Worker(LATE_ROWS, { eval: true });
    try {
      const asked = new Map();
      const last = [];
      let id = 0;
      const pages = Array.from({ length: 24 }, (_, i) => {
        const send = () => new Promise((done) => { asked.set(++id, done); thread.postMessage({ i, id }); });
        return Object.assign(new Page({ leaves: () => false, send }, {}), { world: 1, address: `page ${i}` });
      });
      let compared;
      thread.on('message', ({ i, event, id: which, value }) => {
        if (!event) { last[i] = value; asked.get(which)({ result: { value } }); return; }
        pages[i].hear(...event);
        // The file of page 0 is the last to end. So the comparison starts 5 to 281 ms after the file of each page, and always before its row
        if (i === 0 && event[0] === 'Network.loadingFinished') setTimeout(() => { const start = performance.now(); while (performance.now() - start < 600) compareTakes([a, a, a], [b, b, b]); compared = performance.now() - start; }, 5);
      });
      // They do not all ask at the same moment: an answer is asked for about every 100 ms, so some are under way whenever the comparison starts
      await Promise.all(pages.map(async (page, i) => { await sleep(i * 13 % 100); await page.quiet({ status: false }); }));
      assert(compared > 0, 'no pictures were compared');
      const early = last.flatMap((v, i) => (v.row ? [] : [i]));
      assert.deepEqual(early, [], `called quiet without their row: ${early.length} of 24`);
      return `24 pages, beside a comparison of ${Math.round(compared)} ms`;
    } finally { await thread.terminate(); }
  });
}

/* ---- The guard for the PC, and the browser itself ---- */

// Written out here once more, so that a flag that is lost from edge.mjs is missed. Before any browser is started: one without them could sign in
const SAFE = ['--disable-sync', '--no-first-run', '--headless=new', '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1', '--remote-debugging-pipe'];
const OFF = ['msImplicitSignin', 'msEdgeImplicitSignin', 'msOneAuthWAM', 'msForceOneAuthWAM', 'MediaRouter'];
const flagsAreSafe = (flags) => {
  for (const f of SAFE) assert(flags.includes(f), `the flag ${f} is missing`);
  const off = flags.filter((f) => f.startsWith('--disable-features='));
  assert.equal(off.length, 1, 'Edge heeds only the last list of features');
  for (const f of OFF) assert(off[0].split('=')[1].split(',').includes(f), `the feature ${f} is not turned off`);
};

/** Every connection the processes of this PC hold to anything but this PC, looked at again and again until `done()`; which are whose is told afterwards. */
function watchNetwork() {
  const rows = new Set();
  let on = true;
  let looks = 0;
  const over = (async () => {
    for (; on; looks++) {
      const { stdout } = await run('netstat', ['-ano']);
      for (const line of stdout.split('\n')) {
        const f = line.trim().split(/\s+/);
        const to = f[0] === 'UDP' ? f[1] : f[2];
        if (/^(TCP|UDP)$/.test(f[0]) && !/^(127\.|\[::1\])/.test(to) && (f[0] === 'UDP' || !/^(0\.0\.0\.0|\[::\]):0$/.test(to))) rows.add(`${f.at(-1)} ${f[0]} ${to}`);
      }
      await sleep(100);
    }
  })();
  return { of: async (pids) => { on = false; await over; assert(looks > 3, 'netstat was not read'); return [...rows].filter((r) => pids.includes(Number(r.split(' ')[0]))); } };
}

async function guard(folder) {
  await check('the guard waits while the PC is full, goes on when it is not, and gives up with a plain sentence', async () => {
    assert.deepEqual(LIMITS, { processes: 120, memory: 75, every: 30, giveUp: 600 });
    assert.deepEqual(readLimits({ processes: undefined, memory: '0' }), { ...LIMITS, memory: 0 });
    // A lock of its own: these looks are made up, so other agents need not wait for them, nor they for others
    const gate = `selftest-${process.pid}`;
    const seen = [];
    const scene = (...looks) => () => { seen.push(1); return looks.length > 1 ? looks.shift() : looks[0]; };
    const quick = { every: 0.05, giveUp: 0.4 };
    // One that must be let in and is not: said in other words than those of a full PC, or this check would stand under `noBrowser`, as one that was not made
    const letIn = (...args) => waitForRoom(...args).catch((e) => { throw new Error(`it was not let in: ${e.message}`); });
    // Lets go at once when it is let through against expectation, so that the next checks can still start
    const enter = async (limits, measure) => { await (await waitForRoom(limits, measure, gate)).release(); };
    const room = await letIn({ every: 0.05, giveUp: 5 }, scene({ browsers: 121, memory: 10 }, { browsers: 2, memory: 75.1 }, { browsers: 120, memory: 75 }), gate);
    try {
      assert.deepEqual([room.looks, seen.length], [3, 3]);
      // Until this start says it is done, no other gets past
      await refuses(() => enter(quick, scene({ browsers: 0, memory: 1 })), /another check is starting its browser/);
    } finally { await room.release(); }
    assert.match(await refuses(() => enter(quick, scene({ browsers: 133, memory: 90 })), /No browser was started/), /133 Edge processes are running \(the limit is 120\) and 90% of the memory/);
    await refuses(() => enter(quick, scene({ browsers: NaN, memory: 1 })), /could not be read/);
    for (const limits of [{ processes: 'many' }, { memory: Infinity }, { giveUp: '' }, { proceses: 9 }]) await refuses(() => enter(limits, scene({ browsers: 0, memory: 1 })), /is not a limit/);
    await enter(quick, scene({ browsers: 0, memory: 1 }));
    // Loosened: said, never silent
    assert.deepEqual(loosened(LIMITS), []);
    assert.deepEqual(loosened(readLimits({ processes: 1, memory: 1, every: 1, giveUp: 1 })), []);
    assert.match(loosened(readLimits({ processes: 1e9, memory: 76 }), () => {}).join('; '), /up to 1000000000 Edge processes instead of 120; up to 76% of the memory instead of 75%; the PC was looked at by a function of the caller/);
  });

  await check('the guard says how many of the Edge processes are of this scratch folder, and how many of others', async () => {
    const own = `${folder}/profiles/own`;
    const edge = (pid, parent, command) => ({ pid, parent, started: '5', name: 'msedge.exe', command: `"C:\\msedge.exe" ${command}` });
    const profile = (dir) => `"--user-data-dir=${dir}"`;
    const processes = [
      // 30 of this folder: one browser with a profile in it and its 29 children, which name none
      edge(100, 1, profile(own)), ...Array.from({ length: 29 }, (_, i) => edge(101 + i, 100, '--type=renderer')),
      // 100 of others: folders whose names begin like this one, one that names no profile, one a relative one, one of another program
      ...Array.from({ length: 90 }, (_, i) => edge(200 + i, 1, profile(`${folder}b/profiles/x`))),
      ...Array.from({ length: 8 }, (_, i) => edge(300 + i, 1, profile(`G:/elsewhere/${i}`))),
      edge(400, 1, ''), edge(401, 1, '--user-data-dir=profiles/own'),
      { pid: 500, parent: 100, started: '5', name: 'node.exe', command: '' },
    ];
    const gate = `selftest-counts-${process.pid}`;
    const look = async () => ({ browsers: 130, memory: 10, processes });
    const lines = [];
    const { error } = console;
    console.error = (...said) => { lines.push(said.join(' ')); error(...said); };
    let said;
    try { said = await refuses(() => waitForRoom({ every: 0.05, giveUp: 0.2 }, look, gate, folder), /No browser was started/); } finally { console.error = error; }
    const counted = 'Edge processes: 30 of this scratch folder, 100 of others.';
    assert(said.endsWith(`see what is running. ${counted}`), said);
    assert.match(lines[0], new RegExp(`^Waiting 0\\.05 seconds: 130 Edge processes are running \\(the limit is 120\\)\\. ${counted.replace('.', '\\.')}$`));
    const room = await waitForRoom({ processes: 130, giveUp: 5 }, look, gate, folder).catch((e) => { throw new Error(`it was not let in: ${e.message}`); });
    await room.release();
    assert.deepEqual([room.own, room.others], [30, 100]);
    // Left out without a folder, and with a look that holds no processes
    for (const [measured, from] of [[look, undefined], [async () => ({ browsers: 130, memory: 10 }), folder]]) assert(!/scratch folder/.test(await refuses(() => waitForRoom({ every: 0.05, giveUp: 0.2 }, measured, gate, from), /No browser was started/)));
  });

  await check('closing a browser means its own processes and no other, told by the whole profile path', () => {
    // Made-up processes, and only the list of what would be ended: nothing is ended here, whatever the answer is
    const edge = (pid, parent, profile, started = '5') => ({ pid, parent, started, name: 'msedge.exe', command: `"C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe" --type=x ${profile}` });
    const processes = [
      edge(10, 1, '"--user-data-dir=G:/s c/profiles/pro" --headless=new'), edge(11, 10, '--user-data-dir="G:\\s c\\profiles\\pro"'), edge(12, 10, ''),
      edge(13, 1, '--user-data-dir="G:\\S C\\profiles\\pro\\\\"'), edge(14, 10, '', '4'),
      edge(20, 1, '"--user-data-dir=G:/s c/profiles/profile"'), edge(21, 1, '"--user-data-dir=G:/s c/profiles/pro/two"'), edge(22, 1, '"--user-data-dir=G:/s c/profiles"'),
      // Lawrence's own: no profile named, or the usual one; and one that was given a relative name
      edge(30, 1, ''), edge(31, 30, '--user-data-dir="C:\\Users\\someone\\AppData\\Local\\Microsoft\\Edge\\User Data"'), edge(32, 1, '--user-data-dir=pro'),
      { pid: 40, parent: 1, started: '5', name: 'node.exe', command: '"--user-data-dir=G:/s c/profiles/pro"' },
    ];
    const ended = (browser) => browserProcesses(browser, processes).map((p) => p.pid).sort();
    assert.deepEqual(ended({ pid: 10, started: '5', dir: 'G:/s c/profiles/pro' }), [10, 11, 12, 13]);
    assert.deepEqual(ended({ pid: 10, started: undefined, dir: 'G:/s c/profiles/pro' }), [10, 11, 13]);
    assert.deepEqual(ended({ pid: 30, started: '1', dir: 'G:/s c/profiles/none' }), [], 'a number used before was taken for the browser');
    for (const dir of ['edge', 'a', '.', '', 'pro', undefined]) assert.throws(() => ended({ pid: 10, started: '5', dir }), /is not the full path of a profile/, String(dir));
    assert.deepEqual(words('"a b" --x="c d\\\\" e\\f "" \\"g\\"'), ['a b', '--x=c d\\', 'e\\f', '', '"g"']);
    assert.equal(profileOf('"C:\\e.exe" --no-user-data-dir=x'), undefined);
    // A relative name is made a full path before anything else, seen from the folder the script runs in
    const from = process.cwd();
    process.chdir(folder);
    try {
      assert.equal(profileFolder(folder, 'edge').toLowerCase(), `${folder}/edge`.toLowerCase());
      assert.equal(profileFolder(folder, 'profiles\\..\\a').toLowerCase(), `${folder}/a`.toLowerCase());
      assert.throws(() => profileFolder(folder, '.'), /is not inside the scratch folder/);
    } finally { process.chdir(from); }
  });

  // Two profiles whose names begin alike
  const [pro, profile] = ['pro', 'profile'].map((name) => `${folder}/profiles/selftest-${name}`);
  const clear = () => { for (const p of [pro, profile, `${folder}/profiles/selftest-signed`]) rmSync(p, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 }); };
  const on = async (dir) => (await look()).processes.filter((p) => slashes(profileOf(p.command) ?? '').toLowerCase() === dir.toLowerCase()).length;
  clear();
  await check('the real guard: a memory limit of 0 starts nothing; the limits of this run start a browser; a third browser is refused; closing one leaves the other', async () => {
    const before = recorded(folder).map((e) => e.pid);
    await refusesInTurn(() => startEdge({ scratch: folder, profile: pro, limits: { memory: 0, every: 1, giveUp: 3 } }), /% of the memory Windows can promise is in use \(the limit is 0%\), and that did not change in 3 seconds/);
    assert.equal(await on(pro), 0);
    const network = watchNetwork();
    let closed;
    const one = await startEdge({ scratch: folder, profile: pro });
    try {
      guardIs(one.guard);
      // What the running browser was really started with
      const { command: line } = (await look()).processes.find((p) => p.pid === one.pid);
      flagsAreSafe(words(line));
      assert.deepEqual(words(line).slice(1), [`--user-data-dir=${pro}`, ...FLAGS, 'about:blank']);
      assert(await on(pro) >= 1);
      // The guard counts every Edge process of the PC, not one for each browser. Counted by Windows' own tool before and after, as other browsers come and go
      const listed = async () => (await run('tasklist', ['/FI', 'IMAGENAME eq msedge.exe', '/FO', 'CSV', '/NH'])).stdout.match(/^"msedge\.exe"/gim)?.length;
      await comes('the guard counts as many Edge processes as Windows does', async () => { const [n, { browsers }, m] = [await listed(), await look(), await listed()]; return n > 1 && n === browsers && browsers === m; });
      await refusesInTurn(() => startEdge({ scratch: folder, limits: { processes: 0, every: 1, giveUp: 2 } }), /Edge processes are running \(the limit is 0\)/);
      // A look by the caller's own function, here one that tells the truth, is said to be one
      const two = await startEdge({ scratch: folder, profile, measure: () => look() });
      try {
        assert.match(two.guard.LOOSENED.join(), /a function of the caller/);
        await refuses(() => startEdge({ scratch: folder, limits: { processes: 'many' }, measure }), /is not a limit/);
        await refuses(() => startEdge({ scratch: folder, measure }), /2 browsers of the scratch folder .* are running/);
        const third = await command('edge', 'http://127.0.0.1:1/', '--scratch', folder, '--max-memory', '0', '--give-up', '1');
        assert.deepEqual([third.code, /2 browsers of the scratch folder/.test(third.answer.error)], [2, true], 'another process could start a third');
        // Edge begins to listen for screens some seconds after its start
        await sleep(3000);
        closed = await one.close();
        assert.equal(await on(pro), 0);
        assert(await on(profile) >= 1, 'closing one browser ended the other');
        await two.send('Browser.getVersion');
      } finally { await two.close(); }
    } finally { await one.close(); }
    assert.equal(await on(profile), 0);
    assert.deepEqual(recorded(folder).map((e) => e.pid).filter((p) => !before.includes(p)), []);
    edgeItself = await network.of(closed.processes);
    return edgeItself.length ? `Edge itself reached for ${edgeItself.join(', ')}` : 'netstat saw no connection of Edge itself';
  });

  await check('a second browser of the same scratch folder, started by another process, is said aloud once; two of one process are not', async () => {
    const starts = async () => {
      const lines = [];
      const { error } = console;
      console.error = (...said) => { lines.push(said.join(' ')); error(...said); };
      try { return [await startEdge({ scratch: folder }), lines.filter((l) => l.startsWith('NOTE: another browser'))]; } finally { console.error = error; }
    };
    const child = spawn(process.execPath, ['--input-type=module', '-e', `import { startEdge } from ${JSON.stringify(pathToFileURL(tool('edge')).href)}; const b = await startEdge({ scratch: process.argv[1], limits: JSON.parse(process.argv[2]) }); console.log('up'); process.stdin.once('data', async () => { await b.close(); process.exit(0); });`, folder, JSON.stringify(limits)], { stdio: ['pipe', 'pipe', 'inherit'] });
    const over = new Promise((done) => { child.once('exit', done); });
    try {
      await Promise.race([new Promise((done) => { child.stdout.once('data', done); }), over.then((code) => { throw new Error(`the browser of the other process did not start (${code})`); })]);
      const [one, said] = await starts();
      await one.close();
      assert.deepEqual(said, [`NOTE: another browser of ${folder} is running, started by another process. A command that passed its time limit runs on in the background: see node stop.mjs --list`]);
    } finally { child.stdin.end('end'); await over; }
    const [first, alone] = await starts();
    try {
      const [second, beside] = await starts();
      await second.close();
      assert.deepEqual([alone, beside], [[], []]);
    } finally { await first.close(); }
  });

  await check('a profile that is signed in, or cannot be read, stops the browser', async () => {
    const account = JSON.stringify({ account_info: [{ email: 'made-up@example.invalid' }] });
    const signed = `${folder}/profiles/selftest-signed`;
    mkdirSync(`${signed}/Default`, { recursive: true });
    writeFileSync(`${signed}/Default/Preferences`, account);
    await refuses(() => startEdge({ scratch: folder, profile: signed }).then((b) => b.close()), /its throwaway profile is signed in to an account/);
    assert.equal(await on(signed), 0);
    // The sign of it comes while the browser runs
    const later = await startEdge({ scratch: folder });
    mkdirSync(`${later.dir}/Default`, { recursive: true });
    writeFileSync(`${later.dir}/Default/Preferences`, account);
    await comes('the browser is stopped', () => later.send('Browser.getVersion').then(() => false, (e) => /signed in to an account/.test(e.message)), 9);
    await refuses(() => later.close(), /signed in to an account/);
    assert.equal(await on(later.dir), 0);
    // Edge cannot write the file: nobody can tell, and that is said
    const blind = await startEdge({ scratch: folder });
    mkdirSync(`${blind.dir}/Default/Preferences`, { recursive: true });
    await refuses(() => blind.close(), /Whether the profile was signed in is not known: Edge left no Default\/Preferences/);
    assert.equal(await on(blind.dir), 0);
  });
  clear();

  await check('a tool that is cut off leaves no browser running', async () => {
    const code = `const { startEdge } = await import(${JSON.stringify(new URL('./edge.mjs', import.meta.url).href)}); const b = await startEdge({ scratch: ${JSON.stringify(folder)}, limits: ${JSON.stringify(limits)} }); console.log(JSON.stringify({ pid: b.pid, dir: b.dir })); setInterval(() => {}, 1000);`;
    const child = spawn(process.execPath, ['--input-type=module', '-e', code], { stdio: ['ignore', 'pipe', 'inherit'] });
    const { pid, dir } = JSON.parse(await new Promise((done, no) => { child.stdout.once('data', done); child.once('exit', () => no(new Error('it ended by itself'))); }));
    const before = await look();
    const tree = withChildren(before.processes.find((p) => p.pid === pid), before.processes);
    child.kill('SIGKILL');
    await comes('every process of the browser ends', async () => !stillThere(tree, (await look()).processes).length);
    assert.deepEqual((await stop(folder, pid)).stopped, []);
    assert(existsSync(dir) && await sweep(folder) >= 1 && !existsSync(dir), 'its profile was not cleared up');
    return `${tree.length} processes ended with it`;
  });
}

/* ---- pages.mjs ---- */

async function pages(folder, at) {
  const a = build(`${at}/pages/a`);
  const browser = await startEdge({ scratch: folder });
  let n = 0;
  const compare = async (changes, options = {}) => {
    const report = await comparePages({ a, b: build(`${at}/pages/b${++n}`, changes), at: ['index.html'], sizes: ['390x844'], out: `selftest-pages/${n}`, scratch: folder, browser, ...options });
    count(report.compared);
    return report;
  };
  const kinds = (r) => r.differences.map((d) => `${d.kind}: ${d.address}`);
  try {
    await check('pages.mjs: two copies that are the same give no difference', async () => {
      const r = await compare({}, { at: ['index.html', 'two.html', 'long.html'], sizes: ['390x844', '1366x1024'] });
      assert.deepEqual([r.differences, r.errors, r.noise, r.notes, r.outside, r.complete], [[], [], [], [], [], true]);
      assert.deepEqual([r.compared.visits, r.compared.texts, r.compared.htmls, r.compared.pictures], [6, 6, 6, 10]);
      assert.deepEqual([r.stored.localStorage, r.stored.databases, r.stored.tables, r.stored.rows, r.compared.storedValues > 20], [2, 2, 3, 3, true]);
      guardIs(r.guard);
      return `${r.compared.visits} visits: ${r.compared.texts} texts, ${r.compared.htmls} HTML, ${r.compared.pictures} pictures, ${r.compared.storedValues} stored values`;
    });
    await check('pages.mjs leaves a browser that was given as it found it: no context stays open, and the number of its processes comes back down', async () => {
      const running = async () => { const { processes } = await look(); return withChildren(processes.find((p) => p.pid === browser.pid), processes).length; };
      const contexts = async () => (await browser.send('Target.getBrowserContexts')).browserContextIds;
      assert.deepEqual(await contexts(), []);
      // Those of the comparison before this one may still be ending: counted once three looks in a row agree
      let before = await running();
      for (let calm = 0; calm < 2;) { await sleep(300); const now = await running(); calm = now === before ? calm + 1 : 0; before = now; }
      let most = 0;
      for (let i = 0; i < 3; i++) {
        let done = false;
        const comparing = compare({}).finally(() => { done = true; });
        while (!done) most = Math.max(most, await running());
        assert.deepEqual((await comparing).errors, []);
      }
      // Also when it breaks off: the first context is open by then
      await refuses(() => compare({}, { before: 1 }), /addScriptToEvaluateOnNewDocument/);
      assert.deepEqual(await contexts(), []);
      assert(most >= before + 2, `the comparisons were not seen at work: ${before} processes before, at most ${most}`);
      // One more is allowed: Edge keeps an empty process ready for the next page. What three comparisons leave open would be six or more
      let after;
      await comes('the processes of the comparisons end', async () => { after = await running(); return after <= before + 1; }).catch((e) => { throw new Error(`${e.message}: ${before} before, ${after} after`); });
      return `${before} processes before, at most ${most}, ${after} after`;
    });
    // A box of a colour one step from the ground, so it differs by 1 of 255 and no more
    const box = (width, height, place) => `content: ''; position: absolute; left: 0; ${place}; width: ${width}px; height: ${height}px; background: #111112`;
    const plants = [
      ['one word', { 'index.html': ['Seven', 'Eight'] }, ['text: index.html', 'html: index.html', 'picture: index.html'], (r) => assert.match(r.differences[0].b, /Eight operatives/)],
      ['one attribute nobody sees', { 'index.html': ['"plain"', '"plane"'] }, ['html: index.html'], (r) => assert.match(r.differences[0].b, /data-kind="plane"/)],
      ['one point in a colour one step away, as faint noise', { 'app/style.css': ['#204060', '#204061'] }, [], (r) => { assert.deepEqual([r.noise.length, r.noise[0].faint, r.noise[0].points, exitCode(r)], [1, true, 1, 0]); assert.match(r.noise[0].what, /: 1 points differ in the box 200,300,200,300, by up to 1 of 255/); assert.deepEqual([r.noise[0].most, r.noise[0].beside], [1, undefined]); }],
      ['500 points in a colour one step away, as faint noise', { 'app/style.css': ['#204060 }', `#204060 } body::after { ${box(250, 2, 'top: 400px')} }`] }, [], (r) => assert.deepEqual([r.noise.map((n) => [n.faint, n.points]), exitCode(r)], [[[true, 500]], 0])],
      ['one point in a colour two steps away', { 'app/style.css': ['#204060', '#204062'] }, ['picture: index.html'], (r) => assert.match(r.differences[0].what, /: 1 points differ in the box 200,300,200,300, by up to 2 of 255/)],
      ['501 points in a colour one step away', { 'app/style.css': ['#204060 }', `#204060 } body::after { ${box(167, 3, 'top: 400px')} }`] }, ['picture: index.html'], (r) => assert.match(r.differences[0].what, /501 points differ in the box [\d,]+, by up to 1 of 255/)],
      ['300 faint points in each of two parts of a long page', { 'app/long.css': ['#204060 }', `#204060 } #tall::before { ${box(300, 1, 'top: 100px')} } #tall::after { ${box(300, 1, 'top: 4100px')} }`] }, ['picture: long.html'], (r) => assert.match(r.differences[0].what, /^the part from 0 down: 300 points .*; the part from 4000 down: 300 points /), 'long.html'],
      ['another cache name, which is no difference', { 'sw.js': ["'fixture-1'", "'fixture-2'"] }, [], (r) => { assert.deepEqual(r.notes, [{ address: 'stored data', size: 'after all visits', kind: 'cache name', a: ['fixture-1'], b: ['fixture-2'] }]); assert.equal(exitCode(r), 0); }],
      ['a cache on one side only', { 'sw.js': ['.then(() => clients.claim())', ".then(() => caches.open('extra')).then(() => clients.claim())"] }, ['cache name: caches/0', 'cache name: caches/1'], (r) => assert.equal(exitCode(r), 1)],
      ['a picture file far below the window', { 'low.svg': ['#336699', '#33669a'] }, ['picture: index.html'], (r) => assert.match(r.differences[0].what, /1600 points/)],
      ['one stored value', { 'app/assets/index-AAAA_aaa.js': ["'large'", "'small'"] }, ['stored data: localStorage/settings/size'], (r) => assert.deepEqual([r.differences[0].a, r.differences[0].b], ['"large"', '"small"'])],
      ['one extra key', { 'extra.js': "localStorage.setItem('more', '1')" }, ['stored data: localStorage/more']],
      ['a page one point longer', { 'app/long.css': ['8200px', '8201px'] }, ['picture: long.html'], (r) => assert.match(r.differences[0].what, /^the part from 8000 down: 390x200 against 390x201$/), 'long.html'],
      ['a page shorter by a whole picture', { 'app/long.css': ['8200px', '7990px'] }, ['picture: long.html'], (r) => assert.match(r.differences[0].what, /the part from 8000 down: one page is longer: 8200 against 7990 high$/), 'long.html'],
      ['one point at the end of a long page, as faint noise', { 'app/long.css': ['#204060', '#214060'] }, [], (r) => assert.match(r.noise[0].what, /^the part from 8000 down: 1 points differ in the box 100,100,100,100, by up to 1 of 255$/), 'long.html'],
      ['a page that sends the visitor on', { 'two.html': ['</body>', "<script>location.replace('long.html')</script></body>"] }, ['address: two.html', 'text: two.html', 'html: two.html', 'picture: two.html'], (r) => assert.deepEqual([r.differences[0].a, r.differences[0].b], ['two.html', 'long.html']), 'two.html'],
      ['a picture that does not load', { 'low.svg': 'this is no picture' }, ['picture that did not load: index.html', 'picture: index.html'], (r) => assert.equal(r.differences[0].b, 'low.svg')],
      ['an error of the offline worker', { 'sw.js': ["addEventListener('install'", "console.error('worker, oh dear'); addEventListener('install'"] }, ['console error: offline worker'], (r) => assert.equal(r.differences[0].b, 'worker, oh dear')],
      ['another index on a table', { 'app/assets/index-AAAA_aaa.js': ["createIndex('by', 'points')", "createIndex('by', 'name')"] }, ['stored data: indexedDB/fixture/tables/rosters/shape/indexes/by/key']],
      ['one row in another table', { 'app/assets/index-AAAA_aaa.js': ["put('won', 'g1')", "put('lost', 'g1')"] }, ['stored data: indexedDB/fixture/tables/games/rows/g1']],
      ['one row in another database', { 'app/assets/index-AAAA_aaa.js': ["put('kept', 'k')", "put('lost', 'k')"] }, ['stored data: indexedDB/archive/tables/all/rows/k']],
      ['one value in a database row', { 'app/assets/index-AAAA_aaa.js': ['points: 7', 'points: 8'] }, ['stored data: indexedDB/fixture/tables/rosters/rows/r1/points']],
      ['one request to another host', { 'extra.js': "new Image().src = 'http://other.example.invalid/x.png'" }, ['console error: index.html', 'request to another host: index.html', 'file that did not load: index.html'], (r) => { assert.equal(r.differences[1].b, 'http://other.example.invalid/x.png'); assert.equal(r.outside.length, 1); }],
      ['one error in the console', { 'extra.js': "console.error('oh dear')" }, ['console error: index.html'], (r) => assert.equal(r.differences[0].b, 'oh dear')],
      ['a new file name', { 'app/assets/index-AAAA_aaa.js': null, 'index.html': ['index-AAAA_aaa', 'main-AAAA_aaa'] }, ['html: index.html', 'console error: index.html', 'file that did not load: index.html', 'stored data: localStorage/last', 'stored data: localStorage/settings', 'stored data: indexedDB/archive', 'stored data: indexedDB/fixture', 'cache name: caches/0']],
    ];
    for (const [name, changes, expected, more, address = 'index.html'] of plants) await check(`pages.mjs finds ${name}`, async () => {
      const r = await compare(changes, { at: [address] });
      assert.deepEqual([kinds(r), r.errors], [expected, []]);
      more?.(r);
      return expected.join('; ');
    });
    await check('pages.mjs --ignore leaves one data pack out of the exit code, says what it hid, and still names a missing pack', async () => {
      const script = 'app/assets/index-AAAA_aaa.js';
      const packs = SITE[script].replaceAll("'rosters'", "'packs'");
      const path = 'indexedDB/fixture/tables/packs/rows/r1';
      const run2 = (b) => compare({ [script]: b }, { a: build(`${at}/pages/a${++n}`, { [script]: packs }), ignore: [path] });
      const r = await run2(packs.replace("'large'", "'small'").replace('points: 7', 'points: 8'));
      assert.deepEqual([kinds(r), r.errors], [['stored data: localStorage/settings/size'], []]);
      assert.deepEqual(r.notes.map((x) => [x.kind, x.paths, x.values, x.such, x.unused, x.file]), [['left out by --ignore', [path], 1, [`${path}/points`], [], 'ignored.json']]);
      assert.equal(JSON.parse(readFileSync(`${r.folder}/ignored.json`, 'utf8')).length, 1);
      const gone = packs.replace("t.objectStore('packs').put({ id: 'r1', name: 'Kasrkin', points: 7 });", '');
      assert.notEqual(gone, packs);
      const missing = await run2(gone);
      assert.deepEqual([kinds(missing), missing.notes.map((x) => [x.values, x.unused, x.file])], [[`stored data: ${path}`], [[0, [path], undefined]]]);
    });
    await check('pages.mjs: a renamed picture cache is a difference', async () => {
      const media = (name) => ({ 'sw.js': ['.then(() => clients.claim())', `.then(() => caches.open('${name}')).then(() => clients.claim())`] });
      const r = await compare(media('ktdash-media-v2'), { a: build(`${at}/pages/a${++n}`, media('ktdash-media-v1')) });
      assert.deepEqual([kinds(r), r.notes, r.errors], [['cache name: caches/1'], [], []]);
    });
    await check("pages.mjs: a page whose ids React numbered otherwise is the same page, one whose label points to another control is not", async () => {
      const page = (a, b, label = a) => ({ 'two.html': `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Two</title><link rel="icon" href="low.svg"></head><body><label for="base-ui-${label}">Name</label><input id="base-ui-${a}"><input id="base-ui-${b}"></body></html>` });
      const older = build(`${at}/pages/a${++n}`, page('_r_4_', '_r_5_'));
      const same = await compare(page('_r_d_', '_r_1f_'), { a: older, at: ['two.html'] });
      assert.deepEqual([kinds(same), same.errors, exitCode(same)], [[], [], 0]);
      const wrong = await compare(page('_r_4_', '_r_5_', '_r_5_'), { a: older, at: ['two.html'] });
      assert.deepEqual([kinds(wrong), wrong.errors, exitCode(wrong)], [['html: two.html'], [], 1]);
    });
    await check('pages.mjs saves the HTML of a page that is one long line in lines, and compares it as it was read', async () => {
      const page = (cls) => ({ 'two.html': `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Two</title><link rel="icon" href="low.svg"></head><body><p>One</p><p class="${cls}">Two</p><p>Three</p></body></html>` });
      const r = await compare(page('new'), { a: build(`${at}/pages/a${++n}`, page('old')), at: ['two.html'] });
      assert.deepEqual([kinds(r), exitCode(r)], [['html: two.html'], 1]);
      const [d] = r.differences;
      assert(![d.a, d.b].some((s) => s.includes('\n')) && d.a.includes('<p>One</p><p class="old">Two</p>'), JSON.stringify(d));
      const [a, b] = ['a', 'b'].map((side) => readFileSync(`${r.folder}/001-two-html-390x844-${side}.html`, 'utf8').split('\n'));
      assert.deepEqual([a.length, a.filter((l, i) => l !== b[i]), b.filter((l, i) => l !== a[i])], [b.length, ['<p class="old">Two</p>'], ['<p class="new">Two</p>']]);
      assert(a.length > 10, `${a.length} lines`);
      return `${a.length} lines, one differs`;
    });
    await check('pages.mjs: the height of the top bar, written by the page on one side only, is a note and no difference', async () => {
      const page = (script) => ({ 'extra.js': script, 'two.html': '<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Two</title><link rel="icon" href="low.svg"></head><body><nav>Maps</nav><script src="extra.js"></script></body></html>' });
      const r = await compare(page("document.querySelector('nav').setAttribute('style', '--kt-bar: 48px;')"), { a: build(`${at}/pages/a${++n}`, page('')), at: ['two.html'] });
      assert.deepEqual([kinds(r), r.errors, r.notes.map((x) => [x.address, x.kind]), exitCode(r)], [[], [], [['two.html', 'the height of the top bar (--kt-bar) was written on one side only']], 0]);
    });
    await check('pages.mjs levels the letters in the names of built files, and nothing else', async () => {
      assert.equal(level('src="/app/assets/index-DRgxyD_L.js" assets/a-12345678.css'), 'src="/app/assets/index-*.js" assets/a-*.css');
      for (const same of ['assets/index.js', 'assets/index-short.js', 'img/pic-12345678.png', 'assets/pic-12345678.png', 'index-DRgxyD_L.js']) assert.equal(level(same), same);
      const b = build(`${at}/pages/renamed`, { 'index.html': ['AAAA_aaa', 'BBBB-bbb'] });
      cpSync(`${b}/app/assets/index-AAAA_aaa.js`, `${b}/app/assets/index-BBBB-bbb.js`);
      const r = await comparePages({ a, b, at: ['index.html'], sizes: ['390x844'], scratch: folder, browser });
      assert.deepEqual([r.differences, r.errors], [[], []]);
    });
    await check('pages.mjs: a picture that differs only the first time: a strong one is a difference, few points or many, and it is retaken twice, not more', async () => {
      // Red on the first visits only, counted in what the page stores
      const red = (rule, visits) => ({ 'extra.js': `localStorage.n = Number(localStorage.n ?? 0) + 1; if (localStorage.n <= ${visits}) document.styleSheets[0].insertRule('${rule}', document.styleSheets[0].cssRules.length);` });
      const compared = async (...how) => {
        const lines = [];
        const { error } = console;
        console.error = (...said) => { lines.push(said.join(' ')); error(...said); };
        try { return { r: await compare(red(...how)), line: lines.find((l) => l.startsWith('index.html at 390x844')) }; } finally { console.error = error; }
      };
      const few = await compared('#dot { background: #f00 }', 1);
      assert.deepEqual([kinds(few.r), few.r.noise, exitCode(few.r)], [['picture, the first time only: index.html', 'stored data: localStorage/n'], [], 1]);
      assert.match(few.line, /: picture, the first time only$/);
      assert(existsSync(`${few.r.folder}/${few.r.differences[0].b}`), 'the picture was not saved');
      const many = await compared(`#dot { background: #f00; width: ${NOISE + 1}px; left: 0 }`, 1);
      assert.deepEqual([kinds(many.r), many.r.noise], [['picture, the first time only: index.html', 'stored data: localStorage/n'], []]);
      assert.match(many.line, /: picture, the first time only$/);
      const long = await compared('#dot { background: #f00 }', 3);
      assert.deepEqual([kinds(long.r), long.r.noise], [['picture: index.html', 'stored data: localStorage/n'], []]);
      assert.match(long.line, /: picture$/);
    });
    await check('pages.mjs: a strong first take behind faint noise is told, and a large one keeps its words and its pictures', async () => {
      // One point by 1 of 255 on every take, and red on the first visit of b only
      const red = (rule) => ({ 'app/style.css': ['#204060', '#204061'], 'extra.js': `localStorage.n = Number(localStorage.n ?? 0) + 1; if (localStorage.n <= 1) document.styleSheets[0].insertRule('${rule}', document.styleSheets[0].cssRules.length);` });
      const compared = async (changes) => {
        const lines = [];
        const { error } = console;
        console.error = (...said) => { lines.push(said.join(' ')); error(...said); };
        try { return { r: await compare(changes), line: lines.find((l) => l.startsWith('index.html at 390x844')) }; } finally { console.error = error; }
      };
      const few = await compared(red('#dot { background: #f00 }'));
      assert.deepEqual([kinds(few.r), few.r.noise], [['picture, the first time only: index.html', 'stored data: localStorage/n'], []]);
      assert.match(few.r.differences[0].what, /1 points differ in the box 200,300,200,300, by up to \d{2,3} of 255/);
      assert.match(few.line, /: picture, the first time only$/);
      const many = await compared(red(`#dot { background: #f00; width: 250px; height: 3px; left: 0 }`));
      assert.deepEqual([kinds(many.r), many.r.noise], [['picture, the first time only: index.html', 'stored data: localStorage/n'], []]);
      const [one, two] = [many.r.differences[0].a, many.r.differences[0].b].map((f) => readFileSync(`${many.r.folder}/${f}`));
      const saved = pictureDiff(one, two);
      assert(saved.points > NOISE && saved.most > 1, `the saved pictures do not show the red: ${JSON.stringify(saved)}`);
    });
    await check('pages.mjs: the address of its own server, held by a page, is no difference', async () => {
      const held = { 'extra.js': "document.body.setAttribute('data-at', location.href)" };
      const r = await compare(held, { a: build(`${at}/pages/held`, held) });
      assert.deepEqual([r.differences, r.errors], [[], []]);
    });
    // Noise: a box of 150x140 in one of two colours 12 steps apart, by odd and even visits. Painted by a rule, so the HTML stays
    // the same and a control can be made. Side b begins with the other colour, so the two sides differ on every take
    const count1 = 'localStorage.n = Number(localStorage.n ?? 0) + 1;';
    const paint = (rule) => `document.styleSheets[0].insertRule(${JSON.stringify(rule)}, document.styleSheets[0].cssRules.length);`;
    const block = (colour, top = 450, width = 150, height = 140, pseudo = 'before') => `body::${pseudo} { content: ''; position: absolute; left: 0; top: ${top}px; width: ${width}px; height: ${height}px; background: ${colour} }`;
    const [X, Y] = ['#204060', '#2c4c6c'];
    const noisy = (flip) => `${count1} if ((localStorage.n % 2 === 1) !== ${flip}) { ${paint(block(X))} } else { ${paint(block(Y))} }`;
    const both = (more = {}, extra = '') => [{ 'extra.js': noisy(false) }, { 'extra.js': `${noisy(true)}${extra}`, ...more }];
    const noised = async ([one, two], options = {}) => {
      const lines = [];
      const { error } = console;
      console.error = (...said) => { lines.push(said.join(' ')); error(...said); };
      try { return { r: await compare(two, { a: build(`${at}/pages/a${++n}`, one), ...options }), lines }; } finally { console.error = error; }
    };
    const pictures = (r) => r.differences.filter((d) => /^picture($|,)/.test(d.kind));
    const boxOf = (what) => what.match(/box (\d+),(\d+),(\d+),(\d+)/).slice(1).map(Number);
    await check('pages.mjs: what the browser draws both ways is noise, not faint, and no difference', async () => {
      const { r, lines } = await noised(both());
      assert.deepEqual([kinds(r), r.noise.length, r.noise[0].faint, r.noise[0].points, r.noise[0].most, exitCode(r)], [[], 1, undefined, 21000, 12, 0]);
      assert.match(lines.join('\n'), /: drawing noise \(21000 points by up to 12 of 255, drawn both ways by the older build\)/);
      assert(existsSync(`${r.folder}/${r.noise[0].a}`), 'the picture was not saved');
    });
    await check('pages.mjs: a faint entry tells the strongest noise of its page', async () => {
      const { r, lines } = await noised(both({ 'app/style.css': ['#204060', '#204061'] }));
      assert.deepEqual([kinds(r), r.noise.length, r.noise[0].faint, r.noise[0].points, r.noise[0].most, exitCode(r)], [[], 1, true, 1, 12, 0]);
      assert.match(r.noise[0].beside, /: 21000 points differ in the box [\d,]+, by up to 12 of 255/);
      assert.match(lines.join('\n'), /faint drawing noise \(1 points by 1 of 255, still there when taken again\); beside it noise by up to 12 of 255/);
    });
    for (const [with_, wrote] of [['', ''], [', also when only that look has the height of the top bar', "document.querySelector('h1').setAttribute('style', '--kt-bar: 48px;');"]]) await check(`pages.mjs: noise that only a second look at the older build explains${with_}`, async () => {
      // The older build draws X on its first five visits (three takes and the first visit of each of the control's two pages) and
      // Y from then on; the newer one always Y. So one control round is enough only when each of its pages is visited again
      const worker = { 'sw.js': '' };
      const site = build(`${at}/pages/turn`, { ...worker, 'extra.js': '' });
      let asked = 0;
      const server = createServer((q, res) => {
        const { status, file } = fileFor(site, q.url);
        if (q.url.startsWith('/extra.js')) { res.writeHead(200, { 'content-type': 'text/javascript' }); res.end(++asked <= 3 ? paint(block(X)) : `${wrote} ${paint(block(asked <= 5 ? X : Y))}`); return; }
        if (status !== 200) { res.writeHead(status); res.end(); return; }
        res.writeHead(200, { 'content-type': file.endsWith('.html') ? 'text/html' : file.endsWith('.js') ? 'text/javascript' : file.endsWith('.css') ? 'text/css' : 'image/svg+xml' });
        res.end(readFileSync(file));
      });
      await new Promise((done) => { server.listen(0, '127.0.0.1', done); });
      try {
        const r = await compare({ ...worker, 'extra.js': paint(block(Y)) }, { a: `http://127.0.0.1:${server.address().port}/` });
        assert.deepEqual([kinds(r), r.errors, r.noise.length, exitCode(r)], [[], [], 1, 0]);
        assert.deepEqual([r.noise[0].control, r.compared.controls], [1, 1], JSON.stringify(r.noise));
        assert.deepEqual((await browser.send('Target.getBrowserContexts')).browserContextIds, [], 'a context of the control stayed open');
        return `${r.noise[0].control} control round`;
      } finally { server.closeAllConnections(); await new Promise((done) => { server.close(done); }); }
    });
    await check('pages.mjs: with the same noise on both sides, a real change is still named', async () => {
      const word = await noised(both({ 'index.html': ['Seven', 'Eight'] }));
      assert.deepEqual(kinds(word.r), ['text: index.html', 'html: index.html', 'picture: index.html']);
      const drawing = await noised(both({ 'low.svg': ['</svg>', '<rect x="10" y="10" width="20" height="20" fill="#996633"/></svg>'] }));
      assert.deepEqual(kinds(drawing.r), ['picture: index.html']);
      assert(boxOf(pictures(drawing.r)[0].what)[1] > 1000, pictures(drawing.r)[0].what);
      const button = await noised(both({ 'app/style.css': ['#204060 }', `#204060 } ${block('#111112', 700, 120, 44, 'after')}`] }));
      assert.deepEqual(kinds(button.r), ['picture: index.html']);
      assert.deepEqual(boxOf(pictures(button.r)[0].what), [0, 700, 119, 743]);
      const moved = await noised(both({ 'app/style.css': ['#204060 }', '#204060 } img[alt=low] { position: relative; left: 1px }'] }));
      assert.deepEqual(kinds(moved.r), ['picture: index.html']);
      assert(boxOf(pictures(moved.r)[0].what)[1] > 1000, pictures(moved.r)[0].what);
      const missing = await noised(both({ 'low.svg': null }));
      assert(kinds(missing.r).includes('file that did not load: index.html') && pictures(missing.r).length === 1, kinds(missing.r).join('; '));
      return `missing drawing: ${kinds(missing.r).join('; ')}`;
    });
    const red = (visit, rule = '#dot { background: #f00 }') => `if (Number(localStorage.n) === ${visit}) { ${paint(rule)} }`;
    await check('pages.mjs: one red point on the second of three visits is named', async () => {
      const { r } = await noised(both({}, red(2)));
      assert.deepEqual([kinds(r), exitCode(r)], [['picture, not every time: index.html'], 1]);
      assert.match(r.differences[0].what, /: 1 points differ in the box 200,300,200,300, by up to \d{2,3} of 255/);
    });
    await check('pages.mjs: a lasting fault that the older build showed on its first visit only is a difference', async () => {
      const [one, two] = both();
      const { r } = await noised([{ 'extra.js': `${one['extra.js']} ${red(1)}` }, { 'extra.js': `${two['extra.js']} ${paint('#dot { background: #f00 }')}` }]);
      assert.deepEqual([kinds(r), exitCode(r)], [['picture: index.html'], 1]);
      assert.match(r.differences[0].what, /: 1 points differ in the box 200,300,200,300, by up to \d{2,3} of 255/);
    });
    // The older build shows the newer one's height on its first visit only, so the takes differ and the last ones must decide
    const bar = 'body { padding-bottom: 60px }';
    for (const [name, older, newer] of [['longer', red(1, bar), paint(bar)], ['shorter', `if (Number(localStorage.n) > 1) { ${paint(bar)} }`, '']]) {
      await check(`pages.mjs: a lasting fault that makes the page ${name}, with the older build like that on its first visit only, is a difference`, async () => {
        const [one, two] = both();
        const { r } = await noised([{ 'extra.js': `${one['extra.js']} ${older}` }, { 'extra.js': `${two['extra.js']} ${newer}` }]);
        assert.deepEqual([kinds(r), exitCode(r)], [['picture: index.html'], 1]);
        assert.match(r.differences[0].what, /: \d+x\d+ against \d+x\d+/);
      });
    }
    await check('pages.mjs: a page longer by a whole part, lasting, names both heights', async () => {
      const long = { 'long.html': ['</body>', '<script src="extra.js"></script></body>'] };
      const { r } = await noised([{ ...long, 'extra.js': count1 }, { ...long, 'extra.js': `${count1} ${paint('#tall { height: 12200px }')}` }], { at: ['long.html'] });
      assert.deepEqual([kinds(r), exitCode(r)], [['picture: long.html'], 1]);
      assert.match(r.differences[0].what, /one page is longer: \d+ against \d+ high/);
    });
    await check('pages.mjs: a weak flash on the first visit is noise, a strong one is a difference', async () => {
      const flash = (colour) => `${count1} ${red(1, block(colour, 700, 120, 44, 'after'))}`;
      const weak = await noised([{ 'extra.js': count1 }, { 'extra.js': flash('#1a1a1a') }]);
      assert.deepEqual([kinds(weak.r), weak.r.noise.length, weak.r.noise[0].points, weak.r.noise[0].most, exitCode(weak.r)], [[], 1, 5280, 9, 0]);
      assert.match(weak.lines.join('\n'), /: drawing noise \(5280 points by up to 9 of 255, some of them gone on another take\)/);
      // The pictures saved for a noise entry are those of the take that differs most, here the second
      const [one, two] = both();
      const later = await noised([one, { 'extra.js': `${two['extra.js']} ${red(2, block('#232323', 700, 120, 44, 'after'))}` }]);
      const saved = pictureDiff(...['a', 'b'].map((side) => readFileSync(`${later.r.folder}/${later.r.noise[0][side]}`)));
      assert(exitCode(later.r) === 0 && saved.most > 12, `the saved pictures are not of the take that differs most: ${JSON.stringify(saved)}`);
      const strong = await noised([{ 'extra.js': count1 }, { 'extra.js': flash('#393939') }]);
      assert.deepEqual([kinds(strong.r), exitCode(strong.r)], [['picture, the first time only: index.html'], 1]);
    });
    await check('pages.mjs: a page longer by a whole part on the first visit only is a difference', async () => {
      const tall = { 'long.html': ['</body>', '<script src="extra.js"></script></body>'] };
      const { r } = await noised([{ ...tall, 'extra.js': count1 }, { ...tall, 'extra.js': `${count1} ${red(1, '#tall { height: 12200px }')}` }], { at: ['long.html'] });
      assert.deepEqual([kinds(r), exitCode(r)], [['picture, the first time only: long.html'], 1]);
      assert.match(r.differences[0].what, /one page is longer/);
    });
    await check('pages.mjs: a part of another size on two takes of three is not "the first time only"', async () => {
      const tall = { 'long.html': ['</body>', '<script src="extra.js"></script></body>'] };
      const { r } = await noised([{ ...tall, 'extra.js': count1 }, { ...tall, 'extra.js': `${count1} if (localStorage.n <= 2) { ${paint('#tall { height: 12200px }')} }` }], { at: ['long.html'] });
      assert.deepEqual([kinds(r), exitCode(r)], [['picture, not every time: long.html'], 1]);
    });
    await check('pages.mjs: more points than LARGE are a difference at once, with no control', async () => {
      const { r } = await noised(both({ 'app/style.css': ['#204060 }', `#204060 } ${block('#cc3300', 700, 300, Math.ceil(LARGE / 300) + 33, 'after')}`] }));
      assert.deepEqual([kinds(r), r.compared.controls, exitCode(r)], [['picture: index.html'], 0, 1]);
    });
    // Two addresses; on two.html the builds are alike. On index.html the older build is drawn like the newer one only when it is
    // fresh, and a fresh one differs in its HTML or in what a field holds: such a look is not "before"
    const second = { 'two.html': ['</body>', '<script src="extra.js"></script></body>'] };
    const colours = (rule) => `if (localStorage.n == 1) { ${paint(block(Y))} } else { ${rule} }`;
    const refused = async (fresh, later, b) => {
      const { r } = await noised([{ ...second, 'extra.js': `${count1} ${fresh} ${colours(`${paint(block(X))} ${later}`)}` }, { ...second, 'extra.js': `${count1} ${b} ${paint(block(Y))}` }], { at: ['two.html', 'index.html'] });
      assert.deepEqual([kinds(r), r.compared.controls, exitCode(r)], [['picture: index.html'], 3, 1]);
      assert.deepEqual((await browser.send('Target.getBrowserContexts')).browserContextIds, []);
    };
    await check('pages.mjs: a look at the older build with another HTML does not count', async () => {
      const mark = "if (localStorage.n == 1) document.body.setAttribute('data-new', '');";
      await refused(mark, '', mark);
    });
    await check('pages.mjs: a look at the older build with other things in its fields does not count', async () => {
      await refused('', "const f = document.querySelector('#name'); if (f) f.value = 'a';", '');
    });
    await check('pages.mjs: when one side fails, the other is waited for, and the next address is compared as if nothing had happened', async () => {
      // On a, slow.html keeps changing and at last asks for done.txt; b does not have it at all
      const slow = `<!doctype html><title>Slow</title><link rel="icon" href="low.svg"><p>Slow page.</p><script>let n = 0; const t = setInterval(() => { document.title = ++n; if (n === 40) { clearInterval(t); fetch('done.txt'); } }, 50);</script>`;
      const site = build(`${at}/pages/slow`);
      writeFileSync(`${site}/slow.html`, slow);
      writeFileSync(`${site}/done.txt`, 'done');
      const [one, two] = [await serve(site, 5750, { next: true }), await serve(a, 5750, { next: true })];
      try {
        const r = await comparePages({ a: one.address, b: two.address, at: ['slow.html', 'index.html'], sizes: ['390x844'], scratch: folder, browser, out: 'selftest-pages/slow' });
        assert.deepEqual([kinds(r), r.errors.map((e) => e.address), r.noise, r.complete, r.compared.visits], [[], ['slow.html'], [], false, 1]);
        assert.match(r.errors[0].error, /^on b: .*slow\.html answered 404/);
        const asked = one.requests.map((q) => q.path);
        assert(asked.includes('/done.txt') && asked.indexOf('/done.txt') < asked.indexOf('/index.html'), `the next address came before a was done: ${asked.join(' ')}`);
      } finally { await one.close(); await two.close(); }
    });
    await check('pages.mjs: a page that says "not found" on both sides was not looked at', async () => {
      for (const what of ['Kill team', 'Faction']) {
        const said = { 'two.html': ['<p>Second page.</p>', `<p>Second page.</p><p>${what} not found. <a href="index.html">Show all factions.</a></p>`] };
        const { r, lines } = await noised([said, said], { at: ['two.html'] });
        assert.deepEqual([kinds(r), r.errors.map((e) => e.error), exitCode(r)], [[], [`the page says "${what} not found. Show all factions." on both sides: is the address right?`], 2]);
        const line = lines.find((l) => l.startsWith('two.html at 390x844'));
        assert(/ERROR the page says/.test(line) && !/no difference/.test(line), line);
        const { r: one } = await noised([{}, said], { at: ['two.html'] });
        assert.deepEqual([one.errors, exitCode(one)], [[], 1]);
      }
    });
    await check('pages.mjs: what it could not look at is an error, never "no difference"', async () => {
      const quiet = { timeout: 5000 };
      const only = async (changes, words, options) => { const r = await compare(changes, options); assert.equal(r.complete, false); assert.match(r.errors[0].error, words); };
      await only({ 'two.html': null }, /^on b: .*two\.html answered 404/, { at: ['two.html'] });
      await only({}, /none\.html answered 404/, { at: ['none.html'] });
      await only({ 'extra.js': 'setInterval(() => { document.title += 1; }, 50)' }, /did not become quiet in 5 seconds: it keeps changing/, { quiet });
      await only({ 'extra.js': "document.querySelector('#words').innerHTML = '<br>Loading Rosters...'" }, /it says "Loading Rosters\.\.\."/, { quiet });
      await only({ 'two.html': '<!doctype html><title>x</title>' }, /shows no text/, { at: ['two.html'] });
      await refuses(() => compare({}, { at: [] }), /Nothing to compare/);
      await refuses(() => compare({}, { sizes: ['390'] }), /not a window size/);
      const { code, answer } = await command('pages', a, `${at}/pages/none`, '--at', 'index.html', '--size', '390x844', '--scratch', folder);
      assert.deepEqual([code, /There is no folder/.test(answer.error)], [2, true]);
    });
  } finally { await browser.close(); }
}

/* ---- lanes.mjs: several pages at once in pages.mjs and targets.mjs ---- */

async function severalAtOnce(folder, at) {
  const SIZES = ['390x844', '1366x1024'];
  const a = build(`${at}/lanes/a`);
  let n = 0;
  const changed = (changes) => build(`${at}/lanes/b${++n}`, changes);
  // A check that needs two lanes and got one because the PC is full has checked nothing: the words of the guard put it under `noBrowser`
  const opened = (r) => { if (r.lanes.used < r.lanes.asked) throw new Error(r.lanes.why); assert.equal(r.lanes.used, r.lanes.asked); };
  // A tool waits ten seconds for a further lane and then does without it. A check that is about two lanes waits as long as a browser does, for the most pages a lane has open
  const room = async () => { const { limits: l } = browser.guard; await (await waitForRoom({ ...l, processes: l.processes - 4 * PAGE_PROCESSES }, undefined, undefined, folder)).release(); };
  await check('pages.mjs and targets.mjs refuse a number of lanes that is none, or above their most, before a browser starts', async () => {
    for (const [name, rest, most] of [['pages', [a, a], 2], ['targets', [a], 4]]) {
      for (const wrong of ['0', 'two', '1.5', String(most + 1)]) {
        const { code, answer } = await command(name, ...rest, '--at', 'index.html', '--size', '390x844', '--lanes', wrong, '--scratch', folder);
        assert.deepEqual([code, answer], [2, { error: `"${wrong}" is not a number of lanes: give a whole number from 1 to ${most} (--lanes)` }]);
      }
    }
  });
  const browser = await startEdge({ scratch: folder });
  const compare = async (b, options = {}) => {
    const r = await comparePages({ a, b, at: ['index.html', 'two.html', 'long.html'], sizes: SIZES, lanes: 2, out: `selftest-lanes/${++n}`, scratch: folder, browser, ...options });
    count(r.compared);
    return r;
  };
  const measureBoth = (options = {}) => measureTargets({ a: options.a ?? a, b: a, at: ['index.html', 'plain.html'], sizes: SIZES, lanes: 4, out: `selftest-lanes/${++n}`, scratch: folder, browser, ...options });
  const contexts = async () => (await browser.send('Target.getBrowserContexts')).browserContextIds;
  const places = (list) => list.map((d) => `${d.kind}: ${d.address} at ${d.size}`);
  // targets.mjs wants a control and a text on every page
  writeFileSync(`${a}/plain.html`, `${PLAIN}<button style="width:60px;height:60px">Plain</button><p>Words.</p>`);
  try {
    await check('the answer says how many lanes were asked for and used, never more than there is work for', async () => {
      await room();
      const two = await compare(a);
      opened(two);
      assert.deepEqual([two.lanes, two.differences, two.errors, two.notes, two.compared.visits], [{ asked: 2, used: 2 }, [], [], [], 6]);
      assert.deepEqual((await compare(a, { sizes: ['390x844'] })).lanes, { asked: 2, used: 1 });
      assert.deepEqual((await compare(a, { sizes: ['390x844'], at: ['two.html'], lanes: undefined })).lanes, { asked: 1, used: 1 });
      await room();
      const four = await measureBoth();
      opened(four);
      assert.deepEqual([four.lanes, four.errors, four.pages.length], [{ asked: 4, used: 4 }, [], 8]);
      assert.deepEqual((await measureBoth({ b: undefined, at: ['plain.html'], sizes: ['390x844'] })).lanes, { asked: 4, used: 1 });
      // Nobody says how many: two of them, the usual number
      assert.equal((await measureBoth({ lanes: undefined, at: ['plain.html'], sizes: ['390x844'] })).lanes.asked, 2);
      assert.deepEqual(await contexts(), []);
    });
    await check('without room for a further lane the open one does its work, and the answer is the same', async () => {
      const b = changed({ 'index.html': ['Seven', 'Eight'], 'app/assets/index-AAAA_aaa.js': ["'last', 'kt24'", "'last', 'kt18'"] });
      // Just at the limit: a browser may still start there, a further lane may not
      const full = { measure: () => ({ browsers: browser.guard.limits.processes, memory: 1 }) };
      await room();
      const [free, held] = [await compare(b), await compare(b, full)];
      opened(free);
      assert.deepEqual([held.lanes.asked, held.lanes.used, typeof held.lanes.measure], [2, 1, 'string']);
      assert.match(held.lanes.why, /^No browser was started: (\d+ Edge processes are running|another check is starting its browser)/);
      const answer = ({ differences, errors, notes, compared: { controls, ...compared }, stored }) => JSON.stringify([differences, errors, notes, compared, stored]).replaceAll(/box [\d,]+|\d+ points/g, '');
      assert.equal(answer(held), answer(free));
      assert.equal(held.differences.length, 8);
      await room();
      const [wide, one] = [await measureBoth(), await measureBoth(full)];
      opened(wide);
      assert.deepEqual([one.lanes.used, one.pages, one.totals], [1, wide.pages, wide.totals]);
      for (const file of ['a', 'b', 'lists']) assert(readFileSync(`${one.folder}/${file}.json`).equals(readFileSync(`${wide.folder}/${file}.json`)), `${file}.json differs`);
    });
    await check('a page that is closed ends the work of its own lane only, and what that lane no longer came to is named', async () => {
      // The page of 390 wide goes in the middle of a call at its second address
      const page = browser.page;
      const broken = async (act) => {
        browser.page = async (...options) => {
          const p = await page.apply(browser, options);
          const { open } = p;
          let visits = 0;
          p.open = async (...given) => {
            if (p.width !== 390 || ++visits !== 2) return open.apply(p, given);
            const waiting = p.send('Runtime.evaluate', { expression: 'new Promise(() => {})', awaitPromise: true });
            await Promise.all([waiting, browser.send('Target.closeTarget', { targetId: p.id })]);
          };
          return p;
        };
        try { return await act(); } finally { delete browser.page; }
      };
      await room();
      const r = await broken(() => compare(changed({ 'long.html': ['Long page.', 'Longer page.'] })));
      opened(r);
      assert.deepEqual(r.errors.map((e) => `${e.address} at ${e.size}`), ['two.html at 390x844', 'long.html at 390x844', 'stored data at 390x844, after all visits']);
      assert.match(r.errors[0].error, /^on both sides, a: The page was closed or crashed$/);
      for (const e of r.errors.slice(1)) assert.match(e.error, /^it was not looked at: .*closed or crashed/);
      assert.deepEqual([places(r.differences), r.compared.visits, exitCode(r)], [['text: long.html at 1366x1024', 'html: long.html at 1366x1024', 'picture: long.html at 1366x1024'], 4, 2]);
      await room();
      const t = await broken(() => measureBoth({ at: ['index.html', 'plain.html', 'index.html'] }));
      opened(t);
      assert.deepEqual(t.errors.map((e) => `${e.side}: ${e.address} at ${e.size}, ${/^it was not/.test(e.error)}`), ['a', 'b'].flatMap((s) => [`${s}: plain.html at 390x844, false`, `${s}: index.html at 390x844, true`]));
      assert.deepEqual([t.pages.filter((p) => p.size === SIZES[1]).length, targetsExit(t)], [6, 2]);
      assert.deepEqual(await contexts(), [], 'a context stayed open');
      // With one lane it stops the tool, as it always did
      await refuses(() => broken(() => compare(a, { lanes: 1 })), /closed or crashed/);
      assert.deepEqual(await contexts(), [], 'a context stayed open');
    });
    await check('pages.mjs with the offline worker uses one lane and one storage, whatever was asked, and says so', async () => {
      const r = await compare(a, { bypass: false });
      assert.deepEqual([r.lanes.asked, r.lanes.used, /--worker/.test(r.lanes.why)], [2, 1, true]);
      assert.deepEqual([r.differences, r.errors, r.stored.localStorage], [[], [], 2]);
    });
    // The first address keeps the narrow window waiting, so the wide one ends long before it
    const slow = "if (innerWidth < 700) { let k = 0; const t = setInterval(() => { document.body.dataset.k = ++k; if (k > 40) clearInterval(t); }, 100); }";
    await check('what is found stands in the order of the sizes and addresses given, and under the same file names, whichever lane ends first', async () => {
      const [one, two] = [{ 'extra.js': slow }, { 'extra.js': slow, 'long.html': ['Long page.', 'Longer page.'], 'index.html': ['Seven', 'Eight'] }].map(changed);
      const ends = [];
      const { closeContext } = browser;
      const width = (context) => [...browser.pages].find((p) => p.context === context)?.width;
      browser.closeContext = (context) => { ends.push(width(context)); return closeContext.call(browser, context); };
      let r;
      await room();
      try { r = await compare(two, { a: one }); } finally { delete browser.closeContext; }
      opened(r);
      assert(ends.lastIndexOf(1366) < ends.indexOf(390) || ends.at(-1) === 390, `the wide window did not end first: ${ends}`);
      const each = ['text: index.html', 'html: index.html', 'picture: index.html', 'text: long.html', 'html: long.html', 'picture: long.html'];
      assert.deepEqual(places(r.differences), SIZES.flatMap((s) => each.map((e) => `${e} at ${s}`)));
      assert.deepEqual(r.differences.filter((d) => d.kind === 'picture').map((d) => d.a), ['001-index-html-390x844-a.png', '003-long-html-390x844-a.png', '004-index-html-1366x1024-a.png', '006-long-html-1366x1024-a.png']);
      const t = await measureBoth({ a: one, at: ['index.html'] });
      opened(t);
      assert.deepEqual(t.pages.map((p) => `${p.side} ${p.size}`), ['a', 'b'].flatMap((s) => SIZES.map((w) => `${s} ${w}`)));
    });
    await check('pages.mjs names a stored value that differs once for each size, with the size, and --ignore speaks for each size', async () => {
      const b = changed({ 'app/assets/index-AAAA_aaa.js': ["'last', 'kt24'", "'last', 'kt18'"] });
      const path = 'indexedDB/kt-app/tables/packs/rows/none';
      await room();
      const [two, one] = [await compare(b, { ignore: [path] }), await compare(b, { ignore: [path], lanes: 1 })];
      opened(two);
      assert.deepEqual(places(two.differences), SIZES.map((s) => `stored data: localStorage/last at ${s}, after all visits`));
      assert.deepEqual(places(one.differences), ['stored data: localStorage/last at after all visits']);
      assert.deepEqual(two.notes.map((x) => [x.kind, x.size]), SIZES.map((s) => ['left out by --ignore', `${s}, after all visits`]));
      assert.deepEqual([Object.keys(two.stored), two.stored[SIZES[1]], two.compared.storedValues], [SIZES, one.stored, 2 * one.compared.storedValues]);
    });
  } finally { await browser.close(); }
}

/* ---- The driver, store.mjs in a real page, update.mjs ---- */

async function driver(folder, at) {
  const site = build(`${at}/driver`, { 'extra.js': "document.title = typeof Array.prototype.at; fetch('low.svg').then((r) => { window.low = r.status; }, () => { window.low = 'failed'; });" });
  const server = await serve(site, 5760, { next: true });
  const browser = await startEdge({ scratch: folder });
  try {
    const page = await browser.page(readSize('390x844'));
    await check('edge.mjs: window, finger, tap, real keys, a covered button', async () => {
      await page.open(`${server.address}index.html`);
      assert.deepEqual(await page.evaluate(() => [innerWidth, innerHeight, matchMedia('(pointer: coarse)').matches, navigator.maxTouchPoints]), [390, 844, true, 5]);
      await refuses(() => page.type('x'), /Nothing that takes text has the focus/);
      await page.click('#name');
      await page.type('Ork 1!');
      await page.key('Backspace');
      await page.click('#go');
      assert.equal(await page.until("document.querySelector('#said').textContent"), 'Hello Ork 1');
      await page.size(1366, 1024);
      assert.deepEqual(await page.evaluate(() => [innerWidth, matchMedia('(pointer: coarse)').matches]), [1366, false]);
      await page.key('Tab');
      await page.click('#go');
      await page.evaluate("document.body.insertAdjacentHTML('beforeend', '<div id=\"over\" style=\"position:fixed;inset:0\"></div>')");
      await refuses(() => page.click('#go'), /something lies over it: <div id="over"/);
      await refuses(() => page.click('#none'), /it is not there/);
      await page.evaluate("document.body.insertAdjacentHTML('beforeend', '<button id=\"gone\" style=\"display:none\">x</button>')");
      await refuses(() => page.click('#gone'), /it is not visible/);
      await page.evaluate('setTimeout(() => { window.sure = confirm("Sure?"); }, 0)');
      assert.equal(await page.until("window.sure === undefined ? '' : String(sure)"), 'true');
      assert.deepEqual(page.dialogs, ['Sure?']);
    });
    await check('edge.mjs: to wait for an element that React drew is an error at once, which says what to write', async () => {
      const p = await browser.page({ context: await browser.newContext(), ...readSize('390x844') });
      await p.open(`${server.address}index.html`);
      // React hangs a thing of its own on every element, which leads back to the element: the browser cannot hand that over. One without it comes true, as ever
      assert.deepEqual(await p.until("document.querySelector('#go')"), {});
      await p.evaluate("(() => { const e = document.querySelector('#words'); e.__reactFiber = { stateNode: e }; })()");
      const start = performance.now();
      await refuses(() => p.until("document.querySelector('#words')"), /^Cannot wait for document\.querySelector\('#words'\): it gives an element, not true or false: put !! before it/);
      assert(performance.now() - start < 2000, `it took ${performance.now() - start} ms`);
      assert.equal(await p.until("!!document.querySelector('#words')"), true);
      // One that is not there yet is waited for all the same
      await refuses(() => p.until("document.querySelector('#never')", { timeout: 300 }), /^Never came true: /);
      await browser.closeContext(p.context);
    });
    await check('no-worker.js: a page that asks whether there is an offline worker is told no, before its own first script, and does not break', async () => {
      // As the site asks in js/offline-boot.js and in the app
      writeFileSync(`${site}/asks.html`, `${PLAIN}<p id="said"></p><script>said.textContent = 'serviceWorker' in navigator ? (navigator.serviceWorker.addEventListener('message', () => {}), 'there') : 'gone'</script>`);
      const p = await browser.page({ context: await browser.newContext(), ...readSize('390x844') });
      const asks = async () => { await p.open(`${server.address}asks.html`); return [await p.evaluate('said.textContent'), p.errors]; };
      assert.deepEqual(await asks(), ['there', []]);
      await p.before(readFileSync(`${HERE}/no-worker.js`, 'utf8'));
      assert.deepEqual(await asks(), ['gone', []]);
      await browser.closeContext(p.context);
    });
    await check('edge.mjs: a click hits the row asked for and gives its words back, refuses what keeps moving, names a wrong hit, says when no click was seen, and leaves nothing behind', async () => {
      for (const [name, text] of [['late', LATE], ['moving', MOVING], ['swap', SWAP], ['off', DEAD]]) writeFileSync(`${site}/${name}.html`, text);
      const p = await browser.page({ context: await browser.newContext() });
      const left = async () => assert.equal(await p.evaluate("Symbol.for('ktdash-check') in globalThis"), false, 'the mark of click is still there');
      // Rows of another group run beside this one and print to the same place: only what names this target counts
      const heard = async (target, act) => {
        const lines = [];
        const { error } = console;
        console.error = (...said) => { lines.push(said.join(' ')); error(...said); };
        try { return [await act(), lines.filter((l) => l.includes(` on ${target}:`) || l.includes(` on ${target} `))]; } finally { console.error = error; }
      };
      for (const size of ['390x844', '1366x1024']) {
        await p.size(...Object.values(readSize(size)).slice(0, 2), readSize(size));
        for (const n of [40, 250, 444]) {
          await p.open(`${server.address}late.html`);
          assert.equal(await p.click(n === 250 ? () => document.querySelector('#r250') : `#r${n}`), `Row ${n}`, size);
          assert.equal(await p.evaluate("document.querySelector('#said').textContent"), String(n), size);
          await left();
        }
      }
      await p.size(390, 844, readSize('390x844'));
      await p.open(`${server.address}moving.html`);
      await refuses(() => p.click('#t'), /it keeps moving/);
      await left();
      await p.open(`${server.address}swap.html`);
      await refuses(() => p.click('#t'), /Clicked something else than #t: "Other"/);
      await left();
      await p.open(`${server.address}off.html`);
      const [off, lines] = await heard('#t', () => p.click('#t'));
      assert.equal(off, undefined);
      assert(lines.includes('No click was seen on #t: not known whether it was hit. Look at the page.'), lines.join('\n'));
      await left();
      // A page that has lost the mark of click stands for another document, without a race
      const [wiped, said] = await heard('#wipe', () => { say('(a line as another group prints it, in the middle of this click)'); return p.click('#wipe'); });
      assert.equal(wiped, undefined);
      assert.deepEqual(said, [`After the click on #wipe another document is there: ${server.address}off.html. Look whether it is the right one.`]);
      await left();
      // A real link: the words when they were read before the new document came, else the sentence that says it is there
      const [word, after] = await heard('#away', () => p.click('#away'));
      assert(word === 'Away' ? !after.length : word === undefined && /^After the click on #away another document is there: (.*two\.html|not readable yet)\./.test(after.join()), `${word}: ${after.join()}`);
      await comes('the other document opens', () => p.evaluate("location.pathname === '/two.html'"));
      await left();
      await browser.closeContext(p.context);
    });
    await check('edge.mjs says which server answered: its own, one of another label, one that changed its folder, one of an older copy; each once', async () => {
      const [one, two] = [build(`${at}/who/one`), build(`${at}/who/two`)];
      const place = scratch(`${at}/who/label`);
      const label = place.slice(ROOT.length + 1);
      const [mine, theirs] = [await serveCommand(one, folder), await serveCommand(one, place)];
      const plain = await serve(one, 5790, { next: true });
      const older = await olderPipe(plain.port);
      const p = await browser.page({ context: await browser.newContext() });
      try {
        const before = browser.servers.length;
        const visit = async (address) => { for (let i = 0; i < 2; i++) await p.open(`${address}two.html`); };
        const heard = () => browser.servers.slice(before).map((s) => [s.what, s.foreign]);
        const own = [`${mine.address} serves ${slashes(one)}`, undefined];
        await visit(mine.address);
        assert.deepEqual(heard(), [own]);
        assert.equal((await command('serve', '--swap', two, String(mine.port), '--scratch', folder)).code, 0);
        await visit(mine.address);
        const swapped = [`${mine.address} serves ${slashes(two)}`, undefined];
        assert.deepEqual(heard(), [own, swapped]);
        await visit(theirs.address);
        const other = [`WARNING: ${theirs.address} is the server of ${label}, not yours: it serves ${slashes(one)}`, true];
        assert.deepEqual(heard(), [own, swapped, other]);
        // It answers with an error, as every copy of serve.mjs before this one does: a server all the same
        await visit(plain.address);
        const unknown = [`WARNING: ${plain.address} is a server of an older copy of these tools that is not on your list: whose it is and which folder it serves is not known`, 'unknown'];
        assert.deepEqual(heard(), [own, swapped, other, unknown]);
        await record(folder, process.pid, `serve ${plain.address}`);
        try { await visit(plain.address); } finally { forget(folder, process.pid); }
        const old = [`${plain.address} is a server of this scratch folder, started by an older copy of these tools: which folder it serves is not known`, undefined];
        assert.deepEqual(heard(), [own, swapped, other, unknown, old]);
        // One inside this process has nobody to ask: nothing is said
        const inside = await serve(one, 5790, { next: true });
        try { await visit(inside.address); } finally { await inside.close(); }
        assert.equal(heard().length, 5);
        const times = [];
        for (let i = 0; i < 20; i++) { const start = performance.now(); await browser.asks(theirs.address); times.push(performance.now() - start); }
        return `${(times.reduce((a, b) => a + b) / 20).toFixed(1)} ms for each question`;
      } finally {
        await browser.closeContext(p.context);
        await older.close();
        await plain.close();
        for (const [s, l] of [[mine, folder], [theirs, place]]) { await stop(l, s.pid).catch(() => {}); s.child.kill(); }
      }
    });
    await check('edge.mjs: open asks the server again when only the part after # differs', async () => {
      const p = await browser.page({ context: await browser.newContext() });
      await p.bypassWorker();
      const asked = () => server.requests.filter((q) => q.path === '/index.html').length;
      await p.open(`${server.address}index.html#one`);
      const before = asked();
      await p.evaluate('window.kept = 1');
      await p.open(`${server.address}index.html#two`);
      assert.deepEqual([asked() - before, await p.evaluate('window.kept === undefined')], [1, true]);
      await browser.closeContext(p.context);
    });
    await check('edge.mjs: a tap, a key and a scroll in a tab that lies behind another one', async () => {
      // Both in one window: opening the second hides the first. Without an answer in 20 seconds it hangs, as it did before
      const answered = (what, act) => Promise.race([act(), sleep(20_000).then(() => { throw new Error(`${what} in a tab behind another got no answer`); })]);
      const context = await browser.newContext();
      for (const size of ['390x844', '1366x1024']) {
        const [one, two] = [await browser.page({ context, ...readSize(size) }), await browser.page({ context, ...readSize(size) })];
        for (const p of [one, two]) await p.open(`${server.address}index.html`);
        const behind = async (p, other) => { await other.front(); await comes('the tab is hidden', () => p.evaluate('document.hidden')); };
        await behind(one, two);
        await answered('a tap', () => one.click('#name'));
        await behind(one, two);
        await answered('a key', () => one.key('a'));
        assert.equal(await one.evaluate('document.hidden'), false, 'a key did not bring the tab to the front');
        await behind(one, two);
        await answered('a scroll', () => one.scrollThrough());
        // And back again to the other: each tab has only its own
        await behind(two, one);
        await answered('a tap', () => two.click('#go'));
        assert.deepEqual([await one.evaluate("document.querySelector('#name').value + document.querySelector('#said').textContent"), await two.evaluate("document.querySelector('#said').textContent")], ['a', 'Hello ']);
        await one.close();
        await two.close();
      }
      await browser.closeContext(context);
    });
    await check('edge.mjs: a picture of the whole page is as wide as the window, scroll bar or not, and wider when the page is', async () => {
      const strip = '<div style="position:absolute;right:0;top:0;width:3px;height:900px;background:#f00"></div>';
      writeFileSync(`${site}/edge-strip.html`, `${PLAIN}<style>body{margin:0;height:3000px;background:#fff}</style>${strip}`);
      writeFileSync(`${site}/wide.html`, `${PLAIN}<style>body{margin:0}</style><div style="width:1600px;height:3000px">Wide</div>`);
      const context = await browser.newContext();
      const taken = async (p, name) => { await p.open(`${server.address}${name}.html`); return decode((await p.wholePicture())[0].png); };
      const desk = await browser.page({ context, ...readSize('1366x1024') });
      const seen = await taken(desk, 'edge-strip');
      const last = (10 * seen.width + seen.width - 1) * seen.step;
      assert.deepEqual([seen.width, [...seen.points.subarray(last, last + 3)]], [1366, [255, 0, 0]], 'the right edge is not in the picture');
      assert.equal((await taken(desk, 'wide')).width, 1600);
      assert.equal((await taken(await browser.page({ context, ...readSize('390x844') }), 'edge-strip')).width, 390);
      assert((await taken(await browser.page({ context }), 'edge-strip')).width > 0, 'a page opened without a size gave no picture');
      await browser.closeContext(context);
    });
    await check('edge.mjs: a request held back, one failed, a feature taken away, a slow processor', async () => {
      // The offline worker has the files by now: past it, or nothing would be asked for
      await page.bypassWorker();
      const held = await page.hold('extra.js');
      const opening = page.open(`${server.address}index.html`, { timeout: 60_000 }).then(() => 'quiet', (e) => e.message);
      await comes('the file is asked for', () => held.hits === 1);
      assert.equal(await Promise.race([opening, sleep(1500).then(() => 'not yet')]), 'not yet');
      await held.release();
      assert.equal(await opening, 'quiet');
      assert.equal(await page.evaluate('window.low'), 200);
      const lost = await page.fail(/low\.svg/);
      await page.before('delete Array.prototype.at');
      await page.open(`${server.address}index.html`);
      assert.deepEqual([await page.evaluate('[document.title, window.low]'), lost.hits >= 1], [['undefined', 'failed'], true]);
      await lost.release();
      const work = () => page.evaluate(() => { const t = performance.now(); let n = 0; for (let i = 0; i < 2e7; i++) n += i % 7; return performance.now() - t + n * 0; });
      // The rest of the PC may be busy with one of the two: measured again, and only never being slower is a fault
      const best = async (times) => { await page.slow(times); return Math.min(await work(), await work(), await work()); };
      let told;
      await comes('a slower processor', async () => { const [usual, slow] = [await best(1), await best(6)]; told = `${Math.round(usual)} ms, then ${Math.round(slow)} ms`; return slow > usual * 2.5; }, 40).finally(() => page.slow(1));
      for (const address of ['https://example.invalid/', 'https://127.0.0.1/', 'http://localhost/', 'http://127.0.0.2/', 'http://127.0.0.1@example.invalid/', 'edge://version/', `file:///${site}/index.html`, 'data:text/html,x', 'about:blank', 'index.html']) await refuses(() => page.open(address), /is not an address on http:\/\/127\.0\.0\.1/);
      await refuses(() => page.open('http://127.0.0.1:1/'), /did not load/);
      return told;
    });
    await check('edge.mjs: a page that sends the visitor on while it still waits for files becomes quiet', async () => {
      // never.png is never answered. The page that is left asked for it, so it must not hold up the one that came; the one that came may not forget its own
      const asked = [];
      const late = [];
      const html = (response, text) => { response.writeHead(200, { 'content-type': 'text/html' }); response.end(`<!doctype html><link rel="icon" href="data:,">${text}`); };
      const other = createServer((request, response) => {
        asked.push(request.url);
        if (request.url === '/on.html') html(response, "<p>On</p><img src=\"never.png\"><script>setTimeout(() => location.replace('end.html'), 500)</script>");
        else if (request.url === '/end.html') html(response, "<p>End</p><script>fetch('late.png')</script>");
        else if (request.url === '/late.png') late.push(response);
      });
      await new Promise((done) => { other.listen(0, '127.0.0.1', done); });
      try {
        const p = await browser.page({ context: await browser.newContext() });
        let quiet = false;
        const opening = p.open(`http://127.0.0.1:${other.address().port}/on.html`, { timeout: 15_000 }).then((r) => { quiet = true; return r; });
        opening.catch(() => {});
        await comes('the last file is asked for', () => late.length);
        await sleep(1500);
        assert.equal(quiet, false, 'it did not wait for a file of the page it is on');
        late[0].end();
        assert.match((await opening).at, /\/end\.html$/);
        assert(asked.includes('/never.png'));
        await browser.closeContext(p.context);
      } finally { other.close(); other.closeAllConnections(); }
    });
    await check('edge.mjs reports a request the offline worker makes to another host', async () => {
      assert.deepEqual(browser.outside, []);
      const other = await serve(build(`${at}/worker-calls`, { 'sw.js': "addEventListener('install', () => { fetch('http://other.example.invalid/from-worker').catch(() => {}); });" }), 5770, { next: true });
      try {
        const p = await browser.page({ context: await browser.newContext() });
        await p.open(`${other.address}index.html`);
        await comes('the request is reported', () => browser.outside.length);
        assert.deepEqual(browser.outside.map((o) => o.url), ['http://other.example.invalid/from-worker']);
        await browser.closeContext(p.context);
      } finally { await other.close(); }
    });
    // An offline worker that answers messages: it fetches what it is asked to fetch, and says what it is asked to say as an error
    const listening = (name) => `${SITE['sw.js'].replace('fixture-1', name)}
addEventListener('message', (e) => { const { ask, say } = e.data; if (say) console.error(say); e.waitUntil(ask ? fetch(ask).then((r) => r.status, () => 'lost').then((a) => e.source.postMessage(a)) : caches.keys()); });`;
    /** A page in a context of its own with its offline worker in charge; `states` gets every state of every worker the browser tells of, `id` is this worker. */
    const withWorker = async (address) => {
      const p = await browser.page({ context: await browser.newContext() });
      const states = [];
      const hear = p.hear;
      p.hear = function (m, q, ...more) {
        if (m === 'ServiceWorker.workerVersionUpdated') states.push(...q.versions.map((v) => ({ id: v.versionId, status: v.status, run: v.runningStatus })));
        return hear.call(this, m, q, ...more);
      };
      await p.send('ServiceWorker.enable');
      await p.open(`${address}index.html`);
      await p.until('!!navigator.serviceWorker.controller');
      await comes('the worker runs', () => states.at(-1)?.status === 'activated' && states.at(-1).run === 'running');
      return { p, states, id: states.at(-1).id };
    };
    // A page that hangs can keep its context from closing: then the browser takes it along at the end
    const closeSoon = (p) => Promise.race([browser.closeContext(p.context).catch(() => {}), sleep(5000)]);
    await check('edge.mjs: a page opens after an update at which the browser started the old offline worker again', async () => {
      const [one, two] = ['fixture-1', 'fixture-2'].map((name) => build(`${at}/again/${name}`, { 'sw.js': listening(name) }));
      for (let n = 1; n <= 3; n++) {
        const other = await serve(one, 5770, { next: true });
        const { p, states, id } = await withWorker(other.address);
        try {
          // The browser stops the old worker once the new one is installed. Messages in that moment make it start the old one again
          await p.evaluate(async () => {
            const reg = await navigator.serviceWorker.ready;
            const old = reg.active;
            reg.addEventListener('updatefound', () => {
              const next = reg.installing;
              next.addEventListener('statechange', () => { if (next.state === 'installed') for (let i = 0; i < 40; i++) setTimeout(() => old.postMessage({}), i * 2.5); });
            });
          });
          states.length = 0;
          other.swap(two);
          await p.evaluate('navigator.serviceWorker.ready.then((reg) => reg.update()).then(() => true)');
          // The new worker passes through "starting" too: only the old one counts, and only after it was stopped
          const after = (run) => { const old = states.filter((s) => s.id === id && s.status === 'activated'); const down = old.findIndex((s) => /^stop/.test(s.run)); return down >= 0 && old.slice(down).some((s) => s.run === run); };
          const soon = async (what) => { for (const start = performance.now(); !what() && performance.now() - start < 5000;) await sleep(20); return what(); };
          if (!await soon(() => after('starting'))) continue;
          // The old worker stays until its page is left. A page asked for in the moment the browser then stops it for good can be lost, without a tool too.
          // So the change of workers is over first. It takes a second or two when the old worker runs as its page is left; left sooner, the browser puts it
          // off until the next page is asked for. While the old worker is held at its start it never runs, and there is no change: then the page is asked for as it is
          const runs = await soon(() => after('running'));
          await p.send('Page.navigate', { url: 'about:blank' });
          if (!await soon(() => states.some((s) => s.id !== id && s.status === 'activated')) && runs) continue;
          // Nothing is asked of a worker until the clock has run out: a question can end the hang
          const came = await Promise.race([p.open(`${other.address}two.html`).then(() => true, (e) => e.message), sleep(30_000).then(() => 'it still waits after 30 seconds')]);
          assert.equal(came, true, `the old worker was started again and the page did not open: ${came}`);
          assert.deepEqual(await p.evaluate('caches.keys()'), ['fixture-2']);
          return `try ${n}`;
        } finally { await closeSoon(p); await other.close(); }
      }
      throw new Error('In three updates the browser did not start the old worker again, or did not change to the new one: what this check is for was not seen');
    });
    await check('edge.mjs: an offline worker that was stopped and started again is heard, held and failed as before', async () => {
      // It asks for a file and another host and writes an error as it starts, too: no request may slip through before the rules are in force
      const atStart = "console.error('at start'); for (const a of ['/extra.js?start', 'http://other.example.invalid/start']) fetch(a).catch(() => {});\n";
      const other = await serve(build(`${at}/restart`, { 'sw.js': atStart + listening('fixture-1') }), 5770, { next: true });
      const { p, states, id } = await withWorker(other.address);
      const reached = () => other.requests.filter((q) => q.path.startsWith('/extra.js?')).map((q) => q.path);
      const answers = () => p.evaluate('window.answers');
      /** Stops the worker, and wakes it with a message. */
      const restart = async (message) => {
        let from = states.length;
        await p.send('ServiceWorker.stopWorker', { versionId: id });
        await comes('the worker is stopped', () => states.slice(from).some((s) => s.run === 'stopped'));
        from = states.length;
        other.requests.length = p.workerErrors.length = browser.outside.length = 0;
        await p.evaluate((m) => { window.answers = []; navigator.serviceWorker.onmessage = (e) => window.answers.push(e.data); navigator.serviceWorker.controller.postMessage(m); }, message);
        await comes('the worker runs again', () => states.slice(from).some((s) => s.run === 'running'));
      };
      try {
        await restart({ ask: 'http://other.example.invalid/asked', say: 'oh dear' });
        await comes('the answer', async () => (await answers()).length);
        assert.deepEqual([browser.outside.map((o) => o.url.split('/').at(-1)), p.workerErrors], [['start', 'asked'], ['at start', 'oh dear']]);
        const held = await p.hold('extra.js?');
        await restart({ ask: '/extra.js?asked' });
        await comes('both requests are held', () => held.hits === 2);
        await sleep(500);
        assert.deepEqual([reached(), await answers()], [[], []]);
        await held.release();
        await comes('the answer', async () => (await answers()).length);
        assert.deepEqual([reached(), await answers()], [['/extra.js?start', '/extra.js?asked'], [200]]);
        const lost = await p.fail('extra.js?');
        await restart({ ask: '/extra.js?asked' });
        await comes('the answer', async () => (await answers()).length);
        assert.deepEqual([lost.hits, reached(), await answers()], [2, [], ['lost']]);
      } finally { browser.outside.length = 0; await closeSoon(p); await other.close(); }
    });
    await check('store.mjs reads every kind of value, and sees each of them change', async () => {
      const p = await browser.page({ context: await browser.newContext() });
      await p.open(`${server.address}two.html`);
      const put = (change) => p.evaluate(`(async () => { const open = indexedDB.open('kinds', 1); open.onupgradeneeded = () => open.result.createObjectStore('all');
        await new Promise((ok) => { open.onsuccess = ok; }); const v = { date: new Date(5), nan: NaN, zero: -0, none: undefined, big: 5n, map: new Map([['a', 1]]), set: new Set([1]), blob: new Blob(['abc'], { type: 'text/plain' }),
          bytes: new Uint8Array([1, 2, 3]), buffer: new Uint8Array([1, 2]).buffer, hole: [1, , 3], $name: 1, text: 'x', nil: null }; v.self = { v }; (${change})(v);
        const t = open.result.transaction('all', 'readwrite'); t.objectStore('all').put(v, ['k', 1]); t.objectStore('all').put(1, 1); t.objectStore('all').put(2, '1x'); await new Promise((ok, no) => { t.oncomplete = ok; t.onabort = () => no(t.error); }); open.result.close();
        sessionStorage.setItem('s', '1'); document.cookie = 'c=1'; await caches.open('kept'); })()`);
      await put('() => {}');
      const first = await dump(p);
      assert.deepEqual([first.counts.sessionStorage, first.counts.cookies, first.counts.rows, first.counts.caches], [1, 1, 3, 1]);
      assert.deepEqual(diff(first.data, (await dump(p)).data).differences, []);
      const changes = { date: 'new Date(6)', nan: 'Infinity', zero: '0', none: 'null', big: '6n', map: "new Map([['a', 2]])", set: 'new Set([2])', blob: "new Blob(['abd'], { type: 'text/plain' })", bytes: 'new Uint8Array([1, 2, 4])', buffer: 'new Uint8Array([1, 3]).buffer', hole: '[1, undefined, 3]', $name: '2', text: "'y'", nil: 'undefined' };
      for (const [k, v] of Object.entries(changes)) {
        await put(`(v) => { v.${k} = ${v}; }`);
        const found = diff(first.data, (await dump(p)).data).differences.map((d) => d.path);
        assert(found.length && found.every((x) => x.startsWith(`indexedDB/kinds/tables/all/rows/["k",1]/${k.startsWith('$') ? `$${k}` : k}`)), `${k}: ${found.join(', ') || 'nothing found'}`);
      }
      // What a page did to its own tools does not mislead the reader
      await p.evaluate("JSON.stringify = () => '{}'; Object.keys = () => []; IDBObjectStore.prototype.getAll = () => { throw new Error('no'); }");
      assert.equal((await dump(p)).counts.rows, 3);
      await browser.closeContext(p.context);
      return `${Object.keys(changes).length} kinds`;
    });
  } finally { await browser.close(); await server.close(); }

}

/* ---- update.mjs ---- */

async function update(folder, at) {
  const first = build(`${at}/update/a`);
  const next = { 'index.html': ['First page', 'First page, new'], 'sw.js': ['fixture-1', 'fixture-2'] };
  await check('kt18-game.js and kt24-game.js make a roster and a running game on the built app, and a team that does not exist is not looked at', async () => {
    const server = await serve(join(HERE, '..', '..', '..'), 5810, { next: true });
    try {
      for (const edition of ['kt18', 'kt24']) {
        const mend = `The app's words or buttons have changed: mend ${edition}-game.js`;
        const file = `${at}/update/game-${edition}.json`;
        const r = await works('store', 'dump', `${server.address}app/index.html#${edition}/${edition === 'kt18' ? 'rules' : 'rosters'}`, '--out', file, '--script', join(HERE, `${edition}-game.js`), '--scratch', folder);
        assert.equal(r.code, 0, `${mend} (${r.answer.error})`);
        const { tables } = JSON.parse(readFileSync(file, 'utf8')).indexedDB['kt-app'];
        for (const table of ['rosters', 'matches']) assert.deepEqual(Object.values(tables[table].rows).map((row) => row.edition), [edition], `${mend} (the table ${table})`);
      }
      const r = await comparePages({ a: server.address, b: server.address, at: ['app/index.html#kt24/team/NO-SUCH-TEAM'], sizes: ['390x844'], out: 'selftest-update', scratch: folder });
      assert.match(r.errors[0]?.error ?? 'no error', /^the page says "Kill team not found\. Show all factions\." on both sides/, "The app's words have changed: mend the sentence in pages.mjs");
    } finally { await server.close(); }
  });
  await check('update.mjs: an update that keeps the data: first load old, second load new, no difference', async () => {
    const r = await updatePhone({ first, second: build(`${at}/update/b`, next), at: 'index.html', script: "localStorage.setItem('mine', 'kept')", port: 5780, out: 'selftest-update', scratch: folder });
    assert.deepEqual(r.loads.map((l) => l.build), ['first', 'first', 'second']);
    assert.deepEqual([r.differences, r.wrong, r.outside, r.stored.localStorage, r.caches], [[], [], [], 3, [['fixture-1'], ['fixture-2'], ['fixture-2']]]);
    count({ storedValues: r.compared });
    return r.loads.map((l) => l.build).join(', ');
  });
  await check('update.mjs: an update that changes and removes what was stored is found', async () => {
    const r = await updatePhone({ first, second: build(`${at}/update/c`, { ...next, 'extra.js': "localStorage.removeItem('mine'); localStorage.setItem('last', 'kt18')", 'app/assets/index-AAAA_aaa.js': ["localStorage.setItem('last', 'kt24');", ''] }), at: 'index.html', script: "localStorage.setItem('mine', 'kept')", port: 5780, out: 'selftest-update', scratch: folder });
    assert.deepEqual(r.differences.map((d) => `${d.load}: ${d.path} ${d.before} ${d.after}`).sort(), ['second load after the update: localStorage/last "kt24" "kt18"', 'second load after the update: localStorage/mine "kept" (not there)']);
    assert.deepEqual(r.wrong, ['2 stored values changed']);
  });
  await check('update.mjs: an update that does not arrive, arrives in part, or waits is wrong', async () => {
    const to = async (name, changes) => { const r = await updatePhone({ first, second: build(`${at}/update/${name}`, { ...next, ...changes }), at: 'index.html', port: 5780, out: 'selftest-update', patience: 20, scratch: folder }); return [r.loads.slice(1).map((l) => l.build), r.wrong]; };
    // The old sw.js came with the new files: no phone ever sees them
    assert.deepEqual(await to('same-worker', { 'sw.js': undefined }), [['first', 'first'], ['second load after the update: the build is first, not the second']]);
    // The new worker takes one file over from the old cache
    const mixed = "e.waitUntil(caches.open('fixture-1').then((c) => c.match('app/style.css')).then((old) => caches.open(NAME).then((c) => c.addAll(FILES).then(() => c.put('app/style.css', old)))).then(() => skipWaiting()))";
    const [loads, wrong] = await to('mixed', { 'app/style.css': ['#111', '#112'], 'sw.js': SITE['sw.js'].replace('fixture-1', 'fixture-2').replace(/e\.waitUntil\(caches\.open\(NAME\).*skipWaiting\(\)\)\)/, mixed) });
    assert.deepEqual([loads, wrong], [['first', 'MIXED'], ['second load after the update: the build is MIXED, not the second']]);
    // The new worker does not take over while the page is open, and complains
    const [, waits] = await to('waits', { 'sw.js': `console.error('oh dear'); ${SITE['sw.js'].replace('fixture-1', 'fixture-2').replace('.then(() => skipWaiting())', '')}` });
    assert.deepEqual(waits, ['first load after the update: a new offline worker is installed but waits until every page is closed', 'an error of the offline worker: oh dear']);
  });
  await check('update.mjs says when no offline worker takes charge', async () => {
    const plain = build(`${at}/update/none`, { 'app/assets/index-AAAA_aaa.js': ["navigator.serviceWorker.register('/sw.js');", ''] });
    await refuses(() => updatePhone({ first: plain, second: plain, at: 'index.html', port: 5780, patience: 3, scratch: folder }), /the page has none, so this is no test of an update/);
  });
}

/* ---- targets.mjs ---- */

async function targets(folder, at) {
  const site = build(`${at}/targets/a`);
  // Every page has one good control and one readable text beside what it plants: a page without is an error
  const sheet = (title, css, body) => `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${title}</title><link rel="icon" href="low.svg">
<style>body { margin: 0; font: 16px sans-serif; background: #fff; color: #000 } button { box-sizing: border-box; padding: 0; border: 0; width: 60px; height: 44px; background: #eee; color: #000 } ${css}</style></head><body><button>Good</button><p>Readable.</p>${body}</body></html>`;
  const put = (name, ...page) => writeFileSync(`${site}/${name}.html`, sheet(name, ...page));
  put('sizes', '', '<p><button style="height:40px">Forty</button></p><p><button>Fortyfour</button></p>');
  put('halves', '.h { position: absolute; top: 10.5px }', '<button class="h" style="left:100px;height:43.5px">Under</button><button class="h" style="left:200px">Exact</button>');
  // The browser rounds a box with round corners to whole pixels
  put('round', '.r { position: absolute; border-radius: 4px }', [10.1, 10.3, 10.52, 10.7, 10.9].map((top, i) => `<button class="r" style="left:${100 + 70 * (i % 4)}px;top:${top + 60 * (i >> 2)}px">Round</button>`).join(''));
  // Flush below each other: the browser gives the last pixel of each to the one below it
  put('rows', '#rows button { display: block }', '<div id="rows"><button>One</button><button>Two</button><button style="height:43px">Three</button><button>Four</button></div>');
  put('larger', '#l { position: relative; height: 30px } #l::after { content: ""; position: absolute; inset: -7px 0 }', '<p style="padding:20px"><button id="l">Larger</button></p>');
  put('bar', '#bar { position: fixed; left: 0; right: 0; bottom: 0; height: 15px; background: #222 }', '<div style="height:2000px"></div><button id="half" style="display:block">Half</button><div id="bar"></div>');
  put('covered', '#box { position: relative; width: 60px; height: 44px } #lid { position: absolute; inset: 0; background: #222 }', '<div id="box"><button>Hidden</button><div id="lid" class="lid"></div></div>');
  put('icon', '.big { cursor: pointer; width: 44px; height: 44px } .big i { display: block; width: 30px; height: 30px; cursor: pointer }', '<div class="big"><i></i></div>');
  put('row', '#row { position: relative; width: 300px; height: 60px; cursor: pointer } #small { position: absolute; left: 140px; top: 20px; width: 20px; height: 20px }', '<div id="row"><button id="small">x</button></div>');
  put('tick', '#t { width: 20px; height: 20px; margin: 0 } label { display: inline-block; height: 21px }', '<p><input type="checkbox" id="t"><label for="t">Tick me</label></p>');
  put('field', '#f { box-sizing: border-box; width: 200px; height: 44px; border: 1px solid #000; color: #000 } label { display: block; height: 20px; cursor: pointer }', '<label for="f">Your name</label><input id="f" value="Lawful">');
  put('coarse', '#c { height: 30px } @media (pointer: coarse) { #c { height: 44px } }', '<p><button id="c">Finger</button></p>');
  put('states', '', '<p><button disabled style="height:10px">Off</button><button style="height:10px;visibility:hidden">Unseen</button></p><details><summary style="height:44px">More</summary><button style="height:10px">Closed</button></details>');
  put('grey', '.big { font-size: 24px } .bold { font-size: 19px; font-weight: 700 }', '<p style="color:#767676">G1</p><p style="color:#777777">G2</p><p class="big" style="color:#949494">G3</p><p class="big" style="color:#959595">G4</p><p class="bold" style="color:#949494">G5</p><p class="bold" style="color:#959595">G6</p>');
  put('orange', '', '<div style="background:#c54c21"><div><div><p style="color:#FFFFFF">O1</p><p style="color:#EEEEEE">O2</p><p style="color:#EEEEEE;font-size:24px">O3</p></div></div></div>');
  put('table', '', '<table><thead><tr style="background:#c54c21;color:#c54c21"><th>Row</th></tr></thead><tbody style="background:#202020;color:#eeeeee"><tr><td>Group</td></tr></tbody></table>');
  put('pictures', '#g { background: linear-gradient(#fff, #000) }', '<div style="position:relative;width:200px;height:60px"><img src="low.svg" alt="" style="position:absolute;width:200px;height:60px"><span style="position:relative">On a picture</span></div><p id="g">On a gradient</p>');
  put('backdrop', 'body { background: #202020; color: #eee } #back { position: fixed; inset: 0; z-index: -1; background: url(low.svg) } #own { background: #202020 }', '<div id="back"></div><p>On the backdrop</p><p id="own">On its own</p>');
  put('deep', '', '<div style="height:3000px"></div><p style="color:#777777">Far down</p><div id="scroller" style="height:100px;overflow:auto"><div style="height:900px"></div><p style="color:#777777">In a box</p></div>');
  put('opacity', 'body { background: #202020; color: #eee }', '<div style="opacity:0.5"><p style="background:#c54c21;color:#fff">Half there</p></div>');
  put('cut', '.one { display: block; width: 120px; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; color: #777777 } .sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0, 0, 0, 0); white-space: nowrap; color: #ccc }', '<span class="one">A line that is much longer than the box it stands in, by far</span><span class="sr">For readers only</span>');
  put('lid', '#lid { position: absolute; inset: 0; background: #222 } #box { position: relative }', '<div id="box"><p>Under a lid</p><div id="lid"></div></div>');
  // Veils and grounds drawn by a ::before or ::after that lets taps through: beside the text, and of a box around it
  const veil = (which, more = '') => `${which} { content: ""; position: absolute; inset: 0; pointer-events: none; background: #222; ${more} }`;
  put('veil-beside', `.in { position: relative } ${veil('#v::after')}`, '<div class="in"><p>Under a veil beside it</p><div id="v"></div></div>');
  put('ground-beside', `.in { position: relative } #t { position: relative } ${veil('#v::before')}`, '<div class="in"><div id="v"></div><p id="t">Over a ground beside it</p></div>');
  put('veil-parent', `.in { position: relative } #t { background: #fff } ${veil('.in::after')}`, '<div class="in"><p id="t">Under the veil of its parent</p></div>');
  put('veil-above', `.in { position: relative } #t { background: #fff } ${veil('.in::after')}`, '<div class="in"><div id="t"><p>Under the veil of a box further up</p></div></div>');
  put('veil-both', `.in { position: relative; height: 40px } #v { position: absolute; inset: 0; background: #eee } #t { position: relative; z-index: 1; margin: 0; background: #fff } ${veil('#v::after', 'z-index: 2')}`, '<div class="in"><div id="v"></div><p id="t">Between a box and its veil</p></div>');
  put('sunk', '.in { background: #222 } #t { position: relative; z-index: -1 }', '<div class="in"><p id="t">Behind its own parent</p></div>');
  // A clear one hides nothing: a link stretched over its card
  put('clear', `.in { position: relative } #t { background: #fff; color: #777777 } ${veil('.in::after', 'background: none')}`, '<div class="in"><p id="t">Under a clear one</p></div>');
  // The browser names a box again for each ::before and ::after. One page for each of: whose it is (the text's own, a box around it, a box beside it),
  // over or under the text, clear or coloured; each in the arrangement where the second name misleads most
  const nest = '.in, #t { position: relative } #t { color: #777777; margin: 0; height: 24px }';
  const whole = 'position: absolute; inset: 0;';
  put('own-over-clear', `${nest} ${veil('#t::after', 'background: none; z-index: 1')} #v { ${whole} background: #222 }`, '<div class="in"><p id="t">A</p><div id="v"></div></div>');
  put('own-over-coloured', `${nest} ${veil('#t::after')}`, '<div class="in"><p id="t">B</p></div>');
  put('own-under-clear', `${nest} .in { background: #222 } #t { color: #333 } ${veil('#t::after', 'background: none; z-index: -1')}`, '<div class="in"><p id="t">C</p></div>');
  put('own-under-coloured', `${nest} ${veil('#t::before', 'z-index: -1')}`, '<div class="in"><p id="t">D</p></div>');
  put('around-over-clear', `${nest} .in { height: 3px; background: #222 } ${veil('.in::after', 'background: none; bottom: -30px; z-index: 1')}`, '<div class="in"><p id="t" style="top:6px">E</p></div>');
  put('around-over-coloured', `${nest} #t { background: #fff } ${veil('#t::after', 'background: none; z-index: 1')} ${veil('.in::after')}`, '<div class="in"><p id="t">F</p></div>');
  put('around-under-clear', `${nest} .out { background: #222 } .in { background: #fff } #t { color: #eee } ${veil('.in::before', 'background: none; z-index: -1')}`, '<div class="out"><div class="in"><p id="t">G</p></div></div>');
  put('around-under-sunk', `${nest} .out { isolation: isolate } .in { background: #222 } #t { color: #fff; z-index: -1 } ${veil('.in::before', 'background: none; z-index: -2')}`, '<div class="out"><div class="in"><p id="t">H</p></div></div>');
  put('around-under-coloured', `${nest} #t { z-index: 1 } #w { background: #fff } ${veil('.in::after')}`, '<div class="in"><div id="w"><p id="t">I</p></div></div>');
  put('around-under-body', `body { height: 200px } ${nest} .in { height: 3px } #t { color: #000 } ${veil('.in::after', 'z-index: -1; bottom: -30px')}`, '<div class="in"><p id="t">N</p></div>');
  put('beside-over-clear', `${nest} #v { ${whole} background: #fff } ${veil('#v::after', 'background: none; z-index: 2')}`, '<div class="in"><div id="v"></div><p id="t" style="z-index:1">J</p></div>');
  put('beside-over-coloured', `${nest} #v { ${whole} } ${veil('#t::after', 'background: none; z-index: 1')} ${veil('#v::after')}`, '<div class="in"><p id="t">K</p><div id="v"></div></div>');
  put('beside-under-clear', `${nest} #v { position: absolute; width: 3px; height: 3px; background: #222 } ${veil('#v::before', 'background: none; right: -390px; bottom: -30px')}`, '<div class="in"><div id="v"></div><p id="t">L</p></div>');
  put('beside-under-coloured', `${nest} #v, #w { ${whole} } #w { background: #fff } ${veil('#v::after', 'z-index: 1')}`, '<div class="in"><div id="v"></div><div id="w"></div><p id="t" style="z-index:2">M</p></div>');
  // A row is painted with its table, not with its cell
  put('row-veil', `.in { position: relative } tr { background: #222 } td { position: relative; color: #eee } ${veil('.in::before', 'background: #fff')}`, '<div class="in"><table><tbody><tr><td id="t">P</td></tr></tbody></table></div>');
  put('row-sunk', 'table { position: relative; z-index: 1; isolation: isolate } tr { background: #5e9 } td { position: relative; z-index: -1 }', '<table><tbody><tr><td id="t">Q</td></tr></tbody></table>');
  put('row-plain', 'tr { background: #222 } td { color: #333 }', '<table><tbody><tr><td id="t">R</td></tr></tbody></table>');
  put('row-span', 'tr:first-child { background: #222 } td { height: 40px; color: #333; vertical-align: bottom }', '<table><tbody><tr><td id="t" rowspan="2">V</td><td></td></tr><tr><td></td></tr></tbody></table>');
  put('contents', '.in { display: contents; opacity: 0.5 } #t { color: #767676 }', '<div class="in"><p id="t">S</p></div>');
  put('no-taps', '.in { position: relative } .none { pointer-events: none !important; position: absolute; inset: 0; background: #222 }', '<div class="in"><p id="t">U</p><div class="none"></div></div>');
  // Words that wrap run out of a box of fixed height, and stand on what is behind it
  put('out-of-own', '.in { background: #222; height: 90px } #t { margin: 0; background: #fff; color: #333; height: 30px; width: 80px; font: 20px/30px Arial }', '<div class="in"><p id="t">Words here</p></div>');
  put('out-of-around', '.in { background: #222; height: 90px } #v { background: #fff; height: 30px; width: 80px } #t { color: #333; font: 20px/30px Arial }', '<div class="in"><div id="v"><b id="t">Words here</b></div></div>');
  put('select', 'select { appearance: none; width: 200px; height: 44px; color: #777777; background: #fff url(low.svg) no-repeat right center }', '<select aria-label="Team"><option>Kasrkin</option></select>');
  // The app's boxes, at the end of the page over a veil that the page shows through
  put('popup', '.v { position: fixed; inset: 200px 0 0; background: rgba(0, 0, 0, 0.5) } .x { position: fixed; top: 300px; left: 0; width: 200px } #y { top: 400px } #z { top: 500px; background: #fff; color: #777777 }', '<div class="v"></div><div class="x" role="dialog" data-open><p>In a box</p></div><div class="x" id="y" role="alertdialog" data-open><p>In a question</p></div><div class="x" id="z" role="dialog" data-open><p>With a ground</p></div>');
  // A box with a list of its own that scrolls, over a long page. What covers the page behind depends on how far that list is scrolled
  const BOX = '#x { position: fixed; inset: 0; overflow-y: auto; overscroll-behavior: contain; background: #fff } #x div { height: 100px } .b { position: absolute; left: 200px }';
  const list = Array.from({ length: 40 }, (_, i) => `<div class="r${i}"><button>In ${i}</button></div>`).join('');
  const behind = '<button class="b" style="top:0">Top</button><button class="b" style="top:1500px">Middle</button><div style="height:3000px"></div>';
  put('box', BOX, `${behind}<div id="x" role="dialog" data-open>${list}</div>`);
  // The same, left by the page's own script with the list scrolled: that is the state to measure
  put('box-left', BOX, `${behind}<div id="x" role="dialog" data-open>${list}</div><script>document.querySelector("#x").scrollTop = 1000</script>`);
  // The same with the box first in the document, as the app's own boxes were: the tool has been through the list before it comes to the page behind
  put('box-first', `${BOX} #x { z-index: 1 }`, `<div id="x" role="dialog" data-open>${list}</div>${behind}`);
  // Rows that the browser leaves undrawn until they come near the window, as the paints of the app: 52 px high until then, 60 after
  put('undrawn', `${BOX} #x .p { display: block; width: 300px; height: auto; content-visibility: auto; contain-intrinsic-height: auto 52px } .p span { display: block; height: 60px }`,
    `<div id="x" role="dialog" data-open>${Array.from({ length: 300 }, (_, i) => `<button class="p" aria-label="Add ${i}"><span>Paint ${i}</span></button>`).join('')}</div>`);
  // One whose list the page itself scrolls all the time: to put it back and say nothing would hide that
  put('box-rolling', BOX, `${behind}<div id="x" role="dialog" data-open>${list}</div><script>setInterval(() => { const x = document.querySelector("#x"); x.scrollTop = (x.scrollTop + 7) % 3000; }, 20)</script>`);
  // One that does change when its list is scrolled: still an error
  put('box-restless', BOX, `<div id="x" role="dialog" data-open>${list}</div><script>document.querySelector("#x").addEventListener("scroll", () => { const b = document.querySelector(".r9 button"); b.style.height = (b.offsetHeight - 1) + "px"; })</script>`);
  // The list put back as a visitor saw it. LATE_ROWS: rows the browser draws late, 40 px high until then, their real height after. The row holds one thing as wide as itself, so the name of a cover says which row it is and whether it was drawn
  const LATE_ROWS = '#x .late { content-visibility: auto; contain-intrinsic-height: auto 40px } #x .late, #x .late b, #x .plain, #x .plain b { display: block; height: auto }';
  const STUCK = '#x h2 { position: sticky; top: 0; z-index: 1; margin: 0; height: 50px; background: #ddd }';
  const lateRows = (heights, kind = 'late', of = '') => heights.map((h, i) => `<div class="${kind}"><b class="i${of}${i}" style="height:${h}px"><button>In ${of}${i}</button></b></div>`).join('');
  const heights = Array.from({ length: 50 }, (_, i) => 60 + ((i * 37) % 11) * 10);
  const box = (inside, script = '', { first = true, css = '', title = '' } = {}) => [`${BOX} #x { z-index: 1 } ${LATE_ROWS} ${STUCK} ${css}`, `${first ? '' : behind}<div id="x" role="dialog" data-open>${title}${inside}</div>${first ? behind : ''}${script && `<script>${script}</script>`}`];
  const LEFT = "document.querySelector('#x').scrollTop = 900";
  const TITLE = '<h2>Add Paint</h2>';
  put('late-top', ...box(lateRows(heights)));
  put('late-left', ...box(lateRows(heights), LEFT));
  put('late-title', ...box(lateRows(heights), LEFT, { title: TITLE }));
  // Left far down a long list: the rows above have never been drawn, so once the tool has been through the list another row stands at the same place
  const FAR = "document.querySelector('#x').scrollTop = 3000";
  const many = Array.from({ length: 160 }, (_, i) => 60 + ((i * 37) % 11) * 10);
  put('late-far', ...box(lateRows(many), FAR));
  put('late-far-title', ...box(lateRows(many), FAR, { title: TITLE }));
  put('late-top-last', ...box(lateRows(heights), '', { first: false }));
  put('late-left-last', ...box(lateRows(heights), LEFT, { first: false }));
  // Columns side by side in a strip, left scrolled sideways: three wide ones, and the second is in view
  const STRIP = '#x #strip { display: flex; overflow-x: auto; height: auto } #x #strip > div { flex: none; width: 100%; height: auto }';
  const strip = (columns) => `<div id="strip">${columns.map((c) => `<div>${c}</div>`).join('')}</div>`;
  put('late-strip', ...box(strip(['a', 'b', 'c'].map((c) => lateRows(heights.slice(0, 12), 'late', c))), "document.querySelector('#strip').scrollLeft = 390", { css: STRIP }));
  // The same left far down, each column with heights of its own: the row to put back is one of the column in view, not of one the tool brought there itself
  put('late-strip-far', ...box(strip(['a', 'b', 'c'].map((c, i) => lateRows(many.map((h, n) => (i === 1 ? h : 60 + ((n * 13) % 7) * 10)), 'late', c))), "document.querySelector('#strip').scrollLeft = 390; document.querySelector('#x').scrollTop = 3000", { css: STRIP }));
  // Two columns half in view, their rows drawn late: near the top nothing above them is undrawn, and with more than 200 controls the tool comes back to them in a call of its own, when two frames are not enough; far down each column has drifted by its own way since, so no place of the list gives back both
  const two = (left, top) => `document.querySelector('#strip').scrollLeft = ${left}; document.querySelector('#x').scrollTop = ${top}`;
  put('late-two', ...box(strip(['a', 'b', 'c'].map((c, i) => lateRows(many.slice(i * 7, i * 7 + 70), 'late', c))), two(738, 92), { css: STRIP }));
  put('late-drifted', ...box(strip(['a', 'b', 'c'].map((c, i) => lateRows(many.map((h, n) => (i ? h : 60 + ((n * 13) % 7) * 10)), 'late', c))), two(195, 3000), { css: STRIP }));
  // One whose page scrolls the list 300 px on, once, each time it hears that it was scrolled
  put('box-nudged', ...box(lateRows(heights, 'plain'), "let own = false; const x = document.querySelector('#x'); x.addEventListener('scroll', () => { own = !own; if (own) x.scrollTop += 300; })"));
  // The same, but it pushes the list sideways: the rows keep their height above the window, so only the place aside tells
  put('box-aside', ...box(lateRows(heights, 'plain'), "let own = false; const x = document.querySelector('#x'); x.addEventListener('scroll', () => { own = !own; if (own) x.scrollLeft += x.scrollLeft < 200 ? 60 : -60; })", { css: '#x .plain { width: 800px }' }));
  // One that scrolls its list on and puts a new row in the place of the first one: of a row that is gone nothing can be said, and where the list stood at its top it would seem to stand there still
  put('box-renewed', ...box(`<div class="plain"><b style="height:60px">First</b></div>${lateRows(heights, 'plain')}`, "let own = false; const x = document.querySelector('#x'); x.addEventListener('scroll', () => { own = !own; if (!own) return; const first = x.querySelector('.plain'); first.replaceWith(first.cloneNode(true)); x.scrollTop += 300; })"));
  // One left at its end, whose rows become lower for good once it is scrolled: the row that stood first cannot stand there again
  put('box-shrinks', ...box(lateRows(many), "const x = document.querySelector('#x'); for (const ms of [0, 100, 200]) setTimeout(() => { x.scrollTop = 1e6; }, ms); setTimeout(() => { x.addEventListener('scroll', () => { for (const b of x.querySelectorAll('b')) b.style.height = '44px'; }); }, 300)"));
  put('fade', '@keyframes fade { from { background: #fff } to { background: #202020 } } #fade { color: #eee; background: #202020; animation: fade 6s linear }', '<p id="fade">Fades</p>');
  put('empty', 'button, p { display: none }', '');
  put('silent', '', '<p><button style="pointer-events:none">Silent</button></p>');
  const server = await serve(site, 5800, { next: true });
  const browser = await startEdge({ scratch: folder });
  let open = true;
  const close = async () => { if (open) { open = false; await browser.close(); } };
  const measure = async (name, options = {}) => {
    const r = await measureTargets({ a: server.address, at: [`${name}.html`], sizes: ['390x844'], out: 'selftest-targets', scratch: folder, browser, ...options });
    if (!options.at && !options.empty) assert.deepEqual(r.errors, []);
    return r;
  };
  const places = [
    ['only the first of two buttons, 40 and 44 px high', 'sizes', ['Forty: 60 x 40'], 3],
    ['half a pixel too little, at half a pixel', 'halves', ['Under: 60 x 43.5'], 3],
    ['none of five round-cornered buttons at fractions of a pixel', 'round', [], 6],
    ['the one row of four that is a pixel lower, though they touch', 'rows', ['Three: 60 x 43'], 5],
    ['nothing about a small button whose ::after makes it 44', 'larger', [], 2],
    ['what a fixed bar leaves of a button', 'bar', ['Half: 60 x 29'], 2],
    ['a covered button, and what covers it', 'covered', ['Hidden: covered by div#lid.lid'], 2],
    ['one control in an icon inside a clickable box', 'icon', [], 2],
    ['the small button in a clickable row, and not the row', 'row', ['x: 20 x 20'], 3],
    ['a tick box and its label as one', 'tick', [/^Tick me: [\d.]+ x 21$/], 2],
    ['no control in the label of a text field', 'field', [], 2],
  ];
  const contrasts = [
    ['grey on white on both sides of both limits', 'grey', ['G2: 4.48', 'G4: 2.99', 'G6: 2.99']],
    ['a ground three parents up', 'orange', ['O2: 4.09']],
    ['the ground of a row and of a group of rows', 'table', ['Row: 1.00']],
    ['text over a picture and over a gradient as not measured', 'pictures', ['On a picture: over a picture (img)', 'On a gradient: over a gradient']],
    ['text over a picture behind the page as not measured', 'backdrop', ['Readable.: over a picture (background)', 'On the backdrop: over a picture (background)']],
    ['weak text far down the page, and far down a box that scrolls', 'deep', ['Far down: 4.48', 'In a box: 4.48']],
    ['a half-transparent box: text and ground both blended', 'opacity', ['Half there: 2.88']],
    ['a line that is cut off, and nothing about a label for screen readers', 'cut', ['A line that is much longer than the box it stands in, by far: 4.48']],
    ['text under something as covered, never as measured', 'lid', ['Under a lid: covered']],
    ['text under the ::after of an element beside it as covered', 'veil-beside', ['Under a veil beside it: covered']],
    ['text over the ::before of an element beside it as not measured', 'ground-beside', ['Over a ground beside it: a ::before with a ground of its own']],
    ['text with a ground of its own under the ::after of its parent as covered', 'veil-parent', ['Under the veil of its parent: covered']],
    ['text in a box with a ground under the ::after of a box further up as covered', 'veil-above', ['Under the veil of a box further up: covered']],
    ['text between a box and the ::after of that box as covered', 'veil-both', ['Between a box and its veil: covered']],
    ['text behind the ground of its own parent as covered', 'sunk', ['Behind its own parent: covered']],
    ['weak text under an ::after without a ground, still measured', 'clear', ['Under a clear one: 4.48']],
    // Where the text can be seen and its ground be told, the number must be the true one
    ["the text's own clear ::after, under a box: covered", 'own-over-clear', ['A: covered']],
    ["the text's own coloured ::after: not measured", 'own-over-coloured', ['B: a ::after with a ground of its own']],
    ["the text's own clear ::after under the box around it: the ground of that box", 'own-under-clear', ['C: 1.26']],
    ["the text's own coloured ::before under it: not measured", 'own-under-coloured', ['D: a ::before with a ground of its own']],
    ['a clear ::after over the text, of a box around it that ends above the text: not the ground of that box', 'around-over-clear', ['E: 4.48']],
    ['a coloured ::after of the box around, though the text has a clear one: covered', 'around-over-coloured', ['F: covered']],
    ['a clear ::before under the box around the text: the ground of that box, not of the one behind', 'around-under-clear', ['G: 1.16']],
    ['the same with the text behind the box around it: covered', 'around-under-sunk', ['H: covered']],
    ['a coloured ::after between the text and a box with a ground: not measured', 'around-under-coloured', ['I: a ::after with a ground of its own']],
    ['a coloured ::after of the box around, sunk behind the body: not measured', 'around-under-body', ['N: a ::after with a ground of its own']],
    ['a clear ::after over the text, of a box beside it that lies under it: the ground of that box', 'beside-over-clear', ['J: 4.48']],
    ['a coloured ::after of a box beside it, though the text has a clear one: covered', 'beside-over-coloured', ['K: covered']],
    ['a clear ::before under the text, of a small box beside it: not the ground of that box', 'beside-under-clear', ['L: 4.48']],
    ['a coloured ::after of a box beside it, between the text and another box: not measured', 'beside-under-coloured', ['M: a ::after with a ground of its own']],
    ['a cell taken out of the plain order, something between it and its coloured row: not measured', 'row-veil', ['P: a row of a table that may lie apart from its cell']],
    ['a cell sunk behind its coloured row: not measured', 'row-sunk', ['Q: a row of a table that may lie apart from its cell']],
    ['a plain cell in a coloured row: the ground of the row', 'row-plain', ['R: 1.26']],
    ['a cell that spans further down than its coloured row: the ground of the row', 'row-span', ['V: 1.26']],
    ['nothing about good text in a box that is not drawn itself, whatever its opacity', 'contents', []],
    ['text under a box that a page keeps from taps with !important: covered', 'no-taps', ['U: covered']],
    ['words that run out of their own box: the ground behind it', 'out-of-own', ['Words here: 1.26']],
    ['words that run out of the box around them: the ground behind it', 'out-of-around', ['Words here: 1.26']],
    ['the words of a list beside its arrow', 'select', ['Kasrkin: 4.48']],
    ['text in an open box without a ground, over the veil behind it, as not measured', 'popup', ['With a ground: 4.48', 'In a box: over the veil behind a popup', 'In a question: over the veil behind a popup']],
  ];
  // The pages that stand still are measured in one go, each case then reads its own
  let all;
  const still = async (page) => {
    all ??= await measure('', { at: [...places.map((p) => p[1]), ...contrasts.map((c) => c[1])].map((n) => `${n}.html`) });
    assert.deepEqual(all.errors, []);
    return { lists: Object.fromEntries(Object.entries(all.lists).map(([k, list]) => [k, list.filter((e) => e.address === `${page}.html`)])), ...all.pages.find((p) => p.address === `${page}.html`) };
  };
  const taps = (r) => [...r.lists.under44.map((e) => `${e.words}: ${e.width} x ${e.height}`), ...r.lists.covered.map((e) => `${e.words}: covered by ${e.covered}`), ...r.lists.controlsNotMeasured.map((e) => `${e.words}: ${e.not}`)];
  const texts = (r) => [...r.lists.underLimit.map((e) => `${e.words}: ${e.ratio.toFixed(2)}`), ...r.lists.textsNotMeasured.map((e) => `${e.words}: ${e.not}`)];
  try {
    for (const [what, page, expected, controls] of places) await check(`targets.mjs names ${what}`, async () => {
      const r = await still(page);
      const found = taps(r);
      assert.equal(found.length, expected.length, found.join('; '));
      expected.forEach((e, i) => (e instanceof RegExp ? assert.match(found[i], e) : assert.equal(found[i], e)));
      assert.equal(r.controls, controls);
      return found.join('; ') || 'nothing';
    });
    await check('targets.mjs measures with a mouse or a finger, as the size says', async () => {
      const r = await measure('coarse', { sizes: ['1024x1366:mouse', '1024x1366:touch', '1024x1366'] });
      assert.deepEqual(r.lists.under44.map((e) => [e.size, e.words, e.height]), [['1024x1366:mouse', 'Finger', 30], ['1024x1366', 'Finger', 30]]);
      assert.deepEqual(r.pages.map((p) => p.coarse), [false, true, false]);
    });
    await check('targets.mjs counts disabled and hidden controls, and lists neither', async () => {
      const r = await measure('states');
      const t = r.totals.a['390x844'];
      assert.deepEqual([taps(r), t.controls, t.controlsDisabled, t.controlsNotVisible, t.textsDisabled], [[], 2, 1, 2, 1]);
    });
    for (const [what, page, expected] of contrasts) await check(`targets.mjs names ${what}`, async () => {
      const r = await still(page);
      assert.deepEqual([texts(r), taps(r)], [expected, []]);
      return expected.join('; ');
    });
    await check('targets.mjs says nowhere that it saw a label for screen readers', async () => {
      const r = await measure('cut');
      assert(!readFileSync(`${r.folder}/a.json`, 'utf8').includes('For readers only'));
      assert.equal(r.totals.a['390x844'].textsNotVisible, 1);
    });
    await check('targets.mjs counts how many controls and texts it measured, beside those it could not', async () => {
      const t = (await measure('box')).totals.a['390x844'];
      const sum = (o) => Object.values(o).reduce((n, v) => n + v, 0);
      assert.deepEqual([t.controls, t.controlsMeasured, t.covered, sum(t.controlsNotMeasured)], [43, 40, 3, 0]);
      assert.deepEqual([t.texts, t.textsMeasured, sum(t.textsNotMeasured)], [44, 40, 4]);
      const s = (await measure('silent')).totals.a['390x844'];
      assert.deepEqual([s.controls, s.controlsMeasured, s.covered, s.controlsNotMeasured], [2, 1, 0, { 'takes no taps itself (pointer-events: none)': 1 }]);
    });
    await check('targets.mjs waits until a ground has faded to its last colour', async () => {
      const r = await measure('fade');
      const fade = JSON.parse(readFileSync(`${r.folder}/a.json`, 'utf8')).find((e) => e.words === 'Fades');
      assert.deepEqual([texts(r), fade.ground, fade.ratio], [[], '#202020', 14.04]);
    });
    await check('targets.mjs compares: nothing between copies, a new button by itself, a button that grew and changed its class', async () => {
      const row = (extra, css, cls) => ({ 'index.html': sheet('x', css, `<p>${extra}</p><p><button style="height:20px">Below</button></p><p><button class="${cls}">Grows</button></p>`) });
      const css = '.s { height: 24px } .h { height: 24.4px } .m { height: 38px }';
      const [a, same, more, grown, hair] = [['a', '', 's'], ['same', '', 's'], ['more', '<button style="height:40px">Added</button>', 's'], ['grown', '', 'm'], ['hair', '', 'h']].map(([n, extra, cls]) => build(`${at}/targets/cmp-${n}`, row(extra, css, cls)));
      const against = async (x) => (await measure('index', { a: x, b: a })).against;
      const none = { ends: [], new: [], gone: [], changed: [], unchanged: 2 };
      assert.deepEqual(await against(same), none);
      assert.deepEqual(await against(hair), none, 'less than half a pixel was called a change');
      const added = await against(more);
      assert.deepEqual([added.new.map((e) => [e.words, e.height]), { ...added, new: [] }], [[['Added', 40]], none]);
      const changed = await against(grown);
      assert.deepEqual([changed.changed.map((e) => [e.words, e.was, e.is, e.selectorWas]), { ...changed, changed: [], unchanged: 2 }], [[['Grows', '60 x 24', '60 x 38', 'button.s']], none]);
      assert.equal(changed.unchanged, 1);
      const back = (await measure('index', { a, b: more })).against;
      assert.deepEqual(back.gone.map((e) => e.words), ['Added']);
      assert.deepEqual((await browser.send('Target.getBrowserContexts')).browserContextIds, [], 'a context stayed open');
    });
    await check("targets.mjs: an open box over a button, whose id React numbered otherwise, is the same box; another class, or an id of the app's own, is not", async () => {
      const over = (id, cls = 'box') => `<div style="position:relative;width:60px"><button>Under it</button><div id="${id}" class="${cls}" style="position:absolute;inset:0;background:#222"></div></div>`;
      const page = (n, ...how) => build(`${at}/targets/ids-${n}`, { 'index.html': sheet('ids', '', over(...how)) });
      const against = async (x, y) => { const r = await measure('index', { a: x, b: y }); return [targetsExit(r), r.against.new.length, r.against.gone.length, r.against.changed.map((e) => [e.words, e.was, e.is])]; };
      const [four, d] = [page('4', 'base-ui-_r_4_'), page('d', 'base-ui-_r_d_')];
      assert.deepEqual(await against(d, four), [0, 0, 0, []]);
      const changed = (was, is) => [1, 0, 0, [['Under it', `covered by div#${was}`, `covered by div#${is}`]]];
      assert.deepEqual(await against(page('class', 'base-ui-_r_d_', 'lid'), four), changed('base-ui-_r_*_.box', 'base-ui-_r_*_.lid'));
      assert.deepEqual(await against(page('own-d', 'mirror_r_d_'), page('own-4', 'mirror_r_4_')), changed('mirror_r_4_.box', 'mirror_r_d_.box'));
    });
    await check('targets.mjs: a page without a control or a text, or one that never stands still, is an error', async () => {
      assert.match((await measure('empty', { empty: true })).errors[0].error, /no control at all/);
      writeFileSync(`${site}/restless.html`, sheet('restless', '', '<div style="height:3000px"></div><button id="r">Restless</button><script>addEventListener("scroll", () => { const r = document.querySelector("#r"); r.style.height = (r.offsetHeight - 1) + "px"; })</script>'));
      assert.match((await measure('restless', { empty: true })).errors[0].error, /not the same when measured twice/);
    });
    await check('targets.mjs measures a box over a long page, with its list as the page left it, and the page behind it', async () => {
      const covered = async (page) => (await measure(page)).lists.covered.map((e) => `${e.words}: ${e.covered}`);
      assert.deepEqual(await covered('box'), ['Good: button', 'Top: div.r0', 'Middle: div.r4']);
      // The lines of text behind the box: Good, Readable., Top, Middle
      assert.equal((await measure('box')).totals.a['390x844'].textsNotMeasured.covered, 4);
      assert.deepEqual(await covered('box-left'), ['Good: button', 'Top: div.r10', 'Middle: div.r14']);
      assert.deepEqual(await covered('box-first'), ['Good: button', 'Top: div.r0', 'Middle: div.r4']);
    });
    // What the browser names over the middle of a control, asked by hand: not the tool's own way, but one control on a page nobody has touched, its middle put to the middle of the window as far as the page goes
    const byHand = async (p, page, selector) => {
      await p.open(`${server.address}${page}.html`);
      return p.evaluate(`(async () => { const e = document.querySelector('${selector}'); const t = e.offsetTop + 22 - innerHeight / 2; window.scrollTo(0, Math.max(0, t)); await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))); const r = e.getBoundingClientRect(); const h = document.elementFromPoint(r.left + 30, r.top + 22); return h === e ? 'itself' : h.localName + [...h.classList].map((c) => '.' + c).join(''); })()`);
    };
    for (const [what, page] of [
      ['a box that stands first, its rows drawn late, the list at its top', 'late-top'],
      ['the same with the list left scrolled', 'late-left'],
      ['the same with a title that stays at the top of the box', 'late-title'],
      ['a list left far down, the rows above never drawn', 'late-far'],
      ['the same with a title that stays at the top of the box, left far down', 'late-far-title'],
      ['a box that stands last, its rows drawn late, the list at its top', 'late-top-last'],
      ['the same with the list left scrolled, the box last', 'late-left-last'],
      ['columns in a box, left scrolled sideways', 'late-strip'],
      ['the same with the list left far down', 'late-strip-far'],
      ['two columns half in view, the list near its top', 'late-two'],
    ]) await check(`targets.mjs names the cover a visitor sees: ${what}`, async () => {
      const found = (await measure(page)).lists.covered.filter((e) => /^(Top|Middle)$/.test(e.words)).map((e) => `${e.words}: ${e.covered}`);
      const p = await browser.page({ context: await browser.newContext(), ...readSize('390x844') });
      const seen = [];
      for (const [words, top] of [['Top', '0'], ['Middle', '1500px']]) seen.push(`${words}: ${await byHand(p, page, `.b[style="top:${top}"]`)}`);
      await browser.closeContext(p.context);
      // The title itself lies over what stands at the top
      assert(seen.every((s) => /: b\.i\w+$/.test(s) || (/title$/.test(page) && s === 'Top: h2')), `the page does not show a row there: ${seen.join('; ')}`);
      assert.deepEqual(found, seen);
      return seen.join('; ');
    });
    await check('targets.mjs: a list that the page scrolls on, once, each time it hears a scroll, is an error, and is not put back in silence', async () => {
      assert.match((await measure('box-nudged', { empty: true })).errors[0].error, /the page itself scrolled div#x while it was measured/);
    });
    for (const [what, page] of [['pushes sideways, the rows as high as before', 'box-aside'], ['scrolls on while it puts another row in the place of the first', 'box-renewed']]) await check(`targets.mjs: a list that the page ${what}, is an error too`, async () => {
      assert.match((await measure(page, { empty: true })).errors[0].error, /the page itself scrolled div#x while it was measured/);
    });
    await check('targets.mjs: two columns whose rows have been drawn since, each with its own, cannot both be put back: an error, not another name', async () => {
      assert.match((await measure('late-drifted', { empty: true })).errors[0].error, /the list in div#x could not be put back as it was before it was scrolled/);
    });
    await check('targets.mjs: a list that has become too short to be put back is an error, not another name', async () => {
      assert.match((await measure('box-shrinks', { empty: true })).errors[0].error, /the list in div#x could not be put back as it was before it was scrolled/);
    });
    await check('targets.mjs: rows the browser draws late have their own words and their full height, all 300', async () => {
      const r = await measure('undrawn');
      const rows = JSON.parse(readFileSync(`${r.folder}/a.json`, 'utf8')).filter((e) => e.kind === 'control' && e.selector === 'button.p');
      assert.equal(rows.length, 300);
      assert.deepEqual(rows.filter((e, i) => e.state !== 'measured' || e.words !== `Paint ${i}` || e.box[1] !== 60).map((e) => [e.words, e.box]), []);
    });
    await check('targets.mjs: a box that changes while its list is scrolled is still an error', async () => {
      assert.match((await measure('box-restless', { empty: true })).errors[0].error, /not the same when measured twice/);
    });
    await check('targets.mjs: a list that the page itself scrolls is an error, and is not put back in silence', async () => {
      assert.match((await measure('box-rolling', { empty: true })).errors[0].error, /the page itself scrolled div#x while it was measured/);
    });
    await check('targets.mjs: boxes made up by chance, each control behind them held against a page opened anew and asked by hand', async () => {
      // Another seed at every run; the one of a red run is given back with KTDASH_SEED
      const seed = Number(process.env.KTDASH_SEED ?? Date.now() % 1e6);
      let s = seed;
      const pick = (from, to) => { s = (s * 1103515245 + 12345) % 2147483648; return from + 2 * Math.floor((s / 2147483648) * ((to - from) / 2 + 1)); };
      let tried = 0;
      const kinds = { late: 0, title: 0, columns: 0 };
      for (let n = 0; n < 12; n++) {
        // Late rows are many and the list is left far down, so that rows above the window have never been drawn
        const far = n % 4 < 2 ? 3 : 1;
        const [top, bottom, rows, start] = [pick(0, 200), pick(0, 200), pick(20 * far, 50 * far), pick(0, 900 * far)];
        // Half of the pages draw their rows late, a third have a title that stays, a third columns scrolled sideways, in every mixture; the box stands first in the document on half of each kind
        const [late, more] = [n % 4 < 2, n % 3];
        const inside = (of = '') => lateRows(Array.from({ length: rows }, () => pick(60, 160)), late ? 'late' : 'plain', of);
        const back = Array.from({ length: 6 }, (_, i) => `<button class="b" id="b${i}" style="top:${i * 600 + (i ? pick(0, 400) : 0)}px">Back ${i}</button>`).join('');
        kinds.late += late;
        kinds.title += more === 1;
        kinds.columns += more === 2;
        // The first control stands at the top of the page, so on most pages it is above the box: a tool that calls every control covered is caught
        const [box, page] = [`<div id="x" role="dialog" data-open>${more === 1 ? TITLE : ''}${more === 2 ? strip(['a', 'b', 'c'].map(inside)) : inside()}</div>`, `${back}<div style="height:4200px"></div>`];
        put(`chance-${n}`, `${BOX} #x { top: ${top}px; bottom: ${bottom}px; z-index: 1 } ${LATE_ROWS} ${STUCK} ${STRIP}`, `${n % 2 ? box + page : page + box}<script>${more === 2 ? `document.querySelector('#strip').scrollLeft = ${390 * (1 + (n % 2))};` : ''} document.querySelector("#x").scrollTop = ${start}</script>`);
        const found = JSON.parse(readFileSync(`${(await measure(`chance-${n}`)).folder}/a.json`, 'utf8'));
        const p = await browser.page({ context: await browser.newContext(), ...readSize('390x844') });
        for (let i = 0; i < 6; i++) {
          const there = await byHand(p, `chance-${n}`, `#b${i}`);
          const mine = found.find((e) => e.kind === 'control' && e.words === `Back ${i}`);
          assert.equal(mine.state === 'covered' ? mine.covered : mine.state === 'measured' ? 'itself' : `${mine.state}: ${mine.not}`, there, `seed ${seed}, page ${n}, Back ${i}`);
          tried++;
        }
        await browser.closeContext(p.context);
      }
      assert.deepEqual([tried, kinds], [72, { late: 6, title: 4, columns: 4 }]);
      return `seed ${seed}, ${tried} controls`;
    });
    // The command starts a browser of its own, and the other row holds the second place
    await close();
    await check('targets.mjs as a command ends with 0 for no difference, 1 for a difference, 2 for a page without anything', async () => {
      const [a, same, more] = ['a', 'same', 'more'].map((n) => `${at}/targets/cmp-${n}`);
      const run1 = (...args) => works('targets', ...args, '--size', '390x844', '--out', 'selftest-targets', '--scratch', folder);
      const none = await run1(same, '--against', a, '--at', 'index.html');
      assert.deepEqual([none.code, none.answer.browser.left, none.answer.outside, none.answer.guard.LOOSENED], [0, 0, [], loose()]);
      const other = await run1(more, '--against', a, '--at', 'index.html');
      assert.deepEqual([other.code, other.answer.against.new.map((e) => e.words)], [1, ['Added']]);
      const empty = await run1(site, '--at', 'empty.html', '--at', 'sizes.html');
      assert.deepEqual([empty.code, empty.answer.complete, empty.answer.lists.under44.length], [2, false, 1]);
    });
    await check('targets.mjs --port serves the first folder on that port or a later one, and the second on a later one still', async () => {
      // A small button that says on which port its page was served: the words stand in the answer
      put('port', '', '<p><button id="p" style="height:40px">-</button></p><script>document.getElementById("p").textContent = location.port</script>');
      const free = await serve(site, 5840, { next: true });
      await free.close();
      const r = await works('targets', site, '--against', site, '--at', 'port.html', '--port', String(free.port), '--size', '390x844', '--out', 'selftest-targets', '--scratch', folder);
      // Both sides are the same folder, so only the port tells them apart: the button is new on the first side and gone on the second
      const [first, second] = [r.answer.against.new[0]?.words, r.answer.against.gone[0]?.words].map(Number);
      assert.deepEqual([r.code, r.answer.against.new.length, r.answer.against.gone.length], [1, 1, 1], JSON.stringify(r.answer.against));
      assert(first >= free.port && second > first, `${first} and ${second}, asked for ${free.port}`);
      return `${first} and ${second}`;
    });
  } finally { await close(); await server.close(); }
}

/* ---- taps.mjs ---- */

// Rows 60 px high that touch each other, each with a plus 44 px high and a count, in a box. A tapped point lies at least 5 px inside
// or outside a plus at every moment, and no page lets Edge hold a scrolled list still by itself. `tapped` is what a tap does besides.
const tapPage = ({ doctype = '<!doctype html>', css = '', top = '', tapped = '', built = '', rows = 30, first = '0' }) => `${doctype}<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Taps</title><link rel="icon" href="data:,">
<style>* { box-sizing: border-box; margin: 0; overflow-anchor: none } body { font: 16px sans-serif } .row { display: flex; align-items: center; height: 60px; padding: 0 10px } .row output { margin-left: auto; width: 60px } .plus { width: 44px; height: 44px } ${css}</style></head><body>${top}<div id="box"><div id="list"></div></div><script>
for (let i = 0; i < ${rows}; i++) list.insertAdjacentHTML('beforeend', '<div class="row">Row ' + i + '<output>' + (i ? '0' : '${first}') + '</output><button class="plus">+</button></div>');
${built}
let taps = 0;
list.addEventListener('click', (e) => { const plus = e.target.closest('.plus'); if (!plus) return; const count = plus.previousElementSibling; count.textContent = count.textContent.replace(/^\\d+/, (n) => Number(n) + 1); taps++; ${tapped} });
</script></body></html>`;

async function taps(folder, at) {
  const site = `${at}/taps`;
  mkdirSync(site, { recursive: true });
  const FOOT = '#foot { position: fixed; left: 0; right: 0; bottom: 0; height: 0; background: #444 } #foot.up { height: 60px }';
  // Two columns side by side in a strip that scrolls sideways; `left` is how far it is left scrolled, so which of them is in view
  const twoColumns = (left = 0) => ({
    rows: 40, css: `${FOOT} #foot.up { height: 80px } #strip { display: flex; overflow-x: auto } #strip > div { flex: none; width: 100% }`, top: '<div id="foot"></div>',
    built: `const strip = document.createElement('div'); strip.id = 'strip'; list.append(strip); for (const [name, from] of [['one', 0], ['two', 20]]) { const column = document.createElement('div'); column.id = name; column.append(...[...list.querySelectorAll('.row')].filter((r, i) => (from ? r.parentElement === list : i < 20))); strip.append(column); } strip.scrollLeft = ${left};`,
  });
  const PAGES = {
    still: { first: '0 of 1' },
    line: { tapped: "if (taps === 1) box.insertAdjacentHTML('afterbegin', '<div style=\"height:60px\">A line</div>')" },
    foot: { css: FOOT, top: '<div id="foot"></div>', tapped: "if (taps === 1) foot.className = 'up'" },
    away: { css: '#foot { position: fixed; left: 0; right: 0; bottom: 0; height: 60px } #foot button { width: 100%; height: 100% }', top: '<div id="foot" hidden><button onclick="document.querySelector(\'#box\')?.remove()">Away</button></div>', tapped: 'if (taps === 1) foot.hidden = false' },
    down: { css: '.plus { height: 56px }', tapped: "if (taps === 1) box.style.paddingTop = '22px'" },
    title: { css: '#title { display: flex; flex-wrap: wrap } #title div { height: 30px } #one { width: 200px } #two { width: 150px }', top: '<div id="title"><div id="one">Operatives</div><div id="two">0 pts</div></div>', tapped: "if (taps === 1) one.style.width = '230px'" },
    off: { tapped: "if (count.textContent === '2') plus.disabled = true" },
    small: { css: '.plus { height: 20px }' },
    cut: { css: '#box { height: 635px; overflow-y: auto }' },
    none: { rows: 0 },
    // Rows 9 and on show no count, and the foot covers the lowest of them
    bare: { css: `${FOOT} #foot.up { height: 80px }`, top: '<div id="foot"></div>', built: "list.querySelectorAll('output').forEach((o, i) => { if (i > 8) o.remove(); });", tapped: "foot.className = 'up'" },
    // The count of row 3 is no number, and it changes with every tap on another row
    unread: { built: "list.children[3].querySelector('output').textContent = '?';", tapped: "list.children[3].querySelector('output').textContent += '?'" },
    // Every other row is built anew at each tap, and the next one counts too
    anew: { tapped: "const all = [...list.children], own = all.indexOf(plus.parentElement); all.forEach((row, i) => { if (i === own) return; const copy = row.cloneNode(true), n = copy.querySelector('output'); if (i === own + 1) n.textContent = Number(n.textContent) + 1; row.replaceWith(copy); })" },
    // The foot comes up with a tap only when the page has been scrolled
    later: { css: `${FOOT} #foot.up { height: 80px }`, top: '<div id="foot"></div>', tapped: "if (scrollY > 200) foot.className = 'up'" },
    // A list that scrolls inside another box that scrolls: the foot comes up only when the outer box has been scrolled
    nested: { css: `${FOOT} #foot.up { height: 80px } #outer { height: 844px; overflow-y: auto } #box { height: 1200px; overflow-y: auto }`, top: '<div id="foot"></div>', built: "const outer = document.createElement('div'); outer.id = 'outer'; box.before(outer); outer.append(box);", tapped: "if (outer.scrollTop > 100) foot.className = 'up'" },
    // The body scrolls and the page does not
    body: { css: `${FOOT} #foot.up { height: 80px } html { height: 100%; overflow: hidden } body { height: 100%; overflow-y: auto }`, top: '<div id="foot"></div>', tapped: "if (document.body.scrollTop > 100) foot.className = 'up'" },
    // A box made for sideways scrolling, whose list is 3 px higher than it: it counts as scrolling up and down, and so does the page
    sideways: { css: `${FOOT} #foot.up { height: 80px } #box { overflow-x: auto } #list { height: 1797px }`, top: '<div id="foot"></div>', tapped: "if (scrollY > 200) foot.className = 'up'" },
    // Three rows stand still, the rest lie in a list of their own that scrolls
    two: { css: `${FOOT} #foot.up { height: 300px } #second { height: 500px; overflow-y: auto }`, top: '<div id="foot"></div>', built: "const second = document.createElement('div'); second.id = 'second'; second.append(...[...list.children].slice(3)); list.append(second);", tapped: "if (second.scrollTop > 100) foot.className = 'up'" },
    // Two columns, the second out of view. The foot comes up over the lowest row of the first, once the page is scrolled. Then the other way round: the strip is left scrolled, and the foot belongs to the second
    columns: { ...twoColumns(), tapped: "if (scrollY > 100 && plus.closest('#one')) foot.className = 'up'" },
    'columns-second': { ...twoColumns(390), tapped: "if (scrollY > 100 && plus.closest('#two')) foot.className = 'up'" },
    'columns-still': twoColumns(),
    // A list that begins at its foot: it is scrolled upwards from 0, so its top lies below 0
    reverse: { css: `${FOOT} #foot.up { height: 80px } #box { height: 844px; overflow-y: auto; display: flex; flex-direction: column-reverse }`, top: '<div id="foot"></div>', tapped: "if (box.scrollTop < -100) foot.className = 'up'" },
    // A list that goes back to its top whenever it is scrolled
    held: { css: '#box { height: 635px; overflow-y: auto }', built: "box.addEventListener('scroll', () => { if (box.scrollTop) box.scrollTop = 0; });" },
    // A row that is hidden before the first tap comes with it
    shown: { built: "list.lastElementChild.style.display = 'none';", tapped: "list.lastElementChild.style.display = 'flex'" },
    // A row that is not there before the first tap comes with it
    added: { tapped: "if (taps === 1) list.insertAdjacentHTML('beforeend', '<div class=\"row\">New<output>0</output><button class=\"plus\">+</button></div>')" },
    // The list stands in the slot of a web component, and the box around the slot scrolls
    slot: { css: `${FOOT} #foot.up { height: 80px }`, top: '<div id="foot"></div>', built: "const host = document.createElement('x-list'); box.before(host); host.attachShadow({ mode: 'open' }).innerHTML = '<div style=\"height:844px;overflow-y:auto\"><slot></slot></div>'; host.append(box);", tapped: "if (document.querySelector('x-list').shadowRoot.firstChild.scrollTop > 100) foot.className = 'up'" },
    // A fixed box inside something with a transform moves with the page. The foot lies above it, though it comes first in the page
    moved: { css: `${FOOT} #foot.up { height: 80px; z-index: 1 } #wrap { transform: translateZ(0); height: 1800px } #sheet { position: fixed; left: 0; right: 0; top: 0 }`, top: '<div id="foot"></div>', built: "const wrap = document.createElement('div'), sheet = document.createElement('div'); wrap.id = 'wrap'; sheet.id = 'sheet'; box.before(wrap); wrap.append(sheet); sheet.append(box);", tapped: "if (scrollY > 100) foot.className = 'up'" },
    // Without a doctype, html and body as high as the window and both free to scroll: the document names no scrolling element
    quirks: { doctype: '', css: `${FOOT} #foot.up { height: 80px } html { height: 100%; overflow-y: auto } body { height: 100%; overflow-y: auto }`, top: '<div id="foot"></div>', tapped: "if (document.body.scrollTop > 100) foot.className = 'up'" },
    // What scrolls inside a details element is no box the tool can find, and the page has nothing to scroll
    details: { css: 'details::details-content { height: 800px; overflow-y: auto }', built: "const details = document.createElement('details'); details.open = true; box.before(details); details.append(box);" },
    // A box that only the page's own button moves, in a page that scrolls a little: the page can be scrolled, those rows cannot
    locked: { css: '#box { height: 780px; overflow: hidden } #under { height: 400px }', built: "box.insertAdjacentHTML('afterend', '<button onclick=\"box.scrollBy(0, 300)\">Down</button><div id=\"under\"></div>');" },
  };
  for (const [name, more] of Object.entries(PAGES)) writeFileSync(`${site}/${name}.html`, tapPage(more));
  const server = await serve(site, 5830, { next: true });
  let browser;
  let open = false;
  const close = async () => { if (open) { open = false; await browser.close(); } };
  const address = (name) => `${server.address}${name}.html`;
  const run = (name, more = {}) => checkTaps({ address: address(name), rows: '.row', plus: '.plus', count: 'output', sizes: ['390x844'], places: ['top'], patience: 300, browser, scratch: folder, ...more });
  // What a row proves something with: the plain check that somebody would write first finds nothing wrong on that page
  const simple = async (name) => {
    const context = await browser.newContext();
    try {
      const page = await browser.page({ context, width: 390, height: 844, touch: true });
      await page.open(address(name));
      const at = await page.evaluate("(() => { const r = document.querySelector('.plus').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })()");
      for (let i = 0; i < 3; i++) { await page.clickAt(...at); await page.quiet({ ms: 200, status: false }); }
      const count = await page.evaluate("Number(document.querySelector('output').textContent)");
      assert.equal(count, 3, `the plain check of ${name} did not pass`);
      return `the plain check counts ${count}`;
    } finally { await browser.closeContext(context); }
  };
  // Each case that is not good as words, such as "top/above/lowest lost+moved"
  const named = (report) => report.notGood.map((e) => `${e.height}/${e.row} ${e.kinds.join('+')}`).sort();
  const all = (heights, kinds, rows = ['first', 'middle', 'lowest']) => heights.flatMap((h) => rows.map((r) => `${h}/${r} ${kinds}`)).sort();
  try {
    browser = await startEdge({ scratch: folder });
    open = true;
    await check('taps.mjs: rows that stand still, one of them "0 of 1", are good at every place, height and row', async () => {
      const r = await run('still', { places: ['top', 'middle', 'end'] });
      assert.deepEqual([tapsExit(r), r.errors, named(r), r.cases.tried, r.cases.good, r.tried], [0, [], [], 27, 27, { sizes: ['390x844'], places: ['top', 'middle', 'end'] }]);
    });
    await check('taps.mjs names a line that comes above the rows: the first row lost and moved, every other lost, neighbour and moved', async () => {
      const r = await run('line');
      assert.deepEqual([tapsExit(r), r.errors, named(r)], [1, [], [...all(['middle', 'above', 'below'], 'lost+moved', ['first']), ...all(['middle', 'above', 'below'], 'lost+neighbour+moved', ['middle', 'lowest'])].sort()]);
      const one = r.notGood.find((e) => e.row === 'lowest' && e.height === 'middle');
      assert.deepEqual([one.counts, one.edges[1] - one.edges[0], one.neighbours.length, one.neighbours[0].counts], [[0, 1, 1, 1], 60, 1, [0, 0, 1, 2]]);
    });
    await check('taps.mjs names a foot that grows over the lowest row, and that row only', async () => {
      const told = await simple('foot');
      const r = await run('foot');
      assert.deepEqual([tapsExit(r), r.errors, named(r)], [1, [], all(['middle', 'above', 'below'], 'lost', ['lowest'])]);
      return told;
    });
    for (const [what, page, words] of [['the next one', 'columns', /^Row 1\d /], ['the one before it, which stands where the strip begins', 'columns-second', /^Row 3\d /]]) await check(`taps.mjs stays with the column a visitor sees, though it looks at the rows of ${what}: the foot over its lowest row is named`, async () => {
      const r = await run(page, { places: ['middle', 'end'] });
      assert.deepEqual([tapsExit(r), r.errors, [...new Set(named(r))]], [1, [], all(['middle', 'above', 'below'], 'lost', ['lowest'])]);
      assert(r.notGood.every((e) => words.test(e.words)), r.notGood.map((e) => e.words).join('; '));
    });
    await check('taps.mjs: two columns side by side, nothing in the way, are good', async () => {
      const r = await run('columns-still', { places: ['middle', 'end'] });
      assert.deepEqual([tapsExit(r), r.errors, named(r), r.cases.good], [0, [], [], 18]);
    });
    await check('taps.mjs says that the row is gone when a button on the foot takes the box away', async () => {
      const told = await simple('away');
      const r = await run('away', { box: "document.querySelector('#box')" });
      assert.deepEqual([tapsExit(r), r.errors, named(r)], [1, [], all(['middle', 'above', 'below'], 'lost', ['lowest'])]);
      assert(r.notGood.every((e) => e.gone && /^button "Away"$/.test(e.at)), JSON.stringify(r.notGood[0]));
      return told;
    });
    await check('taps.mjs names rows that move 22 px down: moved in every case, and above the middle also lost and neighbour', async () => {
      const told = await simple('down');
      const answer = (first) => [...all(['middle', 'below'], 'moved'), `above/first ${first}`, 'above/lowest lost+neighbour+moved', 'above/middle lost+neighbour+moved'].sort();
      const mouse = await run('down', { sizes: ['390x844:mouse'] });
      assert.deepEqual([tapsExit(mouse), mouse.errors, named(mouse)], [1, [], answer('lost+moved')]);
      // Above the first row no plus lies once the rows have moved: a finger tap there Edge puts on the plus 9 px below (README), so it counts
      const r = await run('down');
      assert.deepEqual([tapsExit(r), r.errors, named(r)], [1, [], answer('moved')]);
      return told;
    });
    await check('taps.mjs names a title that takes a second line at 375 px only, after the first tap', async () => {
      const told = await simple('title');
      const r = await run('title', { sizes: ['375x812', '390x844'] });
      assert.deepEqual([tapsExit(r), r.errors, [...new Set(r.notGood.map((e) => e.size))], r.notGood.length], [1, [], ['375x812'], 9]);
      assert(r.notGood.every((e) => e.kinds.includes('moved')), JSON.stringify(named(r)));
      return told;
    });
    await check('taps.mjs: a plus that is disabled after the second tap is "not measured", not "lost"', async () => {
      const r = await run('off');
      assert.deepEqual([tapsExit(r), r.errors, named(r), r.notGood[0].why], [2, [], all(['middle', 'above', 'below'], 'not measured'), 'the plus is, or becomes, disabled']);
    });
    await check('taps.mjs: a plus 20 px high is good on its middle and "not measured" 15 px off it', async () => {
      const told = await simple('small');
      const r = await run('small');
      assert.deepEqual([tapsExit(r), r.errors, named(r), r.cases.good], [2, [], all(['above', 'below'], 'not measured'), 3]);
      return told;
    });
    await check('taps.mjs: a box whose edge cuts the lowest plus 5 px below its middle, rows standing still, is good', async () => {
      const r = await run('cut', { box: "document.querySelector('#box')", places: ['top', 'middle', 'end'] });
      assert.deepEqual([tapsExit(r), r.errors, named(r), r.cases.good], [0, [], [], 27]);
    });
    await check('taps.mjs: a page without rows is an error', async () => {
      const r = await run('none');
      assert.deepEqual([tapsExit(r), r.cases.good, r.complete], [2, 0, false]);
      assert.match(r.errors[0].error, /there is no row/);
    });
    await check('taps.mjs ends with 2 when rows have no count, and says how many would not be tried', async () => {
      const r = await run('bare');
      assert.deepEqual([tapsExit(r), r.cases.good, r.complete], [2, 0, false]);
      assert.match(r.errors[0].error, /^21 of 30 rows have no plus or no count/);
    });
    await check('taps.mjs: another row whose count is no number is "not measured", not good', async () => {
      const r = await run('unread');
      assert.deepEqual([tapsExit(r), r.errors, named(r), r.cases.good], [2, [], all(['middle', 'above', 'below'], 'not measured'), 0]);
    });
    await check('taps.mjs: rows built anew at each tap, the next one counting too, are "not measured", not good', async () => {
      const r = await run('anew');
      assert.deepEqual([tapsExit(r), r.errors, named(r), r.cases.good], [2, [], all(['middle', 'above', 'below'], 'not measured'), 0]);
    });
    await check('taps.mjs scrolls what scrolls the rows, also the page around a --box: a foot that shows only then is named', async () => {
      const lost = ['end', 'middle'].flatMap((place) => ['above', 'below', 'middle'].map((height) => `${place}/${height}/lowest lost`));
      for (const box of [undefined, "document.querySelector('#box')"]) {
        const r = await run('later', { box, places: ['top', 'middle', 'end'] });
        assert.deepEqual([tapsExit(r), r.errors, r.notGood.map((e) => `${e.place}/${e.height}/${e.row} ${e.kinds.join('+')}`).sort()], [1, [], lost], box ? 'with --box' : 'without --box');
      }
    });
    // Every case of three places, as "middle/below/lowest lost"
    const PLACED = ['top', 'middle', 'end'];
    const placed = (report) => report.notGood.map((e) => `${e.place}/${e.height}/${e.row} ${e.kinds.join('+')}`).sort();
    const lowestLost = (places) => places.flatMap((place) => ['above', 'below', 'middle'].map((height) => `${place}/${height}/lowest lost`)).sort();
    for (const [name, box, places, words] of [
      ['nested', "document.querySelector('#box')", ['middle', 'end'], 'a list in two boxes that scroll, the foot coming only when the outer one is scrolled'],
      ['body', undefined, ['middle', 'end'], 'a body that scrolls while the page does not'],
      ['sideways', "document.querySelector('#box')", ['middle', 'end'], 'a box made for sideways scrolling, 3 px too low, in a page that scrolls'],
      ['two', "document.querySelector('#box')", ['middle', 'end'], 'rows in two lists, the second of which scrolls'],
      ['reverse', "document.querySelector('#box')", ['top', 'middle'], 'a list that begins at its foot'],
      ['slot', "document.querySelector('#box')", ['middle', 'end'], 'a list in the slot of a web component that scrolls'],
      ['moved', "document.querySelector('#box')", ['middle', 'end'], 'a fixed box inside a transformed one, which moves with the page'],
      ['quirks', undefined, ['middle', 'end'], 'a page without a doctype, whose body scrolls'],
    ]) {
      await check(`taps.mjs scrolls all that scrolls the rows, to its real way: ${words}`, async () => {
        const r = await run(name, { box, places: PLACED });
        assert.deepEqual([tapsExit(r), r.errors, placed(r)], [1, [], lowestLost(places)]);
      });
    }
    await check('taps.mjs ends with 2 for a place that the page does not stay at, and tries the others', async () => {
      const r = await run('held', { box: "document.querySelector('#box')", places: PLACED });
      assert.deepEqual([tapsExit(r), r.cases.tried, r.cases.good, r.complete, r.errors.map((e) => e.place)], [2, 27, 9, false, ['middle', 'end']]);
      for (const e of r.errors) assert.match(e.error, /does not stay where it was scrolled to/);
    });
    for (const [name, words] of [
      ['details', 'the content of a details element, in a page with nothing to scroll'],
      ['locked', 'a box that only a button moves, in a page that does scroll'],
    ]) {
      await check(`taps.mjs ends with 2, not good, when rows lie out of view and nothing is found that scrolls them: ${words}`, async () => {
        const r = await run(name, { box: "document.querySelector('#box')", places: PLACED });
        assert.deepEqual([tapsExit(r), r.cases.tried, r.cases.good, r.complete, r.errors.map((e) => e.place)], [2, 27, 9, false, ['middle', 'end']]);
        for (const e of r.errors) assert.match(e.error, /rows lie out of view and nothing was found that scrolls them/);
      });
    }
    await check('taps.mjs: a row that comes with a tap, hidden before or new, is "not measured", not good', async () => {
      for (const name of ['shown', 'added']) {
        const r = await run(name, { places: PLACED });
        assert.deepEqual([tapsExit(r), r.errors, r.cases.good, r.cases['not measured'], r.notGood[0]?.why], [2, [], 0, 27, 'a row shows that did not show before the first tap'], name);
      }
    });
    // The command starts a browser of its own, and the other row holds the second place
    await close();
    await check('taps.mjs as a command ends with 2 for a page without rows, and takes --box, --script, --before and --size', async () => {
      writeFileSync(`${site}/state.js`, 'document.title = "script";');
      writeFileSync(`${site}/early.js`, 'window.early = 1;');
      const r = await works('taps', address('none'), '--rows', '.row', '--plus', '.plus', '--count', 'output', '--box', "document.querySelector('#box')", '--script', `${site}/state.js`, '--before', `${site}/early.js`, '--size', '390x844', '--scratch', folder);
      assert.deepEqual([r.code, r.answer.tried.sizes, r.answer.outside, r.answer.browser.left], [2, ['390x844'], [], 0]);
      assert.match(r.answer.errors[0].error, /there is no row/);
    });
  } finally { await close(); await server.close(); }
}

/* ---- changes.mjs ---- */

// A small site: a team page, a page whose roster comes out of storage under a random id, and pictures drawn by script
const teamPage = (one, two, more = '') => `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Team</title><link rel="icon" href="data:,"></head><body><h1>Team</h1><div><img src="${one}" width="40" height="40" alt=""><b>Leader</b></div><div><img src="${two}" width="40" height="40" alt=""><b>Gunner</b></div>${more}</body></html>`;
const picture = (colour) => `<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40"><rect width="40" height="40" fill="${colour}"/></svg>`;
const ROSTER = (file) => `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Roster</title><link rel="icon" href="data:,"></head><body><h1>Rosters</h1><div id="list"></div><script>
setTimeout(() => { const id = localStorage.getItem('roster'); if (id) list.innerHTML = '<a href="roster.html#' + id + '">My Kasrkin</a><img src="${file}" width="40" height="40" alt="">'; }, 700);
</script></body></html>`;

async function changes(folder, at) {
  for (const [name, act] of CASES) await check(`changes.mjs: ${name}`, act);
  const [OLD, NEW, KEPT] = ['img/old.svg', 'img/new.svg', 'img/kept.svg'];
  const site = (name, files) => {
    const place = `${at}/changes/${name}`;
    const all = { 'team.html': teamPage(OLD, KEPT), 'same.html': teamPage(KEPT, KEPT), 'roster.html': ROSTER(OLD), 'img/old.svg': picture('#336699'), 'img/new.svg': picture('#993333'), 'img/kept.svg': picture('#339933'), ...files };
    for (const [f, text] of Object.entries(all)) { mkdirSync(join(place, f, '..'), { recursive: true }); writeFileSync(join(place, f), text); }
    return place;
  };
  const FILL = "localStorage.setItem('roster', 'roster_' + crypto.randomUUID())";
  const raw = () => ({
    groups: [{ sizes: ['390x844'], looks: ['team.html', { at: 'same.html', shows: 'Gunner' }] }, { sizes: ['390x844'], fill: { at: 'same.html', script: FILL }, looks: [{ name: 'my roster', at: 'roster.html', shows: 'My Kasrkin' }] }],
    pictures: [{ from: OLD, to: NEW, on: ['team.html', 'my roster'] }],
  });
  const good = { 'team.html': teamPage(NEW, KEPT), 'roster.html': ROSTER(NEW) };
  const older = site('older', {});
  let browser;
  let open = false;
  const close = async () => { if (open) { open = false; await browser.close(); } };
  const run = (newer, change = () => {}) => { const p = raw(); change(p); return compareChanges({ a: older, b: newer, plan: readPlan(p), browser, scratch: folder, port: 5860, out: 'selftest-changes' }); };
  const told = (r) => [changesExit(r), r.wrong.map((w) => `${w.look}: ${w.kind === 'unexpected' ? w.what : w.kind}`).sort(), r.errors.length];
  try {
    browser = await startEdge({ scratch: folder });
    open = true;
    await check('changes.mjs in the browser: the expected change on two pages, one of them behind a roster with a random id, and nothing on the third', async () => {
      const r = await run(site('good', good));
      assert.deepEqual([told(r), r.looks, r.changes[0].looks, r.changes[0].shown], [[0, [], 0], { planned: 3, taken: 3, changed: 2, same: 1 }, 2, 2]);
    });
    // Each: what is planted, the files, the wrongs it must name
    const plants = [
      ['nothing at all', {}, ['my roster: missing', 'my roster: still', 'team.html: missing', 'team.html: still']],
      ['an old picture back on a second card', { ...good, 'team.html': teamPage(NEW, KEPT, `<img src="${OLD}" width="40" height="40" alt="">`) }, ['team.html: html', 'team.html: pictures shown', 'team.html: still']],
      ['a card that changed and should not', { ...good, 'team.html': teamPage(NEW, NEW) }, ['team.html: html', 'team.html: pictures shown']],
      ['other bytes under the same name', { ...good, 'img/kept.svg': picture('#339934') }, ['same.html: picture with the same name and other bytes', 'same.html: picture with the same name and other bytes', 'team.html: picture with the same name and other bytes']],
      ['a console error', { ...good, 'same.html': teamPage(KEPT, KEPT).replace('</body>', '<script>console.error("oh")</script></body>') }, ['same.html: console error', 'same.html: html']],
    ];
    for (const [what, files, expected] of plants) await check(`changes.mjs in the browser names ${what}`, async () => assert.deepEqual(told(await run(site('planted', files))), [1, expected, 0]));
    await check('changes.mjs in the browser: the height of the top bar, written on the second look only, does not make the older build one that moves', async () => {
      // Counted in what the page stores. The newer build has a real fault, so the look is taken a second time
      const late = { 'bar.js': "localStorage.b = Number(localStorage.b ?? 0) + 1; if (localStorage.b == 2) document.querySelector('h1').setAttribute('style', '--kt-bar: 48px;');" };
      const page = (...cards) => teamPage(...cards).replace('</body>', '<script src="bar.js"></script></body>');
      const [a, b] = [site('bar-older', { ...late, 'same.html': page(KEPT, KEPT) }), site('bar-newer', { ...good, ...late, 'same.html': page(NEW, KEPT) })];
      const r = await compareChanges({ a, b, plan: readPlan(raw()), browser, scratch: folder, port: 5860, out: 'selftest-changes' });
      assert.deepEqual(told(r), [1, ['same.html: html', 'same.html: pictures shown'], 0]);
    });
    await check('changes.mjs in the browser: a new picture that is not on the server is named', async () => {
      const place = site('gone', good);
      rmSync(`${place}/img/new.svg`);
      const r = await run(place);
      assert.equal(changesExit(r), 1);
      assert(r.wrong.some((w) => w.what === 'picture that did not load'), JSON.stringify(told(r)));
    });
    // Edge asks for a lazy picture only when it comes near the window: without `scrollThrough` it never loads: the new picture is named as one that did not load (1)
    await check('changes.mjs in the browser: a lazy picture at the end of a page 12,000 points high is loaded and compared', async () => {
      const tall = (file) => teamPage(KEPT, KEPT, `<div style="height:12000px"></div><img src="${file}" loading="lazy" width="40" height="40" alt="">`);
      const base = site('tall-older', { 'team.html': tall(OLD) });
      const p = raw();
      p.groups = [{ sizes: ['390x844'], looks: ['team.html'] }];
      p.pictures[0].on = ['team.html'];
      const r = await compareChanges({ a: base, b: site('tall-newer', { 'team.html': tall(NEW) }), plan: readPlan(p), browser, scratch: folder, port: 5860, out: 'selftest-changes' });
      assert.deepEqual([told(r), r.errors, r.changes[0].shown], [[0, [], 0], [], 1]);
    });
    await check('changes.mjs in the browser: a replaced picture that a style file still shows as a ground is named, also where the HTML may keep it once', async () => {
      const page = (first) => teamPage(first, OLD, '<link rel="stylesheet" href="look.css"><p id="g">Ground</p>');
      const ground = (file) => `#g { height: 30px; background-image: url("${file}") }`;
      const base = site('ground-older', { 'team.html': page(OLD), 'look.css': ground(OLD) });
      const p = raw();
      p.groups = [{ sizes: ['390x844'], looks: ['team.html'] }];
      p.pictures[0].on = ['team.html'];
      p.stays = [{ what: OLD, on: ['team.html'], times: 1 }];
      const go = (file) => compareChanges({ a: base, b: site('ground-newer', { 'team.html': page(NEW), 'look.css': ground(file) }), plan: readPlan(p), browser, scratch: folder, port: 5860, out: 'selftest-changes' });
      const good = await go(NEW);
      assert.deepEqual([told(good), good.changes[0].html, good.changes[0].shown], [[0, [], 0], 1, 2]);
      const left = await go(OLD);
      assert.deepEqual([told(left), left.wrong[0].times, left.wrong[0].mayStay], [[1, ['team.html: still'], 0], 2, 1]);
    });
    await check('changes.mjs in the browser: what a text box, a tick box and a list hold is compared, each by itself', async () => {
      const page = (file) => teamPage(file, KEPT, '<input id="t"><input type="checkbox" id="c"><select id="s"><option>One</option><option>Two</option></select><script src="n.js"></script>');
      const holds = (words, tick, choice) => `document.querySelector('#t').value = '${words}'; document.querySelector('#c').checked = ${tick}; document.querySelector('#s').selectedIndex = ${choice};`;
      const base = site('fields-older', { 'team.html': page(OLD), 'n.js': holds('Kasrkin', false, 0) });
      const p = raw();
      p.groups = [{ sizes: ['390x844'], looks: ['team.html'] }];
      p.pictures[0].on = ['team.html'];
      for (const [what, code, ...now] of [['the same', 0, 'Kasrkin', false, 0], ['text', 1, 'Kommandos', false, 0], ['tick', 1, 'Kasrkin', true, 0], ['list', 1, 'Kasrkin', false, 1]]) {
        const r = await compareChanges({ a: base, b: site('fields-newer', { 'team.html': page(NEW), 'n.js': holds(...now) }), plan: readPlan(p), browser, scratch: folder, port: 5860, out: 'selftest-changes' });
        assert.deepEqual([changesExit(r), [...new Set(r.wrong.map((w) => w.what))], r.errors], [code, code ? ['what a field holds'] : [], []], what);
      }
    });
    await check('changes.mjs in the browser: a roster that is not there, or a fill that fails, is not looked at', async () => {
      const newer = site('good', good);
      const empty = await run(newer, (p) => { p.groups[1].fill.script = '1'; });
      assert.deepEqual([changesExit(empty), empty.looks.taken, /never showed "My Kasrkin"/.test(empty.errors[0].error)], [2, 2, true]);
      const failed = await run(newer, (p) => { p.groups[1].fill.script = "(() => { throw new Error('no room') })()"; });
      assert.deepEqual([changesExit(failed), failed.looks.taken, /could not be filled.*no room/.test(failed.errors[0].error)], [2, 2, true]);
    });
    await check('changes.mjs in the browser: a page that is wrong every time is wrong, one that is wrong on the first look only is not looked at', async () => {
      // The same HTML on both builds; what the page says comes from a script file
      const page = (one) => teamPage(one, KEPT, '<p id="n"></p><script src="n.js"></script>');
      const says = (words) => `document.querySelector('#n').textContent = ${words}`;
      const base = site('older-says', { 'team.html': page(OLD), 'n.js': says("'Calm'") });
      const p = raw();
      p.groups = [{ sizes: ['390x844'], looks: ['team.html'] }];
      p.pictures[0].on = ['team.html'];
      const code = async (name, words) => changesExit(await compareChanges({ a: base, b: site(name, { 'team.html': page(NEW), 'n.js': says(words) }), plan: readPlan(p), browser, scratch: folder, port: 5860, out: 'selftest-changes' }));
      assert.equal(await code('calm', "'Calm'"), 0);
      assert.equal(await code('chance', 'String(Math.random())'), 1);
      // Chance on both builds is no change of the newer one
      writeFileSync(join(base, 'n.js'), says('String(Math.random())'));
      assert.equal(await code('both', 'String(Math.random())'), 2);
      writeFileSync(join(base, 'n.js'), says("'Calm'"));
      assert.equal(await code('once', "localStorage.getItem('seen') ? 'Calm' : (localStorage.setItem('seen', 1), 'First')"), 2);
    });
    // The command starts a browser of its own, and the other row holds the second place
    await close();
    await check('changes.mjs as a command ends with 0, 1 and 2, and reads the scripts beside its plan', async () => {
      const file = `${at}/changes/plan.json`;
      const p = raw();
      p.groups[1].fill.script = 'fill.js';
      writeFileSync(`${at}/changes/fill.js`, FILL);
      writeFileSync(file, JSON.stringify(p));
      const go = (newer, plan = file) => command('changes', older, newer, '--plan', plan, '--out', 'selftest-changes', '--scratch', folder);
      const ok = await go(site('good', good));
      assert.deepEqual([ok.code, ok.answer.looks.taken, ok.answer.outside, ok.answer.browser.left], [0, 3, [], 0]);
      assert.equal((await go(older)).code, 1, 'the older build twice: nothing changed');
      writeFileSync(`${at}/changes/empty.json`, JSON.stringify({ ...p, groups: [] }));
      const none = await go(site('good', good), `${at}/changes/empty.json`);
      assert.deepEqual([none.code, /empty list/.test(none.answer.error)], [2, true]);
    });
  } finally { await close(); }
}

/* ---- Taps close after one another, and swipes ---- */

async function fingers(folder, at) {
  const site = `${at}/fingers`;
  mkdirSync(site, { recursive: true });
  // Each page writes down itself what came: the time of the press by its own clock, the place, and how many clicks its button took
  const page = (script = '', body = '<button id="t">Turn plus</button>') => `${PLAIN}<style>body{margin:0;height:4000px} #t{display:block;width:300px;height:120px;touch-action:manipulation}</style>${body}<script>
    const own = [], done = []; let clicks = 0;
    ${script}
    addEventListener('pointerdown', (e) => own.push([performance.timeOrigin + e.timeStamp, e.clientX, e.clientY]), true);
    document.querySelector('#t').addEventListener('click', () => { clicks++; });</script>`;
  // As the site does it: at the window, before anything else hears of it
  const RULE = "let last = -1e9; for (const type of ['pointerdown', 'click']) addEventListener(type, (e) => { if (type === 'pointerdown') own.push([performance.timeOrigin + e.timeStamp, e.clientX, e.clientY]); if (e.timeStamp - last < 350) { e.stopImmediatePropagation(); e.preventDefault(); } if (type === 'click') last = e.timeStamp; }, true);";
  // Its clock puts the second press 200 ms later than it came, as a busy PC can
  const LATER = "const { get } = Object.getOwnPropertyDescriptor(Event.prototype, 'timeStamp'); Object.defineProperty(Event.prototype, 'timeStamp', { get() { return get.call(this) + (own.length ? 200 : 0); } });";
  const PAGES = { plain: page(), rule: page(RULE).replace(/\n    addEventListener\('pointerdown'.*\n/, '\n'), away: page('', '<a id="t" href="next.html">To the next page</a>'), next: page('', '<button id="t">On the next page</button>'), late: page(LATER), prevents: page("document.addEventListener('touchstart', (e) => e.preventDefault(), { passive: false });"),
    // The button of another page inside this one: this page hears nothing of a press there
    frame: page('', '<iframe id="t" src="plain.html" style="border:0"></iframe>'),
    // Nothing scrolls, so every move of the finger is told: `ys` holds where it was
    moves: page("const ys = []; addEventListener('touchmove', (e) => { e.preventDefault(); ys.push(e.touches[0].clientY); }, { passive: false });") };
  for (const [name, html] of Object.entries(PAGES)) writeFileSync(`${site}/${name}.html`, html);
  const server = await serve(site, 5890, { next: true });
  let browser;
  const AT = { x: 100, y: 60 };
  try {
    browser = await startEdge({ scratch: folder });
    const p = await browser.page({ context: await browser.newContext(), ...readSize('390x844') });
    const open = (name) => p.open(`${server.address}${name}.html`);
    const own = () => p.evaluate('({ own, clicks })');
    /** Until the page heard them as far apart as asked: on a busy PC two taps can come late, and that is no fault. */
    const inTime = async (name, options) => { for (let i = 0; ; i++) { await open(name); const r = await tapAt(p, AT, options); if (r.measured || i > 20) return r; } };
    await check('fingers.mjs: nobody listens before watch, and a window without touch takes no finger', async () => {
      await open('plain');
      await refuses(() => tapAt(p, AT), /call watch\(page\) before the page is opened/);
      const mouse = await browser.page({ context: await browser.newContext(), ...readSize('1366x1024') });
      await watch(mouse);
      for (const act of [() => tapAt(mouse, AT), () => swipe(mouse, 100)]) await refuses(act, /This window takes no finger/);
      await browser.closeContext(mouse.context);
      await refuses(() => swipe(p, 700), /no room for 700 px in a window 844 px high: at most 590/);
      await watch(p);
      await watch(p); // Once more changes nothing: each press is still noted once
    });
    await check('fingers.mjs: two taps 0.15 s apart where the page refuses the second within 0.35 s: both heard, the second refused, the gap is the one the page itself saw', async () => {
      const r = await inTime('rule', { under: 350 });
      const page_ = await own();
      assert.deepEqual([r.measured, r.heard.map((h) => [h.x, h.y, h.words, h.page, h.refused, h.noClick]), page_.clicks], [true, [[100, 60, 'Turn plus', 'rule.html', undefined, undefined], [100, 60, 'Turn plus', 'rule.html', true, undefined]], 1]);
      const seen = page_.own[1][0] - page_.own[0][0];
      assert(Math.abs(r.gaps[0] - seen) <= 0.1 && r.heard[1].time === r.gaps[0] && r.heard[0].time === 0, `${r.gaps} against ${seen}`);
      return `${r.gaps[0]} ms apart`;
    });
    await check('fingers.mjs: the same on a page without that rule: both heard, none refused', async () => {
      const r = await inTime('plain', { under: 350 });
      assert.deepEqual([r.measured, r.heard.map((h) => h.refused), (await own()).clicks], [true, [undefined, undefined], 2]);
    });
    await check("fingers.mjs: the gaps are those of the page's own clock, not those between the sendings", async () => {
      await open('late');
      const r = await tapAt(p, AT, { at: [0, 150] });
      const { own: [a, b] } = await own();
      assert(Math.abs(r.gaps[0] - (b[0] - a[0])) <= 0.1 && r.gaps[0] - (r.sent[1].time - r.sent[0].time) > 100, `${r.gaps} against ${b[0] - a[0]}, sent ${r.sent.map((s) => s.time)}`);
      return `sent ${r.sent[1].time - r.sent[0].time} ms apart, heard ${r.gaps[0]}`;
    });
    await check('fingers.mjs: taps half a second apart that had to be under 0.35 s, or too close for `over`, are not measured', async () => {
      await open('plain');
      const far = await tapAt(p, AT, { at: [0, 500], under: 350 });
      assert.deepEqual([far.measured, far.heard.length, far.gaps[0] > 350], [false, 2, true]);
      await open('plain');
      assert.equal((await tapAt(p, AT, { at: [0, 50], over: 5000 })).measured, false);
      await open('plain');
      assert.equal((await tapAt(p, AT, { at: [0, 500], over: 350 })).measured, true);
    });
    await check('fingers.mjs: the second tap 15 px aside is where the page itself saw it', async () => {
      await open('plain');
      const r = await tapAt(p, AT, { at: [0, 400], aside: [0, 15] });
      assert.deepEqual([r.measured, r.heard.map((h) => [h.x, h.y]), r.sent.map((s) => [s.x, s.y])], [true, [[100, 60], [115, 60]], [[100, 60], [115, 60]]]);
      assert.deepEqual((await own()).own.map(([, x, y]) => [x, y]), r.heard.map((h) => [h.x, h.y]));
    });
    await check('fingers.mjs: a first tap that opens another page: both taps, each with its page, and only those of this call', async () => {
      await open('away');
      const r = await tapAt(p, AT, { at: [0, 1000] });
      assert.deepEqual([r.measured, r.heard.map((h) => [h.page, h.words, h.refused])], [true, [['away.html', 'To the next page', undefined], ['next.html', 'On the next page', undefined]]]);
      const again = await tapAt(p, AT, { at: [0] });
      assert.deepEqual([again.measured, again.heard.length, again.heard[0].page], [true, 1, 'next.html']);
    });
    await check('fingers.mjs: presses that the page did not hear, on a button inside a frame: not measured, though the button took them', async () => {
      await open('frame');
      const r = await tapAt(p, AT, { at: [0, 400] });
      assert.deepEqual([r.measured, r.sent.length, r.heard, r.gaps, await p.evaluate("document.querySelector('#t').contentWindow.eval('clicks')")], [false, 2, [], [], 2]);
    });
    await check('fingers.mjs: three taps: each gap is counted from the tap before', async () => {
      await open('plain');
      const r = await tapAt(p, AT, { at: [0, 400, 800] });
      const { own: [a, b, c] } = await own();
      assert.deepEqual([r.measured, r.heard.length, r.gaps.length], [true, 3, 2]);
      for (const [i, seen] of [b[0] - a[0], c[0] - b[0]].entries()) assert(Math.abs(r.gaps[i] - seen) <= 0.1, `gap ${i + 1}: ${r.gaps[i]} against ${seen}`);
    });
    await check('fingers.mjs: a trembling swipe goes back again and again, a steady one never', async () => {
      const told = [];
      for (const by of [400, -400]) for (const tremble of [0, 12]) {
        await open('moves');
        await swipe(p, by, { tremble, hold: true });
        await sleep(300);
        const ys = await p.evaluate('ys');
        const back = ys.slice(1).map((y, i) => (y - ys[i]) * Math.sign(by)).filter((d) => d > 0.5);
        // The browser may put two moves of a busy moment together, so not all 12 need to come
        assert(ys.length >= 8 && (tremble ? back.length >= 6 && back.every((d) => d < 12.5) : !back.length), `${by} px, trembling ${tremble}: ${ys.length} moves, back by ${back.map(Math.round)}`);
        told.push(back.length);
      }
      return told.join(', ');
    });
    await check('fingers.mjs: a press of which no click came says so', async () => {
      await open('prevents');
      const r = await tapAt(p, AT, { at: [0] });
      assert.deepEqual([r.heard.map((h) => [h.noClick, h.refused]), (await own()).clicks], [[[true, undefined]], 0]);
    });
    await check('fingers.mjs: a swipe up and down, steady and trembling by 12 px, moves the page the right way and makes no click', async () => {
      const told = [];
      for (const tremble of [0, 12]) for (const by of [400, -400]) {
        await open('plain');
        await p.evaluate("scrollTo({ top: 1500, behavior: 'instant' })");
        await swipe(p, by, { tremble, hold: true });
        await sleep(300);
        const moved = await p.evaluate('scrollY - 1500');
        // The first few points of a drag are the browser's own, to tell it from a tap
        assert(Math.sign(moved) === Math.sign(by) && Math.abs(moved) > 300 && Math.abs(moved) <= 400, `${by} px, trembling ${tremble}: it moved ${moved}`);
        assert.equal((await own()).clicks, 0);
        told.push(Math.round(moved));
      }
      return told.join(', ');
    });
    await check('fingers.mjs: done takes away what was kept, and nothing is noted after it', async () => {
      await open('plain');
      await tapAt(p, AT, { at: [0] });
      const kept = () => p.evaluate('Object.keys(sessionStorage)');
      assert.deepEqual(await kept(), ['kt-fingers']);
      await done(p);
      await p.clickAt(AT.x, AT.y);
      await p.until('clicks === 2');
      assert.deepEqual(await kept(), []);
      await open('plain');
      await p.clickAt(AT.x, AT.y);
      await p.until('clicks === 1');
      assert.deepEqual([await kept(), (await dump(p)).data.sessionStorage], [[], {}]);
      await watch(p);
      await open('plain');
      assert.equal((await tapAt(p, AT, { at: [0] })).measured, true);
    });
  } finally {
    await browser?.close();
    await server.close();
  }
}

/* ---- The exit codes, which scripts go by ---- */

async function commands(folder, at) {
  const [a, b] = [build(`${at}/commands/a`), build(`${at}/commands/b`, { 'index.html': ['Seven', 'Eight'] })];
  const compare = (to, address) => works('pages', a, to, '--at', address, '--size', '390x844', '--out', 'selftest-commands', '--scratch', folder);
  await check('pages.mjs as a command ends with 0 for no difference, 1 for a difference, 2 for a page it could not look at', async () => {
    const [same, other, none] = [await compare(a, 'index.html'), await compare(b, 'index.html'), await compare(b, 'none.html')];
    assert.deepEqual([same.code, same.answer.differences.length, same.answer.compared.visits], [0, 0, 1]);
    assert.deepEqual([other.code, other.answer.kinds], [1, ['text: 1', 'html: 1', 'picture: 1']]);
    assert.deepEqual([none.code, none.answer.complete, none.answer.compared.visits], [2, false, 0]);
  });
  await check('pages.mjs --port serves the first folder on that port or a later one, and the second on a later one still', async () => {
    writeFileSync(`${a}/port.html`, '<!doctype html><title>Port</title><link rel="icon" href="low.svg"><p id="p">-</p><script>document.getElementById("p").textContent = location.port</script>');
    const from = await freePort(a, 5870);
    const { code, answer } = await works('pages', a, a, '--at', 'port.html', '--size', '390x844', '--port', String(from), '--out', 'selftest-commands', '--scratch', folder);
    const text = answer.differences.find((d) => d.kind === 'text');
    const [first, second] = [text?.a, text?.b].map(Number);
    assert.equal(code, 1);
    assert(first >= from && second > first, `${first} and ${second}, asked for ${from}`);
    return `${first} and ${second}`;
  });
  await check('pages.mjs, changes.mjs, targets.mjs and store.mjs as commands name a server of another label where people read, and end with the same code', async () => {
    const place = scratch(`${at}/commands/label`);
    const { address, pid, child } = await serveCommand(a, place);
    try {
      const what = `WARNING: ${address} is the server of ${place.slice(ROOT.length + 1)}, not yours: it serves ${slashes(a)}`;
      const same = await compare(address, 'index.html');
      assert.deepEqual([same.code, same.answer.differences, same.answer.notes], [0, [], [{ kind: 'served by somebody else', what }]]);
      assert.deepEqual(same.answer.browser.servers.map((s) => [s.what, s.foreign]), [[what, true]]);
      writeFileSync(`${at}/commands/plan.json`, JSON.stringify({ groups: [{ sizes: ['390x844'], looks: ['index.html'] }], texts: [{ from: 'Seven', to: 'Eight', on: ['index.html'] }] }));
      const changes = await works('changes', address, b, '--plan', `${at}/commands/plan.json`, '--port', '5860', '--out', 'selftest-commands', '--scratch', folder);
      assert.deepEqual([changes.code, changes.answer.wrong, changes.answer.notes.filter((x) => x.kind === 'served by somebody else').map((x) => x.note), changes.answer.browser.servers.length], [0, [], [what], 1]);
      const targets = await works('targets', address, '--at', 'index.html', '--size', '390x844', '--out', 'selftest-commands', '--scratch', folder);
      assert.deepEqual([targets.code, targets.answer.foreign], [0, [what]]);
      const own = await works('targets', a, '--at', 'index.html', '--size', '390x844', '--out', 'selftest-commands', '--scratch', folder);
      assert.deepEqual([own.code, 'foreign' in own.answer], [0, false]);
      const store = await works('store', 'dump', `${address}index.html`, '--out', `${at}/commands/who.json`, '--scratch', folder);
      assert.deepEqual([store.code, store.answer.servers.map((s) => s.what)], [0, [what]]);
    } finally { await stop(place, pid).catch(() => {}); child.kill(); }
  });
  await check('update.mjs as a command ends with 1 when the update does not arrive', async () => {
    const { code, answer } = await works('update', a, build(`${at}/commands/late`, { 'index.html': ['Seven', 'Eight'] }), '--at', 'index.html', '--port', '5785', '--out', 'selftest-commands', '--scratch', folder);
    assert.deepEqual([code, answer.wrong, answer.browser.guard.limits.processes], [1, ['second load after the update: the build is first, not the second'], readLimits(limits).processes]);
  });
  await check('edge.mjs as a command ends with 1 when the page asked for another host', async () => {
    writeFileSync(`${a}/calls.html`, '<!doctype html><title>Calls</title><link rel="icon" href="low.svg"><p>It calls.</p><img src="http://other.example.invalid/x.png" alt="">');
    const server = await serve(a, 5795, { next: true });
    try {
      const { code, answer } = await works('edge', `${server.address}calls.html`, '--scratch', folder);
      assert.deepEqual([code, answer.title, answer.outside.map((o) => o.url)], [1, 'Calls', ['http://other.example.invalid/x.png']]);
    } finally { await server.close(); }
  });
  await check('edge.mjs and store.mjs as commands: a loosened guard is loud, a dump and its differences', async () => {
    const server = await serve(a, 5795, { next: true });
    try {
      const seen = await works('edge', `${server.address}index.html`, '--max-memory', '75.1', '--scratch', folder);
      assert.deepEqual([seen.code, seen.answer.title, seen.answer.guard.LOOSENED], [0, 'One', [...(loose() ?? []), 'up to 75.1% of the memory instead of 75%']]);
      assert.match(seen.notes, /WARNING: the guard that keeps this PC from freezing is loosened/);
      const file = `${at}/commands/dump.json`;
      const dumped = await works('store', 'dump', `${server.address}index.html`, '--out', file, '--scratch', folder);
      assert.deepEqual([dumped.code, dumped.answer.counts.rows, dumped.answer.outside, dumped.answer.guard.LOOSENED], [0, 3, [], loose()]);
      const changed = `${at}/commands/changed.json`;
      writeFileSync(changed, readFileSync(file, 'utf8').replace('Kasrkin', 'Kommandos'));
      assert.equal((await command('store', 'diff', file, file)).code, 0);
      assert.equal((await command('store', 'diff', file, changed)).code, 1);
      // The offline cache: renamed is a note, one more is a difference, and a changed row is still named beside the note
      const data = JSON.parse(readFileSync(file, 'utf8'));
      const against = async (name, caches, text = JSON.stringify(data)) => {
        writeFileSync(`${at}/commands/${name}.json`, JSON.stringify({ ...JSON.parse(text), caches }));
        const r = await command('store', 'diff', file, `${at}/commands/${name}.json`);
        return [r.code, r.answer.differences.map((d) => d.path), (r.answer.notes ?? []).map((n) => n.kind)];
      };
      assert.deepEqual(await against('renamed', ['fixture-2']), [0, [], ['cache name']]);
      assert.deepEqual(await against('more', ['fixture-1', 'other']), [1, ['caches/1'], []]);
      assert.deepEqual(await against('both', ['fixture-2'], readFileSync(changed, 'utf8')), [1, ['indexedDB/fixture/tables/rosters/rows/r1/name'], ['cache name']]);
    } finally { await server.close(); }
  });
}

/* ---- All of it ---- */

const GROUPS = { guard, tools: plainTools, pages, lanes: severalAtOnce, driver, update, targets, commands, taps, changes, fingers };

await cli(import.meta, async (args) => {
  const { values, positionals } = parseArgs({ args, allowPositionals: true, options: { 'max-edge': { type: 'string' }, only: { type: 'string' } } });
  const groups = positionals.length ? positionals : Object.keys(GROUPS);
  const unknown = groups.filter((g) => !Object.hasOwn(GROUPS, g));
  if (unknown.length) throw new Error(`There is no group ${unknown.join(', ')}: the groups are ${Object.keys(GROUPS).join(', ')}`);
  if (values['max-edge'] !== undefined) limits.processes = readLimits({ processes: values['max-edge'] }).processes;
  if (values.only !== undefined && !values.only.trim()) throw new Error('Which checks? Give words of their names: --only "box over"');
  asked.only = values.only;
  if (loose()) say(`WARNING: every browser of this run may start beside ${loose().join('; ')}.`);
  const start = performance.now();
  const folder = scratch(process.env.KTDASH_CHECK ?? 'check-tools');
  const at = `${folder}/out/selftest`;
  const release = await take(`selftest-${folder.toLowerCase().replace(/\W+/g, '-')}`);
  if (!release) throw new Error(`Another self-test is running in ${folder}`);
  rmSync(at, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  mkdirSync(at, { recursive: true });
  const own = async () => { const { processes } = await look(); return withChildren(processes.find((p) => p.pid === process.pid), processes).filter((p) => p.pid !== process.pid); };
  const held = () => ({ records: recorded(folder).map((e) => e.pid), profiles: readdirSync(`${folder}/profiles`) });
  const before = held();
  // First of all, and without it nothing else: an Edge without these flags may sign in to Lawrence's account
  const safe = await check('every flag that keeps a browser signed out and off the network is there', () => flagsAreSafe(FLAGS), true);
  if (!safe) throw new Error('A flag is missing in edge.mjs, so no browser was started and nothing else was checked');
  // Two browsers at once are the most there may be: the guard's own test needs both, so it runs first and by itself
  const go = async (group) => { if (groups.includes(group)) await runGroup(group, () => GROUPS[group](folder, at)); };
  await go('guard');
  // Then two rows side by side, each with one browser at a time ("tools" needs none)
  await Promise.all([['tools'], ['pages', 'lanes', 'commands', 'changes', 'fingers'], ['driver', 'update', 'targets', 'taps']].map(async (row) => { for (const group of row) await go(group); }));
  await check('every process of the self-test is gone, and nothing of it is left on the list', async () => {
    // Its PowerShell, which looks at the processes, is still there while it looks
    const left = (await own()).filter((p) => !/^(powershell|conhost)\.exe$/i.test(p.name));
    const after = held();
    assert.deepEqual([left.map((p) => p.name), after.records.filter((p) => !before.records.includes(p)), after.profiles.filter((p) => !before.profiles.includes(p))], [[], [], []]);
  }, true);
  const failed = results.filter((r) => !r.ok);
  const noBrowser = failed.filter((r) => r.noBrowser).map((r) => r.name);
  if (noBrowser.length) say(`${noBrowser.length} of the ${failed.length} that failed got no browser: they were not checked, which is no pass. Where a whole group is named, the checks after that point did not run and are not in the count. Run their groups again.`);
  if (!failed.length) rmSync(at, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  if (groups.length < Object.keys(GROUPS).length) say(`Only the groups ${groups.join(', ')} were run.`);
  const { only, skipped } = counts();
  if (only !== undefined) say(exitOf() === 2 ? `No check of the groups ${groups.join(', ')} has the words "${only}" in its name: nothing of what you asked for was looked at.` : `Only the checks with "${only}" in their name were run, ${skipped} were passed over. A check that lives from an earlier one of its group can fail by itself: then run the whole group.`);
  say(`${results.length - failed.length} of ${results.length} checks passed in ${Math.round((performance.now() - start) / 1000)} seconds. Compared: ${Object.entries(sums).map(([k, v]) => `${v} ${k}`).join(', ')}.`);
  return { tool: 'selftest', groups, ...counts(), checks: results.length, failed: failed.map((r) => r.name), noBrowser, maxEdge: readLimits(limits).processes, LOOSENED: loose(), compared: sums, edgeItself, code: exitOf() };
});
