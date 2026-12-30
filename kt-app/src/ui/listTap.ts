// The list behind the three lines of Maps and About & Help (KTDash's old pages) leads into the app, and a trembling second tap would press
// what the app has at that place. The old page leaves a note of the tap (`leaveNote` in ../../../js/offline-boot.js, which reads it too).
import { choice } from './steady.ts';

/** In sessionStorage: `{ at, x, y }`, the time by the device's clock and the place in the window. */
const LIST_TAP = 'ktdash.list-tap';

/** How old a note may be, and how long a page that never gets drawn keeps the place shut, in ms. */
const LONGEST = 10_000;

/** Whether the page is there, with its saved data. */
const drawn = () => !!document.getElementById('root')?.childElementCount && !document.querySelector('.kt-loading');

/** Call once, before the first render: reads the note, removes it and keeps its place shut until 0.35 s after the page is drawn. */
export function cameFromTheList(page: Pick<typeof choice, 'came' | 'drawn'> = choice): void {
  try {
    const note = JSON.parse(sessionStorage.getItem(LIST_TAP) ?? 'null') as { at: number; x: number; y: number } | null;
    sessionStorage.removeItem(LIST_TAP);
    if (!note || !(Math.abs(Date.now() - note.at) < LONGEST)) return;
    page.came(note.x, note.y);
  } catch {
    return; // storage is blocked, or this is no note of ours
  }
  const until = performance.now() + LONGEST;
  // A frame that finds the page there is only about to be drawn, and a slow phone takes half a second for the first one:
  // the next frame comes when that is done
  let there = false;
  const look = () => {
    const before = there;
    there = drawn();
    if ((before && there) || performance.now() > until) page.drawn();
    else requestAnimationFrame(look);
  };
  requestAnimationFrame(look);
}
