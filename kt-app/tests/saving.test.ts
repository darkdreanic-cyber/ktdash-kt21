// A write to storage that fails: the game goes on, says so, and is stored by the next write that works.
import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { load } from './fixtures/browser.ts';
import type { MatchState } from '../src/core/types.ts';
import { newMatch, updateSide } from '../src/core/match.ts';

interface Matches {
  match: MatchState | null; unsaved: boolean; start: (m: MatchState) => Promise<void>; close: () => void;
  apply: (fn: (m: MatchState) => MatchState) => void; undo: () => void; retry: () => void;
}
interface App { toast: string | null; notify: (msg: string | null) => void }
const { db } = await load<{ db: { matches: { put: (m: MatchState) => Promise<void> }; transaction: () => Promise<void> } }>('core/db.ts');
const { useMatch } = await load<{ useMatch: { getState: () => Matches } }>('store/matchStore.ts');
const { useApp } = await load<{ useApp: { getState: () => App; subscribe: (fn: (s: App, before: App) => void) => void } }>('store/appStore.ts');
const { updateRoster } = await load<{ updateRoster: (id: string, fn: (r: object) => object) => Promise<boolean> }>('data/packs.ts');
const { updateScheme } = await load<{ updateScheme: (id: string, fn: (s: object) => object) => Promise<boolean> }>('store/schemes.ts');

const full = () => Object.assign(new Error('The quota has been exceeded.'), { name: 'QuotaExceededError' });
let works = true;
let stored: MatchState | undefined;
db.matches.put = async (m) => {
  if (!works) throw full();
  stored = m;
};

const toasts: string[] = [];
useApp.subscribe((s, before) => { if (s.toast && s.toast !== before.toast) toasts.push(s.toast); });
const settle = () => new Promise((r) => { setTimeout(r); });
const cpUp = () => useMatch.getState().apply((m) => updateSide(m, 0, (s) => ({ ...s, cp: s.cp + 1 })));
const cp = (m: MatchState | null | undefined) => m?.sides[0].cp;

beforeEach(async () => {
  works = true;
  await useMatch.getState().start(newMatch('kt24', 'Test', ['Strategy', 'Firefight']));
  useApp.getState().notify(null);
  toasts.length = 0;
});

test('taps that are not stored are kept on screen, with one message and a warning until a write works', async () => {
  works = false;
  for (let i = 0; i < 3; i++) cpUp();
  await settle();
  assert.equal(cp(useMatch.getState().match), 3);
  assert.equal(cp(stored), 0);
  assert.equal(useMatch.getState().unsaved, true);
  assert.equal(toasts.length, 1);
  assert.match(toasts[0], /^The game could not be saved: this browser has no room left/);
  cpUp();
  await settle();
  assert.equal(toasts.length, 1);
  works = true;
  cpUp(); // the next change stores all of them
  await settle();
  assert.equal(cp(stored), 5);
  assert.equal(useMatch.getState().unsaved, false);
});

test('Undo and Try Again store the game too', async () => {
  works = false;
  cpUp();
  cpUp();
  await settle();
  works = true;
  useMatch.getState().retry();
  await settle();
  assert.equal(cp(stored), 2);
  assert.equal(useMatch.getState().unsaved, false);
  useMatch.getState().undo();
  await settle();
  assert.equal(cp(stored), 1);
});

test('only the write of the game as it is now decides', async () => {
  works = false;
  cpUp();
  works = true;
  cpUp();
  await settle();
  assert.equal(cp(stored), 2);
  assert.equal(useMatch.getState().unsaved, false);
  assert.deepEqual(toasts, []);
});

test('leaving a game that is not stored tries once more', async () => {
  works = false;
  cpUp();
  await settle();
  works = true;
  useMatch.getState().close();
  await settle();
  assert.equal(cp(stored), 1);
  assert.equal(useMatch.getState().unsaved, false);
});

test('a new game starts without storage as well', async () => {
  works = false;
  const m = newMatch('kt24', 'Second', ['Strategy', 'Firefight']);
  await useMatch.getState().start(m);
  assert.equal(useMatch.getState().match, m);
  assert.equal(useMatch.getState().unsaved, true);
});

test('a roster and a colour scheme that are not stored say so', async () => {
  db.transaction = async () => { throw full(); };
  assert.equal(await updateRoster('r', (r) => r), false);
  assert.equal(await updateScheme('s', (s) => s), false);
  assert.match(toasts[0], /^This change to the roster could not be saved/);
  assert.match(toasts[1], /^This change to the colour scheme could not be saved/);
});
