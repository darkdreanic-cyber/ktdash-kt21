// Reads the ready-made teams: "Gunner = Meltagun, Bayonet; 2 Trooper", with "@Leader" for a specialism.
import type { AnyOperative } from '../core/types.ts';

export interface Starter<T> {
  type: T;
  /** Its weapons, if the text names them. */
  weaponIds?: string[];
  specialism?: string;
}

const plain = (s: string): string => s.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[’']/g, "'").trim();

/** What an edited datacard and its weapons carry beside their own name (see `applyOverrides`): the pack's name, which the ready-made texts use. */
export interface PackNamed {
  name: string;
  baseName?: string;
}

/** The card as the pack names it, whatever you renamed it or its weapons to. */
export function withPackNames<T extends AnyOperative>(op: T): T {
  const named = <X extends PackNamed>(x: X): X => ({ ...x, name: x.baseName ?? x.name });
  return { ...named(op), weapons: (op.weapons as PackNamed[]).map(named) } as T;
}

/** The one with that name, or the only one whose name ends with it. */
export function byName<T extends { name: string }>(all: T[], name: string): T | undefined {
  const n = plain(name);
  const exact = all.find((x) => plain(x.name) === n);
  if (exact) return exact;
  const ends = all.filter((x) => plain(x.name).endsWith(` ${n}`));
  return ends.length === 1 ? ends[0] : undefined;
}

/** The text as operatives; throws where it names something the team doesn't have. */
export function readStarter<T extends AnyOperative>(text: string, operatives: T[]): Starter<T>[] {
  return text.split(';').flatMap((part) => {
    const [, count, name, weapons, specialism] = /^\s*(?:(\d+) )?(.+?)(?: = (.+?))?(?: @(\w+))?\s*$/.exec(part) ?? [];
    const type = byName(operatives, name ?? '');
    if (!type) throw new Error(`No operative "${name ?? part}"`);
    const weaponIds = weapons?.split(', ').flatMap((w) => {
      const found = (type.weapons as { id: string; name: string }[]).filter((x) => plain(x.name) === plain(w));
      if (!found.length) throw new Error(`No weapon "${w}" on ${type.name}: ${type.weapons.map((x) => x.name).join(', ')}`);
      return found.map((x) => x.id);
    });
    return Array.from({ length: Number(count ?? 1) }, () => ({ type, ...(weaponIds && { weaponIds }), ...(specialism && { specialism }) }));
  });
}

/** The starter without the operatives already taken. */
export function missingFrom<T extends { id: string }>(starter: Starter<T>[], have: (T | undefined)[]): Starter<T>[] {
  const left = have.map((t) => t?.id);
  return starter.filter(({ type }) => {
    const at = left.indexOf(type.id);
    if (at >= 0) left.splice(at, 1);
    return at < 0;
  });
}
