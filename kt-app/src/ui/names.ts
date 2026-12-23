// Random names for operatives, from the generator of KTDash's Names page. It is only read once somebody wants a name.
import type { AnyKillTeam, RosterOperative } from '../core/types.ts';
import { nameType } from '../data/nameTypes.ts';
import { ROOT } from '../site.ts';

interface Generator { getName: (query: { nametype: string }) => string }
const generator = () => (window as { KTNames?: Generator }).KTNames;
let loading: Promise<void> | undefined;

/** Resolves also when it can't be read: operatives then keep the name of their type. */
export function loadNames(): Promise<void> {
  loading ??= new Promise<void>((resolve) => {
    const s = document.createElement('script');
    s.src = `${ROOT}js/names.js`;
    s.onload = () => resolve();
    s.onerror = () => { loading = undefined; resolve(); };
    document.head.append(s);
  });
  return loading;
}

/** A name nobody in `taken` has, if there is one for this kill team. Call loadNames first. */
export function randomName(team: AnyKillTeam, taken: readonly (string | undefined)[] = []): string | undefined {
  for (let i = 0; i < 10; i++) {
    const nametype = nameType(team);
    const name = nametype && generator()?.getName({ nametype }).replace(/\s+/g, ' ').trim();
    if (!name) return undefined;
    if (!taken.includes(name)) return name;
  }
  return undefined;
}

export function withNames(added: RosterOperative[], team: AnyKillTeam, others: readonly RosterOperative[]): RosterOperative[] {
  const taken = others.map((o) => o.name);
  return added.map((o) => {
    const name = randomName(team, taken);
    taken.push(name);
    return name ? { ...o, name } : o;
  });
}
