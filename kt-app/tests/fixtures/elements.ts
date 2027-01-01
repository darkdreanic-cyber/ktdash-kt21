// Lets a test press what a component draws. draw.ts gives the HTML, in which no button knows what it does; here every element the app's components
// make is noted with its properties and its key as well. Import it before the component is loaded.
import { registerHooks } from 'node:module';
import * as real from 'react/jsx-runtime';

export interface Made { type: unknown; props: Record<string, unknown>; key?: string | number }
const made: Made[] = [];

registerHooks({
  resolve: (what, from, next) => (what === 'react/jsx-runtime' && from.parentURL?.endsWith('.tsx') ? { url: import.meta.url, shortCircuit: true } : next(what, from)),
});

const noting = <T extends (type: never, props: never, key?: never) => unknown>(make: T) => (type: unknown, props: Record<string, unknown>, key?: string | number) => {
  made.push({ type, props, key });
  return make(type as never, props as never, key as never);
};
export const { Fragment } = real;
export const jsx = noting(real.jsx);
export const jsxs = noting(real.jsxs);

/** What `drawing` makes, in the order it is made. */
export function elementsOf(drawing: () => void): Made[] {
  made.length = 0;
  drawing();
  return [...made];
}
