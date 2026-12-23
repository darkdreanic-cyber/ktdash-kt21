// Saving pictures on the device ahead of time, for a place without a connection. The published site's service worker (../../../sw.js)
// does it and skips what it already has; js/offline-boot.js is the same for the old Kill Team 2021 pages.
import { create } from 'zustand';
import { aboutMB, type PictureRow } from '../core/pictures.ts';
import type { Portrait } from '../core/types.ts';
import { HOSTED, ROOT } from '../site.ts';
import { portraitUrl } from './components/ui.tsx';

/** Full addresses: the worker would read a relative one from its own place. */
const full = (url: string) => new URL(url, location.href).href;
export const portraitAddress = (p: Portrait): string => full(portraitUrl(p));
/** As ExamplePhoto (components/Paint.tsx) asks for it, or the saved photo is never found. */
export const paintingAddress = (file: string): string => full(`${ROOT}img/painting/${file}.webp`);

interface Progress { done: number; total: number; failed: number; finished?: boolean }

/** One job for the worker: what it says on the way, until it has finished. Returns how to stop listening. */
function ask(urls: string[], onProgress: (p: Progress) => void, onError: (e: unknown) => void): () => void {
  const { port1, port2 } = new MessageChannel();
  port1.onmessage = (e: MessageEvent<Progress>) => onProgress(e.data);
  navigator.serviceWorker.ready.then((reg) => reg.active!.postMessage({ type: 'keep-pictures', urls }, [port2])).catch(onError);
  return () => port1.close();
}

/** Asked for since the app was opened. In memory only: the worker knows what is really there. */
const sent = new Set<Portrait>();

export function keepPictures(paths: Portrait[]): void {
  if (!HOSTED || !('serviceWorker' in navigator) || !navigator.onLine) return;
  const fresh = paths.filter((p) => !sent.has(p));
  if (!fresh.length) return;
  fresh.forEach((p) => sent.add(p));
  ask(fresh.map(portraitAddress), (p) => { if (p.finished) countSoon(); }, (e) => console.warn('Pictures not saved ahead', e));
}

// ---------- "Pictures for Offline" on the Settings page ----------
// The state of a save is kept here, not on the page: the worker goes on when the page is left.

const CACHE = 'ktdash-media-v1'; // MEDIA in ../../../sw.js
const QUIET = 30_000; // no word from the worker for so long: it was stopped
const BACK = 5_000; // the same, once the app is on screen again

interface Row extends PictureRow { urls: string[]; bytesEach: number }

interface PicturesStore {
  /** Whether pictures can be saved here; null until that is known. */
  able: boolean | null;
  removing: boolean;
  rows: Record<string, Row>;
}

export const usePictures = create<PicturesStore>()(() => ({ able: null, removing: false, rows: {} }));

const rowOf = (id: string): Row | undefined => usePictures.getState().rows[id];
const change = (id: string, to: Partial<Row>) => usePictures.setState((s) => ({ rows: { ...s.rows, [id]: { ...s.rows[id], ...to } } }));

/** The list of one row, from the page that shows it. */
export function showRow(id: string, urls: string[], bytesEach: number): void {
  change(id, { kept: null, phase: 'idle', need: 0, ...rowOf(id), urls, bytesEach, total: urls.length });
  void count();
}

let started = 0;
let shown = 0;
/** How many are kept: the names in the cache, read once, against the lists. */
async function count(): Promise<void> {
  if (!usePictures.getState().able) return;
  started += 1;
  const mine = started;
  try {
    const there = new Set((await caches.has(CACHE)) ? (await (await caches.open(CACHE)).keys()).map((r) => r.url) : []);
    if (mine < shown) return; // a later one was faster
    shown = mine;
    usePictures.setState((s) => ({
      rows: Object.fromEntries(Object.entries(s.rows).map(([id, r]) => [id, { ...r, kept: r.urls.filter((u) => there.has(u)).length }])),
    }));
  } catch {
    usePictures.setState({ able: false });
  }
}

let soon: ReturnType<typeof setTimeout> | undefined;
function countSoon(): void {
  soon ??= setTimeout(() => { soon = undefined; void count(); }, 300);
}

let looked = false;
/** Looks once whether this browser can keep pictures. A worker that answers late (a first visit on a slow connection) still counts. */
export function lookForWorker(): void {
  if (looked) return void count();
  looked = true;
  const unable = () => usePictures.setState({ able: false });
  try {
    if (!('serviceWorker' in navigator) || !/^https?:$/.test(location.protocol) || !window.caches) return unable();
  } catch {
    return unable(); // storage is blocked
  }
  const late = setTimeout(unable, 5000);
  navigator.serviceWorker.ready.then(() => {
    clearTimeout(late);
    usePictures.setState({ able: true });
    return count();
  }).catch(unable);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible') return;
    for (const [id, job] of jobs) if (rowOf(id)?.phase === 'saving') listen(id, job, BACK);
    countSoon();
  });
}

/** What the browser allows, as sw.js reads it: nothing is stored above 90%. */
async function hasRoom(bytes: number): Promise<boolean> {
  try {
    const { usage, quota } = await navigator.storage.estimate();
    return !(usage! + bytes > quota! * 0.9);
  } catch {
    return true; // it does not say
  }
}

interface Job { timer?: ReturnType<typeof setTimeout>; close: () => void }
const jobs = new Map<string, Job>();

const complete = (id: string) => { const r = rowOf(id)!; return r.kept !== null && r.kept >= r.total; };

function listen(id: string, job: Job, ms: number): void {
  clearTimeout(job.timer);
  job.timer = setTimeout(async () => {
    const { timer } = job;
    await count();
    // Not when it has answered, ended or been started anew in the meantime
    if (jobs.get(id) === job && job.timer === timer && rowOf(id)!.phase === 'saving') change(id, { phase: complete(id) ? 'idle' : 'stopped' });
  }, ms);
}

function drop(id: string): void {
  const job = jobs.get(id);
  clearTimeout(job?.timer);
  job?.close();
  jobs.delete(id);
}

async function end(id: string): Promise<void> {
  drop(id);
  await count();
  change(id, { phase: complete(id) ? 'idle' : (await hasRoom(0)) ? 'failed' : 'full' });
}

/** Saves every picture of a row. All of them are asked for each time: the worker skips what it has. */
export async function saveRow(id: string): Promise<void> {
  const row = rowOf(id);
  if (!row || row.phase === 'saving') return;
  drop(id); // one that had stopped
  change(id, { phase: 'saving' });
  void navigator.storage?.persist?.().catch(() => false);
  const need = aboutMB(row.total - (row.kept ?? 0), row.bytesEach);
  if (!(await hasRoom(need * 1.2e6))) return change(id, { phase: 'noRoom', need });
  const job: Job = { close: () => undefined };
  jobs.set(id, job);
  job.close = ask(row.urls, (p) => {
    if (jobs.get(id) !== job) return;
    if (p.finished) return void end(id);
    if (rowOf(id)!.phase === 'stopped') change(id, { phase: 'saving' }); // it was only slow
    // The worker lives: that goes for a second save too, which waits in its queue behind this one
    for (const [other, its] of jobs) if (rowOf(other)?.phase === 'saving') listen(other, its, QUIET);
    countSoon();
  }, () => void end(id));
  listen(id, job, QUIET);
}

/** Removes the pictures of every edition and of Painting; maps stay. */
export async function removePictures(): Promise<void> {
  usePictures.setState({ removing: true });
  for (const id of [...jobs.keys()]) drop(id);
  try {
    const ours = [full(`${ROOT}img/portraits/`), full(`${ROOT}img/painting/`)];
    const cache = await caches.open(CACHE);
    await Promise.all((await cache.keys()).filter((r) => ours.some((o) => r.url.startsWith(o))).map((r) => cache.delete(r)));
  } catch (e) {
    console.warn('Pictures not removed', e);
  }
  sent.clear(); // the Factions pictures and your own teams are saved again on the next visit
  await count();
  usePictures.setState((s) => ({ removing: false, rows: Object.fromEntries(Object.entries(s.rows).map(([id, r]) => [id, { ...r, phase: 'idle' as const }])) }));
}
