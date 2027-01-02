// WP-156: a game that could not be stored is only in the open page of the app. The page for what cannot be shown must not send anybody
// into losing it, and words about a failed reading do not speak of saving.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { beforeEach, test } from 'node:test';
import { load } from './fixtures/browser.ts';
import { all, draw, has, parse, words } from './fixtures/draw.ts';
import { newMatch, updateSide } from '../src/core/match.ts';
import type { MatchState } from '../src/core/types.ts';

type Rec = Record<string, unknown>;
interface Store {
  match: MatchState | null; unsaved: boolean; failed: { id: string; why: Error } | null; load: (id: string) => Promise<void>; start: (m: MatchState) => Promise<void>;
  close: () => void; undo: () => void; apply: (fn: (m: MatchState) => MatchState) => void; retry: () => Promise<boolean>; keep: () => Promise<boolean>;
}
const { db } = await load<{ db: Record<string, Rec> }>('core/db.ts');
const { useMatch, GameNotRead } = await load<{ useMatch: { getState: () => Store; getInitialState: () => Store; subscribe: (f: (s: Store) => void) => () => void }; GameNotRead: new (m: string) => Error }>('store/matchStore.ts');
const { useApp } = await load<{ useApp: { getState: () => { toast: string | null; waiting: { words: string }[]; notify: (w: string | null, stays?: boolean) => void }; setState: (s: Rec) => void } }>('store/appStore.ts');
const { PageError, RELOAD_QUESTION, reloadKeeping } = await load<{ PageError: unknown; RELOAD_QUESTION: Rec; reloadKeeping: (keep: () => Promise<boolean>, sure: () => Promise<boolean>, reload: () => void, patience?: number, kept?: () => boolean) => Promise<void> }>('ui/components/ErrorBoundary.tsx');
const { DashboardScreen } = await load<Rec>('ui/screens/Dashboard.tsx');
const { saveBackup } = await load<{ saveBackup: () => Promise<boolean> }>('ui/components/Keep.tsx');

const stored = new Map<string, MatchState>();
let writes = true, reads = true;
/** Why a write is refused while `writes` is false. */
const FULL = Object.assign(new Error('The quota has been exceeded.'), { name: 'QuotaExceededError' });
let refusal: Error = FULL;
/** While this is a list, each write waits in it for its answer. */
let waiting: ((works: boolean) => void)[] | null = null;
db.matches.put = async (m: MatchState) => {
  if (waiting) await new Promise<void>((ok, no) => { waiting!.push((works) => (works ? ok() : no(new Error(CLOSED)))); });
  if (!writes) throw refusal;
  stored.set(m.id, m);
};
db.matches.get = async (id: string) => {
  if (!reads) throw new Error('The storage was closed.');
  return stored.get(id);
};
const store = () => useMatch.getState();
const settle = () => new Promise((r) => { setTimeout(r); });
const cpUp = () => store().apply((m) => updateSide(m, 0, (s) => ({ ...s, cp: s.cp + 1 })));
const cp = (m?: MatchState | null) => m?.sides[0].cp;
const TOLD = 'The game could not be saved: this browser has no room left for this site.';
const AGAIN = `${TOLD} Free some space on this device, then tap Try Again.`;
/** An open game whose last change could not be stored. */
async function unsavedGame(): Promise<MatchState> {
  await store().start(newMatch('kt24', 'Open', ['Strategy', 'Firefight']));
  writes = false;
  cpUp();
  await settle();
  assert.deepEqual([store().unsaved, cp(store().match), cp(stored.get(store().match!.id))], [true, 1, 0]);
  assert.equal(useApp.getState().toast, TOLD, 'a change that could not be stored: the words of ever');
  useApp.getState().notify(null);
  return store().match!;
}
/** All messages: the one on screen, and those behind it. */
const messages = () => [useApp.getState().toast, ...useApp.getState().waiting.map((m) => m.words)].filter(Boolean);
/** What is said of a game that was let go unsaved (the editor, 1 January 2027). */
const lost = (title: string, why = 'this browser has no room left for this site.') => `The game "${title}" could not be saved before it was closed: ${why}`;
const whole = (title: string): MatchState => ({ ...newMatch('kt24', title, ['Strategy', 'Firefight']), meta: { cpTurn: 0 } });

beforeEach(() => { refusal = FULL; writes = true; reads = true; waiting = null; store().close(); for (; messages().length;) useApp.getState().notify(null); });

const CLOSED = 'The storage was closed.';
/** The page's paragraphs, and its ways on in their order: the words, where a link leads, and a star for the coloured one. */
function shown(props: Rec): { said: string[]; ways: string[] } {
  const box = all(parse(draw(PageError, { error: new Error(CLOSED), rosters: '#kt24/rosters', backup: '#kt24/settings/backup', keep: async () => true, ...props })), (e) => has(e, 'kt-page-error'))[0];
  const ways = all(box, (e) => has(e, 'btn')).map((e) => [has(e, 'btn-primary') && '*', words(e), e.attrs.href].filter(Boolean).join(' '));
  return { said: all(box, (e) => e.tag === 'p' && !all(e, (x) => has(x, 'btn')).length).map(words), ways };
}
const held = (here: boolean) => ({ game: '#kt24/dashboard/match_1', here, retry: async () => true });

test('the page with no unsaved game: as WP-163 left it; a game the browser does not give out has one paragraph of its own', () => {
  const ways = ['Saved Games #kt24/dashboard', 'My Rosters #kt24/rosters', 'Backup #kt24/settings/backup', '* Reload'];
  const first = 'Something in it could not be read. This app has not deleted anything. Try Reload first.'; // M379
  assert.deepEqual(shown({ games: '#kt24/dashboard' }), { said: [first, CLOSED], ways });
  assert.deepEqual(shown({ games: '#kt24/dashboard', unread: true }), {
    said: ['The browser could not read this game. This app has not deleted anything. Tap Reload. If that does not help, close the app or the browser and open it again.', CLOSED], ways,
  });
});

test('an unsaved game is open and another page fails: the way back in colour, and nothing says Reload first', () => {
  for (const unread of [false, true]) {
    assert.deepEqual(shown({ games: '#kt24/dashboard', unread, held: held(false) }), {
      said: [
        'Something in it could not be read. This app has not deleted anything.',
        'Your open game has changes that are not saved yet. Do not reload or close the app: you would lose them. Go back to the game and tap Try Again.', CLOSED,
      ],
      ways: ['* Back to the Game #kt24/dashboard/match_1', 'My Rosters #kt24/rosters', 'Reload'], // no Backup (M397)
    });
  }
});

test('the page of the unsaved game itself fails: Try Again stands on this page', () => {
  const { said, ways } = shown({ games: '#kt24/dashboard', held: held(true) });
  assert.equal(said[1], 'Your open game has changes that are not saved yet. Do not reload or close the app: you would lose them. Tap Try Again.');
  assert.deepEqual(ways, ['* Try Again', 'My Rosters #kt24/rosters', 'Reload']);
});

test('while a game is unsaved, no button leads to a page outside the app', () => {
  const old = { rosters: '../rosters.html', backup: '../settings.html#backup' };
  assert.deepEqual(shown({ ...old, held: held(false) }).ways, ['* Back to the Game #kt24/dashboard/match_1', 'Reload']);
  assert.deepEqual(shown(old).ways, ['My Rosters ../rosters.html', 'Backup ../settings.html#backup', '* Reload']);
});

test('Reload stores the game first; only when that fails, or never answers, it asks', { timeout: 5000 }, async () => {
  const seen: string[] = [];
  const run = (keep: () => Promise<boolean>, yes: boolean) => reloadKeeping(async () => { seen.push('store'); return keep(); }, async () => { seen.push('ask'); return yes; }, () => { seen.push('reload'); }, 20, () => false);
  await run(async () => true, false);
  assert.deepEqual(seen.splice(0), ['store', 'reload']);
  await run(async () => false, false);
  assert.deepEqual(seen.splice(0), ['store', 'ask']);
  await run(async () => false, true);
  assert.deepEqual(seen.splice(0), ['store', 'ask', 'reload']);
  await run(() => new Promise(() => {}), false);
  assert.deepEqual(seen.splice(0), ['store', 'ask']);
});

test('Reload after a change that has no answer yet: it asks, and with nothing unsaved it reloads at once and writes nothing', { timeout: 5000 }, async () => {
  const seen: string[] = [];
  const reload = () => reloadKeeping(store().keep, async () => { seen.push('ask'); return false; }, () => { seen.push('reload'); }, 20);
  await reload(); // no game is open
  await store().start(whole('Open'));
  const put = stored.get(store().match!.id);
  await reload();
  assert.deepEqual(seen.splice(0), ['reload', 'reload']);
  assert.equal(stored.get(store().match!.id), put);
  const answers: ((works: boolean) => void)[] = waiting = [];
  cpUp();
  assert.equal(store().unsaved, false, 'nobody knows yet');
  await reload();
  assert.deepEqual([seen.splice(0), answers.length], [['ask'], 2], 'it tried to store it once more');
  waiting = null;
  answers.forEach((answer) => answer(false));
  await settle();
  assert.equal(store().unsaved, true);
  await reload();
  assert.deepEqual([seen.splice(0), cp(stored.get(store().match!.id))], [['reload'], 1]);
});

test('Reload waits three seconds, once at a time, and looks again before it asks', { timeout: 15_000 }, async () => {
  const seen: string[] = [];
  const never = () => new Promise<boolean>(() => {});
  const go = (kept: boolean, patience?: number) => reloadKeeping(never, async () => { seen.push('ask'); return false; }, () => { seen.push('reload'); }, patience, () => kept);
  const began = performance.now();
  await Promise.all([go(false), go(false, 1), go(true, 1)]); // taps while the first one waits
  const took = performance.now() - began;
  assert.ok(took > 2900 && took < 4500, `${took} ms`);
  assert.deepEqual(seen.splice(0), ['ask']);
  await go(true, 20); // another write has stored the game by then
  assert.deepEqual(seen.splice(0), ['reload']);
  await go(false, 20);
  assert.deepEqual(seen.splice(0), ['ask'], 'and after the answer the button works again');
});

test('a change without an answer, and another game that cannot be read: the page learns that the open game may be lost', { timeout: 10_000 }, async () => {
  const other = whole('Other');
  stored.set(other.id, other);
  await store().start(whole('Open'));
  const open = () => store().match!;
  // Answered at once, as nearly always: nothing flashes up, and the other game has its own page
  const marks: boolean[] = [];
  let answers: ((works: boolean) => void)[] = waiting = [];
  cpUp();
  waiting = null;
  reads = false;
  const stop = useMatch.subscribe((s) => { marks.push(s.unsaved); });
  setTimeout(() => answers[0](true), 20);
  await store().load(other.id);
  stop();
  assert.ok(!marks.includes(true), 'no warning for a save that is answered');
  assert.deepEqual([store().match?.id, store().failed], [other.id, null]);
  assert.throws(() => open().title);
  // No answer: the open game stays and counts as not saved, so its page has the warning and Try Again too
  reads = true;
  useApp.setState({ route: { edition: 'kt24', page: 'rosters' } });
  await store().start(whole('Open'));
  answers = waiting = [];
  cpUp();
  waiting = null;
  const shownGame = open();
  reads = false;
  await store().load(other.id);
  assert.deepEqual([store().match === shownGame, store().failed?.id, store().unsaved, messages()], [true, other.id, true, []]);
  // The answer comes after all, and it is no: then the reason is told, once
  answers[0](false);
  await settle();
  assert.deepEqual([store().unsaved, messages()], [true, [`The game could not be saved: ${CLOSED}`]]);
  assert.equal(await store().retry(), true);
  assert.deepEqual([store().unsaved, messages(), cp(stored.get(shownGame.id))], [false, [], 1]);
});

test('Try Again and Reload answer for the game they tried to store, not for one that was opened meanwhile', async () => {
  const other = whole('Other');
  stored.set(other.id, other);
  for (const way of ['retry', 'keep'] as const) for (const works of [false, true]) {
    store().close();
    await unsavedGame();
    writes = true;
    const answers: ((works: boolean) => void)[] = waiting = [];
    const answer = store()[way]();
    waiting = null;
    await store().load(other.id);
    answers[0](works);
    assert.equal(await answer, works, way);
    assert.equal(store().match?.id, other.id);
  }
});

test('the question before a reload is true also of a game that was never stored', () => {
  assert.deepEqual([RELOAD_QUESTION.title, RELOAD_QUESTION.body, RELOAD_QUESTION.no, RELOAD_QUESTION.yes], [
    'Reload without saving your open game?', 'It is still not saved. If you reload, you lose every change since the last save, or the whole game if it was never saved.',
    'Stay Here', 'Reload Anyway',
  ]);
});

test('the small line never advises a reload, nor names a full device by its error', () => {
  const small = (error: Error) => shown({ error, held: held(false) }).said.at(-1);
  assert.equal(small(new Error('Connection to Indexed Database server lost. Refresh the page to try again')), 'Connection to Indexed Database server lost.');
  assert.equal(small(Object.assign(new Error('QuotaExceededError'), { name: 'QuotaExceededError' })), 'this browser has no room left for this site.');
});

test('a change still being written when another game is opened, and refused only then: the open game stays if the other cannot be read, else the change is told as lost', async () => {
  for (const readable of [false, true]) {
    reads = true;
    const other = newMatch('kt24', 'Other', ['Strategy', 'Firefight']);
    stored.set(other.id, other);
    await store().start(newMatch('kt24', 'Open', ['Strategy', 'Firefight']));
    const answers: ((works: boolean) => void)[] = waiting = [];
    cpUp();
    const open = store().match!;
    assert.equal(store().unsaved, false, 'nobody knows yet');
    reads = readable;
    await store().load(other.id);
    waiting = null;
    answers[0](false);
    await settle();
    // No second try before the first has failed: it would meet the same storage, and could go over what another tab or a backup has stored
    if (readable) assert.deepEqual([store().match?.id, answers.length, cp(stored.get(open.id)), messages()], [other.id, 1, 0, [lost('Open', CLOSED)]]);
    else assert.deepEqual([store().match === open, store().unsaved, store().failed?.id], [true, true, other.id]);
  }
});

test('the stand-in of a stored game that cannot be shown is never stored in its place, also while an older write has no answer', { timeout: 10_000 }, async () => {
  const newer = { ...newMatch('kt24', 'Newer', ['Strategy', 'Firefight']), schemaVersion: 999 } as MatchState;
  stored.set(newer.id, newer);
  await store().start(newMatch('kt24', 'Open', ['Strategy', 'Firefight']));
  const answers: ((works: boolean) => void)[] = waiting = [];
  cpUp();
  await store().load(newer.id);
  assert.throws(() => store().match!.title);
  await store().load(newer.id); // as when another tab says that a game has changed
  assert.equal(await store().keep(), true, 'Reload has nothing to store');
  const other = whole('Other');
  stored.set(other.id, other);
  await store().load(other.id); // another game takes its place
  waiting = null;
  answers.forEach((answer) => answer(true));
  await settle();
  assert.equal(stored.get(newer.id), newer);
});

test('Try Again answers: false and a message each time it fails, true once the last change is stored', async () => {
  const m = await unsavedGame();
  for (let i = 0; i < 2; i++) {
    assert.equal(await store().retry(), false);
    assert.equal(useApp.getState().toast, `${TOLD} Free some space on this device, then tap Try Again.`);
    useApp.getState().notify(null);
  }
  writes = true;
  assert.equal(await store().retry(), true);
  assert.deepEqual([cp(stored.get(m.id)), store().unsaved, useApp.getState().toast], [1, false, null]);
  assert.equal(await store().retry(), true, 'nothing left to store');
});

test('the message after Try Again: its next step only for a full device and only after that tap, and it goes once the game is saved', async () => {
  const toast = () => useApp.getState().toast;
  await unsavedGame();
  refusal = new Error(CLOSED);
  assert.equal(await store().retry(), false);
  assert.equal(toast(), `The game could not be saved: ${CLOSED}`, 'another reason keeps the words of ever');
  refusal = FULL;
  useApp.getState().notify(null);
  assert.equal(await store().keep(), false);
  assert.equal(toast(), TOLD, 'Reload tried it, nobody tapped Try Again');
  await store().retry();
  assert.notEqual(toast(), TOLD);
  writes = true;
  cpUp(); // a change tries again too
  await settle();
  assert.deepEqual([store().unsaved, toast()], [false, null], 'both messages have gone: on screen, and the one that waited behind it');
  // Another message that waits is not lost with them, and what was said of a game that gave way to another one stays
  await unsavedGame();
  useApp.getState().notify('Another message', true);
  await store().retry();
  writes = true;
  assert.equal(await store().retry(), true);
  assert.equal(toast(), 'Another message');
  useApp.getState().notify(null);
});

test('a write that is never answered: what another tab stores of the same game stays, a deleted game stays away, and a later save ends it', async () => {
  const other = whole('Other');
  for (const deleted of [false, true]) {
    store().close();
    stored.set(other.id, other);
    await store().start(whole('Open'));
    waiting = []; // the answer to this write never comes
    cpUp();
    waiting = null;
    const { id } = store().match!;
    // The other tab had read the game before, and stores a change of its own, or deletes the game; then it tells this tab
    if (deleted) stored.delete(id);
    else stored.set(id, updateSide(store().match!, 1, (s) => ({ ...s, cp: 7 })));
    await store().load(id);
    await settle();
    assert.equal(stored.get(id)?.sides[1].cp, deleted ? undefined : 7);
    assert.equal(stored.has(id), !deleted);
    assert.equal(store().match?.sides[1].cp, deleted ? undefined : 7, 'and this tab shows it');
    if (deleted) continue;
    // It was read anew, so the old write says nothing about it: opening another game writes nothing, whatever that tab has stored since
    const newest = updateSide(store().match!, 1, (s) => ({ ...s, cp: 8 }));
    stored.set(id, newest);
    await store().load(other.id);
    await settle();
    assert.equal(stored.get(id), newest);
  }
  // One that no answer came for, then one that is stored: nothing is only here any more, so opening another game writes nothing
  await store().start(whole('Third'));
  waiting = [];
  cpUp();
  waiting = null;
  cpUp();
  await settle();
  const newer = updateSide(store().match!, 1, (s) => ({ ...s, cp: 7 }));
  stored.set(newer.id, newer);
  await store().load(other.id);
  await settle();
  assert.equal(stored.get(newer.id), newer);
});

test('an older state of the open game that is stored late does not count as the game being saved', async () => {
  await store().start(newMatch('kt24', 'Open', ['Strategy', 'Firefight']));
  const answers: ((works: boolean) => void)[] = waiting = [];
  cpUp();
  cpUp();
  waiting = null;
  answers[1](false); // the newer one fails first
  await settle();
  assert.deepEqual([store().unsaved, useApp.getState().toast], [true, `The game could not be saved: ${CLOSED}`]);
  answers[0](true);
  await settle();
  assert.deepEqual([store().unsaved, useApp.getState().toast], [true, `The game could not be saved: ${CLOSED}`]);
  assert.equal(await store().retry(), true);
  assert.deepEqual([cp(stored.get(store().match!.id)), useApp.getState().toast], [2, null]);
});

test('Undo puts an earlier state back on screen: that it was stored once does not mean that it is stored now', { timeout: 5000 }, async () => {
  await store().start(whole('Open')); // stored
  const answers: ((works: boolean) => void)[] = waiting = [];
  cpUp();
  answers[0](true); // stored in its place
  store().undo(); // no answer yet
  const seen: string[] = [];
  const reload = () => reloadKeeping(store().keep, async () => { seen.push('ask'); return false; }, () => { seen.push('reload'); }, 20);
  await reload();
  assert.deepEqual(seen.splice(0), ['ask']);
  waiting = null;
  answers.slice(1).forEach((answer) => answer(true));
  await settle();
  await reload();
  assert.deepEqual([seen.splice(0), cp(stored.get(store().match!.id))], [['reload'], 0]);
  // Also when the first write of that state is answered only now: another state was written after it
  const late: ((works: boolean) => void)[] = waiting = [];
  cpUp();
  const was = store().match;
  cpUp();
  store().undo();
  assert.equal(store().match, was);
  late[0](true);
  await settle();
  await reload();
  assert.deepEqual(seen.splice(0), ['ask']);
  late[1](true);
  late[2](false);
  late[3](false);
  await settle();
  assert.equal(store().unsaved, true);
  // The same state written twice: whichever write works, it is stored
  waiting = null;
  const twice: ((works: boolean) => void)[] = waiting = [];
  const answer = store().retry();
  const second = store().retry();
  twice[1](false);
  assert.equal(await second, false);
  twice[0](true);
  assert.equal(await answer, true);
  assert.equal(store().unsaved, false);
});

test('a game that is let go unsaved is named, and its message stays when the next game is saved', async () => {
  const other = whole('Other');
  stored.set(other.id, other);
  for (const [how, leave] of Object.entries({
    'Close Game': async () => store().close(), 'a new game': () => store().start(whole('New')), 'another saved game': () => store().load(other.id),
  })) {
    writes = true;
    await unsavedGame();
    await store().retry();
    assert.deepEqual(messages(), [AGAIN], how); // it stood there, with a button that goes now
    await leave();
    await settle();
    if (store().match) cpUp(); // refused too: the open game has the message without a name, and the closed one keeps its own
    await settle();
    assert.deepEqual(messages().sort(), [lost('Open'), ...(store().match ? [TOLD] : [])].sort(), how);
    writes = true;
    if (store().match) assert.equal(await store().retry(), true);
    else await store().start(whole('Next'));
    cpUp();
    await settle();
    assert.deepEqual([store().unsaved, messages()], [false, [lost('Open')]], how);
    useApp.getState().notify(null);
    assert.deepEqual(messages(), [], how);
  }
});

test('a lost game that is opened again and saved: what it lost before stays lost, and its message stays', async () => {
  const old = whole('Old');
  await store().start(old);
  writes = false;
  cpUp();
  await settle();
  store().close();
  await settle();
  writes = true;
  await store().load(old.id);
  waiting = [];
  const answers = waiting;
  cpUp();
  waiting = null;
  store().close(); // the change is stored only after that
  answers[0](true);
  await settle();
  assert.deepEqual(messages(), [lost('Old')]);
});

test('games lost one after the other, a title with quotes, another reason, and a game that was never saved: each has its own message', async () => {
  writes = false;
  await store().start(whole('Ann "the Hammer" vs Bo')); // never saved at all
  await settle();
  await store().start(whole('Second'));
  await settle();
  refusal = new Error(CLOSED);
  store().close();
  await settle();
  assert.deepEqual(messages().sort(), [lost('Ann "the Hammer" vs Bo'), lost('Second', CLOSED)].sort());
  useApp.getState().notify(null);
  assert.equal(messages().length, 1);
});

test('a game whose last try works after all was not lost: no message is left', async () => {
  await unsavedGame();
  await store().retry();
  assert.deepEqual(messages(), [AGAIN]);
  writes = true;
  store().close();
  await settle();
  assert.deepEqual(messages(), []);
  // Also when a change that was still on its way is refused first, and told
  const { id } = await unsavedGame();
  writes = true;
  const answers: ((works: boolean) => void)[] = waiting = [];
  cpUp();
  store().close();
  waiting = null;
  answers[0](false);
  await settle();
  assert.deepEqual(messages(), [lost('Open', CLOSED)]);
  answers[1](true);
  await settle();
  assert.deepEqual([messages(), cp(stored.get(id))], [[], 2]);
});

test('a game that cannot be read while an unsaved one is open: its page says so, the open game stays, and it is asked anew later', async () => {
  const other = newMatch('kt24', 'Other', ['Strategy', 'Firefight']);
  stored.set(other.id, other);
  const open = await unsavedGame();
  reads = false;
  await store().load(other.id);
  assert.deepEqual([store().match === open, store().unsaved, store().failed?.id, store().failed?.why instanceof GameNotRead], [true, true, other.id, true]);
  // Drawing on the server reads the store's first state
  const was = { ...useMatch.getInitialState() };
  const first = (s: Partial<Store>) => Object.assign(useMatch.getInitialState(), s);
  try {
    first({ match: open, failed: store().failed });
    assert.throws(() => draw(DashboardScreen, { edition: 'kt24', id: other.id }), { message: CLOSED }); // not "Loading…" for ever
    first({ match: null, failed: null });
    assert.match(draw(DashboardScreen, { edition: 'kt24', id: other.id }), /Loading/);
  } finally {
    first(was);
  }
  useApp.setState({ route: { edition: 'kt24', page: 'dashboard' } });
  assert.deepEqual([store().failed, store().match === open], [null, true]);
});

test('a reading that fails is told as one: a stored game, and a backup file', async () => {
  await store().start(newMatch('kt24', 'Open', ['Strategy', 'Firefight']));
  reads = false;
  await assert.rejects(store().load(store().match!.id), (e) => e instanceof GameNotRead && e.message === CLOSED);
  const last = readFileSync(new URL('../src/main.tsx', import.meta.url), 'utf8');
  assert.ok(last.includes("e.reason instanceof GameNotRead ? 'A saved game could not be read' : 'Something went wrong, and a change may not be saved'"));
  db.rosters.toArray = async () => { throw new Error(CLOSED); };
  assert.equal(await saveBackup(), false);
  assert.equal(useApp.getState().toast, 'The backup file could not be made: The storage was closed.');
});

test('App hands the page what it needs (by its source: Node cannot draw App, nor an error page inside it)', () => {
  const app = readFileSync(new URL('../src/App.tsx', import.meta.url), 'utf8');
  for (const line of [
    "const openGame = useMatch((s) => (s.unsaved && s.match ? routeHref({ edition: s.match.edition, page: 'dashboard', id: s.match.id }) : undefined));",
    'const held = openGame ? { game: openGame, here: openGame === routeHref(route), retry } : undefined;',
    'fallback={(error) => <PageError error={error} {...ways} unread={error instanceof GameNotRead} keep={keep} held={held} />}',
  ]) assert.ok(app.includes(line), line);
  assert.ok(readFileSync(new URL('../src/ui/components/ErrorBoundary.tsx', import.meta.url), 'utf8').includes('onClick={() => void reloadKeeping(keep)}'), 'Reload never goes around the question');
});
