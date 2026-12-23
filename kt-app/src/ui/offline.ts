// Saving pictures on the device ahead of time, for a place without a connection. The published site's service worker (../../../sw.js)
// does it and skips what it already has; js/offline-boot.js is the same for the old Kill Team 2021 pages.
import type { Portrait } from '../core/types.ts';
import { HOSTED } from '../site.ts';
import { portraitUrl } from './components/ui.tsx';

/** Asked for since the app was opened. In memory only: the worker knows what is really there. */
const sent = new Set<Portrait>();

export function keepPictures(paths: Portrait[]): void {
  if (!HOSTED || !('serviceWorker' in navigator) || !navigator.onLine) return;
  const fresh = paths.filter((p) => !sent.has(p));
  if (!fresh.length) return;
  fresh.forEach((p) => sent.add(p));
  navigator.serviceWorker.ready
    .then((reg) => reg.active!.postMessage(
      // Full addresses: the worker would read a relative one from its own place
      { type: 'keep-pictures', urls: fresh.map((p) => new URL(portraitUrl(p), location.href).href) },
      [new MessageChannel().port2],
    ))
    .catch((e: unknown) => console.warn('Pictures not saved ahead', e));
}
