// On the published site the Kill Team 2021 kill teams are borrowed: read from KTDash's own data file and kept in memory.
// Nothing of them may reach the browser's database or localStorage, and KT18 and KT24, which share the hooks, must
// go on reading theirs from the database. The hooks and screens cannot run here (node loads no .tsx), so the last
// four tests read their source: change a line there, and its pin here goes with it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { indexPictures, teamPictures } from '../src/core/pictures.ts';
import type { AnyKillTeam, AnyOperative, DataPack, Edition } from '../src/core/types.ts';
import { convertKtdash21, parseKt21Data } from '../src/data/ktdash21.ts';
import { load } from './fixtures/browser.ts';
import { draw } from './fixtures/draw.ts';

const at = (p: string) => new URL(`../../${p}`, import.meta.url);
const read = (p: string) => readFileSync(at(p), 'utf8');

// A browser that notes what is asked of it
const fetched: string[] = [];
const written: string[] = [];
const asked: string[] = [];
let online = true;
Object.assign(globalThis, {
  fetch: async (url: string) => {
    fetched.push(url);
    return online ? new Response(read('data/kt21.js')) : new Response('', { status: 503 });
  },
  localStorage: {
    getItem: () => null,
    setItem: (key: string) => { written.push(key); },
    removeItem: (key: string) => { written.push(key); },
    clear: () => { written.push('everything'); },
  },
});

interface Ref { packId: string; team: AnyKillTeam }
const packs = await load<{
  isBorrowed(edition: Edition, hosted?: boolean): boolean;
  loadKtdash21(): Promise<DataPack>;
  teamsOf(pack: DataPack): { packs: DataPack[]; teams: Ref[] };
  teamIn(pack: DataPack, teamId: string | undefined): { pack: DataPack; team?: AnyKillTeam };
  loadTeams(edition: Edition): Promise<unknown>;
  loadTeam(packId?: string, teamId?: string): Promise<unknown>;
}>('data/packs.ts');
const { db } = await load<{ db: Record<string, object> }>('core/db.ts');
for (const name of ['packs', 'maps', 'rosters', 'matches', 'overrides', 'schemes']) {
  db[name] = new Proxy(db[name], {
    get(table, key) {
      const value: unknown = Reflect.get(table, key, table);
      if (typeof value !== 'function') return value;
      asked.push(`${name}.${String(key)}`);
      return (value as (...args: unknown[]) => unknown).bind(table);
    },
  });
}

function quiet(): void {
  for (const list of [fetched, written, asked]) list.length = 0;
}

const linesWith = (text: string, what: string) => text.split('\n').filter((line) => line.includes(what));
/** A source file without its import lines. */
const body = (p: string) => read(p).replace(/^import [^;]*;$/gm, '');
const HOOKS = 'kt-app/src/ui/hooks.ts';
const FACTIONS = 'kt-app/src/ui/screens/Factions.tsx';

// Must stay first: once the file has been read, the answer is kept for the whole run
test('kt21 teams: a file that cannot be read fails, and the next try reads it again', async () => {
  quiet();
  online = false;
  await assert.rejects(packs.loadKtdash21());
  online = true;
  assert.equal((await packs.loadKtdash21()).teams.length, 52);
  assert.deepEqual(fetched, ['../data/kt21.js', '../data/kt21.js']);
});

test('kt21 teams: borrowed means Kill Team 2021 on the published site, and nothing else', () => {
  const editions: Edition[] = ['kt18', 'kt21', 'kt24'];
  assert.deepEqual(editions.map((e) => packs.isBorrowed(e, true)), [false, true, false]);
  assert.deepEqual(editions.map((e) => packs.isBorrowed(e, false)), [false, false, false]);
  assert.deepEqual(editions.map((e) => packs.isBorrowed(e)), [false, true, false]);
});

test('kt21 teams: 9 factions, 52 kill teams and 540 kinds of operative, from one copy in memory', async () => {
  quiet();
  const pack = await packs.loadKtdash21();
  const all = packs.teamsOf(pack);
  assert.equal(all.packs.length, 1);
  assert.equal(all.packs[0], pack);
  assert.equal(all.teams.length, 52);
  assert.ok(all.teams.every((t) => t.packId === 'kt21-ktdash'));
  assert.equal(all.teams.reduce((n, t) => n + t.team.operatives.length, 0), 540);
  assert.deepEqual(all.teams.map((t) => t.team.id), pack.teams.map((t) => t.id));
  const factions = new Set(pack.factions.map((f) => f.id));
  assert.equal(pack.factions.length, 9);
  assert.ok(all.teams.every((t) => factions.has(t.team.factionId)));
  assert.equal(await packs.loadKtdash21(), pack);
  assert.deepEqual(fetched, []);
});

test('kt21 teams: each of the 52 is found by the id in its address, and a wrong id finds none', async () => {
  const pack = await packs.loadKtdash21();
  for (const team of pack.teams) assert.deepEqual(packs.teamIn(pack, team.id), { pack, team });
  assert.equal(new Set(pack.teams.map((t) => t.id)).size, 52);
  const kasrkin = packs.teamIn(pack, 'IMP-KAS').team;
  assert.equal(kasrkin?.name, 'Kasrkin');
  assert.equal(kasrkin?.operatives.length, 8);
  for (const id of ['NOPE', 'imp-kas', 'IMP-KAS/kt21-ktdash', '', undefined, 'HBR-AEF', 'HBR-SHV', 'HBR-WDR']) {
    assert.deepEqual(packs.teamIn(pack, id), { pack, team: undefined }, String(id));
  }
});

test('kt21 teams: reading and finding them asks nothing of the database and writes nothing to localStorage', async () => {
  quiet();
  const pack = await packs.loadKtdash21();
  packs.teamsOf(pack);
  for (const team of pack.teams) packs.teamIn(pack, team.id);
  assert.deepEqual(asked, []);
  assert.deepEqual(written, []);
  // The notes work, and KT18 and KT24 still go to the database (node has none, so they fail there)
  await assert.rejects(packs.loadTeams('kt24'));
  assert.deepEqual(asked, ['packs.where']);
  quiet();
  await assert.rejects(packs.loadTeam('kt18-battlescribe', 'x'));
  assert.deepEqual(asked, ['packs.get']);
  assert.deepEqual(written, []);
});

test('kt21 teams: the pictures to save ahead are the 51 of the Factions page and a kill team\'s own', async () => {
  const pack = await packs.loadKtdash21();
  const index = indexPictures(packs.teamsOf(pack).packs);
  assert.equal(index.length, 51);
  for (const p of index) assert.ok(existsSync(at(`img/portraits/${p}`)), String(p));
  const own = (id: string) => teamPictures(packs.teamIn(pack, id).team!).length;
  assert.equal(own('IMP-KAS'), 8);
  assert.equal(own('IMP-SM'), 26);
});

test('kt21 teams: no Kill Team 2021 pack is among the packs the published site stores', () => {
  const index = JSON.parse(read('data/index.json')) as { edition: Edition }[];
  assert.deepEqual(index.map((p) => p.edition).sort(), ['kt18', 'kt24']);
});

test('kt21 teams: only the hooks read the file, and only for a borrowed edition', () => {
  const src = readdirSync(at('kt-app/src/'), { recursive: true, encoding: 'utf8' })
    .map((f) => f.replaceAll('\\', '/')).filter((f) => /\.tsx?$/.test(f));
  assert.deepEqual(src.filter((f) => read(`kt-app/src/${f}`).includes('loadKtdash21')).sort(), ['data/packs.ts', 'ui/hooks.ts']);
  const hooks = read(HOOKS);
  assert.deepEqual(linesWith(hooks, 'loadKtdash21(').map((l) => l.trim()),
    ['loadKtdash21().then((p) => { if (!left) setPack(p); }, () => { if (!left) setPack(null); });']);
  assert.equal(linesWith(hooks, 'if (!wanted) return undefined;').length, 1);
  assert.equal(linesWith(hooks, 'useBorrowedPack(borrowed)').length, 2);
});

test('kt21 teams: a borrowed edition asks the database for no kill team, and its pictures are still saved ahead', () => {
  const hooks = body(HOOKS);
  for (const call of ['loadTeams(', 'loadTeam(', 'packOfTeam(']) {
    const lines = linesWith(hooks, call);
    assert.equal(lines.length, 1, call);
    assert.ok(lines[0].includes('borrowed ? undefined : '), call);
  }
  assert.equal(linesWith(hooks, 'useEffect(() => { if (data) keepPictures(indexPictures(data.packs)); }, [data]);').length, 1);
  assert.equal(linesWith(hooks, 'keepPictures(').length, 2);
  assert.equal(linesWith(hooks, 'useKeepTeam(data?.team);').length, 1);
  assert.equal(linesWith(hooks, 'const data = borrowed ? lent : stored;').length, 2);
});

test('kt21 teams: a borrowed edition has no Edit pencil and never opens the editor that stores a datacard', async () => {
  const screens = read(FACTIONS);
  assert.equal(linesWith(screens, 'const edits = !isBorrowed(edition);').length, 1);
  const editor = linesWith(screens, '<OperativeEditor');
  assert.equal(editor.length, 1);
  assert.ok(editor[0].trim().startsWith('{edits && editing && <OperativeEditor '));
  const opens = linesWith(screens, 'setEditing(op)');
  assert.equal(opens.length, 1);
  assert.ok(opens[0].includes('head={CompendiumHeading({ edition, op, onEdit: edits ? () => setEditing(op) : undefined })}'));
  // The pencil goes three steps, each in one place: the screen hands it over, the heading passes it on, the head draws it
  assert.deepEqual(linesWith(screens, 'Edit datacard').map((l) => l.trim()), ["edit: onEdit && { label: `Edit datacard ${op.name}`, title: 'Edit datacard', onEdit },"]);
  const cards = read('kt-app/src/ui/components/Datacard.tsx');
  assert.equal(linesWith(cards, 'name="edit"').length, 1);
  assert.equal(linesWith(cards, 'kt-ch-edit').length, 1);
  assert.ok(linesWith(cards, 'kt-ch-edit')[0].trim().startsWith("{edit && <>{' '}<button type=\"button\""));
  // And drawn: a 2021 card without onEdit has no pencil, with it one
  const { OpCard } = await load<{ OpCard: unknown }>('ui/components/Datacard.tsx');
  const { CompendiumHeading } = await load<{ CompendiumHeading(p: { edition: Edition; op: AnyOperative; onEdit?: () => void }): object }>('ui/screens/Factions.tsx');
  const team = convertKtdash21(parseKt21Data(read('data/kt21.js'))).teams[0];
  const op = team.operatives[0] as AnyOperative;
  const card = (onEdit?: () => void) => draw(OpCard, { edition: 'kt21', op, team, head: CompendiumHeading({ edition: 'kt21', op, onEdit }) });
  assert.ok(card().includes('kt-ch-name'));
  assert.doesNotMatch(card(), /fa-edit|Edit datacard/);
  assert.equal(card(() => {}).match(/fa-edit/g)?.length, 1);
  for (const file of [FACTIONS, HOOKS, 'kt-app/src/ui/components/Datacard.tsx']) {
    assert.doesNotMatch(body(file), /saveOverride|db\.|localStorage/, file);
  }
});

test('kt21 teams: a file that could not be read is never called "not found"', () => {
  const screens = read(FACTIONS);
  assert.equal(linesWith(screens, '{teams.length && !unread ? <>{what} not found. ').length, 1);
  assert.deepEqual(linesWith(screens, '<NotFound ').map((l) => l.trim()), [
    'if (!group) return <NotFound edition={edition} what="Faction" unread={isBorrowed(edition) && !packs.length} />;',
    'if (!team || !pack) return <NotFound edition={edition} what="Kill team" unread={isBorrowed(edition) && !pack} />;',
  ]);
});
