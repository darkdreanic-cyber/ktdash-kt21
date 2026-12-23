// The four range shapes, as KTDash draws them (../js/rules.js); ../css/rules.css and ../css/offline.css style them.
const SHAPES = new Map([
  ['triangle', { look: 'tri', svg: <polygon points="12 3 22 20 2 20" /> }],
  ['circle', { look: 'circle', svg: <circle cx="12" cy="12" r="9" /> }],
  ['square', { look: 'square', svg: <rect x="3.5" y="3.5" width="17" height="17" /> }],
  ['pentagon', { look: 'pent', svg: <polygon points="12 2.5 21.5 9.4 17.9 20.5 6.1 20.5 2.5 9.4" /> }],
]);

/** A shape that stands for `text` (e.g. a distance), which is shown instead where there is no shape of that name. */
export function Shape({ name, text }: { name: string; text: string }) {
  const shape = SHAPES.get(name);
  if (!shape) return text;
  return (
    <span className={`rsym rsym-${shape.look}`} role="img" title={text} aria-label={text}>
      <svg className="ktsym" viewBox="0 0 24 24">{shape.svg}</svg>
    </span>
  );
}
