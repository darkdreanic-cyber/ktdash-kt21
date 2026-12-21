import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

/** The published build uses KTDash's own fonts, icons and install manifest, one folder up. */
function ktdashHead(): Plugin {
  return {
    name: 'ktdash-head',
    transformIndexHtml: {
      order: 'post',
      handler: (html) => ({
        html: html.replace('<title>KT App</title>', '<title>KT18 &amp; KT24 | KTDash</title>'),
        tags: [
          { tag: 'link', attrs: { rel: 'stylesheet', href: '../vendor/fonts/fonts.css' }, injectTo: 'head' },
          { tag: 'link', attrs: { rel: 'icon', href: '../img/icons/favicon.ico' }, injectTo: 'head' },
          { tag: 'link', attrs: { rel: 'apple-touch-icon', href: '../img/icons/apple-touch-icon.png' }, injectTo: 'head' },
          { tag: 'link', attrs: { rel: 'manifest', href: '../manifest.webmanifest' }, injectTo: 'head' },
        ],
      }),
    },
  };
}

// Relative base so the same build runs from Capacitor's file origin, a local server, or a sub-path.
export default defineConfig(({ mode }) => {
  const site = mode === 'site';
  return {
    base: './',
    plugins: [react(), tailwindcss(), ...(site ? [ktdashHead()] : [])],
    // The published build reads the packs in KTDash's data folder (../data), so public/ isn't copied.
    publicDir: site ? false : 'public',
    build: {
      target: 'es2022',
      chunkSizeWarningLimit: 1500,
      ...(site ? { outDir: '../app', emptyOutDir: true } : {}),
    },
  };
});
