import { cpSync, createReadStream, existsSync, readFileSync, statSync } from 'node:fs';
import { extname, join, resolve } from 'node:path';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

const KTDASH = resolve(import.meta.dirname, '..');
/** KTDash's own files this app is dressed in. The published build uses them in place, other builds copy them. */
const SHARED = [
  'css/bootstrap.min.css', 'css/styles.css', 'css/offline.css', 'css/rules.css',
  'vendor/fontawesome', 'vendor/fonts', 'img/icons', 'img/portraits', 'img/painting', 'img/noimg.jpg', 'img/homesplash_5.jpg',
  'img/tokens',
];
const STYLES = [
  'css/bootstrap.min.css', 'vendor/fontawesome/css/all.min.css', 'vendor/fonts/fonts.css', 'css/styles.css', 'css/offline.css', 'css/rules.css',
];
const TYPES: Record<string, string> = {
  '.css': 'text/css', '.js': 'text/javascript', '.woff2': 'font/woff2', '.woff': 'font/woff', '.ttf': 'font/ttf',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.ico': 'image/x-icon', '.svg': 'image/svg+xml',
};

/** The same styles, fonts and icons as KTDash's own pages, in the same order. */
function ktdash(site: boolean): Plugin {
  let outDir = '';
  return {
    name: 'ktdash',
    configResolved: (c) => { outDir = resolve(c.root, c.build.outDir); },
    transformIndexHtml: (html) => {
      const root = site ? '../' : './';
      const head = [
        `<link rel="apple-touch-icon" href="${root}img/icons/apple-touch-icon.png" />`,
        `<link rel="icon" type="image/png" sizes="48x48" href="${root}img/icons/icon-48x48.png" />`,
        ...(site ? [`<link rel="manifest" href="${root}manifest.webmanifest" />`] : []),
        // Whether a browser can run the app, and where an old Kill Team 2021 address leads: the pages at the root load the same file
        ...(site ? ['<script src="../js/kt21-pages.js"></script>'] : []),
        // Keeps the screen on: the old pages load the same file
        ...(site ? ['<script src="../js/screen-on.js"></script>'] : []),
        ...STYLES.map((f) => `<link rel="stylesheet" href="${root}${f}" />`),
      ];
      // What a visitor reads where the app cannot start, with links to KTDash's own pages: only the published build has those
      const cannotStart = site ? readFileSync(join(import.meta.dirname, 'cannot-start.html'), 'utf8').replace(/^<!--[\s\S]*?-->\n\s*/, '').trimEnd() : '';
      return html.replace('<!-- ktdash -->', head.join('\n    ')).replace(/\n\s*<!-- cannot-start -->/, () => (cannotStart ? `\n    ${cannotStart}` : ''));
    },
    configureServer: (server) => {
      server.middlewares.use((req, res, next) => {
        const path = decodeURIComponent((req.url ?? '').split('?')[0]).slice(1);
        const file = join(KTDASH, path);
        if (path.includes('..') || !SHARED.some((s) => path === s || path.startsWith(`${s}/`)) || !existsSync(file) || !statSync(file).isFile()) return next();
        res.setHeader('Content-Type', TYPES[extname(file)] ?? 'application/octet-stream');
        createReadStream(file).pipe(res);
      });
    },
    // index.css names KTDash's own fonts: use them where they are, or they load twice
    generateBundle: (_, bundle) => {
      const copies = new Map<string, string>();
      for (const [name, file] of Object.entries(bundle)) {
        const own = file.type === 'asset' ? file.originalFileNames.find((f) => /vendor\/fonts\/[^/]+\.woff2$/.test(f)) : undefined;
        if (own) { copies.set(name.split('/').pop()!, own.split('/').pop()!); delete bundle[name]; }
      }
      for (const file of Object.values(bundle)) {
        if (file.type !== 'asset' || !file.fileName.endsWith('.css')) continue;
        file.source = String(file.source).replace(/url\(\.\/([^)]+\.woff2)\)/g, (all, name: string) => (copies.has(name) ? `url(${site ? '../../' : '../'}vendor/fonts/${copies.get(name)})` : all));
      }
    },
    closeBundle: () => {
      if (!site) for (const f of SHARED) cpSync(join(KTDASH, f), join(outDir, f), { recursive: true });
    },
  };
}

// Relative base so the same build runs from Capacitor's file origin, a local server, or a sub-path.
export default defineConfig(({ mode }) => {
  const site = mode === 'site';
  return {
    base: './',
    plugins: [react(), ktdash(site)],
    // The published build reads the packs in KTDash's data folder (../data), so public/ isn't copied.
    publicDir: site ? false : 'public',
    // index.css names font files in ../vendor, outside this folder: without this the dev server refuses them
    server: { fs: { allow: [KTDASH] } },
    build: {
      target: 'es2022',
      chunkSizeWarningLimit: 1500,
      ...(site ? { outDir: '../app', emptyOutDir: true } : {}),
    },
  };
});
