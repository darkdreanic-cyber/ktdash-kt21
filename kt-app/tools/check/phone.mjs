// A phone full of saved things, while the site is updated: rosters, running games and edited cards of all three editions are made on the
// first folder, the site is updated to the second, and every stored value and the words of every thing's own page are compared.
//   node phone.mjs <before> <after> [--ignore <path of one pack>]... [--out <name>] [--port <port>] [--patience <seconds>]
// It does not judge: a package that changes a name shows that name, and you read whether that is all. Not in it: a colour scheme, a photo,
// Tac Ops, the backup files; of a page only what shows at 390x844 when it opens (and the Ploys tab of the old Dashboard).
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { LIMIT_OPTIONS, limitsFrom, readSize, startEdge } from './edge.mjs';
import { checkOut, cli, say, scratch, sleep } from './common.mjs';
import { fileFor, readPort, serve } from './serve.mjs';
import { cacheNames, diff, dump } from './store.mjs';
import { workerReady } from './update.mjs';

const HOME = 'app/index.html#kt24';
/** The Kill Team 2021 rosters whose own page is read, and the one that is played on the old Dashboard. */
const READ = ['IMP-KAS', 'AEL-MND', 'IMP-SFJ'];
const PLAYED = 'ORK-KOM';
/** What is written on one card of each edition: a number that stands nowhere on it (the check would else find another one), and a word under Notes. */
const EDIT = { kt18: { stat: 'T', value: 11 }, kt24: { stat: 'move', value: 11 } };
const NOTE = 'mine';

/* ---- Without a browser: what is stored, what differs ---- */

/** As in pages.mjs: one data pack, or something below its row. Anything wider would hide what a visitor made. */
const ONE_PACK = /^indexedDB\/[^/*]+\/tables\/packs\/rows\/[^/*]+(\/.*)?$/;
export function checkIgnore(ignore) {
  for (const path of ignore) if (!ONE_PACK.test(path)) throw new Error(`--ignore ${path} is refused: it takes the path of one data pack only, such as indexedDB/kt-app/tables/packs/rows/kt18-battlescribe. Rosters, games and edited cards are what this check is for.`);
}

const row = (data, table, id) => data.indexedDB['kt-app']?.tables[table]?.rows[id];
const oldRosters = (data) => { const db = JSON.parse(data.localStorage['ktdash21.db'] ?? '{}'); return { rosters: db.rosters ?? [], operatives: db.operatives ?? [] }; };
/** These words as they are, in capitals or not. No digit may touch them: a 12 on the page is not the 1 that was asked for. */
const literal = (words) => new RegExp(`(?<!\\d)${words.replace(/[\\^$.*+?()[\]{}|]/g, '\\$&')}(?!\\d)`, 'i');
const NAMES = { kt18: '2018', kt24: '2024' };
const PAGE = {
  dashboard: '2021 Dashboard, operatives', ploys: '2021 Dashboard, ploys', old: (team) => `2021 roster ${team}`,
  roster: (e) => `${NAMES[e]} roster`, game: (e) => `${NAMES[e]} game`, card: (e) => `${NAMES[e]} edited card`,
};

/**
 * What was made but is not in the dump, or does not show on its own page, in plain sentences: a check that filled nothing must not
 * pass. `made` is what `fill` gives back, `words` the lines of each page by its name.
 */
export function whatIsMissing(made, data, words) {
  const missing = [];
  const need = (thing, stored, page, ...lines) => {
    if (!stored) missing.push(`${thing} is not in what the browser stored`);
    for (const line of lines) if (!(words[page] ?? []).some((l) => (line instanceof RegExp ? line : literal(line)).test(l))) missing.push(`${thing}: its page (${page}) does not show ${line}`);
  };
  const db = oldRosters(data);
  const { ids, battle } = made.kt21;
  const opsOf = (id) => db.operatives.filter((o) => o.rosterid === id);
  if (!Object.keys(ids).length) missing.push('No roster of Kill Team 2021 was made');
  for (const [team, id] of Object.entries(ids)) if (!db.rosters.some((r) => r.rosterid === id) || !opsOf(id).length) missing.push(`The 2021 roster ${team} is not in what the browser stored, or has no operatives`);
  for (const team of READ) need(`The 2021 roster ${team}`, Boolean(ids[team]), PAGE.old(team), ...opsOf(ids[team]).map((o) => o.opname));
  const played = db.rosters.find((r) => r.rosterid === battle.rosterid);
  const op = (id) => db.operatives.find((o) => o.rosteropid === id);
  need('The lost wound of the 2021 game', op(battle.hurt.id)?.curW === battle.hurt.wounds, PAGE.dashboard, `"Wounds minus: ${battle.hurt.name}" stands beside ${battle.hurt.wounds}`);
  need('The changed order of the 2021 game', op(battle.order.id)?.oporder === battle.order.order, PAGE.dashboard, `pressed: ${battle.order.order} (${battle.order.name}: order)`);
  need('The victory point of the 2021 game', played?.VP === 1, PAGE.dashboard, '"VP minus" stands beside 1');
  need('The ticked ploy of the 2021 game', Boolean(played?.ployids.split(',').includes(battle.ploy.id)), PAGE.ploys, `ticked: ${battle.ploy.name}`);
  for (const e of ['kt18', 'kt24']) {
    const { roster, game, hurt, card } = made[e];
    const r = row(data, 'rosters', roster);
    need(`The ${NAMES[e]} roster`, r?.operatives.length > 0, PAGE.roster(e), r?.name ?? 'its name');
    const o = row(data, 'matches', game)?.operatives.find((x) => x.uid === hurt.uid);
    need(`The lost wound of the ${NAMES[e]} game`, o?.wounds === hurt.wounds && (o.fleshWounds ?? 0) === hurt.flesh, PAGE.game(e), hurt.flesh ? /(^|\D)1 flesh wound/i : `"${hurt.name}: 1 damage" stands beside ${hurt.wounds}`);
    const edited = row(data, 'overrides', card.id)?.operative;
    need(`The edited card of ${NAMES[e]}`, edited?.stats[card.stat] === card.value && edited.notes === NOTE, PAGE.card(e), new RegExp(`\\b${NOTE}\\b`, 'i'), new RegExp(`(^|\\s)${card.value}["+]?(\\s|$)`));
  }
  return missing;
}

/** The lines two pages do not share, each as often as it is missing on the other side. */
const without = (x, y) => { const rest = [...y]; return x.filter((v) => { const i = rest.indexOf(v); if (i >= 0) rest.splice(i, 1); return i < 0; }); };

/** Everything that differs. `before`, `after`, `looked` are dumps (`data`): full on the older build, updated, and once every page was opened again. */
export function compare({ before, after, looked, words, ignore = [] }) {
  const update = diff(before, after, { ignore });
  const looking = diff(after, looked, { ignore });
  const told = (list) => list.map(({ path, a, b }) => ({ path, before: a, after: b }));
  const pages = [...new Set([...Object.keys(words.before), ...Object.keys(words.after)])];
  const { differences, notes } = cacheNames(before, after, update.differences);
  return {
    compared: update.compared, differences: told(differences), byLooking: told(looking.differences),
    ignored: [...new Set([...update.ignored, ...looking.ignored].map((d) => d.path))], unused: ignore.filter((p) => update.unused.includes(p) && looking.unused.includes(p)),
    // A page that could not be read stands under `errors`, not here
    words: pages.flatMap((page) => {
      const [a, b] = [words.before[page], words.after[page]];
      if (!a || !b || a.join('\n') === b.join('\n')) return [];
      const [gone, come] = [without(a, b), without(b, a)];
      return [{ page, before: gone, after: come, ...(gone.length || come.length ? {} : { note: 'the same lines in another order' }) }];
    }),
    notes,
  };
}

/** 2: something could not be made, found or opened, whatever else was found. 1: something differs. */
export const phoneExit = (r) => (r.errors.length ? 2 : [r.differences, r.byLooking, r.words, r.consoleErrors, r.workerErrors, r.outside].some((l) => l?.length) ? 1 : 0);

/* ---- In the browser ---- */

const text = JSON.stringify;
const button = (words, within = 'document') => `[...${within}.querySelectorAll('button')].find((e) => ${words}.test(e.textContent.trim()) && !e.disabled && e.checkVisibility())`;
const labelled = (label, nth = 0) => `[...document.querySelectorAll('button')].filter((e) => e.getAttribute('aria-label') === ${text(label)} && e.checkVisibility())[${nth}]`;
const BOX = "(document.querySelector('dialog[open], [role=dialog][data-open]') ?? document.createElement('i'))";

/** Waits for what the site should show, taps it and lets the page come to rest: a box that is still opening, or a field without its focus yet, does not take the next one. */
async function tap(page, what, find) {
  await page.until(`!!(${find})`);
  await page.click(`document && ${find}`).catch((e) => { throw new Error(`${what}: ${e.message}`); });
  await page.quiet();
}

/** Waits until what the browser stored holds something: a tap is on the screen before it is in storage. */
async function stored(page, what, find) {
  for (const start = performance.now(); ;) {
    const { data } = await dump(page);
    const found = find(data);
    if (found) return found;
    if (performance.now() - start > 10_000) throw new Error(`${what} was never stored`);
    await sleep(100);
  }
}

/** The message at the foot of the window goes by itself, and would stand among the words of the page. */
const calm = async (page) => { await page.until("!document.querySelector('.kt-toast')", { timeout: 20_000 }); await page.quiet(); };

/** The old Kill Team 2021 pages: a roster of every team, and a game with one of them. */
async function fillOld(page, at) {
  await page.open(at('rosters.html'));
  const ids = await page.evaluate(readFileSync(join(import.meta.dirname, 'kt21-rosters.js'), 'utf8'));
  for (const team of [PLAYED, ...READ]) if (!ids[team]) throw new Error(`There is no kill team ${team} any more: name another one`);
  const rosterid = ids[PLAYED];
  await page.open(at(`roster.html?rid=${rosterid}`));
  await tap(page, 'Deploy', button('/^Deploy$/'));
  await page.until(`location.pathname.endsWith('/dashboard.html') && !!document.querySelector('button[aria-label^="Wounds minus"]')`);
  await page.quiet();
  const now = (data) => { const db = oldRosters(data); return { roster: db.rosters.find((r) => r.rosterid === rosterid), ops: db.operatives.filter((o) => o.rosterid === rosterid).sort((a, b) => a.seq - b.seq) }; };
  const { roster, ops } = await stored(page, 'The played roster', (data) => { const n = now(data); return n.roster && n.ops.length > 1 && n; });
  const one = (id, data) => now(data).ops.find((o) => o.rosteropid === id);

  const first = ops.find((o) => o.curW > 1);
  const hurt = { id: first.rosteropid, name: first.opname, wounds: first.curW - 1 };
  await tap(page, 'one wound less', labelled(`Wounds minus: ${hurt.name}`));
  await stored(page, 'The lost wound of the 2021 game', (data) => one(hurt.id, data).curW === hurt.wounds);

  const second = ops.find((o) => o !== first);
  const order = { id: second.rosteropid, name: second.opname, order: second.oporder === 'engage' ? 'conceal' : 'engage' };
  await tap(page, 'the other order', `[...document.querySelectorAll('[role=group]')].find((g) => g.getAttribute('aria-label') === ${text(`${order.name}: order`)})?.querySelector('.kt-dash-${order.order}')`);
  await stored(page, 'The changed order of the 2021 game', (data) => one(order.id, data).oporder === order.order);

  for (let vp = roster.VP; vp !== 1;) {
    await tap(page, 'victory points', labelled(vp > 1 ? 'VP minus' : 'VP plus'));
    vp += vp > 1 ? -1 : 1;
    const wanted = vp;
    await stored(page, 'The victory points of the 2021 game', (data) => now(data).roster.VP === wanted);
  }

  await tap(page, 'the Ploys tab', "document.querySelector('#mytabs #ploy-tab')");
  const tick = "document.querySelector('#ploys .kt-dash-tick')";
  await tap(page, 'a strategic ploy', `${tick}?.querySelector('input')`);
  const name = await page.evaluate(`${tick}.innerText.trim()`);
  const id = await stored(page, 'The ticked ploy of the 2021 game', (data) => now(data).roster.ployids);
  return { ids, battle: { rosterid, hurt, order, ploy: { id, name } } };
}

/** The app's own pages: a roster and a running game by the script beside this one, a lost wound, an edited card of an operative that plays. */
async function fillApp(page, at, edition) {
  await page.open(at(`app/index.html#${edition}/${edition === 'kt18' ? 'rules' : 'rosters'}`));
  await page.evaluate(readFileSync(join(import.meta.dirname, `${edition}-game.js`), 'utf8'));
  await calm(page);
  const game = decodeURIComponent(/\/dashboard\/([^/]+)$/.exec(await page.evaluate('location.hash'))?.[1] ?? '');
  const { match, roster, pack } = await stored(page, `The ${NAMES[edition]} game`, (data) => {
    const m = row(data, 'matches', game);
    const r = m && row(data, 'rosters', m.sides[0].rosterId);
    return r && { match: m, roster: r, pack: row(data, 'packs', r.packId) };
  });

  // One with more than one wound; a model with one alone gets a flesh wound instead
  const mine = match.operatives.filter((o) => o.side === 0);
  const o = mine.find((x) => x.maxWounds > 1) ?? mine[0];
  const minus = labelled(`${o.name}: 1 damage`, mine.filter((x) => x.name === o.name).indexOf(o));
  const flesh = o.maxWounds > 1 ? 0 : 1;
  await tap(page, 'one wound less', minus);
  if (flesh) await tap(page, 'Flesh Wound', button('/^Flesh Wound$/', `${minus}.closest('article')`));
  const hurt = { uid: o.uid, name: o.name, wounds: flesh ? o.wounds : o.wounds - 1, flesh };
  await stored(page, `The lost wound of the ${NAMES[edition]} game`, (data) => { const x = row(data, 'matches', game).operatives.find((y) => y.uid === o.uid); return x.wounds === hurt.wounds && (x.fleshWounds ?? 0) === flesh; });

  const type = pack.teams.find((t) => t.id === roster.teamId).operatives.find((t) => t.id === roster.operatives[0].typeId);
  const { stat, value } = EDIT[edition];
  const card = { id: `${pack.id}/${roster.teamId}/${type.id}`, team: roster.teamId, name: type.name, stat, value };
  if (type.stats[stat] === value) throw new Error(`${type.name} has ${stat} ${value} already: give EDIT in phone.mjs another number`);
  await page.open(at(`app/index.html#${edition}/team/${encodeURIComponent(card.team)}`));
  await tap(page, 'Edit datacard', labelled(`Edit datacard ${card.name}`));
  for (const [label, words] of [[stat, String(value)], ['Notes', NOTE]]) {
    const field = `[...${BOX}.querySelectorAll('label')].filter((l) => l.textContent.trim() === ${text(label)}).map((l) => l.control)[0]`;
    await tap(page, `the field ${label}`, field);
    if (await page.evaluate(`(() => { const e = ${field}; e.select(); return e.value; })()`)) await page.key('Backspace');
    await page.type(words);
  }
  await tap(page, 'Save', button('/^Save$/', BOX));
  await stored(page, `The edited card of ${NAMES[edition]}`, (data) => row(data, 'overrides', card.id)?.operative.notes === NOTE);
  await calm(page);
  return { roster: roster.id, game, hurt, card };
}

/** Every page that is read, before the update and after it. `ready` is waited for, but a page may lack it after the update: then its words say so. */
const pagesOf = ({ kt21, ...made }) => [
  { name: PAGE.dashboard, at: 'dashboard.html', ready: 'button[aria-label^="Wounds minus"]' },
  { name: PAGE.ploys, at: 'dashboard.html', ready: '#mytabs #ploy-tab', tap: "document.querySelector('#mytabs #ploy-tab')" },
  ...READ.map((team) => ({ name: PAGE.old(team), at: `roster.html?rid=${kt21.ids[team]}`, ready: '.opcard h2' })),
  ...['kt18', 'kt24'].flatMap((e) => [
    { name: PAGE.roster(e), at: `app/index.html#${e}/roster/${encodeURIComponent(made[e].roster)}`, ready: 'article' },
    { name: PAGE.game(e), at: `app/index.html#${e}/dashboard/${encodeURIComponent(made[e].game)}`, ready: 'button[aria-label$=": 1 damage"]' },
    { name: PAGE.card(e), at: `app/index.html#${e}/team/${encodeURIComponent(made[e].card.team)}`, ready: `button[aria-label=${text(`Edit datacard ${made[e].card.name}`)}]`, card: true },
  ]),
];

/* Runs in the page. What a visitor reads, line by line, and what no text holds: ticks, fields, pressed buttons, the number beside a minus. */
function readWords(card) {
  const flat = (t) => (t ?? '').replace(/\s+/g, ' ').trim();
  const root = card ? document.querySelector(card)?.closest('article') : document.body;
  if (!root) return null;
  const names = (e) => flat(e.getAttribute('aria-label') || [...(e.labels ?? [])].map((l) => l.innerText).join(' ') || e.innerText || e.placeholder || e.id);
  const lines = root.innerText.split('\n').map(flat).filter(Boolean);
  for (const e of root.querySelectorAll('input, select, textarea, button')) {
    if (!e.checkVisibility()) continue;
    // Not "not ticked": that would hold the words "ticked: ...", which the check asks for
    if (e.type === 'checkbox' || e.type === 'radio') lines.push(`${e.checked ? 'ticked' : 'empty box'}: ${names(e)}`);
    else if (e.localName === 'select') lines.push(`chosen: ${flat(e.selectedOptions[0]?.text)} (${names(e)})`);
    else if (e.localName !== 'button') lines.push(`field: ${flat(e.value)} (${names(e)})`);
    else if (e.getAttribute('aria-pressed') === 'true') lines.push(`pressed: ${names(e)} (${flat(e.closest('[role=group]')?.getAttribute('aria-label'))})`);
    const beside = e.localName === 'button' && e.getAttribute('aria-label') && flat(e.nextElementSibling?.innerText);
    if (/^\d+( ?\/ ?\d+)?$/.test(beside)) lines.push(`"${names(e)}" stands beside ${beside}`);
  }
  return lines;
}

const hash = (bytes) => createHash('sha256').update(bytes).digest('hex');
/** For each folder, the files of the last load that are not its own, told by their bytes; and those that could not be read. */
async function filesOf(page, folders) {
  const foreign = folders.map(() => []);
  const unread = [];
  for (const [id, r] of page.requests) {
    if (!r.status || r.failed || r.status >= 300 || !['Document', 'Script', 'Stylesheet', 'Fetch', 'XHR'].includes(r.type)) continue;
    const path = new URL(r.url).pathname;
    const { body, base64Encoded } = await page.send('Network.getResponseBody', { requestId: id }).catch(() => ({}));
    if (body === undefined) { unread.push(path); continue; }
    const got = hash(Buffer.from(body, base64Encoded ? 'base64' : 'utf8'));
    folders.forEach((f, i) => { const { file } = fileFor(f, r.url); if (!file || hash(readFileSync(file)) !== got) foreign[i].push(path); });
  }
  return { foreign, unread };
}

/** The words of every page of the list, and what went wrong on the way. `folder` is the build they must come from. */
async function readAll(page, at, list, folder) {
  const words = {};
  const errors = [];
  const consoleErrors = [];
  for (const p of list) {
    try {
      await page.open(at(p.at));
      await page.until(`!!document.querySelector(${text(p.ready)})`, { timeout: 10_000 }).catch(() => say(`${p.name}: ${p.ready} is not on the page`));
      const { foreign: [foreign], unread } = await filesOf(page, [folder]);
      if (foreign.length || unread.length) errors.push(`${p.name}: not known to be the build of ${folder}: ${[...foreign, ...unread].join(', ')}`);
      if (p.tap) await tap(page, p.name, p.tap);
      await calm(page);
      // What comes out of storage can come after the page went quiet: read until it says the same twice
      let last;
      for (let i = 0; ; i++) {
        const lines = await page.read(readWords, p.card ? p.ready : null);
        if (!lines) throw new Error('the card is not on its page');
        if (lines.join('\n') === last) { words[p.name] = lines; break; }
        if (i > 20) throw new Error('its words keep changing');
        last = lines.join('\n');
        await sleep(400);
      }
      consoleErrors.push(...page.errors.map((error) => ({ page: p.name, error })));
    } catch (e) { errors.push(`${p.name} could not be read: ${e.message}`); }
  }
  return { words, errors, consoleErrors };
}

const cacheOf = (folder) => /CACHE = '([^']+)'/.exec(readFileSync(join(folder, 'sw.js'), 'utf8'))?.[1];

/** Options: `before`, `after` (folders), `ignore` (paths of data packs), `size`, `port`, `out`, `patience` (seconds to wait for an offline worker). */
export async function checkPhone({ before, after, ignore = [], size = '390x844', port = 5743, out = 'phone', patience, scratch: label, limits }) {
  checkOut(out);
  checkIgnore(ignore);
  for (const f of [before, after]) if (!f || !existsSync(join(f, 'sw.js'))) throw new Error(`${f} is no copy of the site: it has no sw.js`);
  const folder = `${scratch(label)}/out/${out}`;
  mkdirSync(folder, { recursive: true });
  const keep = (name, data) => writeFileSync(`${folder}/${name}.json`, JSON.stringify(data, null, 1));
  const server = await serve(before, port, { next: true });
  const at = (path) => new URL(path, server.address).href;
  const errors = [];
  let browser;
  let answer;
  try {
    browser = await startEdge({ scratch: label, limits });
    const page = await browser.page(readSize(size));
    // As in update.mjs: until the browser has looked for a new worker, which it does some two seconds after a page opened
    const home = async () => {
      const from = server.requests.length;
      await page.open(at(HOME));
      const files = await filesOf(page, [before, after]);
      const waits = await workerReady(page, { patience, asked: (path) => server.requests.slice(from).some((q) => q.path === path) });
      if (waits) errors.push('A new offline worker is installed but waits until every page is closed');
      return files;
    };
    await page.open(at(HOME));
    await workerReady(page, { control: false, patience });

    const mend = async (e) => {
      writeFileSync(`${folder}/stuck.png`, await page.picture());
      throw new Error(`The phone could not be filled (${folder}/stuck.png shows where it stood). When the site's words or buttons have changed, mend phone.mjs: ${e.message}`);
    };
    say('Filling the phone: Kill Team 2021');
    const made = { kt21: await fillOld(page, at).catch(mend) };
    for (const e of ['kt18', 'kt24']) { say(`Filling the phone: Kill Team ${NAMES[e]}`); made[e] = await fillApp(page, at, e).catch(mend); }
    const list = pagesOf(made);
    const first = await readAll(page, at, list, before);
    await home();
    const full = await dump(page);
    keep('stored-before', full.data);
    keep('words-before', first.words);
    errors.push(...first.errors, ...whatIsMissing(made, full.data, first.words));
    if (errors.length) say('The phone is not full: what follows is no proof');

    server.swap(after);
    for (const load of ['first load after the update', 'second load after the update']) {
      const { foreign: [old, next], unread } = await home();
      // The first load is still the old build, as it should be: the offline worker answers it and fetches the new one meanwhile
      const right = !next.length || (load.startsWith('first') && !old.length);
      if (!right) errors.push(`${load}: not the build of ${after}: ${next.join(', ')}`);
      if (unread.length) errors.push(`${load}: could not be read: ${unread.join(', ')}`);
      say(`${load}: ${!old.length && !next.length ? 'files that are the same in both folders' : right ? (next.length ? 'the older build' : 'the newer build') : 'WRONG'}`);
    }
    const updated = await dump(page);
    keep('stored-after', updated.data);
    if (!updated.data.caches.includes(cacheOf(after))) errors.push(`The update did not arrive: the offline caches are ${updated.data.caches.join(', ')}, and the newer build's is ${cacheOf(after)}`);

    const second = await readAll(page, at, list, after);
    errors.push(...second.errors);
    await home();
    const looked = await dump(page);
    keep('stored-after-looking', looked.data);
    keep('words-after', second.words);
    const known = first.consoleErrors.map(text);
    const db = oldRosters(full.data);
    const of = (table, e) => Object.values(full.data.indexedDB['kt-app'].tables[table].rows).filter((r) => (r.edition ?? r.packId.slice(0, 4)) === e).length;
    answer = {
      stored: { kt21: { rosters: db.rosters.length, operatives: db.operatives.length }, ...Object.fromEntries(['kt18', 'kt24'].map((e) => [e, { rosters: of('rosters', e), games: of('matches', e), editedCards: of('overrides', e) }])), ...full.counts },
      pages: list.length, ...compare({ before: full.data, after: updated.data, looked: looked.data, words: { before: first.words, after: second.words }, ignore }),
      errors, consoleErrors: second.consoleErrors.filter((e) => !known.includes(text(e))), workerErrors: page.workerErrors, outside: browser.outside, folder,
    };
    if (first.consoleErrors.length) answer.notes.push({ kind: 'errors in the console of the older build', list: first.consoleErrors });
  } finally {
    const closed = await browser?.close();
    await server.close();
    if (answer) answer.browser = { processes: closed.processes, left: closed.left, account: closed.account, guard: closed.guard };
  }
  keep('answer', answer);
  return answer;
}

await cli(import.meta, async (args) => {
  const { values, positionals: [before, after] } = parseArgs({ args, allowPositionals: true, options: { ignore: { type: 'string', multiple: true }, out: { type: 'string' }, port: { type: 'string' }, patience: { type: 'string' }, ...LIMIT_OPTIONS } });
  if (!before || !after) throw new Error('Which two builds? node phone.mjs <before> <after>');
  const patience = values.patience === undefined ? undefined : Number(values.patience);
  if (patience !== undefined && !(patience > 0)) throw new Error(`"${values.patience}" is not a number of seconds`);
  const r = await checkPhone({ ...values, before, after, patience, port: values.port === undefined ? undefined : readPort(values.port), limits: limitsFrom(values) });
  for (const e of r.errors) say(`NOT DONE: ${e}`);
  for (const d of r.differences) say(`${d.path}\n  before: ${d.before}\n  after: ${d.after}`);
  for (const d of r.byLooking) say(`Changed by opening a page: ${d.path}\n  before: ${d.before}\n  after: ${d.after}`);
  for (const w of r.words) say(`The words of ${w.page}: ${w.note ?? ''}\n  before: ${w.before.join(' | ')}\n  after: ${w.after.join(' | ')}`);
  // A pack that changed can differ in thousands of values: all of them are in answer.json
  const totals = Object.fromEntries(['differences', 'byLooking', 'words', 'errors', 'ignored'].map((k) => [k, r[k].length]));
  const cut = (list) => list.slice(0, 25);
  return { tool: 'phone', ...r, totals, differences: cut(r.differences), byLooking: cut(r.byLooking), ignored: cut(r.ignored), words: cut(r.words).map((w) => ({ ...w, before: cut(w.before), after: cut(w.after) })), code: phoneExit(r) };
});
