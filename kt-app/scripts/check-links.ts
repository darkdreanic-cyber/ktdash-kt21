// Checks that nothing the site points at is missing: every local src and href in KTDash's own pages (../*.html)
// and every file in the offline list of ../sw.js. Names are compared letter for letter, capitals included,
// as the web server does (Windows does not). Writes nothing; exits 1 with the list when something is missing.
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join, posix, resolve } from 'node:path';

const root = resolve(import.meta.dirname, '../..');
const folders = new Map<string, Set<string>>();
/** Is there a file or folder with exactly this name, at this path below the site's root? */
function exists(path: string): boolean {
  if (path === '.' || path === '') return true;
  const dir = dirname(path);
  if (!exists(dir)) return false;
  if (!folders.has(dir)) {
    try { folders.set(dir, new Set(readdirSync(join(root, dir)))); } catch { folders.set(dir, new Set()); }
  }
  return folders.get(dir)!.has(posix.basename(path));
}

const missing: string[] = [];
let links = 0;
const pages = readdirSync(root).filter((f) => f.endsWith('.html'));
for (const page of pages) {
  for (const [, link] of readFileSync(join(root, page), 'utf8').matchAll(/(?:src|href)="([^"]*)"/g)) {
    // Not a file of this site: another site, a place on the same page, or an address the page fills in as it runs
    if (/^(?:[a-z][a-z0-9+.-]*:|\/\/|#)/i.test(link) || link.includes('{{')) continue;
    const file = posix.normalize(decodeURIComponent(link.split(/[?#]/)[0]).replace(/^\//, ''));
    if (!file || file === '.') continue;
    links++;
    if (file.startsWith('..') || !exists(file)) missing.push(`${page}: ${link}`);
  }
}
const list = readFileSync(join(root, 'sw.js'), 'utf8').match(/var CORE = (\[[\s\S]*?\]);/);
if (!list) throw new Error('sw.js: CORE list not found');
const core = JSON.parse(list[1]) as string[];
for (const file of core) if (!exists(posix.normalize(file))) missing.push(`sw.js: ${file}`);

if (missing.length) {
  console.error(`Missing files (${missing.length}):\n${missing.map((m) => `  ${m}`).join('\n')}`);
  process.exit(1);
}
console.log(`✔ links: ${links} in ${pages.length} pages and ${core.length} files in sw.js, none missing`);
