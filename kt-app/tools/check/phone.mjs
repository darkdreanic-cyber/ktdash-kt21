// A phone full of saved things, while the site is updated: rosters, running games and edited cards of all three editions are made on the
// first folder, the site is updated to the second, and every stored value and the words of every thing's own page are compared. Then
// something is saved on the second in the game of each edition, and nothing else may have changed by it.
//   node phone.mjs <before> <after> [--ignore <path of one pack>]... [--out <name>] [--port <port>] [--patience <seconds>]
// It does not judge: a package that changes a name shows that name, and you read whether that is all. Not in it: README.md, "Not in it"
// and "Only at its start". Of a page only what shows at 390x844 when it opens (and the Ploys and Notes tabs of the old Dashboard).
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
/** What is carried, each a name that no other card or rule holds. In Kill Team 2018 a model carries it, and of the Kroot only `model` can: it joins them. In 2024 the team does. */
const GEAR = { kt21: 'Climbing Rope', kt18: 'Iron Will', kt24: 'Foregrip' };
const CARRIER = 'Dahyak Grekh';
const SCORED = { kt18: { key: 'mission', label: 'Mission VP' }, kt24: { key: 'crit', label: 'Crit Op' } };
/** Every game is played on to here, and one point is scored: a value at its start would not show that it was set back. */
const TURN = 2;

/* ---- Without a browser: what is stored, what differs ---- */

/** As in pages.mjs: one data pack, or something below its row. Anything wider would hide what a visitor made. */
const ONE_PACK = /^indexedDB\/[^/*]+\/tables\/packs\/rows\/[^/*]+(\/.*)?$/;
export function checkIgnore(ignore) {
  for (const path of ignore) if (!ONE_PACK.test(path)) throw new Error(`--ignore ${path} is refused: it takes the path of one data pack only, such as indexedDB/kt-app/tables/packs/rows/kt18-battlescribe. Rosters, games and edited cards are what this check is for.`);
}

const row = (data, table, id) => data.indexedDB['kt-app']?.tables[table]?.rows[id];
const OLD = 'ktdash21.db';
const parsed = (words) => { try { return JSON.parse(words) ?? undefined; } catch { return undefined; } };
/** An update can leave anything here: what is no list counts as an empty one. */
const list = (x) => (Array.isArray(x) ? x : []);
const oldRosters = (data) => { const db = parsed(data.localStorage?.[OLD]); return { rosters: list(db?.rosters), operatives: list(db?.operatives) }; };
/** These words as they are, in capitals or not. No digit may touch them: a 12 on the page is not the 1 that was asked for. */
const escaped = (words) => words.replace(/[\\^$.*+?()[\]{}|]/g, '\\$&');
const literal = (words) => new RegExp(`(?<!\\d)${escaped(words)}(?!\\d)`, 'i');
/** A line that is these words and nothing else: some rosters' names are the beginning of another's. */
const line = (words) => new RegExp(`^${escaped(words)}$`, 'i');
const NAMES = { kt18: '2018', kt21: '2021', kt24: '2024' };
const PAGE = {
  dashboard: '2021 Dashboard, operatives', ploys: '2021 Dashboard, ploys', notes: '2021 Dashboard, notes', old: (team) => `2021 roster ${team}`,
  rosters: (e) => `${NAMES[e]} My Rosters`, games: (e) => `${NAMES[e]} saved games`,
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
  for (const [team, id] of Object.entries(ids)) {
    const own = db.rosters.find((r) => r.rosterid === id);
    if (!own || !opsOf(id).length) missing.push(`The 2021 roster ${team} is not in what the browser stored, or has no operatives`);
    else need(`The 2021 roster ${team}`, true, PAGE.rosters('kt21'), line(own.rostername));
  }
  for (const team of READ) need(`The 2021 roster ${team}`, Boolean(ids[team]), PAGE.old(team), ...opsOf(ids[team]).map((o) => o.opname));
  const played = db.rosters.find((r) => r.rosterid === battle.rosterid);
  const op = (id) => db.operatives.find((o) => o.rosteropid === id);
  need('The lost wound of the 2021 game', op(battle.hurt.id)?.curW === battle.hurt.wounds, PAGE.dashboard, `"Wounds minus: ${battle.hurt.name}" stands beside ${battle.hurt.wounds}`);
  need('The changed order of the 2021 game', op(battle.order.id)?.oporder === battle.order.order, PAGE.dashboard, `pressed: ${battle.order.order} (${battle.order.name}: order)`);
  need('The equipment of the 2021 game', Boolean(op(battle.gear.id)?.eqids.split(',').includes(battle.gear.eqid)), PAGE.dashboard, GEAR.kt21);
  need('The Turning Point of the 2021 game', played?.TP === TURN, PAGE.dashboard, `"Turn minus" stands beside ${TURN}`);
  need('The Command Point of the 2021 game', played?.CP === battle.cp, PAGE.dashboard, `"CP minus" stands beside ${battle.cp}`);
  need('The activated operative of the 2021 game', op(battle.hurt.id)?.activated === 1, PAGE.dashboard, 'ticked: Activated');
  need('The note on the 2021 roster', played?.notes === NOTE, PAGE.notes, `field: ${NOTE}`);
  // Its field is folded away on every page
  need('The note on an operative of 2021', op(battle.hurt.id)?.notes === NOTE);
  need('The victory point of the 2021 game', played?.VP === 1, PAGE.dashboard, '"VP minus" stands beside 1');
  need('The ticked ploy of the 2021 game', Boolean(played?.ployids.split(',').includes(battle.ploy.id)), PAGE.ploys, `ticked: ${battle.ploy.name}`);
  for (const e of ['kt18', 'kt24']) {
    const { roster, game, hurt, card, gear } = made[e];
    const r = row(data, 'rosters', roster);
    need(`The ${NAMES[e]} roster`, r?.operatives.length > 0, PAGE.roster(e), r?.name ?? 'its name');
    need(`The ${NAMES[e]} roster`, true, PAGE.rosters(e), line(r?.name ?? 'its name'));
    need(`The note on the ${NAMES[e]} roster`, r?.notes === NOTE, PAGE.roster(e), `field: ${NOTE} (Roster notes)`);
    const noted = r?.operatives[0];
    need(`The note on an operative of ${NAMES[e]}`, noted?.notes === NOTE, PAGE.roster(e), `field: ${NOTE} (Notes on `);
    const m = row(data, 'matches', game);
    const o = m?.operatives.find((x) => x.uid === hurt.uid);
    need(`The ${NAMES[e]} game`, Boolean(m), PAGE.games(e), line(m?.title ?? 'its title'));
    // The game keeps its own copy of what is carried, with the uid of the model behind the number of its side
    const carries = (x) => Boolean(x?.equipmentIds?.includes(gear.id));
    const [onRoster, inGame] = gear.uid ? [r?.operatives.find((x) => x.uid === gear.uid), m?.operatives.find((x) => x.uid === `0-${gear.uid}`)] : [r, m?.sides?.[0]];
    need(`The equipment of the ${NAMES[e]} roster`, carries(onRoster), PAGE.roster(e), gear.uid ? GEAR[e] : `ticked: ${GEAR[e]}`);
    need(`The equipment of the ${NAMES[e]} game`, carries(inGame), PAGE.game(e), gear.uid ? GEAR[e] : /^Equip$/);
    need(`The turn of the ${NAMES[e]} game`, m?.turn === TURN, PAGE.game(e), new RegExp(`^${TURN}/\\d+$`));
    need(`The victory point of the ${NAMES[e]} game`, m?.sides?.[0].vp[SCORED[e].key] === 1, PAGE.game(e), `${SCORED[e].label} 1`);
    need(`The activated operative of the ${NAMES[e]} game`, o?.activated === true, PAGE.game(e), new RegExp(`^ticked: ${hurt.name}: act`, 'i'));
    need(`The lost wound of the ${NAMES[e]} game`, o?.wounds === hurt.wounds && (o.fleshWounds ?? 0) === hurt.flesh, PAGE.game(e), hurt.flesh ? /(^|\D)1 flesh wound/i : `"${hurt.name}: 1 damage" stands beside ${hurt.wounds}`);
    const edited = row(data, 'overrides', card.id)?.operative;
    need(`The edited card of ${NAMES[e]}`, edited?.stats[card.stat] === card.value && edited.notes === NOTE, PAGE.card(e), new RegExp(`\\b${NOTE}\\b`, 'i'), new RegExp(`(^|\\s)${card.value}["+]?(\\s|$)`));
  }
  return missing;
}

/** The lines two pages do not share, each as often as it is missing on the other side. */
const without = (x, y) => { const rest = [...y]; return x.filter((v) => { const i = rest.indexOf(v); if (i >= 0) rest.splice(i, 1); return i < 0; }); };

/**
 * Two lists as tables by the id of their entries, so that one lost entry is one difference and not every value behind it. Another order
 * of the entries that are on both sides is a difference of its own, `(order)`. Anything but two lists stays as it is.
 */
function byId(x, y, key) {
  if (!Array.isArray(x) || !Array.isArray(y)) return [x, y];
  const [a, b] = [x, y].map((list) => {
    const table = new Map();
    for (const [i, v] of list.entries()) { const id = v?.[key] ?? `no ${key}`; table.set(table.has(id) || !v?.[key] ? `${id} (entry ${i})` : id, v); }
    return table;
  });
  const order = (t, other) => [...t.keys()].filter((id) => other.has(id)).join(' ');
  const [p, q] = [order(a, b), order(b, a)];
  return [[a, p], [b, q]].map(([t, own]) => Object.fromEntries(p === q ? t : [...t, ['(order)', own]]));
}

/** `diff` of two dumps, with every list of rosters and operatives as such a table. */
function differ(one, two, ignore) {
  const both = [one, two].map((d) => ({ ...d, localStorage: { ...d.localStorage }, indexedDB: { ...d.indexedDB } }));
  const old = both.map((d) => parsed(d.localStorage[OLD]));
  if (old.every((db) => db && typeof db === 'object')) {
    for (const [table, key] of [['rosters', 'rosterid'], ['operatives', 'rosteropid']]) [old[0][table], old[1][table]] = byId(old[0][table], old[1][table], key);
    both.forEach((d, i) => { d.localStorage[OLD] = JSON.stringify(old[i]); });
  }
  if (both.every((d) => d.indexedDB['kt-app'])) {
    for (const d of both) d.indexedDB['kt-app'] = structuredClone(d.indexedDB['kt-app']);
    for (const table of ['rosters', 'matches']) {
      const [a, b] = both.map((d) => d.indexedDB['kt-app'].tables[table]?.rows ?? {});
      for (const id of Object.keys(a)) if (b[id]) [a[id].operatives, b[id].operatives] = byId(a[id].operatives, b[id].operatives, 'uid');
    }
  }
  const found = diff(...both, { ignore });
  // The tables were written anew, so another way to write the same values has to be looked for in the texts themselves
  const [a, b] = [one, two].map((d) => d.localStorage?.[OLD]);
  if (a !== b && !found.differences.some((d) => d.path.startsWith(`localStorage/${OLD}`))) found.differences.push({ path: `localStorage/${OLD}/(the same values, written differently)`, a: `${a?.length} letters`, b: `${b?.length} letters` });
  return found;
}

/** How much is stored of what a visitor makes. */
function tally(data) {
  const db = oldRosters(data);
  const of = (table, e) => Object.values(data.indexedDB?.['kt-app']?.tables[table]?.rows ?? {}).filter((r) => (r.edition ?? r.packId?.slice(0, 4)) === e);
  return {
    kt21: { rosters: db.rosters.length, operatives: db.operatives.length },
    ...Object.fromEntries(['kt18', 'kt24'].map((e) => [e, { rosters: of('rosters', e).length, operatives: of('rosters', e).reduce((n, r) => n + list(r.operatives).length, 0), games: of('matches', e).length, editedCards: of('overrides', e).length }])),
  };
}

/**
 * Everything that differs. `before`, `after`, `looked`, `saved` are dumps (`data`): full on the older build, updated, once every page was
 * opened again, and once something was saved on the newer build.
 */
export function compare({ before, after, looked, saved = looked, words, ignore = [] }) {
  const update = differ(before, after, ignore);
  const looking = differ(after, looked, ignore);
  const saving = differ(looked, saved, ignore);
  const told = (list) => list.map(({ path, a, b }) => ({ path, before: a, after: b }));
  const pages = [...new Set([...Object.keys(words.before), ...Object.keys(words.after)])];
  const { differences, notes } = cacheNames(before, after, update.differences);
  return {
    stored: tally(before), storedAfter: tally(after), compared: update.compared, differences: told(differences), byLooking: told(looking.differences), bySaving: told(saving.differences),
    ignored: [...new Set([update, looking, saving].flatMap((x) => x.ignored).map((d) => d.path))], unused: ignore.filter((p) => [update, looking, saving].every((x) => x.unused.includes(p))),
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
export const phoneExit = (r) => (r.errors.length ? 2 : [r.differences, r.byLooking, r.bySaving, r.words, r.consoleErrors, r.workerErrors, r.outside].some((l) => l?.length) ? 1 : 0);

/* ---- In the browser ---- */

const text = JSON.stringify;
const button = (words, within = 'document') => `[...${within}.querySelectorAll('button, a.btn')].find((e) => ${words}.test(e.textContent.trim()) && !e.disabled && e.checkVisibility())`;
const labelled = (label, nth = 0) => `[...document.querySelectorAll('button')].filter((e) => e.getAttribute('aria-label') === ${text(label)} && e.checkVisibility())[${nth}]`;
const ticked = (label, within = 'document') => `[...${within}.querySelectorAll('label')].find((l) => l.textContent.trim().startsWith(${text(label)}) && l.checkVisibility())?.control`;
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

/** The message at the foot of the window goes by itself, and would stand among the words of the page and over its buttons. */
const calm = async (page) => { await page.until("!document.querySelector('.kt-toast, #toast.show, .kt-dash-note p')", { timeout: 20_000 }); await page.quiet(); };

/** Types the note into a field that a tap has to open first, or not. */
async function note(page, field) {
  await tap(page, 'the field for a note', field);
  await page.type(NOTE);
}

const PLOYS_TAB = "document.querySelector('#mytabs #ploy-tab')";
const NOTES_TAB = "document.querySelector('#mytabs #eq-tab')";

/** The old Kill Team 2021 pages: a roster of every team, and a game with one of them. */
async function fillOld(page, at) {
  await page.open(at('rosters.html'));
  const ids = await page.evaluate(readFileSync(join(import.meta.dirname, 'kt21-rosters.js'), 'utf8'));
  for (const team of [PLAYED, ...READ]) if (!ids[team]) throw new Error(`There is no kill team ${team} any more: name another one`);
  const rosterid = ids[PLAYED];
  await page.open(at(`roster.html?rid=${rosterid}`));
  await tap(page, 'Play with this roster', button('/^(Deploy|Play with this roster|Play)$/'));
  await page.until(`location.pathname.endsWith('/dashboard.html') && !!document.querySelector('button[aria-label^="Wounds minus"]')`);
  await page.quiet();
  const now = (data) => { const db = oldRosters(data); return { roster: db.rosters.find((r) => r.rosterid === rosterid), ops: db.operatives.filter((o) => o.rosterid === rosterid).sort((a, b) => a.seq - b.seq) }; };
  const { roster, ops } = await stored(page, 'The played roster', (data) => { const n = now(data); return n.roster && n.ops.length > 1 && n; });
  const one = (id, data) => now(data).ops.find((o) => o.rosteropid === id);

  const first = ops.find((o) => o.curW > 1);
  const hurt = { id: first.rosteropid, name: first.opname, wounds: first.curW - 1 };
  // First of all: a new Turning Point takes the ticks away
  await tap(page, 'the next Turning Point', labelled('Turn plus'));
  const { CP } = await stored(page, 'The Turning Point of the 2021 game', (data) => now(data).roster.TP === TURN && now(data).roster);
  const cp = CP + 1;
  await tap(page, 'a Command Point', labelled('CP plus'));
  await stored(page, 'The Command Point of the 2021 game', (data) => now(data).roster.CP === cp);
  // The message of Turn plus, with its "Undo turn", does not go by itself: the Command Point took it away
  await calm(page);
  await tap(page, 'one wound less', labelled(`Wounds minus: ${hurt.name}`));
  await stored(page, 'The lost wound of the 2021 game', (data) => one(hurt.id, data).curW === hurt.wounds);

  await tap(page, 'Activated', `document.getElementById(${text(`chkactivated_${hurt.id}`)})`);
  await stored(page, 'The activated operative of the 2021 game', (data) => one(hurt.id, data).activated === 1);
  const folded = text(`#opnotes_${hurt.id}`);
  await tap(page, 'its notes', `[...document.querySelectorAll('[data-bs-target]')].find((e) => e.dataset.bsTarget === ${folded})`);
  await note(page, `document.querySelector(${folded}).querySelector('textarea')`);
  await stored(page, 'The note on an operative of 2021', (data) => one(hurt.id, data).notes === NOTE);

  const second = ops.find((o) => o !== first);
  await tap(page, 'the pencil of an operative', `[...document.querySelectorAll('#ops .opcard')].find((c) => c.innerText.toLowerCase().includes(${text(second.opname.toLowerCase())}))?.querySelector('i.fa-edit')`);
  const box = "document.querySelector('#editopmodal.show')";
  await tap(page, GEAR.kt21, `[...(${box}?.querySelectorAll('.twocols input[type=checkbox]') ?? [])].find((e) => e.nextElementSibling.textContent.trim().startsWith(${text(GEAR.kt21)}))`);
  await tap(page, 'Save', `[...(${box}?.querySelectorAll('button') ?? [])].find((e) => /^Save$/.test(e.textContent.trim()))`);
  const eqid = await stored(page, 'The equipment of the 2021 game', (data) => one(second.rosteropid, data).eqids);
  await page.until("!document.querySelector('.modal.show, .modal-backdrop')");
  await calm(page);

  const order = { id: second.rosteropid, name: second.opname, order: second.oporder === 'engage' ? 'conceal' : 'engage' };
  await tap(page, 'the other order', `[...document.querySelectorAll('[role=group]')].find((g) => g.getAttribute('aria-label') === ${text(`${order.name}: order`)})?.querySelector('.kt-dash-${order.order}')`);
  await stored(page, 'The changed order of the 2021 game', (data) => one(order.id, data).oporder === order.order);

  for (let vp = roster.VP; vp !== 1;) {
    await tap(page, 'victory points', labelled(vp > 1 ? 'VP minus' : 'VP plus'));
    vp += vp > 1 ? -1 : 1;
    const wanted = vp;
    await stored(page, 'The victory points of the 2021 game', (data) => now(data).roster.VP === wanted);
  }

  await tap(page, 'the Notes tab', NOTES_TAB);
  await note(page, "document.querySelector('#notes textarea')");
  await stored(page, 'The note on the 2021 roster', (data) => now(data).roster.notes === NOTE);

  await tap(page, 'the Ploys tab', PLOYS_TAB);
  const tick = "document.querySelector('#ploys .kt-dash-tick')";
  await tap(page, 'a strategic ploy', `${tick}?.querySelector('input')`);
  const name = await page.evaluate(`${tick}.innerText.trim()`);
  const id = await stored(page, 'The ticked ploy of the 2021 game', (data) => now(data).roster.ployids);
  return { ids, battle: { rosterid, hurt, order, cp, gear: { id: second.rosteropid, eqid }, ploy: { id, name } } };
}

/**
 * The app's own pages: a roster and a first game by the script beside this one, then equipment and a note for the roster and a second game
 * with it, played on to the next turn, with a lost wound, a tick and a point; and an edited card of an operative that plays.
 */
async function fillApp(page, at, edition) {
  await page.open(at(`app/index.html#${edition}/${edition === 'kt18' ? 'rules' : 'rosters'}`));
  await page.evaluate(readFileSync(join(import.meta.dirname, `${edition}-game.js`), 'utf8'));
  await calm(page);
  const shown = async () => decodeURIComponent(/\/dashboard\/([^/]+)$/.exec(await page.evaluate('location.hash'))?.[1] ?? '');
  const played = (id, data) => {
    const m = row(data, 'matches', id);
    const r = m && row(data, 'rosters', m.sides[0].rosterId);
    return r && { match: m, roster: r, pack: row(data, 'packs', r.packId) };
  };
  const opening = await shown();
  const { roster: { id: rosterId } } = await stored(page, `The ${NAMES[edition]} game`, (data) => played(opening, data));

  await page.open(at(`app/index.html#${edition}/roster/${encodeURIComponent(rosterId)}`));
  const now = (data) => row(data, 'rosters', rosterId);
  let gear;
  if (edition === 'kt18') {
    await tap(page, 'Change Models', button('/^Change (Operatives|Models)$/'));
    await tap(page, `Add ${CARRIER}`, button(`/^Add ${CARRIER}$/`, BOX));
    await tap(page, 'Done', button('/^Done$/', BOX));
    await tap(page, `Edit ${CARRIER}`, labelled(`Edit ${CARRIER}`));
    await tap(page, GEAR[edition], ticked(GEAR[edition], BOX));
    await tap(page, 'Save', button('/^Save$/', BOX));
    gear = await stored(page, 'The equipment of the 2018 roster', (data) => { const o = now(data).operatives.find((x) => x.equipmentIds.length); return o && { uid: o.uid, id: o.equipmentIds[0] }; });
  } else {
    await tap(page, GEAR[edition], ticked(GEAR[edition]));
    gear = await stored(page, 'The equipment of the 2024 roster', (data) => now(data).equipmentIds.length && { id: now(data).equipmentIds[0] });
  }
  await note(page, "document.querySelector('textarea[aria-label=\"Roster notes\"]')");
  await stored(page, `The note on the ${NAMES[edition]} roster`, (data) => now(data).notes === NOTE);

  await tap(page, 'the notes of an operative', "document.querySelector('.kt-cardnotes button')");
  await note(page, "document.querySelector('.kt-cardnotes textarea')");
  await stored(page, `The note on an operative of ${NAMES[edition]}`, (data) => now(data).operatives[0].notes === NOTE);

  await tap(page, 'Play with this roster', button('/^(Deploy|Play with this roster|Play)$/'));
  await tap(page, 'Start Game', button('/^Start Game$/'));
  await page.until(`!!(${button('/^Begin Battle$/')})`);
  await calm(page);
  const game = await shown();
  if (game === opening) throw new Error('no second game was started');
  await tap(page, 'Begin Battle', button('/^Begin Battle$/'));
  const turn = (data) => row(data, 'matches', game)?.turn;
  await stored(page, `The second ${NAMES[edition]} game`, (data) => turn(data) === 1);
  // As many as the edition has phases: six in 2018, two in 2024
  for (let i = 0; (await dump(page).then(({ data }) => turn(data))) < TURN; i++) {
    if (i > 9) throw new Error('the next turn does not come');
    await tap(page, 'Next Phase', button('/^Next Phase$/'));
    await sleep(500); // On the screen before it is in storage
  }
  await tap(page, 'the initiative', "document.querySelector('[role=group][aria-label=Initiative] button')");
  await tap(page, 'Score', "document.querySelector('.kt-score-open')");
  await tap(page, 'a victory point', labelled(`Increase ${SCORED[edition].label}`));
  await stored(page, `The victory point of the ${NAMES[edition]} game`, (data) => row(data, 'matches', game).sides[0].vp[SCORED[edition].key] === 1);
  const { match, roster, pack } = await stored(page, `The ${NAMES[edition]} game`, (data) => played(game, data));

  // One with more than one wound; a model with one alone gets a flesh wound instead
  const mine = match.operatives.filter((o) => o.side === 0);
  const o = mine.find((x) => x.maxWounds > 1) ?? mine[0];
  const minus = labelled(`${o.name}: 1 damage`, mine.filter((x) => x.name === o.name).indexOf(o));
  const flesh = o.maxWounds > 1 ? 0 : 1;
  await tap(page, 'one wound less', minus);
  if (flesh) await tap(page, 'Flesh Wound', button('/^Flesh Wound$/', `${minus}.closest('article')`));
  const hurt = { uid: o.uid, name: o.name, wounds: flesh ? o.wounds : o.wounds - 1, flesh };
  await stored(page, `The lost wound of the ${NAMES[edition]} game`, (data) => { const x = row(data, 'matches', game).operatives.find((y) => y.uid === o.uid); return x.wounds === hurt.wounds && (x.fleshWounds ?? 0) === flesh; });

  await tap(page, 'activated', `[...document.querySelectorAll('input[type=checkbox]')].filter((e) => e.checkVisibility() && /: (acted|activated)$/.test(e.getAttribute('aria-label')))[${mine.indexOf(o)}]`);
  await stored(page, `The activated operative of the ${NAMES[edition]} game`, (data) => row(data, 'matches', game).operatives.find((x) => x.uid === o.uid).activated);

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
  return { roster: roster.id, game, hurt, card, gear };
}

/** Every page that is read, before the update and after it. `ready` is waited for, but a page may lack it after the update: then its words say so. */
const pagesOf = ({ kt21, ...made }) => [
  { name: PAGE.dashboard, at: 'dashboard.html', ready: 'button[aria-label^="Wounds minus"]' },
  { name: PAGE.ploys, at: 'dashboard.html', ready: '#mytabs #ploy-tab', tap: PLOYS_TAB },
  { name: PAGE.notes, at: 'dashboard.html', ready: '#mytabs #eq-tab', tap: NOTES_TAB },
  { name: PAGE.rosters('kt21'), at: 'rosters.html', ready: 'h4 a[href^="roster.html"]' },
  ...READ.map((team) => ({ name: PAGE.old(team), at: `roster.html?rid=${kt21.ids[team]}`, ready: '.opcard h2' })),
  ...['kt18', 'kt24'].flatMap((e) => [
    { name: PAGE.rosters(e), at: `app/index.html#${e}/rosters`, ready: 'a[href*="/roster/"]' },
    { name: PAGE.games(e), at: `app/index.html#${e}/dashboard`, ready: 'h4 a[href*="/dashboard/"]' },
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
async function readAll(page, at, pages, folder) {
  const words = {};
  const errors = [];
  const consoleErrors = [];
  for (const p of pages) {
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

/**
 * One tap on the old Dashboard and one back. The old pages keep every roster in one text and write the whole of it at each tap, so what
 * a build no longer reads is gone from then on, though until now it still stood there.
 */
async function saveOnce(page, at, { battle: { rosterid } }) {
  const cp = (data) => oldRosters(data).rosters.find((r) => r.rosterid === rosterid)?.CP;
  await page.open(at('dashboard.html'));
  const before = cp((await dump(page)).data);
  await tap(page, 'a Command Point', labelled('CP plus'));
  const tapped = await stored(page, 'The Command Point', (data) => cp(data) === before + 1 && cp(data));
  await tap(page, 'the Command Point back', labelled('CP minus'));
  await stored(page, 'The Command Point taken back', (data) => cp(data) === before);
  return { before, tapped, back: cp((await dump(page)).data), consoleErrors: page.errors.map((error) => ({ page: `${PAGE.dashboard}, saved`, error })) };
}

/**
 * One tap in a running game of the app and its Undo. A tap stores the whole game as this build read it, and Undo the game as it was read,
 * its old date included: so the stored game is as before, unless the build does not read all of it.
 */
async function saveApp(page, at, { game }, edition) {
  const read = async () => row((await dump(page)).data, 'matches', game);
  await page.open(at(`app/index.html#${edition}/dashboard/${encodeURIComponent(game)}`));
  await page.until(`!!document.querySelector('button[aria-label$=": 1 damage"]')`);
  await calm(page);
  const was = await read();
  // One that keeps a wound, so that its card stays as it is; else the first that can be pressed
  const mine = list(was?.operatives).filter((o) => o.side === 0);
  const o = mine.find((x) => x.wounds > 1);
  await tap(page, 'one wound less', o ? labelled(`${o.name}: 1 damage`, mine.filter((x) => x.name === o.name).indexOf(o)) : `[...document.querySelectorAll('button[aria-label$=": 1 damage"]')].find((e) => !e.disabled && e.checkVisibility())`);
  const date = (data) => row(data, 'matches', game)?.updatedAt;
  const tapped = await stored(page, 'The tap', (data) => date(data) !== was?.updatedAt && date(data));
  await tap(page, 'Undo', "document.querySelector('button[title=\"Undo\"]')");
  await stored(page, 'The game as Undo gives it back', (data) => date(data) === was?.updatedAt);
  return { before: was?.updatedAt, tapped, back: (await read())?.updatedAt, consoleErrors: page.errors.map((error) => ({ page: `${PAGE.game(edition)}, saved`, error })) };
}

/**
 * Saves once in the running game of each edition. One counts as saved only when it was seen stored three times: before the tap, after it
 * and after the taking back, the last as the first. Every other one is an error, with its reason.
 */
export async function saveAll(page, at, made, acts = { kt21: saveOnce, kt18: saveApp, kt24: saveApp }) {
  const [saved, errors, consoleErrors] = [[], [], []];
  for (const edition of ['kt21', 'kt18', 'kt24']) {
    try {
      const seen = await acts[edition](page, at, made[edition], edition);
      consoleErrors.push(...seen?.consoleErrors ?? []);
      if (seen?.before === undefined || seen.tapped === undefined || seen.tapped === seen.before || seen.back !== seen.before) throw new Error(`what was stored before the tap, after it and after it was taken back: ${text([seen?.before, seen?.tapped, seen?.back])}`);
      saved.push(edition);
    } catch (e) { errors.push(`Nothing could be saved in the ${NAMES[edition]} game on the newer build: ${e.message}`); }
  }
  for (const edition of ['kt21', 'kt18', 'kt24']) if (!saved.includes(edition) && !errors.some((e) => e.includes(` ${NAMES[edition]} game`))) errors.push(`Nothing was saved in the ${NAMES[edition]} game on the newer build`);
  return { saved, errors, consoleErrors };
}

/** The answer with what saving gave (`said`, of `saveAll`) put into it: a game that could not be saved is an error of the whole run, so that it ends with 2. */
export const withSaved = (answer, said) => ({ ...answer, saved: said.saved, errors: [...answer.errors, ...said.errors], consoleErrors: [...answer.consoleErrors, ...said.consoleErrors] });

/** Saves once in the running games, then gives the answer of the whole run: that of `rest`, made after the saving, with what the saving gave put into it. */
export async function savedInto(page, at, made, rest, acts) {
  const said = await saveAll(page, at, made, acts);
  return withSaved(await rest(), said);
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
    const pages = pagesOf(made);
    const first = await readAll(page, at, pages, before);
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

    const second = await readAll(page, at, pages, after);
    errors.push(...second.errors);
    await home();
    const looked = await dump(page);
    keep('stored-after-looking', looked.data);
    keep('words-after', second.words);
    // Last of all: it changes what is stored, if only for a moment
    answer = await savedInto(page, at, made, async () => {
      const saved = await dump(page);
      keep('stored-after-saving', saved.data);
      const found = compare({ before: full.data, after: updated.data, looked: looked.data, saved: saved.data, words: { before: first.words, after: second.words }, ignore });
      return {
        pages: pages.length, saved: [], ...found, stored: { ...found.stored, ...full.counts }, storedAfter: { ...found.storedAfter, ...updated.counts },
        errors, consoleErrors: second.consoleErrors, workerErrors: page.workerErrors, outside: browser.outside, folder,
      };
    });
    const known = first.consoleErrors.map(text);
    answer.consoleErrors = answer.consoleErrors.filter((e) => !known.includes(text(e)));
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
  for (const d of r.bySaving) say(`Changed by a tap that saves: ${d.path}\n  before: ${d.before}\n  after: ${d.after}`);
  for (const w of r.words) say(`The words of ${w.page}: ${w.note ?? ''}\n  before: ${w.before.join(' | ')}\n  after: ${w.after.join(' | ')}`);
  // A pack that changed can differ in thousands of values: all of them are in answer.json
  const totals = Object.fromEntries(['differences', 'byLooking', 'bySaving', 'words', 'errors', 'ignored'].map((k) => [k, r[k].length]));
  const cut = (list) => list.slice(0, 25);
  return { tool: 'phone', ...r, totals, differences: cut(r.differences), byLooking: cut(r.byLooking), bySaving: cut(r.bySaving), ignored: cut(r.ignored), words: cut(r.words).map((w) => ({ ...w, before: cut(w.before), after: cut(w.after) })), code: phoneExit(r) };
});
