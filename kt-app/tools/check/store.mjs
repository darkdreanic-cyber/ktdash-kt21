// Everything a page has stored, as one JSON text in a fixed order, and every difference between two of them by its path.
//   node store.mjs dump <address> --out <file.json> [--script <file.js>]
//   node store.mjs diff <a.json> <b.json> [--ignore <path>]...
import { readFileSync, writeFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { LIMIT_OPTIONS, limitsFrom, startEdge } from './edge.mjs';
import { cli, say } from './common.mjs';

/* Runs in the page (in a world its own scripts cannot see). A value JSON cannot hold is written as { "$kind": ... }, so that nothing is lost in silence. */
async function readStored() {
  const hash = async (buffer) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', buffer))].map((b) => b.toString(16).padStart(2, '0')).join('');
  const done = (request) => new Promise((ok, no) => { request.onsuccess = () => ok(request.result); request.onerror = () => no(request.error); });
  const write = async (v, above = []) => {
    if (v === undefined) return { $undefined: true };
    if (typeof v === 'number' && (!Number.isFinite(v) || Object.is(v, -0))) return { $number: Object.is(v, -0) ? '-0' : String(v) };
    if (typeof v === 'bigint') return { $bigint: String(v) };
    if (v === null || typeof v !== 'object') return v;
    if (above.includes(v)) return { $circle: above.length - above.indexOf(v) };
    const deeper = [...above, v];
    const kind = Object.prototype.toString.call(v).slice(8, -1);
    if (kind === 'Array') {
      const list = [];
      for (let i = 0; i < v.length; i++) list.push(i in v ? await write(v[i], deeper) : { $hole: true });
      return list;
    }
    if (kind === 'Date') return { $date: Number.isNaN(v.getTime()) ? 'invalid' : v.toISOString() };
    if (kind === 'RegExp') return { $regexp: String(v) };
    if (['Number', 'String', 'Boolean', 'BigInt'].includes(kind)) return { [`$${kind}Object`]: String(v) };
    if (kind === 'Map') return { $map: await write([...v.entries()], deeper) };
    if (kind === 'Set') return { $set: await write([...v.values()], deeper) };
    if (kind === 'Blob' || kind === 'File') return { [`$${kind}`]: { type: v.type, size: v.size, ...(kind === 'File' ? { name: v.name, lastModified: v.lastModified } : {}), sha256: await hash(await v.arrayBuffer()) } };
    if (kind === 'ArrayBuffer') return { $ArrayBuffer: { size: v.byteLength, sha256: await hash(v) } };
    if (ArrayBuffer.isView(v)) return { [`$${kind}`]: { size: v.byteLength, sha256: await hash(v.buffer.slice(v.byteOffset, v.byteOffset + v.byteLength)) } };
    if (kind !== 'Object') throw new Error(`a stored value of the kind ${kind} cannot be written down`);
    const out = {};
    // A name that begins with $ is doubled, so that it is never taken for a kind
    for (const k of Object.keys(v).sort()) out[k.startsWith('$') ? `$${k}` : k] = await write(v[k], deeper);
    return out;
  };
  const texts = (storage) => Object.fromEntries(Object.keys(storage).sort().map((k) => [k, storage.getItem(k)]));
  const indexed = {};
  for (const { name, version } of (await indexedDB.databases()).sort((a, b) => (a.name < b.name ? -1 : 1))) {
    const db = await new Promise((ok, no) => {
      const request = indexedDB.open(name);
      request.onupgradeneeded = () => { request.transaction.abort(); no(new Error(`the database ${name} was removed while it was being read`)); };
      request.onsuccess = () => ok(request.result);
      request.onerror = () => no(request.error);
      request.onblocked = () => no(new Error(`the database ${name} is blocked`));
    });
    try {
      const tables = {};
      for (const table of [...db.objectStoreNames].sort()) {
        const store = db.transaction(table).objectStore(table);
        const shape = { key: store.keyPath, counts: store.autoIncrement, indexes: Object.fromEntries([...store.indexNames].sort().map((n) => { const x = store.index(n); return [n, { key: x.keyPath, unique: x.unique, multi: x.multiEntry }]; })) };
        const [keys, values, count] = await Promise.all([done(store.getAllKeys()), done(store.getAll()), done(store.count())]);
        if (keys.length !== count || values.length !== count) throw new Error(`the table ${name}/${table} was not read whole: ${values.length} of ${count} rows`);
        const rows = {};
        for (let i = 0; i < keys.length; i++) rows[typeof keys[i] === 'string' ? keys[i] : JSON.stringify(await write(keys[i]))] = await write(values[i]);
        if (Object.keys(rows).length !== count) throw new Error(`the table ${name}/${table} has keys that look the same when written down`);
        tables[table] = { shape, rows };
      }
      indexed[name] = { version, tables };
    } finally { db.close(); }
  }
  return JSON.stringify({ localStorage: texts(localStorage), sessionStorage: texts(sessionStorage), cookies: document.cookie.split('; ').filter(Boolean).sort(), indexedDB: indexed, caches: (await caches.keys()).sort() });
}

/** Everything the open page's address has stored. Gives `{ data, counts }`; an error when any part of it cannot be read. */
export async function dump(page) {
  let data;
  try { data = JSON.parse(await page.read(readStored)); } catch (e) { throw new Error(`What ${page.address} stored could not be read: ${e.message}`, { cause: e }); }
  return { data, counts: count(data) };
}

export function count(data) {
  const databases = Object.values(data.indexedDB);
  const tables = databases.flatMap((d) => Object.values(d.tables));
  return { localStorage: Object.keys(data.localStorage).length, sessionStorage: Object.keys(data.sessionStorage).length, cookies: data.cookies.length,
    databases: databases.length, tables: tables.length, rows: tables.reduce((n, t) => n + Object.keys(t.rows).length, 0), caches: data.caches.length };
}

const step = (name) => String(name).replaceAll('~', '~0').replaceAll('/', '~1');
const short = (v) => { const t = v === undefined ? '(not there)' : JSON.stringify(v); return t.length > 160 ? `${t.slice(0, 160)}... (${t.length} letters)` : t; };
const parsed = (text) => { try { const v = JSON.parse(text); return v && typeof v === 'object' ? v : undefined; } catch { return undefined; } };
// A path to ignore: * stands for any one step, ** for any number of them
const rule = (path) => new RegExp(`^${path.split('/').map((s) => (s === '**' ? '.*' : s.split('*').map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('[^/]*'))).join('/')}(/.*)?$`);

/**
 * Every difference between two dumps, by its path, such as `localStorage/kt-app.settings/portraits` (a text that holds JSON is
 * looked into) or `indexedDB/kt-app/tables/rosters/rows/r1/name`; a `/` inside a name is written `~1`. Nothing is left out
 * but the paths in `ignore`, and those are named: `ignored` lists the differences they hid, `unused` the ones that hid nothing.
 */
export function diff(a, b, { ignore = [] } = {}) {
  const rules = ignore.map((path) => ({ path, test: rule(path), used: false }));
  const differences = [];
  const ignored = [];
  let compared = 0;
  const note = (path, was, is) => {
    const hit = rules.filter((r) => r.test.test(path));
    for (const r of hit) r.used = true;
    (hit.length ? ignored : differences).push({ path, a: short(was), b: short(is) });
  };
  const walk = (x, y, path) => {
    if (x && y && typeof x === 'object' && typeof y === 'object' && Array.isArray(x) === Array.isArray(y)) {
      const names = [...new Set([...Object.keys(x), ...Object.keys(y)])];
      if (!names.length) compared++;
      for (const name of names) {
        const at = path ? `${path}/${step(name)}` : step(name);
        if (!Object.hasOwn(x, name) || !Object.hasOwn(y, name)) { compared++; note(at, x[name], y[name]); } else walk(x[name], y[name], at);
      }
      return;
    }
    if (x === y) { compared++; return; }
    const [p, q] = typeof x === 'string' && typeof y === 'string' ? [parsed(x), parsed(y)] : [];
    if (p && q) {
      const before = differences.length + ignored.length;
      walk(p, q, path);
      if (differences.length + ignored.length === before) note(`${path}/(the same values, written differently)`, x, y);
      return;
    }
    compared++;
    note(path, x, y);
  };
  walk(a, b, '');
  return { compared, differences, ignored, unused: rules.filter((r) => !r.used).map((r) => r.path) };
}

/**
 * A release renames the cache of the site's files. With as many caches on both sides that is a note, no difference; with another number
 * the differences stay. So do they when the caches of saved pictures ("ktdash-media-") are not named alike: sw.js throws every other one
 * away, and the visitor's pictures with it.
 */
export function cacheNames(a, b, differences) {
  const [x, y] = [a.caches ?? [], b.caches ?? []];
  const pictures = (names) => names.filter((n) => n.startsWith('ktdash-media-')).join('\n');
  if (x.length !== y.length || pictures(x) !== pictures(y) || x.join('\n') === y.join('\n')) return { differences, notes: [] };
  return { differences: differences.filter((d) => !d.path.startsWith('caches/')), notes: [{ kind: 'cache name', a: x, b: y }] };
}

await cli(import.meta, async (args) => {
  const { values, positionals: [what, one, two] } = parseArgs({ args, allowPositionals: true, options: { out: { type: 'string' }, script: { type: 'string' }, ignore: { type: 'string', multiple: true }, ...LIMIT_OPTIONS } });
  if (what === 'diff' && one && two) {
    const [a, b] = [one, two].map((file) => JSON.parse(readFileSync(file, 'utf8')));
    for (const [data, file] of [[a, one], [b, two]]) if (!data.localStorage || !data.indexedDB) throw new Error(`${file} is not a dump of this tool`);
    const found = diff(a, b, values);
    const answer = { ...found, ...cacheNames(a, b, found.differences) };
    for (const d of answer.differences) say(`${d.path}\n  a: ${d.a}\n  b: ${d.b}`);
    for (const n of answer.notes) say(`The offline cache was renamed, which is no difference: ${n.a.join(', ')} is now ${n.b.join(', ')}`);
    return { tool: 'store', a: count(a), b: count(b), ...answer, code: answer.differences.length ? 1 : 0 };
  }
  if (what !== 'dump' || !one || !values.out) throw new Error('node store.mjs dump <address> --out <file.json>, or node store.mjs diff <a.json> <b.json>');
  const browser = await startEdge({ scratch: values.scratch, limits: limitsFrom(values) });
  let answer;
  try {
    const page = await browser.page({ width: 390, height: 844, touch: true });
    await page.open(one);
    if (values.script) { await page.evaluate(readFileSync(values.script, 'utf8')); await page.quiet(); }
    await page.workerSettled();
    const { data, counts } = await dump(page);
    writeFileSync(values.out, JSON.stringify(data, null, 1));
    answer = { tool: 'store', address: page.at, out: values.out, counts };
  } finally { const { account, guard, outside, servers } = await browser.close(); answer = { ...answer, account, guard, outside, servers }; }
  return answer;
});
