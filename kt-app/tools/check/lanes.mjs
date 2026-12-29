// What pages.mjs and targets.mjs share to look at several pages at once. A group is a piece of work with storage of its own; a lane does one
// group after another; the number of lanes is how many groups run at once.
import { say } from './common.mjs';
import { waitForRoom } from './edge.mjs';

/**
 * The Edge processes one page needs: a page that goes from address to address keeps some of the documents it left. Measured on
 * 29 Dec 2026 on twelve and on 24 pages of the app at 390x844 (Edge 159): 9 to 11 more than the empty browser, no more with the longer list.
 */
export const PAGE_PROCESSES = 11;

/** The number of lanes asked for: a whole number from 1 to `most`. An error for anything else, so that a slip of the pen does not run in some other way. */
export function readLanes(value, most) {
  if (!/^[1-9]\d*$/.test(String(value)) || Number(value) > most) throw new Error(`"${value}" is not a number of lanes: give a whole number from 1 to ${most} (--lanes)`);
  return Number(value);
}

/** The browser itself is gone, so no other group can go on either. The words may stand behind the side they were heard on. */
export const browserEnded = (message) => /^(on (both sides, )?[ab]: )?Edge (has ended|was stopped)/.test(message);

/** What stands under `errors` for an address that a group no longer came to. */
export const notReached = (stopped) => `it was not looked at: this lane's work stopped before it (${stopped})`;

/**
 * Runs `groups` with at most `asked` at once and gives back { results, lanes }: the results in the order of the groups, whichever
 * ended first. A group is a function that gets `opened`, to call once its first pages are open, and closes its own contexts. One that
 * throws stops the whole run: no group is started after it, those under way are waited for, then its error is thrown.
 *
 * The first lane opens as every browser's first page does. Before each further one the PC is asked for room again, for `pages` more pages,
 * with the lock all starts share: it is held until the lane's first pages are open, and so are counted by whoever looks next. A lane that
 * gets no room is not opened, and `lanes.why` says why; its groups go to the lanes that are open. `measure` takes the place of the look
 * at the PC, for the self-test.
 */
export async function runLanes(groups, { asked, browser, pages, measure }) {
  const results = [];
  const lanes = { asked, used: 0, ...(measure ? { measure: 'the PC was looked at by a function of the caller, not by this tool' } : {}) };
  const most = Math.min(asked, groups.length);
  let next = 0;
  let stopped;
  const lane = async (opened) => {
    lanes.used++;
    try {
      while (next < groups.length && !stopped) {
        const n = next++;
        results[n] = await groups[n](opened);
        opened(); // a group whose pages never opened did not say so
      }
    } catch (error) { stopped ??= { error }; } finally { opened(); }
  };
  /** Starts a lane; `up` comes true once its first pages are open or it has ended. */
  const start = () => {
    let opened;
    const up = new Promise((done) => { opened = done; });
    return { up, over: lane(opened) };
  };
  const running = [start()];
  while (running.length < most && next < groups.length && !stopped) {
    let room;
    try {
      const { limits } = browser.guard;
      room = await waitForRoom({ ...limits, processes: limits.processes - pages * PAGE_PROCESSES, giveUp: 10 }, measure, undefined, browser.folder);
      if (next >= groups.length || stopped) break;
      running.push(start());
      await running.at(-1).up;
    } catch (e) {
      lanes.why = e.message;
      say(`Lane ${running.length + 1} of ${most} was not opened, so the lanes that are open do its work: ${e.message}`);
      break;
    } finally { await room?.release(); }
  }
  await Promise.allSettled(running.map((l) => l.over));
  if (stopped) throw stopped.error;
  if (lanes.used < most) lanes.why ??= 'the other lanes had taken all the work before there was room for one more';
  return { results, lanes };
}
