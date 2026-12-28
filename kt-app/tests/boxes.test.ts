// The message at the foot of the window, the question before something is lost, and what the boxes hold. The boxes themselves are drawn
// only in a browser (Base UI puts them at the end of the page), so here stands what can be told without one.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { draw } from './fixtures/draw.ts';
import { load } from './fixtures/browser.ts';

interface App { toast: string | null; toastStays: boolean; toastNo: number; waiting: unknown[]; notify: (words: string | null, stays?: boolean) => void }
interface Question { title: string; yes: string; no: string }
const { useApp } = await load<{ useApp: { getState: () => App } }>('store/appStore.ts');
const { ask, Modal } = await load<{ ask: (q: Question) => Promise<boolean>; Modal: unknown }>('ui/components/ui.tsx');

const app = () => useApp.getState();
const now = () => [app().toast, app().toastStays];
const clear = () => { while (app().toast) app().notify(null); };

test('message: every one counts anew, also with the same words, and none stands beside another', () => {
  clear();
  app().notify('Player name saved.');
  const first = app().toastNo;
  assert.deepEqual(now(), ['Player name saved.', false]);
  app().notify('Player name saved.');
  assert.equal(app().toastNo, first + 1);
  app().notify('Imported Kasrkin');
  assert.deepEqual([...now(), app().waiting.length], ['Imported Kasrkin', false, 0]);
  app().notify(null);
  assert.deepEqual(now(), [null, false]);
});

test('message: one that stays is not pushed away: what comes after it waits for its X', () => {
  clear();
  app().notify('The game could not be saved', true);
  app().notify('Saved A');
  app().notify('Saved B');
  assert.deepEqual(now(), ['The game could not be saved', true]);
  // Another failure comes before it, so the newest is read first; the same one again stands there once
  app().notify('The roster could not be saved', true);
  assert.deepEqual(now(), ['The roster could not be saved', true]);
  app().notify('The game could not be saved', true);
  const seen: unknown[] = [];
  while (app().toast) { seen.push(now()); app().notify(null); }
  assert.deepEqual(seen, [['The game could not be saved', true], ['The roster could not be saved', true], ['Saved B', false]]);
  // The same words said again, this time as an ordinary message: it still stays
  app().notify('Twice', true);
  app().notify('Twice');
  assert.deepEqual([...now(), app().waiting.length], ['Twice', true, 0]);
  clear();
});

test('question: a second one answers the first with no', async () => {
  const q = { title: 'Delete it?', yes: 'Delete', no: 'Keep It' };
  const first = ask(q);
  void ask(q);
  assert.equal(await first, false);
});

test('boxes: nothing of a box is drawn into the page itself, and nothing asks with a box of the browser', () => {
  assert.equal(draw(Modal, { title: 'T', onClose() {}, children: 'Words' }), '');
  const root = new URL('../src/', import.meta.url);
  const files = readdirSync(root, { recursive: true, encoding: 'utf8' }).filter((f) => /\.tsx?$/.test(f));
  assert.ok(files.length > 50);
  for (const f of files) assert.doesNotMatch(readFileSync(new URL(f.replaceAll('\\', '/'), root), 'utf8'), /(?<![\w.])(confirm|alert|prompt)\(|<dialog\b|closest\('dialog'\)/, f);
});
