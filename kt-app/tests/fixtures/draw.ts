// Lets a test draw the app's components and read the result as a visitor would. Node reads no .tsx by itself: it is compiled here
// as it is loaded, by the TypeScript the type check uses. What is drawn is the first picture: effects do not run.
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import ts from 'typescript';
import './browser.ts';

registerHooks({
  load(url, context, next) {
    if (!url.endsWith('.tsx')) return next(url, context);
    const { outputText } = ts.transpileModule(readFileSync(new URL(url), 'utf8'), {
      fileName: url,
      compilerOptions: { jsx: ts.JsxEmit.ReactJSX, module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2023, verbatimModuleSyntax: true },
    });
    return { format: 'module', source: outputText, shortCircuit: true };
  },
});

/** A component with its properties, to hand to another one. */
export const element = (component: unknown, props: object): unknown => createElement(component as never, props);

/**
 * A component with its properties as the HTML a browser gets, without the lines that ask the browser to fetch pictures early.
 * Whatever React complains about while drawing (a list without keys, a wrong property) fails the test.
 */
export function draw(component: unknown, props: object): string {
  const complaints: string[] = [];
  const error = console.error;
  console.error = (...said: unknown[]) => { complaints.push(said.map(String).join(' ')); };
  try {
    const html = renderToStaticMarkup(createElement(component as never, props));
    if (complaints.length) throw new Error(`React complained while drawing: ${complaints[0]}`);
    return html.replace(/<link [^>]*>/g, '');
  } finally {
    console.error = error;
  }
}

/** A piece of drawn HTML. */
export interface El { tag: string; attrs: Record<string, string>; kids: (El | string)[] }

const VOID = new Set(['img', 'br', 'input', 'hr']);
const ENTITY: Record<string, string> = { lt: '<', gt: '>', quot: '"', amp: '&', '#x27': "'", '#39': "'" };
const decode = (s: string) => s.replace(/&(lt|gt|quot|amp|#x27|#39);/g, (_, e: string) => ENTITY[e]);

/** The HTML React writes, as a tree. Not for HTML from anywhere else. */
export function parse(html: string): El {
  const root: El = { tag: '', attrs: {}, kids: [] };
  const open = [root];
  for (const m of html.matchAll(/<(\/?)([a-zA-Z][\w-]*)((?:\s+[\w:-]+(?:="[^"]*")?)*)\s*(\/?)>|([^<]+)/g)) {
    const top = open[open.length - 1];
    if (m[5] !== undefined) top.kids.push(decode(m[5]));
    else if (m[1]) open.pop();
    else {
      const attrs = Object.fromEntries([...m[3].matchAll(/([\w:-]+)(?:="([^"]*)")?/g)].map((a) => [a[1], decode(a[2] ?? '')]));
      const el: El = { tag: m[2], attrs, kids: [] };
      top.kids.push(el);
      if (!m[4] && !VOID.has(m[2])) open.push(el);
    }
  }
  if (open.length !== 1) throw new Error('the HTML does not close what it opens');
  return root;
}

export const has = (el: El, name: string): boolean => (el.attrs.class ?? '').split(' ').includes(name);

/** Every element inside `el` that `is` says yes to, in the order of the page. */
export function all(el: El, is: (e: El) => boolean): El[] {
  return el.kids.flatMap((k) => (typeof k === 'string' ? [] : [...(is(k) ? [k] : []), ...all(k, is)]));
}

const TOKEN: Record<string, string> = { 'rsym-tri': '[TRI]', 'rsym-circle': '[CIRCLE]', 'rsym-square': '[SQUARE]', 'rsym-pent': '[PENT]' };

/** What a reader sees of it: its words, a drawn range shape as its token, a picture as its alt text in braces. White space as one space. */
export function words(el: El | string): string {
  const read = (x: El | string): string => {
    if (typeof x === 'string') return x;
    if (has(x, 'rsym')) return Object.entries(TOKEN).find(([name]) => has(x, name))?.[1] ?? '[?]';
    if (x.tag === 'img') return x.attrs.alt ? `{${x.attrs.alt}}` : '';
    return x.kids.map(read).join('');
  };
  return read(el).replace(/\s+/g, ' ').trim();
}
