import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App.tsx';
import { reasonOf } from './data/packs.ts';
import './index.css';
import './card.css';
import './last.css';
import { HOSTED } from './site.ts';
import { startRouting, useApp } from './store/appStore.ts';
import { GameNotRead } from './store/matchStore.ts';
import { cameFromTheList } from './ui/listTap.ts';
import { followTextSize } from './ui/textSize.ts';

declare global {
  interface Window {
    /** Set at the end of this file. Read by the published page's own script, which is not part of the app. */
    KTAppStarted?: boolean;
  }
}

// The published build shares KTDash's service worker, which keeps the whole site working offline.
if (HOSTED && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('../sw.js').catch((e: unknown) => console.warn('Service worker not registered', e));
  });
}

// The last resort: what failed and nobody caught, such as a write to storage, is at least told
window.addEventListener('unhandledrejection', (e) => {
  const what = e.reason instanceof GameNotRead ? 'A saved game could not be read' : 'Something went wrong, and a change may not be saved';
  useApp.getState().notify(`${what}: ${reasonOf(e.reason)}`, true);
});

// Print asks for Oswald 300 and 700, the screen only for 400 to 600: fetched now, or the first print comes out in another font.
// Where they cannot be fetched nothing is lost on screen, so no message
for (const weight of [300, 700]) document.fonts.load(`${weight} 1em Oswald`).catch(() => {});

followTextSize();
cameFromTheList();
startRouting();
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

// The last statement: the page's own script (cannot-start.html) shows a sentence when the app's script ended before this
window.KTAppStarted = true;
