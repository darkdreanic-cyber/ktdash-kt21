// The two Kill Team 2018 cards of models that nobody buys, the Blue Horror and the Pair of Brimstone Horrors (decision M166):
// their numbers against the page, that no roster is offered them, and that an import makes them each time.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { readOwnCards, withOwnCards } from '../scripts/import/kt18-cards.ts';
import { withRightTexts } from '../scripts/import/texts.ts';
import { invulnerableSave } from '../src/rulesets/kt18/combat.ts';
import { kt18 } from '../src/rulesets/kt18/index.ts';
import { ruleset } from '../src/rulesets/index.ts';
import { takeable } from '../src/rulesets/loadout.ts';
import { convertKtdash21, parseKt21Data } from '../src/data/ktdash21.ts';
import type { AnyOperative, DataPack, Edition, Kt18Operative, Kt18Team, PackIndexEntry, Roster } from '../src/core/types.ts';
import { load } from './fixtures/browser.ts';

const read = (p: string) => readFileSync(new URL(`../../data/${p}`, import.meta.url), 'utf8');
const pack = JSON.parse(read('kt18-battlescribe.json')) as DataPack;
const daemons = (p: DataPack = pack) => p.teams.find((t) => t.id === 'chaos-daemons') as Kt18Team;
const PINK = '6efa-5ec7-fe87-1c03', BLUE = '506b-bdff-15ca-69c2', PAIR = '3e10-5811-8c26-6b73', SPLIT = '10cd-b870-5c8e-0019';
const card = (id: string, p: DataPack = pack) => daemons(p).operatives.find((o) => o.id === id) as Kt18Operative;

test('KT18 Horrors: the two cards have the numbers of the page', () => {
  const line = (o: Kt18Operative) => ['M', 'WS', 'BS', 'S', 'T', 'W', 'A', 'Ld', 'Sv'].map((k) => kt18.formatStat(o, k)).join(' ');
  assert.deepEqual([card(BLUE).name, line(card(BLUE)), card(BLUE).stats.inv], ['Blue Horror', '6" 4+ - 2 3 1 1 7 6+', 5]);
  assert.deepEqual([card(PAIR).name, line(card(PAIR)), card(PAIR).stats.inv], ['Pair of Brimstone Horrors', '6" 4+ - 1 3 1 2 7 6+', 6]);
  const split = card(PINK).abilities.find((a) => a.id === SPLIT);
  for (const o of [card(BLUE), card(PAIR)]) {
    assert.deepEqual([o.keywords, o.weapons, o.equipmentIds, o.specialisms], [['CHAOS', 'TZEENTCH', 'INFANTRY', 'DAEMON', 'HORROR'], [], [], undefined], o.name);
    assert.deepEqual(o.abilities.map((a) => a.name), ['Ephemeral Daemons', 'Split']);
    assert.deepEqual(o.abilities[1], split, `${o.name}: Split says what it says on the Pink Horror`);
    assert.equal(invulnerableSave(o.abilities.map((a) => a.text))?.save, o.stats.inv, `${o.name}: its save and its text`);
  }
  assert.match(card(BLUE).notes ?? '', /Pink Horror is taken out of action/);
  assert.match(card(PAIR).notes ?? '', /Blue Horror is taken out of action/);
  const names = daemons().operatives.map((o) => o.name);
  assert.deepEqual(names.slice(8, 15), ['Pink Horror', 'Pink Horror Hornblower', 'Pink Horror Icon Bearer', 'Iridescent Horror', 'Blue Horror', 'Pair of Brimstone Horrors', 'Plaguebearer']);
});

test('KT18 Horrors: no roster is offered them, and every other operative of every kill team is offered as before', () => {
  const packs: Record<Edition, DataPack> = { kt18: pack, kt21: convertKtdash21(parseKt21Data(read('kt21.js'))), kt24: JSON.parse(read('kt24-ktdash.json')) as DataPack };
  for (const [edition, p] of Object.entries(packs) as [Edition, DataPack][]) {
    const left = p.teams.flatMap((t) => (t.operatives as AnyOperative[]).filter((o) => !takeable(edition, t).includes(o)).map((o) => o.id));
    assert.deepEqual(left, edition === 'kt18' ? [BLUE, PAIR] : [], edition);
  }
  for (const limit of [100, 125, 200]) {
    const ops = kt18.fillTeam({ operatives: [], settings: { pointsLimit: limit } }, daemons());
    assert.ok(ops.length > 3 && !ops.some((o) => [BLUE, PAIR].includes(o.typeId)), `${limit}`);
  }
  // A roster file made by hand can still name one: it opens, and says so
  const one = kt18.newRosterOperative(card(BLUE), daemons());
  const roster = { edition: 'kt18', operatives: [one], equipmentIds: [], settings: { pointsLimit: 100 } } as unknown as Roster;
  assert.ok(ruleset('kt18').validate(roster, daemons()).some((i) => i.message === 'Blue Horror: 1 taken, max 0.'));
  // AddOperative keeps state and cannot be drawn by itself here: its line is read instead
  assert.match(readFileSync(new URL('../src/ui/screens/Rosters.tsx', import.meta.url), 'utf8'), /^  const list = takeable\(roster\.edition, team\)\.filter\(/m);
});

test('KT18 Horrors: the kill team page says they are not bought, and no price', async () => {
  const { draw } = await import('./fixtures/draw.ts');
  const { CardHead } = await load<{ CardHead: unknown }>('ui/components/Datacard.tsx');
  const { CompendiumHeading } = await load<{ CompendiumHeading(p: { edition: Edition; op: AnyOperative }): object }>('ui/screens/Factions.tsx');
  const head = (o: AnyOperative) => draw(CardHead, CompendiumHeading({ edition: 'kt18', op: o }));
  for (const id of [BLUE, PAIR]) {
    assert.match(head(card(id)), />Not bought with points /);
    assert.doesNotMatch(head(card(id)), /\d+ pts|max/);
  }
  assert.match(head(card(PINK)), />12 pts /);
  const free = pack.teams.flatMap((t) => t.operatives as AnyOperative[]).filter((o) => o.cost === 0 && o.max !== 0);
  assert.deepEqual(free.map((o) => o.name), ['Ambull', 'Borewyrm Infestation', 'The Archivist']);
  for (const o of free) assert.match(head(o), />0 pts/, o.name);
});

test('KT18 Horrors: every import makes the two cards anew, touches no other, and stops when what they lean on is gone', () => {
  const bare = structuredClone(pack);
  daemons(bare).operatives = daemons(bare).operatives.filter((o) => ![BLUE, PAIR].includes(o.id));
  const made = withOwnCards(bare);
  const without = structuredClone(pack);
  for (const id of [BLUE, PAIR]) delete card(id, without).portrait;
  assert.deepEqual(made, without, 'the published pack, but for the two pictures');
  assert.deepEqual(withOwnCards(made), made);
  // A correction of Split on the Pink Horror reaches both
  const said = structuredClone(pack);
  const split = card(PINK, said).abilities.find((a) => a.id === SPLIT)!;
  split.text = 'Other words.';
  assert.deepEqual([BLUE, PAIR].map((id) => card(id, withOwnCards(withRightTextsOf(said))).abilities[1].text), ['Other words.', 'Other words.']);
  const cards = readOwnCards();
  assert.throws(() => withOwnCards({ ...bare, teams: [] }), /Blue Horror has no kill team/);
  assert.throws(() => withOwnCards(bare, [{ ...cards[0], like: 'x' }]), /Blue Horror has no model to be like/);
  assert.throws(() => withOwnCards(bare, [{ ...cards[0], after: 'x' }]), /Blue Horror has no place/);
  assert.throws(() => withOwnCards(bare, [{ ...cards[0], own: { x: '' } }]), /Pink Horror has no rule x/);
  const other = { ...pack, id: 'mine' };
  assert.equal(withOwnCards(other), other);
  const ids = pack.teams.flatMap((t) => t.operatives.map((o) => o.id));
  for (const c of cards) assert.equal(ids.filter((id) => id === c.id).length, 1, `${c.id} is nobody else's`);
});

/** The texts are put right before the cards are made; with no list of its own words this changes nothing here. */
const withRightTextsOf = (p: DataPack) => withRightTexts(p, []);

test('KT18 Horrors: run.ts --cards puts them, with their pictures and a new date, into a pack that lacks them, and finds nothing the second time', () => {
  const out = mkdtempSync(join(tmpdir(), 'kt18-cards-'));
  const run = () => execFileSync(process.execPath, ['scripts/import/run.ts', '--cards', '--out', out], { cwd: join(import.meta.dirname, '..'), encoding: 'utf8' });
  const file = () => JSON.parse(readFileSync(join(out, 'kt18-battlescribe.json'), 'utf8')) as DataPack;
  try {
    const bare = structuredClone(pack);
    daemons(bare).operatives = daemons(bare).operatives.filter((o) => ![BLUE, PAIR].includes(o.id));
    writeFileSync(join(out, 'kt18-battlescribe.json'), JSON.stringify(bare));
    assert.match(run(), /25 kill teams, 438 operatives/);
    const made = file();
    assert.ok(made.source.importedAt > pack.source.importedAt);
    assert.deepEqual({ ...made, source: pack.source }, pack);
    assert.match(run(), /cards: nothing to put right/);
    assert.deepEqual(file(), made);
  } finally { rmSync(out, { recursive: true, force: true }); }
});

test('KT18 Horrors: a device that has the older pack fetches this one', () => {
  const entry = (JSON.parse(read('index.json')) as PackIndexEntry[]).find((e) => e.id === 'kt18-battlescribe');
  assert.deepEqual([entry?.importedAt, entry?.operatives], [pack.source.importedAt, pack.teams.reduce((n, t) => n + t.operatives.length, 0)]);
  assert.ok(pack.source.importedAt > '2026-12-27T01:27:21.291Z', 'syncBundledPacks only takes a pack that is newer than the stored one');
});
