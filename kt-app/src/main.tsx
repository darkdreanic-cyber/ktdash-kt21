import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App.tsx';
import './index.css';
import { HOSTED } from './site.ts';
import { startRouting } from './store/appStore.ts';

// The published build shares KTDash's service worker, which keeps the whole site working offline.
if (HOSTED && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('../sw.js').catch((e: unknown) => console.warn('Service worker not registered', e));
  });
}

startRouting();
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
