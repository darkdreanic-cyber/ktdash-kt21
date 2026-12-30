// The app's style sheets as main.tsx imports them, for the tests that read them as text
import { readFileSync } from 'node:fs';

const src = new URL('../../src/', import.meta.url);
const SHEETS = [...readFileSync(new URL('main.tsx', src), 'utf8').matchAll(/^import '\.\/([\w-]+\.css)';$/gm)].map((m) => m[1]);
if (SHEETS.join() !== 'index.css,card.css,last.css') throw new Error(`main.tsx imports other style sheets: ${SHEETS.join()}`);

export const sheet = (name: string) => {
  const css = readFileSync(new URL(name, src), 'utf8');
  if (css.trim().length < 1000) throw new Error(`${name} is empty`);
  return css;
};
export const STYLES = SHEETS.map(sheet).join('');
// The build ends without an error and leaves a sheet's rules out when one of these imports it
if (/@import\b/.test(STYLES)) throw new Error('a style sheet has an @import: main.tsx imports them');
