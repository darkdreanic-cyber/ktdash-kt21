// Datacards of Kill Team 2018 that the import does not make: models of a datasheet that nobody buys, because they come into play by a
// rule of another model. The catalogue hangs their stat lines on that model (battlescribe18.ts reads the first one only). Applied on
// every import, after the texts are put right: a card takes its keywords and rules from the model it is `like`, so a correction of
// those reaches it too, and no list of texts names it. `own` says what one of these rules says on this card alone.
// `notes` is the line under the name that says where the model comes from.
// `max` 0 (core/types.ts): no roster can take the model. `cost` is 0 because every KT18 card has one; no page shows it.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { DataPack, Kt18Operative, Kt18Stats, Kt18Team } from '../../src/core/types.ts';

export interface OwnCard { team: string; like: string; after: string; id: string; name: string; notes: string; stats: Kt18Stats; own: Record<string, string>; seen: string }

export function readOwnCards(): OwnCard[] {
  return JSON.parse(readFileSync(join(import.meta.dirname, 'kt18-cards.json'), 'utf8')) as OwnCard[];
}

/** The pack with these cards, each made anew. A model or a rule they lean on that is not there stops the import. */
export function withOwnCards(pack: DataPack, cards: OwnCard[] = readOwnCards()): DataPack {
  if (pack.id !== 'kt18-battlescribe') return pack;
  const next = structuredClone(pack);
  for (const c of cards) {
    const team = next.teams.find((t) => t.id === c.team) as Kt18Team | undefined;
    const ops = team?.operatives.filter((o) => o.id !== c.id) ?? [];
    const like = ops.find((o) => o.id === c.like);
    const at = ops.findIndex((o) => o.id === c.after);
    if (!team || !like || at < 0) throw new Error(`kt18-cards.json: ${c.name} has no ${!team ? 'kill team' : !like ? 'model to be like' : 'place'} in ${pack.id}`);
    for (const id of Object.keys(c.own)) if (!like.abilities.some((a) => a.id === id)) throw new Error(`kt18-cards.json: ${like.name} has no rule ${id} for ${c.name}`);
    const card: Kt18Operative = {
      id: c.id, name: c.name, stats: { ...c.stats }, keywords: [...like.keywords], weapons: [],
      abilities: like.abilities.map((a) => ({ ...a, text: c.own[a.id] ?? a.text })), notes: c.notes, cost: 0, max: 0, equipmentIds: [],
    };
    team.operatives = ops.toSpliced(at + 1, 0, card);
  }
  return next;
}
