// Lets a test load the modules of src/ that expect a browser.
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';

registerHooks({
  load(url, context, next) {
    if (!url.endsWith('/src/site.ts')) return next(url, context);
    // Vite fills these in when it builds the app
    const source = readFileSync(new URL(url), 'utf8').replace('import.meta.env.MODE', "'site'").replace('import.meta.env.BASE_URL', "'/'");
    return { format: 'module-typescript', source, shortCircuit: true };
  },
});
Object.assign(globalThis, { location: { hash: '' } });

/** A module of src/. The test says what it uses of it: the types of these modules need the browser's, which the tests are checked without. */
export const load = async <T>(path: string): Promise<T> => (await import(new URL(`../../src/${path}`, import.meta.url).href)) as T;
