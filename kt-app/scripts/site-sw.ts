// Runs after the site build: lists the app/ files in KTDash's service worker (../sw.js) so they work offline, and
// gives its cache a new name whenever a cached file changed, so visitors get the update.
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const root = resolve(import.meta.dirname, '../..');
const swPath = join(root, 'sw.js');
const LIST = /var CORE = (\[[\s\S]*?\]);/;
const NAME = /var CACHE = '[^']*';/;

const sw = readFileSync(swPath, 'utf8');
const list = sw.match(LIST);
if (!list || !NAME.test(sw)) throw new Error(`${swPath}: CORE list or CACHE name not found`);
const app = readdirSync(join(root, 'app'), { recursive: true, withFileTypes: true })
  .filter((f) => f.isFile())
  .map((f) => join(f.parentPath, f.name).slice(root.length + 1).replaceAll('\\', '/'))
  .sort();
const core = [...app, ...(JSON.parse(list[1]) as string[]).filter((f) => !f.startsWith('app/'))];
const next = sw.replace(LIST, () => `var CORE = [\n${core.map((f) => ` ${JSON.stringify(f)}`).join(',\n')}\n];`);

const hash = createHash('sha256').update(next.replace(NAME, ''));
for (const f of core) hash.update(f).update(readFileSync(join(root, f)));
const cache = `ktdash21-${hash.digest('hex').slice(0, 12)}`; // sw.js clears old caches by the "ktdash21-" prefix
writeFileSync(swPath, next.replace(NAME, `var CACHE = '${cache}';`));
console.log(`✔ sw.js: ${app.length} app files, ${core.length} files in all, cache ${cache}`);
