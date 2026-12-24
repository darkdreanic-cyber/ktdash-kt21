// npm run check:tools: proves that these tools find what they are for. Every comparing tool gets two copies that are the same
// (nothing may be found) and copies with one planted difference (it must be found, and named). Needs Microsoft Edge, so it is not
// part of `npm test`. Never more than two browsers at once.
//   node selftest.mjs [guard] [tools] [pages] [driver]     only these groups; without a name all of them
import assert from 'node:assert/strict';
import { execFile, spawn } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { get } from 'node:http';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { ROOT, cli, look, recorded, say, scratch, scratchPath, sleep, stillThere, take, withChildren } from './common.mjs';
import { prepare } from './env.mjs';
import { accountIn, readSize, startEdge, waitForRoom } from './edge.mjs';
import { mainCopy } from './main-copy.mjs';
import { comparePages, level } from './pages.mjs';
import { serve } from './serve.mjs';
import { stop, sweep } from './stop.mjs';
import { diff, dump } from './store.mjs';
import { updatePhone } from './update.mjs';

const run = promisify(execFile);
const HERE = import.meta.dirname;
const tool = (name) => join(HERE, `${name}.mjs`);

/* ---- The fixture: two pages, a script that stores two keys and one row, an offline worker ---- */

const SITE = {
  'index.html': `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>One</title><link rel="icon" href="low.svg">
<link rel="stylesheet" href="app/style.css"><script type="module" src="app/assets/index-AAAA_aaa.js"></script></head><body>
<h1>First page</h1><p id="words" data-kind="plain">Seven operatives stand ready.</p><input id="name"><button id="go">Go</button><output id="said"></output>
<i id="dot"></i><details><summary>More</summary><img src="hidden.svg" loading="lazy" alt=""></details><div style="height:3000px"></div><img src="low.svg" loading="lazy" width="40" height="40" alt="low"><script src="extra.js"></script></body></html>`,
  'two.html': '<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Two</title><link rel="icon" href="low.svg"><link rel="stylesheet" href="app/style.css"></head><body><p>Second page.</p></body></html>',
  'app/style.css': 'body { background: #111; color: #eee; font: 16px sans-serif } #dot { position: absolute; left: 200px; top: 300px; width: 1px; height: 1px; background: #204060 }',
  'app/assets/index-AAAA_aaa.js': `localStorage.setItem('settings', JSON.stringify({ size: 'large', portraits: true })); localStorage.setItem('last', 'kt24');
const open = indexedDB.open('fixture', 1); open.onupgradeneeded = () => open.result.createObjectStore('rosters', { keyPath: 'id' });
open.onsuccess = () => { const t = open.result.transaction('rosters', 'readwrite'); t.objectStore('rosters').put({ id: 'r1', name: 'Kasrkin', points: 7 }); t.oncomplete = () => open.result.close(); };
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

const results = [];
const sums = {};
async function check(name, act) {
  const start = performance.now();
  try {
    const more = await act();
    results.push({ name, ok: true });
    say(`ok    ${name}${more ? `: ${more}` : ''} (${((performance.now() - start) / 1000).toFixed(1)} s)`);
  } catch (e) {
    results.push({ name, ok: false, error: e.message });
    say(`FAIL  ${name}\n      ${e.stack.split('\n').slice(0, 40).join('\n      ')}`);
  }
}
const refuses = async (act, words) => {
  let error;
  try { await act(); } catch (e) { error = e; }
  assert(error, 'it was not refused');
  assert.match(error.message, words);
  return error.message;
};
// Given to startEdge where it must refuse: should the refusal ever break, this stops it before a browser is started
const measure = () => { throw new Error('IT WAS NOT REFUSED'); };
const count = (compared) => { for (const [k, v] of Object.entries(compared)) sums[k] = (sums[k] ?? 0) + v; };
const fetchRaw = (address, path) => new Promise((done, no) => { get(`${address.slice(0, -1)}${path}`, (r) => { let text = ''; r.setEncoding('utf8').on('data', (d) => { text += d; }).on('end', () => done({ status: r.statusCode, headers: r.headers, text })); }).on('error', no); });

/* ---- The tools without a browser ---- */

async function plainTools(folder, at) {
  await check('env.mjs makes the scratch folder on G and refuses drive C and every other place', async () => {
    const env = prepare(folder);
    for (const v of ['TEMP', 'TMP', 'npm_config_cache']) assert(env.set[v].startsWith(`${folder}/`) && existsSync(env.set[v]), v);
    assert.equal(env.set.GIT_CEILING_DIRECTORIES, ROOT);
    assert(env.freeGb.C > 0 && env.freeGb.G > 0);
    for (const path of ['C:/check-tools', 'c:\\check-tools', 'C:/Users/Lawrence/AppData/Local/Temp/x']) await refuses(() => prepare(path), /drive C, which is nearly full/);
    for (const path of [ROOT, 'G:/check-tools', `${ROOT}/../WP-43`, `${ROOT}-2/x`, '../x', 'a/../../x', '..', '.', '\\\\127.0.0.1\\c$\\x']) await refuses(() => scratchPath(path), /not a folder in|not a label/);
    assert(!existsSync('C:/check-tools'));
    const { code, stdout } = await run(process.execPath, [tool('env'), 'C:/check-tools']).catch((e) => e);
    assert.equal(code, 2);
    assert.match(JSON.parse(stdout).error, /drive C/);
  });

  await check('serve.mjs: types, no word about caching, exact names, nothing from outside, --swap', async () => {
    const [one, two] = [build(`${at}/serve/one`, { 'extra.js': '1' }), build(`${at}/serve/two`, { 'extra.js': '2' })];
    writeFileSync(`${at}/serve/secret.txt`, 'secret');
    const child = spawn(process.execPath, [tool('serve'), one, '5790', '--scratch', folder], { stdio: ['ignore', 'pipe', 'inherit'] });
    try {
      const { address, pid } = JSON.parse(await new Promise((done, no) => { child.stdout.once('data', done); child.once('exit', () => no(new Error('the server ended'))); }));
      assert.equal(pid, child.pid);
      const worker = await fetchRaw(address, '/sw.js');
      assert.match(worker.headers['content-type'], /^text\/javascript/);
      for (const h of ['cache-control', 'etag', 'last-modified', 'expires']) assert.equal(worker.headers[h], undefined, h);
      for (const [path, status] of [['/', 200], ['/two.html?x=1', 200], ['/app', 301], ['/Two.html', 404], ['/APP/style.css', 404], ['/none.html', 404], ['/%2e%2e/secret.txt', 404], ['/..%2fsecret.txt', 404], ['/..%5csecret.txt', 404], ['/%zz', 400]]) assert.equal((await fetchRaw(address, path)).status, status, path);
      assert.equal((await fetchRaw(address, '/extra.js')).text, '1');
      await run(process.execPath, [tool('serve'), '--swap', two, '5790', '--scratch', folder]);
      assert.equal((await fetchRaw(address, '/extra.js')).text, '2');
      await refuses(() => serve(one, 5790), /Port 5790 is taken/);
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
    const copy = await mainCopy('HEAD', `${at}/copy`, { scratch: folder, repo });
    assert.equal(copy.files, 2);
    await refuses(() => mainCopy('HEAD', `${at}/copy`, { scratch: folder, repo }), /is not empty/);
    await refuses(() => mainCopy('HEAD', `${ROOT}/check-tools-copy`, { scratch: folder, repo }), /not inside the scratch folder/);
    await refuses(() => mainCopy('no-such-commit', `${at}/copy2`, { scratch: folder, repo }), /no-such-commit/);
    // Git set to write Windows line ends: every byte must still be the commit's, so this copy is refused
    await git('config', 'core.autocrlf', 'true');
    await refuses(() => mainCopy('HEAD', `${at}/copy3`, { scratch: folder, repo }), /1 of 2 files differ, such as a\.txt/);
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
  });

  await check('edge.mjs refuses a profile outside the scratch folder, and flags that would undo its own', async () => {
    for (const profile of ['G:/check-tools-profile', `${process.env.LOCALAPPDATA}/check-tools-profile`, `${ROOT}/other/profile`, `${folder}/../other`, folder]) await refuses(() => startEdge({ scratch: folder, profile, measure }), /is not inside the scratch folder/);
    for (const args of [['--user-data-dir=G:/x'], ['--disable-features=Translate'], ['--enable-features=msImplicitSignin'], ['--remote-debugging-port=9222'], ['--host-resolver-rules='], ['http://127.0.0.1/']]) await refuses(() => startEdge({ scratch: folder, args, measure }), /is not allowed/);
    assert(!existsSync(`${ROOT}/other`));
  });
}

/* ---- The guard for the PC ---- */

async function guard(folder) {
  await check('the guard waits while the PC is full, goes on when it is not, and gives up with a plain sentence', async () => {
    const seen = [];
    const scene = (...looks) => () => { seen.push(1); return looks.length > 1 ? looks.shift() : looks[0]; };
    const quick = { every: 0.05, giveUp: 0.4 };
    // Lets go at once when it is let through against expectation, so that the next checks can still start
    const enter = async (...how) => { await (await waitForRoom(...how)).release(); };
    const room = await waitForRoom({ every: 0.05 }, scene({ browsers: 41, memory: 10 }, { browsers: 2, memory: 75.1 }, { browsers: 40, memory: 75 }));
    try {
      assert.deepEqual([room.looks, seen.length], [3, 3]);
      // Until this start says it is done, no other gets past
      await refuses(() => enter(quick, scene({ browsers: 0, memory: 1 })), /another check is starting its browser/);
    } finally { await room.release(); }
    assert.match(await refuses(() => enter(quick, scene({ browsers: 53, memory: 90 })), /No browser was started/), /53 Edge processes are running \(the limit is 40\) and 90% of the memory/);
    await refuses(() => enter(quick, scene({ browsers: NaN, memory: 1 })), /could not be read/);
    await refuses(() => enter({ processes: 'many' }), /is not a limit/);
    await enter(quick, scene({ browsers: 0, memory: 1 }));
  });

  await check('the real guard: a memory limit of 0 starts nothing; the usual limits start a browser; a third browser is refused', async () => {
    const mine = async () => (await look()).processes.filter((p) => p.command.replaceAll('\\', '/').includes(`${folder}/profiles/`)).length;
    await refuses(() => startEdge({ scratch: folder, limits: { memory: 0, every: 1, giveUp: 3 } }), /% of the memory Windows can promise is in use \(the limit is 0%\), and that did not change in 3 seconds/);
    assert.equal(await mine(), 0);
    const one = await startEdge({ scratch: folder });
    try {
      assert(await mine() >= 3);
      await refuses(() => startEdge({ scratch: folder, limits: { processes: 0, every: 1, giveUp: 2 } }), /Edge processes are running \(the limit is 0\)/);
      const two = await startEdge({ scratch: folder });
      try {
        await refuses(() => startEdge({ scratch: folder, measure }), /2 browsers of the scratch folder .* are running/);
        const { stdout } = await run(process.execPath, [tool('edge'), 'http://127.0.0.1:1/', '--scratch', folder, '--max-memory', '0', '--give-up', '1']).catch((e) => e);
        assert.match(JSON.parse(stdout).error, /2 browsers of the scratch folder/, 'another process could start a third');
      } finally { await two.close(); }
    } finally { await one.close(); }
    assert.equal(await mine(), 0);
    assert.deepEqual(recorded(folder).filter((e) => e.what.startsWith('edge')), []);
  });

  await check('a tool that is cut off leaves no browser running', async () => {
    const code = `const { startEdge } = await import(${JSON.stringify(new URL('./edge.mjs', import.meta.url).href)}); const b = await startEdge({ scratch: ${JSON.stringify(folder)} }); console.log(b.pid); setInterval(() => {}, 1000);`;
    const child = spawn(process.execPath, ['--input-type=module', '-e', code], { stdio: ['ignore', 'pipe', 'inherit'] });
    const pid = Number(await new Promise((done, no) => { child.stdout.once('data', done); child.once('exit', () => no(new Error('it ended by itself'))); }));
    const before = await look();
    const tree = withChildren(before.processes.find((p) => p.pid === pid), before.processes);
    child.kill('SIGKILL');
    let left = tree;
    for (let i = 0; left.length && i < 10; i++) { await sleep(300); left = stillThere(tree, (await look()).processes); }
    assert.deepEqual(left, []);
    assert.deepEqual((await stop(folder, pid)).stopped, []);
    assert.equal(await sweep(folder), 1);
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
      const r = await compare({}, { at: ['index.html', 'two.html'], sizes: ['390x844', '1366x1024'] });
      assert.deepEqual([r.differences, r.errors, r.noise, r.notes, r.outside, r.complete], [[], [], [], [], [], true]);
      assert.deepEqual([r.compared.visits, r.compared.texts, r.compared.htmls, r.compared.pictures], [4, 4, 4, 4]);
      assert(r.compared.storedValues >= 10 && r.stored.localStorage === 2 && r.stored.rows === 1, JSON.stringify(r.stored));
      return `${r.compared.visits} visits: ${r.compared.texts} texts, ${r.compared.htmls} HTML, ${r.compared.pictures} pictures, ${r.compared.storedValues} stored values`;
    });
    const plants = [
      ['one word', { 'index.html': ['Seven', 'Eight'] }, ['text: index.html', 'html: index.html', 'picture: index.html'], (r) => assert.match(r.differences[0].b, /Eight operatives/)],
      ['one attribute nobody sees', { 'index.html': ['"plain"', '"plane"'] }, ['html: index.html'], (r) => assert.match(r.differences[0].b, /data-kind="plane"/)],
      ['one point in a colour one step away', { 'app/style.css': ['#204060', '#204061'] }, ['picture: index.html'], (r) => assert.match(r.differences[0].what, /: 1 points differ in the box 200,300,200,300, by up to 1 of 255/)],
      ['a picture file far below the window', { 'low.svg': ['#336699', '#33669a'] }, ['picture: index.html'], (r) => assert.match(r.differences[0].what, /1600 points/)],
      ['one stored value', { 'app/assets/index-AAAA_aaa.js': ["'large'", "'small'"] }, ['stored data: localStorage/settings/size'], (r) => assert.deepEqual([r.differences[0].a, r.differences[0].b], ['"large"', '"small"'])],
      ['one extra key', { 'extra.js': "localStorage.setItem('more', '1')" }, ['stored data: localStorage/more']],
      ['one value in a database row', { 'app/assets/index-AAAA_aaa.js': ['points: 7', 'points: 8'] }, ['stored data: indexedDB/fixture/tables/rosters/rows/r1/points']],
      ['one request to another host', { 'extra.js': "new Image().src = 'http://other.example.invalid/x.png'" }, ['console error: index.html', 'request to another host: index.html', 'file that did not load: index.html'], (r) => { assert.equal(r.differences[1].b, 'http://other.example.invalid/x.png'); assert.equal(r.outside.length, 1); }],
      ['one error in the console', { 'extra.js': "console.error('oh dear')" }, ['console error: index.html'], (r) => assert.equal(r.differences[0].b, 'oh dear')],
      ['a new file name', { 'app/assets/index-AAAA_aaa.js': null, 'index.html': ['index-AAAA_aaa', 'main-AAAA_aaa'] }, ['html: index.html', 'console error: index.html', 'file that did not load: index.html', 'stored data: localStorage/last', 'stored data: localStorage/settings', 'stored data: indexedDB/fixture', 'cache name: caches/0']],
    ];
    for (const [name, changes, expected, more] of plants) await check(`pages.mjs finds ${name}`, async () => {
      const r = await compare(changes);
      assert.deepEqual([kinds(r), r.errors], [expected, []]);
      more?.(r);
      return expected.join('; ');
    });
    await check('pages.mjs levels the letters in the names of built files, and nothing else', async () => {
      assert.equal(level('src="/app/assets/index-DRgxyD_L.js" assets/a-12345678.css'), 'src="/app/assets/index-*.js" assets/a-*.css');
      for (const same of ['assets/index.js', 'assets/index-short.js', 'img/pic-12345678.png', 'assets/pic-12345678.png', 'index-DRgxyD_L.js']) assert.equal(level(same), same);
      const b = build(`${at}/pages/renamed`, { 'index.html': ['AAAA_aaa', 'BBBB-bbb'] });
      cpSync(`${b}/app/assets/index-AAAA_aaa.js`, `${b}/app/assets/index-BBBB-bbb.js`);
      const r = await comparePages({ a, b, at: ['index.html'], sizes: ['390x844'], scratch: folder, browser });
      assert.deepEqual([r.differences, r.errors], [[], []]);
    });
    await check('pages.mjs: a picture that differs only the first time is told as drawing noise', async () => {
      const r = await compare({ 'extra.js': "if (!localStorage.drawn) { localStorage.drawn = 1; document.styleSheets[0].insertRule('#dot { background: #f00 }', document.styleSheets[0].cssRules.length); }" });
      assert.deepEqual([kinds(r), r.noise.length], [['stored data: localStorage/drawn'], 1]);
      return r.noise[0].what;
    });
    await check('pages.mjs: what it could not look at is an error, never "no difference"', async () => {
      const quiet = { timeout: 2500 };
      const only = async (changes, words, options) => { const r = await compare(changes, { quiet, ...options }); assert.equal(r.complete, false); assert.match(r.errors[0].error, words); };
      await only({ 'two.html': null }, /^on b: .*two\.html answered 404/, { at: ['two.html'] });
      await only({}, /none\.html answered 404/, { at: ['none.html'] });
      await only({ 'extra.js': 'setInterval(() => { document.title += 1; }, 50)' }, /did not become quiet in 2.5 seconds: it keeps changing/);
      await only({ 'extra.js': "document.querySelector('#words').innerHTML = '<br>Loading Rosters...'" }, /it says "Loading Rosters\.\.\."/);
      await only({ 'two.html': '<!doctype html><title>x</title>' }, /shows no text/, { at: ['two.html'] });
      await refuses(() => compare({}, { at: [] }), /Nothing to compare/);
      await refuses(() => compare({}, { sizes: ['390'] }), /not a window size/);
      const { code, stdout } = await run(process.execPath, [tool('pages'), a, `${at}/pages/none`, '--at', 'index.html', '--size', '390x844', '--scratch', folder]).catch((e) => e);
      assert.deepEqual([code, /There is no folder/.test(JSON.parse(stdout).error)], [2, true]);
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
      await page.evaluate('setTimeout(() => { window.sure = confirm("Sure?"); }, 0)');
      assert.equal(await page.until("window.sure === undefined ? '' : String(sure)"), 'true');
      assert.deepEqual(page.dialogs, ['Sure?']);
    });
    await check('edge.mjs: a request held back, one failed, a feature taken away, a slow processor', async () => {
      // The offline worker has the files by now: past it, or nothing would be asked for
      await page.bypassWorker();
      const held = await page.hold('extra.js');
      await assert.rejects(page.open(`${server.address}index.html`, { timeout: 1200 }), /not become quiet/);
      assert.equal(held.hits, 1);
      await held.release();
      await page.quiet();
      assert.equal(await page.evaluate('window.low'), 200);
      const lost = await page.fail(/low\.svg/);
      await page.before('delete Array.prototype.at');
      await page.open(`${server.address}index.html`);
      assert.deepEqual([await page.evaluate('[document.title, window.low]'), lost.hits >= 1], [['undefined', 'failed'], true]);
      await lost.release();
      const work = () => page.evaluate(() => { const t = performance.now(); let n = 0; for (let i = 0; i < 2e7; i++) n += i % 7; return performance.now() - t + n * 0; });
      const usual = Math.min(await work(), await work());
      await page.slow(6);
      const slow = Math.min(await work(), await work());
      await page.slow(1);
      assert(slow > usual * 2.5, `${usual} ms, then ${slow} ms`);
      await refuses(() => page.open('https://example.invalid/'), /is not on 127\.0\.0\.1/);
      await refuses(() => page.open('http://127.0.0.1:1/'), /did not load/);
    });
    await check('edge.mjs reports a request the offline worker makes to another host', async () => {
      assert.deepEqual(browser.outside, []);
      const other = await serve(build(`${at}/worker-calls`, { 'sw.js': "addEventListener('install', () => { fetch('http://other.example.invalid/from-worker').catch(() => {}); });" }), 5770, { next: true });
      try {
        const p = await browser.page({ context: await browser.newContext() });
        await p.open(`${other.address}index.html`);
        for (let i = 0; !browser.outside.length && i < 40; i++) await sleep(100);
        assert.deepEqual(browser.outside.map((o) => o.url), ['http://other.example.invalid/from-worker']);
        await p.close();
      } finally { await other.close(); }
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
      await p.close();
      return `${Object.keys(changes).length} kinds`;
    });
  } finally { await browser.close(); await server.close(); }

  const next = { 'index.html': ['First page', 'First page, new'], 'sw.js': ['fixture-1', 'fixture-2'] };
  await check('update.mjs: an update that keeps the data: first load old, second load new, no difference', async () => {
    const r = await updatePhone({ first: build(`${at}/update/a`), second: build(`${at}/update/b`, next), at: 'index.html', script: "localStorage.setItem('mine', 'kept')", port: 5780, out: 'selftest-update', scratch: folder });
    assert.deepEqual(r.loads.map((l) => l.build), ['first', 'first', 'second']);
    assert.deepEqual([r.differences, r.outside, r.stored.localStorage, r.caches], [[], [], 3, [['fixture-1'], ['fixture-2'], ['fixture-2']]]);
    count({ storedValues: r.compared });
    return r.loads.map((l) => l.build).join(', ');
  });
  await check('update.mjs: an update that changes and removes what was stored is found; a site without a worker is an error', async () => {
    const r = await updatePhone({ first: `${at}/update/a`, second: build(`${at}/update/c`, { ...next, 'extra.js': "localStorage.removeItem('mine'); localStorage.setItem('last', 'kt18')", 'app/assets/index-AAAA_aaa.js': ["localStorage.setItem('last', 'kt24');", ''] }), at: 'index.html', script: "localStorage.setItem('mine', 'kept')", port: 5780, out: 'selftest-update', scratch: folder });
    assert.deepEqual(r.differences.map((d) => `${d.load}: ${d.path} ${d.before} ${d.after}`).sort(), ['second load after the update: localStorage/last "kt24" "kt18"', 'second load after the update: localStorage/mine "kept" (not there)']);
  });
  await check('update.mjs says when no offline worker takes charge', async () => {
    const plain = build(`${at}/update/none`, { 'app/assets/index-AAAA_aaa.js': ["navigator.serviceWorker.register('/sw.js');", ''] });
    await refuses(() => updatePhone({ first: plain, second: plain, at: 'index.html', port: 5780, patience: 3, scratch: folder }), /the page has none, so this is no test of an update/);
  });
}

/* ---- All of it ---- */

const GROUPS = { guard, tools: plainTools, pages, driver };

await cli(import.meta, async (args) => {
  const groups = args.length ? args : Object.keys(GROUPS);
  const unknown = groups.filter((g) => !Object.hasOwn(GROUPS, g));
  if (unknown.length) throw new Error(`There is no group ${unknown.join(', ')}: the groups are ${Object.keys(GROUPS).join(', ')}`);
  const start = performance.now();
  const folder = scratch(process.env.KTDASH_CHECK ?? 'check-tools');
  const at = `${folder}/out/selftest`;
  const release = await take(`selftest-${folder.toLowerCase().replace(/\W+/g, '-')}`);
  if (!release) throw new Error(`Another self-test is running in ${folder}`);
  rmSync(at, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  mkdirSync(at, { recursive: true });
  const own = async () => { const { processes } = await look(); return withChildren(processes.find((p) => p.pid === process.pid), processes).filter((p) => p.pid !== process.pid); };
  const before = recorded(folder).length;
  // Two browsers at once are the most there may be: the guard's own test needs both, so it runs first and by itself
  const go = async (group) => { if (groups.includes(group)) await GROUPS[group](folder, at).catch((e) => check(`the group ${group} ran to its end`, () => { throw e; })); };
  await go('guard');
  await Promise.all(['tools', 'pages', 'driver'].map(go));
  await check('every process of the self-test is gone, and nothing is left on the list', async () => {
    // Its PowerShell, which looks at the processes, is still there while it looks
    const left = (await own()).filter((p) => !/^(powershell|conhost)\.exe$/i.test(p.name));
    assert.deepEqual([left.map((p) => p.name), recorded(folder).length, readdirSync(`${folder}/profiles`)], [[], before, []]);
  });
  const failed = results.filter((r) => !r.ok);
  if (!failed.length) rmSync(at, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  if (groups.length < Object.keys(GROUPS).length) say(`Only the groups ${groups.join(', ')} were run.`);
  say(`${results.length - failed.length} of ${results.length} checks passed in ${Math.round((performance.now() - start) / 1000)} seconds. Compared: ${Object.entries(sums).map(([k, v]) => `${v} ${k}`).join(', ')}.`);
  return { tool: 'selftest', groups, checks: results.length, failed: failed.map((r) => r.name), compared: sums, code: failed.length ? 1 : 0 };
});
