/** Whether the visitor asked their device for less movement. */
export const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** From 40% to full strength (.kt-fade in index.css); nothing of it stays behind. */
function fade(el: Element) {
  el.classList.add('kt-fade');
  const done = (e: Event) => {
    if (e.target !== el) return;
    el.classList.remove('kt-fade');
    if (!el.className) el.removeAttribute('class');
    for (const name of ['animationend', 'animationcancel']) el.removeEventListener(name, done);
  };
  for (const name of ['animationend', 'animationcancel']) el.addEventListener(name, done);
}

/**
 * Lets the contents of a new page fade in where they stand (M184): real contents, never "Loading...". What stands beside a "Loading..."
 * is at full strength already and stays so: only what comes in its place fades. Gives back how to stop waiting.
 */
export function fadeIn(page: HTMLElement): (() => void) | undefined {
  if (still()) return;
  const loading = () => page.querySelector('.kt-loading');
  let waiting = loading();
  if (!waiting) { fade(page); return; }
  let alone = waiting.parentElement === page && page.childElementCount === 1;
  const seen = new MutationObserver((changes) => {
    waiting = loading();
    if (waiting) { alone &&= page.childElementCount === 1; return; }
    seen.disconnect();
    if (alone) fade(page);
    else for (const { addedNodes } of changes) for (const n of addedNodes) if (n instanceof Element && n.isConnected) fade(n);
  });
  seen.observe(page, { childList: true, subtree: true });
  return () => seen.disconnect();
}
