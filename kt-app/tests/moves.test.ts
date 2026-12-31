// Move Up and Move Down (M309): the order that is stored, which taps count, and that the window goes along with what was moved.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import './fixtures/draw.ts';
import { load } from './fixtures/browser.ts';
import { moved } from '../src/core/paint.ts';
import { sameThing } from '../src/ui/steady.ts';

type Place = { left: number; top: number; bottom: number };
interface Fake { id: string; parentElement: Fake | null; children: Fake[]; place: Place; glides: string[]; runs: { onfinish?: (() => void) | null; ended?: boolean }[]; names: Set<string>; classList: { add: (n: string) => void; remove: (n: string) => void }; getBoundingClientRect: () => Place; animate: (frames: { transform: string }[], opts: { duration: number }) => { cancel: () => void } }
interface Made { props: object; getSnapshotBeforeUpdate(was: object): Map<Fake, Place> | null; componentDidUpdate(was: object, state: unknown, places: Map<Fake, Place> | null): void }
const { Moves } = await load<{ Moves: new (props: object) => Made }>('ui/components/Moves.tsx');

const LIST = ['a', 'b', 'c', 'd'].map((id) => ({ id }));
const ids = (list: { id: string }[]) => list.map((x) => x.id).join('');

test('moves: the order after one, two and three moves, and at both ends', () => {
  const down = (n: number) => Array.from({ length: n }).reduce<{ id: string }[]>((l) => moved(l, 'a', 1), LIST);
  assert.deepEqual([1, 2, 3, 4].map((n) => ids(down(n))), ['bacd', 'bcad', 'bcda', 'bcda']);
  assert.equal(ids(moved(moved(moved(LIST, 'd', -1), 'd', -1), 'd', -1)), 'dabc');
  assert.equal(ids(moved(moved(LIST, 'b', 1), 'b', -1)), 'abcd');
});

test('moves: a quick second tap counts on the same thing and not on another', () => {
  const counts = sameThing();
  const heard = ([['a', 1000], ['a', 1120], ['b', 1300], ['b', 1480], ['a', 1490, 0]] as [string, number, number?][]).map(([id, timeStamp, detail = 1]) => counts(id, { timeStamp, detail }));
  assert.deepEqual(heard, [true, true, false, true, true], 'b at 1300 is refused, does not start the time anew, and counts at 1480; a key always counts');
});

/** A page of zones one under the other, each as high as `tall` says, drawn before and after a change of their order. */
function page(tall: Record<string, number>, more: { calm?: boolean; follow?: boolean; other?: string } = {}) {
  let y = 0; // how far the window has gone
  const make = (id: string): Fake => {
    const f: Fake = { id, parentElement: null, children: [], place: { left: 0, top: 0, bottom: 0 }, glides: [], runs: [], names: new Set(), classList: { add: (n) => { f.names.add(n); }, remove: (n) => { f.names.delete(n); } },
      getBoundingClientRect: () => ({ left: f.place.left, top: f.place.top - y, bottom: f.place.bottom - y }),
      animate: (frames, { duration }) => { f.glides.push(`${frames[0].transform} ${duration}`); const g: { oncancel?: () => void; onfinish?: (() => void) | null; ended?: boolean; cancel: () => void } = { cancel: () => { g.ended = true; queueMicrotask(() => g.oncancel?.()); } }; f.runs.push(g); return g; } };
    return f;
  };
  const [root, head, list] = ['root', 'head', 'list'].map(make);
  const zones = Object.fromEntries(Object.keys(tall).map((id) => [id, make(id)]));
  root.children = [head, list];
  for (const e of root.children) e.parentElement = root;
  const lay = (order: string[], column?: string) => {
    let top = 100;
    list.children = order.map((id) => { const z = zones[id]; z.place = { left: id === column ? 400 : 0, top, bottom: top + tall[id] }; top += tall[id]; return z; });
  };
  Object.assign(globalThis, { innerHeight: 800, matchMedia: () => ({ matches: !!more.calm }), scrollBy: ({ top, behavior }: { top: number; behavior: string }) => { assert.equal(behavior, 'instant'); y += top; } });
  let order = Object.keys(tall);
  let it: Made | undefined; // one for the whole visit, as on the page: it knows what still glides
  lay(order);
  const move = (tapped: string | null, next: string[], ago = 0) => {
    const props = { order: next, tapped: { current: tapped && { id: tapped, at: performance.now() - ago } }, list: () => list, follow: more.follow ?? true, children: null };
    it ??= new Moves(props);
    it.props = props;
    const was = { ...props, order };
    const places = it.getSnapshotBeforeUpdate(was);
    lay(order = next, more.other);
    it.componentDidUpdate(was, null, places);
  };
  return { zones, head, move, gone: () => y };
}
const TALL = { a: 100, b: 250, c: 300 };

test('moves: the window goes along with the thing moved, also over two moves and with less movement', async () => {
  for (const calm of [false, true]) {
    const p = page(TALL, { calm });
    p.move('a', ['b', 'a', 'c']);
    assert.equal(p.gone(), 250, 'by the height of what it passed');
    assert.equal(p.zones.a.getBoundingClientRect().top, 100, 'a stands where it stood');
    p.move('a', ['b', 'c', 'a']);
    assert.equal(p.gone(), 550);
    assert.equal(p.zones.a.getBoundingClientRect().top, 100);
    assert.equal(p.zones.b.glides.length + p.head.glides.length > 0, !calm);
    await Promise.resolve();
    assert.deepEqual([...p.zones.a.names], calm ? [] : ['kt-lifted'], 'on top also in the second glide');
    assert.deepEqual(p.zones.a.runs.map((g) => !!g.ended), calm ? [] : [true, false], 'a new move ends the running glide');
    p.zones.a.runs.at(-1)?.onfinish?.();
    assert.deepEqual([...p.zones.a.names], [], 'nothing stays behind once it has arrived');
  }
});

test('moves: both neighbours glide from where they stood, for 0.22 s, and the rest of the page with them', () => {
  const p = page(TALL);
  p.move('a', ['b', 'a', 'c']);
  assert.deepEqual([p.zones.a.glides, p.zones.b.glides, p.zones.c.glides, p.head.glides].map((g) => g.join()), ['translate(0px, 0px) 220', 'translate(0px, 350px) 220', 'translate(0px, 250px) 220', 'translate(0px, 250px) 220']);
  const paint = page(TALL, { follow: false });
  paint.move('b', ['b', 'a', 'c']);
  assert.equal(paint.gone(), 0, 'a paint moves without the window');
  assert.deepEqual([paint.zones.b.glides, paint.zones.a.glides, paint.zones.c.glides, paint.head.glides].map((g) => g.join()), ['translate(0px, 100px) 220', 'translate(0px, -250px) 220', '', '']);
});

test('moves: the window stays when it goes to another column, when nothing was tapped, and when a thing came or went', () => {
  const wide = page(TALL, { other: 'a' });
  wide.move('a', ['b', 'a', 'c']);
  assert.equal(wide.gone(), 0);
  for (const [tapped, next, ago] of [[null, ['b', 'a', 'c'], 0], ['a', ['a', 'c'], 0], ['a', ['a', 'b', 'c'], 0], ['a', ['b', 'a', 'c'], 4000]] as const) {
    const p = page(TALL);
    p.move(tapped, [...next], ago);
    assert.equal(p.gone(), 0);
    assert.equal(p.zones.a.glides.length, 0);
  }
});
