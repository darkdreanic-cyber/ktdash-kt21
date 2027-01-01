// Taps close after one another, and a swipe, as a finger makes them: for scripts of your own. No command and no judge: it says what the page heard, and you
// say whether that is right. An example stands in README.md. It is Edge's touch, not Safari's.
import { sleep } from './common.mjs';

const KEY = 'kt-fingers';
/** The pages that are watched, with the number of the script that does it. */
const watched = new WeakMap();

/* Runs in the page before its own scripts, so its listeners at the window come first. Each press is kept in sessionStorage, which outlives the page. */
function listen(KEY) {
  if (window !== window.top) return;
  const change = (act) => { try { const list = JSON.parse(sessionStorage.getItem(KEY) ?? '[]'); act(list); sessionStorage.setItem(KEY, JSON.stringify(list)); } catch { /* a page that may store nothing, such as about:blank */ } };
  // A click has the number of the finger that came down. The last one with it: another page may begin to count anew
  const of = (list, e) => list.findLast((p) => p.finger === e.pointerId);
  const round = (n) => Math.round(n * 10) / 10;
  const words = (e) => { const hit = e.closest?.('a, button, input, label, select, summary, [role], [onclick], [ng-click]') ?? e; return (hit.getAttribute?.('aria-label') || hit.innerText || hit.localName || '').replace(/\s+/g, ' ').trim().slice(0, 60); };
  const [window_, document_] = [
    (e) => { if (e.isTrusted) change((list) => {
      if (e.type === 'pointerdown') list.push({ finger: e.pointerId, time: performance.timeOrigin + e.timeStamp, x: round(e.clientX), y: round(e.clientY), words: words(e.target), page: location.pathname.slice(1) + location.search + location.hash, reached: [] });
      else { const p = of(list, e); if (p) p.clicked = true; }
    }); },
    (e) => { if (e.isTrusted) change((list) => { of(list, e)?.reached.push(e.type); }); },
  ];
  for (const type of ['pointerdown', 'click']) { addEventListener(type, window_, true); document.addEventListener(type, document_, true); }
  globalThis[Symbol.for(KEY)] = () => { for (const type of ['pointerdown', 'click']) { removeEventListener(type, window_, true); document.removeEventListener(type, document_, true); } sessionStorage.removeItem(KEY); };
}

/** Notes every press of a finger from the next `open` on, over a change of page too. Call it before `open`. */
export async function watch(page) {
  if (!watched.has(page)) watched.set(page, (await page.before(`(${listen})(${JSON.stringify(KEY)})`)).identifier);
}

/** Ends that and takes away what it kept. Call it before a dump of what the page stored. */
export async function done(page) {
  if (!watched.has(page)) return;
  await page.send('Page.removeScriptToEvaluateOnNewDocument', { identifier: watched.get(page) });
  watched.delete(page);
  await page.evaluate(`globalThis[Symbol.for('${KEY}')]?.()`);
}

const presses = async (page) => JSON.parse(await page.evaluate(`sessionStorage.getItem('${KEY}') ?? '[]'`));
const ready = (page) => { if (!page.touch) throw new Error('This window takes no finger: give the page a size with touch, as readSize("390x844") does'); return page.front(); };

/**
 * Taps at a point of the window: one at each time of `at` (ms after the first), so many px to the right of it (`aside`), sent without waiting for what the page does.
 * `sent`: when they were sent, and where. `heard`: every press the window heard: `time` in ms after the first, by the page's own clock, `x`, `y`, `words` of what lay
 * there, `page`; `refused: true` when the page kept it from the document, `noClick: true` when no click came of it. A button that passes over a second tap by itself, as
 * in a running game, has heard it: look at what changed. `gaps`: the ms between them, by that same clock:
 * what a script sends 280 ms apart can be 419 ms apart in the page. `measured` is false when a press was not heard, or a gap is not below `under` or not above `over`:
 * such a run says nothing, so do it again.
 */
export async function taps(page, { x, y }, { at = [0, 150], aside = [], under, over } = {}) {
  if (!watched.has(page)) throw new Error('Nobody listens: call watch(page) before the page is opened');
  await ready(page);
  const before = (await presses(page)).length;
  const sent = [];
  const answers = [];
  const start = performance.now();
  for (const [i, ms] of at.entries()) {
    await sleep(Math.max(0, start + ms - performance.now()));
    const point = { x: x + (aside[i] ?? 0), y };
    sent.push({ time: Math.round(performance.now() - start), ...point });
    // No answer comes for one that meets a page which is just going: then it was not heard, which is told below
    answers.push(...[['touchStart', [point]], ['touchEnd', []]].map(([type, touchPoints]) => page.send('Input.dispatchTouchEvent', { type, touchPoints }).catch(() => {})));
  }
  await Promise.race([Promise.all(answers), sleep(5000)]);
  let list = [];
  // The next page may be on its way, and a click comes a moment after its press
  for (const from = performance.now(); performance.now() - from < 2000; await sleep(50)) {
    list = await presses(page).then((all) => all.slice(before), () => list);
    if (list.length >= at.length && list.every((p) => p.clicked)) break;
  }
  const ms = (n) => Math.round(n * 10) / 10;
  const heard = list.map((p) => ({ time: ms(p.time - list[0].time), x: p.x, y: p.y, words: p.words, page: p.page, ...(p.reached.includes(p.clicked ? 'click' : 'pointerdown') ? {} : { refused: true }), ...(p.clicked ? {} : { noClick: true }) }));
  const gaps = list.slice(1).map((p, i) => ms(p.time - list[i].time));
  return { sent, heard, gaps, measured: heard.length === at.length && gaps.every((g) => (under === undefined || g < under) && (over === undefined || g > over)) };
}

/**
 * A finger drawn over the glass: the page goes `by` px down, or up when it is negative, and may run on by itself afterwards. `tremble`: after every step
 * the finger goes so many px the other way. `hold`: it rests before it leaves, so that nothing runs on.
 */
export async function swipe(page, by, { tremble = 0, steps = 12, hold = false } = {}) {
  await ready(page);
  if (!by || Math.abs(by) > page.height * 0.7) throw new Error(`A finger has no room for ${by} px in a window ${page.height} px high: at most ${Math.floor(page.height * 0.7)} at once`);
  const [x, from] = [page.width * 0.6, page.height * (by < 0 ? 0.25 : 0.8)];
  const send = (type, ...at) => page.send('Input.dispatchTouchEvent', { type, touchPoints: at.map((y) => ({ x, y })) });
  let y = from;
  await send('touchStart', y);
  for (let i = 1; i <= steps; i++) {
    y = from - (by * i) / steps;
    await send('touchMove', y);
    await sleep(16);
    if (tremble) { await send('touchMove', y + Math.sign(by) * tremble); await sleep(16); }
  }
  for (let i = 0; hold && i < 8; i++) { await send('touchMove', y); await sleep(20); }
  await send('touchEnd');
}
