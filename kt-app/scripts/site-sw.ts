// Runs after the site build: lists the app/ files and data packs in KTDash's service worker (../sw.js) so they work offline, and
// gives its cache a new name whenever a cached file changed, so visitors get the update.
// With --check it writes nothing: it says whether the sw.js on disk is the one this script would write, and exits 1 when it is not.
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, realpathSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const LIST = /var CORE = (\[[\s\S]*?\]);/;
const NAME = /var CACHE = '[^']*';/;

export interface SwBuild {
  /** The whole sw.js as it should be for the files on disk */
  text: string;
  /** Every file kept for offline use, in the order sw.js lists them */
  core: string[];
  cache: string;
  app: number;
  packs: number;
}

/** What sw.js should hold for the site in `root`: reads the files there, writes nothing. */
export function computeSw(root: string): SwBuild {
  const swPath = join(root, 'sw.js');
  const sw = readFileSync(swPath, 'utf8');
  const list = sw.match(LIST);
  if (!list || !NAME.test(sw)) throw new Error(`${swPath}: CORE list or CACHE name not found`);
  const app = readdirSync(join(root, 'app'), { recursive: true, withFileTypes: true })
    .filter((f) => f.isFile())
    .map((f) => join(f.parentPath, f.name).slice(root.length + 1).replaceAll('\\', '/'))
    .sort();
  const packs = readdirSync(join(root, 'data')).filter((f) => f.endsWith('.json')).map((f) => `data/${f}`).sort();
  const others = (JSON.parse(list[1]) as string[]).filter((f) => !f.startsWith('app/') && !/^data\/.*\.json$/.test(f));
  const core = [...app, ...packs, ...others];
  // The list of KT21 files is kept by hand: stop when a page uses a script, style or data file that isn't in it, as it would be missing offline
  for (const page of readdirSync(root).filter((f) => f.endsWith('.html'))) {
    for (const [, file] of readFileSync(join(root, page), 'utf8').matchAll(/(?:src|href)="\/?((?:js|css|vendor|data)\/[^"?#{]+)/g)) {
      if (!core.some((f) => f.replace(/^\.?\//, '') === file)) throw new Error(`${page} uses ${file}, which is not in the CORE list of sw.js`);
    }
  }
  const next = sw.replace(LIST, () => `var CORE = [\n${core.map((f) => ` ${JSON.stringify(f)}`).join(',\n')}\n];`);

  const hash = createHash('sha256').update(next.replace(NAME, ''));
  for (const f of core) hash.update(f).update(readFileSync(join(root, f)));
  const cache = `ktdash21-${hash.digest('hex').slice(0, 12)}`; // sw.js clears old caches by the "ktdash21-" prefix
  return { text: next.replace(NAME, `var CACHE = '${cache}';`), core, cache, app: app.length, packs: packs.length };
}

// Only when run as a script, not when a test imports computeSw
if (process.argv[1] && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url))) {
  const root = resolve(import.meta.dirname, '../..');
  const swPath = join(root, 'sw.js');
  const next = computeSw(root);
  const summary = `${next.app} app files, ${next.packs} data files, ${next.core.length} files in all, cache ${next.cache}`;
  if (process.argv.includes('--check')) {
    if (readFileSync(swPath, 'utf8') !== next.text) {
      console.error('sw.js is out of date: run npm run build:site, or node kt-app/scripts/site-sw.ts');
      process.exit(1);
    }
    console.log(`✔ sw.js is up to date: ${summary}`);
  } else {
    writeFileSync(swPath, next.text);
    console.log(`✔ sw.js: ${summary}`);
  }
}
