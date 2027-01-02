// WP-156: the same game is open in two tabs of the browser. This one hears of the other through a channel, and looks again when it is
// shown again. Both exist only in a browser, so they are stood in for here, before the store is loaded.
import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { load } from './fixtures/browser.ts';
import { newMatch, updateSide } from '../src/core/match.ts';
import type { Edition, MatchState } from '../src/core/types.ts';

const page = Object.assign(new EventTarget(), { hidden: false });
let channel = new EventTarget();
class Channel extends EventTarget {
  constructor() { super(); channel = this; }
  postMessage() {}
}
Object.assign(globalThis, { document: page, BroadcastChannel: Channel });

interface Store {
  match: MatchState | null; unsaved: boolean; failed: { id: string } | null; missing: string | null; load: (id: string) => Promise<void>; start: (m: MatchState) => Promise<void>;
  close: () => void; keep: () => Promise<boolean>; apply: (fn: (m: MatchState) => MatchState) => void;
}
const { db } = await load<{ db: Record<string, Record<string, unknown>> }>('core/db.ts');
const { useMatch } = await load<{ useMatch: { getState: () => Store; setState: (s: Partial<Store>) => void } }>('store/matchStore.ts');

const stored = new Map<string, MatchState>();
let answers = true, room = true, reads = true;
db.matches.put = async (m: MatchState) => {
  if (!room) throw Object.assign(new Error('no room'), { name: 'QuotaExceededError' });
  stored.set(m.id, m);
  if (!answers) await new Promise(() => {}); // stored, and nobody hears of it
};
db.matches.get = async (id: string) => {
  if (!reads) throw new Error('The storage was closed.');
  return stored.get(id);
};
// What the channel asks for and cannot be read is told by main.tsx, as an error that nobody caught. Here that would end the test
const { load: read } = useMatch.getState();
useMatch.setState({ load: (id) => read(id).catch((e: Error) => { if (e.message !== 'The storage was closed.') throw e; }) });

const store = () => useMatch.getState();
const settle = () => new Promise((r) => { setTimeout(r, 5); });
const game = (edition: Edition, title: string): MatchState => ({ ...newMatch(edition, title, ['First', 'Second']), meta: edition === 'kt24' ? { cpTurn: 0 } : { rounds: 0, autoCp: false } });
const cpUp = () => store().apply((m) => updateSide(m, 0, (s) => ({ ...s, cp: s.cp + 1 })));
/** A game by its two scores of CP: this tab counts on the left, the other one on the right. */
const cps = (m?: MatchState | null) => m?.sides.map((s) => s.cp).join(' - ') ?? 'gone';
/** The other tab has stored something. */
const hear = async (id: string) => { channel.dispatchEvent(new MessageEvent('message', { data: id })); await settle(); };
const comeBack = async () => { page.dispatchEvent(new Event('visibilitychange')); await settle(); };

beforeEach(() => { answers = room = reads = true; store().close(); stored.clear(); });

/** An open game whose last change has no answer, and another saved game that could not be read: it counts as not saved, and nothing was refused. */
async function noAnswer(edition: Edition): Promise<{ id: string; other: string }> {
  const other = game(edition, 'Other');
  stored.set(other.id, other);
  await store().start(game(edition, 'Open'));
  await markIt(other.id);
  return { id: store().match!.id, other: other.id };
}
async function markIt(other: string): Promise<void> {
  answers = false;
  cpUp();
  answers = true;
  reads = false;
  await store().load(other);
  reads = true;
  assert.deepEqual([store().unsaved, store().failed?.id, stored.get(store().match!.id)?.sides[0].cp], [true, other, 1]);
}
/** What the other tab does with that game. It had read it before. */
const OTHER_TAB: Record<string, (id: string) => void> = {
  'played on': (id) => stored.set(id, updateSide(stored.get(id)!, 1, (s) => ({ ...s, cp: 7 }))),
  deleted: (id) => stored.delete(id),
};
/** The ways in which the open game gives way. */
const WAYS: Record<string, (edition: Edition, other: string) => unknown> = {
  'Close Game': () => store().close(), 'a new game': (edition) => store().start(game(edition, 'New')), 'another saved game': (_, other) => store().load(other),
};
const CASES = (['kt24', 'kt18'] as const).flatMap((edition) => Object.entries(OTHER_TAB).map(([what, act]) => ({ edition, what, act })));

for (const { edition, what, act } of CASES) {
  const name = `a save without an answer, and the game ${what} in another tab (${edition})`;
  /** The other tab's word stands, in the browser and after each `step`. */
  const stays = (id: string, was: string, step: string) => assert.equal(cps(stored.get(id)), was, step);

  test(`${name}: this tab shows that, and coming back stores nothing`, async () => {
    const { id } = await noAnswer(edition);
    act(id);
    const was = cps(stored.get(id));
    await hear(id);
    assert.deepEqual([cps(store().match), store().missing, store().unsaved], [was, was === 'gone' ? id : null, false]);
    await comeBack();
    stays(id, was, 'coming back');
  });

  test(`${name}: coming back before this tab has heard of it stores nothing`, async () => {
    const { id } = await noAnswer(edition);
    act(id);
    const was = cps(stored.get(id));
    await comeBack();
    stays(id, was, 'coming back');
    assert.equal(store().unsaved, true, 'the warning and Try Again stay until then');
    await hear(id);
    assert.equal(cps(store().match), was);
  });

  for (const [how, leave] of Object.entries(WAYS)) test(`${name}: ${how} before this tab has heard of it stores nothing`, async () => {
    const { id, other } = await noAnswer(edition);
    act(id);
    const was = cps(stored.get(id));
    await leave(edition, other);
    await settle();
    stays(id, was, how);
    await hear(id); // it comes after all
    await comeBack();
    stays(id, was, 'the late message');
  });

  test(`${name}: a restored backup reads the open game anew, and does not store it`, async () => {
    const { id } = await noAnswer(edition);
    act(id);
    const was = cps(stored.get(id));
    await hear('*');
    stays(id, was, 'read anew');
    assert.equal(cps(store().match), was);
  });

  test(`${name}: also when it cannot be read anew, this tab never stores its older copy by itself`, async () => {
    for (const [how, leave] of Object.entries(WAYS)) {
      const { id, other } = await noAnswer(edition);
      act(id);
      const was = cps(stored.get(id));
      reads = false;
      await hear(id);
      assert.deepEqual([store().match?.id, store().unsaved], [id, false]);
      assert.equal(await store().keep(), true, 'Reload has nothing to store');
      stays(id, was, 'Reload');
      await comeBack();
      stays(id, was, 'coming back');
      reads = true;
      await leave(edition, other);
      await settle();
      stays(id, was, how);
    }
  });

  test(`${name}: a refusal from before the game was opened anew does not count`, async () => {
    const { id, other } = await noAnswer(edition);
    room = false;
    cpUp();
    await settle();
    room = true;
    answers = false;
    store().close(); // its last try has no answer either
    await store().load(id);
    stored.set(id, updateSide(stored.get(id)!, 0, (s) => ({ ...s, cp: 0 })));
    await store().load(other);
    await store().load(id);
    await markIt(other);
    act(id);
    const was = cps(stored.get(id));
    await hear(id);
    await comeBack();
    stays(id, was, 'coming back');
    assert.equal(cps(store().match), was);
  });
}

test('a change that the browser refused is only here: another tab does not take it away, and coming back stores it', async () => {
  for (const edition of ['kt24', 'kt18'] as const) {
    await store().start(game(edition, 'Open'));
    const { id } = store().match!;
    room = false;
    cpUp();
    await settle();
    const mine = store().match;
    await hear(id);
    assert.deepEqual([store().match === mine, store().unsaved], [true, true]);
    await comeBack();
    assert.equal(cps(stored.get(id)), '0 - 0');
    room = true;
    await comeBack();
    assert.deepEqual([cps(stored.get(id)), store().unsaved], ['1 - 0', false]);
    // Stored: from now on the other tab is heard again
    OTHER_TAB['played on'](id);
    await hear(id);
    assert.equal(cps(store().match), '1 - 7');
    // So it is for a new game after a refused one, also before the browser has answered for it
    room = false;
    cpUp();
    await settle();
    room = true;
    answers = false;
    void store().start(game(edition, 'New'));
    await settle();
    const next = store().match!.id;
    OTHER_TAB['played on'](next);
    await hear(next);
    assert.equal(cps(store().match), '0 - 7');
    answers = true;
  }
});

for (const edition of ['kt24', 'kt18'] as const) {
  test(`a save without an answer, and a backup with that game restored in this tab (${edition}): the restored game stays`, async () => {
    for (const before of [async () => {}, comeBack]) {
      const { id } = await noAnswer(edition);
      await before();
      stored.set(id, updateSide(stored.get(id)!, 0, (s) => ({ ...s, cp: 5 })));
      store().close(); // as Settings does once the backup is stored
      await settle();
      assert.equal(cps(stored.get(id)), '5 - 0');
    }
  });

  for (const [what, next] of Object.entries({ 'a further change': async () => cpUp(), 'the try on coming back': comeBack })) {
    test(`a change that the browser refused, and ${what} without an answer (${edition}): another tab does not take the copy or the warning away`, async () => {
      await store().start(game(edition, 'Open'));
      const { id } = store().match!;
      room = false;
      cpUp();
      await settle();
      room = true;
      answers = false;
      await next();
      const mine = store().match;
      OTHER_TAB['played on'](id);
      await hear(id);
      assert.deepEqual([store().match === mine, store().unsaved], [true, true]);
    });
  }

  test(`a refused game gives way to another saved one (${edition}): that one was not refused, so another tab is heard`, async () => {
    const next = game(edition, 'Next');
    stored.set(next.id, next);
    await store().start(game(edition, 'Open'));
    room = false;
    cpUp();
    await settle();
    await store().load(next.id);
    OTHER_TAB['played on'](next.id);
    await hear(next.id);
    assert.equal(cps(store().match), '0 - 7');
  });

  test(`a refused game is closed, and the next one cannot be read (${edition}): that one is shown once another tab has stored it`, async () => {
    const next = game(edition, 'Next');
    stored.set(next.id, next);
    await store().start(game(edition, 'Open'));
    room = false;
    cpUp();
    await settle();
    store().close();
    await settle();
    reads = false;
    await store().load(next.id);
    reads = true;
    OTHER_TAB['played on'](next.id);
    await hear(next.id);
    assert.equal(cps(store().match), '0 - 7');
  });
}

test('a backup restored in another tab, and the open game cannot be read anew: nobody knows whether that game was in it, so the warning stays', async () => {
  const { id } = await noAnswer('kt24');
  reads = false;
  await hear('*');
  assert.deepEqual([store().match?.id, store().unsaved], [id, true]);
});
