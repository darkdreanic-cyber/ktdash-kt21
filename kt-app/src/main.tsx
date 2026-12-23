import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App.tsx';
import { reasonOf } from './data/packs.ts';
import './index.css';
import { HOSTED } from './site.ts';
import { startRouting, useApp } from './store/appStore.ts';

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
  useApp.getState().notify(`Something went wrong, and a change may not be saved: ${reasonOf(e.reason)}`);
});

startRouting();
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

// The last statement: the page's own script (cannot-start.html) shows a sentence when the app's script ended before this
window.KTAppStarted = true;
