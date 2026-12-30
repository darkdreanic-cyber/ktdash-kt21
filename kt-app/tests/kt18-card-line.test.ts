// The Specialisms line of a Kill Team 2018 datacard names Leader where the Specialism box of a roster offers it (WP-136).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { all, draw, has, parse, words } from './fixtures/draw.ts';
import { load } from './fixtures/browser.ts';
import { isCommander, kt18Offered } from '../src/rulesets/kt18/index.ts';
import type { DataPack, Kt18Operative, Kt18Team } from '../src/core/types.ts';

const { OpCard } = await load<{ OpCard: unknown }>('ui/components/Datacard.tsx');
const pack = JSON.parse(readFileSync(new URL('../../data/kt18-battlescribe.json', import.meta.url), 'utf8')) as DataPack;
const teams = pack.teams as Kt18Team[];
/** The line as a visitor reads it, without its heading; undefined: no line. */
const line = (team: Kt18Team, op: Kt18Operative, more: object = {}): string | undefined => {
  const found = all(parse(draw(OpCard, { edition: 'kt18', op, team, pack, ...more })), (e) => has(e, 'kt-plainly')).map(words).filter((w) => w.startsWith('Specialisms'));
  assert.ok(found.length < 2, op.name);
  return found[0]?.slice('Specialisms '.length);
};
const card = (team: string, name: string): [Kt18Team, Kt18Operative] => {
  const t = teams.find((x) => x.id === team)!;
  return [t, t.operatives.find((o) => o.name === name)!];
};

test('KT18 cards: the Specialisms line names what the model can be, Leader first', () => {
  const said = (team: string, name: string) => line(...card(team, name));
  assert.equal(said('orks', 'Gretchin'), 'Leader, Scout');
  assert.equal(said('astra-militarum', 'Sergeant'), 'Leader, Medic, Demolitions, Scout, Veteran, Sniper');
  assert.equal(said('orks', 'Ork Boy'), 'Combat, Demolitions, Veteran', 'may not be the Leader');
  assert.equal(said('orks', 'Ammo Runt'), undefined, 'neither Leader nor specialist');
  assert.equal(said('orks', 'Gitzog Wurldkilla'), undefined, 'a named Commander');
  assert.equal(said('astra-militarum', 'Janus Draik'), 'Logistics', 'a Commander');
  const [team, boy] = card('orks', 'Ork Boy');
  assert.equal(line(team, { ...boy, isLeader: undefined, specialisms: ['Leader'] }), 'Leader', 'the Leader and nothing else');
  assert.equal(line(team, { ...boy, isLeader: undefined, specialisms: undefined }), undefined, 'no list in the source: no line, not all ten');
  assert.equal(line(...card('orks', 'Gretchin'), { selectedOptions: [], selectedWeapons: [] }), undefined, 'a card of a roster has no such line');
});

test('KT18 cards: every line of the published pack is what the Specialism box offers, in its order', () => {
  let lines = 0, leaders = 0;
  for (const team of teams) {
    for (const op of team.operatives) {
      const offered = kt18Offered(op).slice(1).map((o) => o.label); // without None
      assert.equal(line(team, op), op.specialisms && offered.length ? offered.join(', ') : undefined, `${team.name}: ${op.name}`);
      if (!op.specialisms?.length) continue;
      lines++;
      if (offered[0] === 'Leader') leaders++;
      if (isCommander(op)) assert.ok(!offered.includes('Leader'), op.name);
    }
  }
  assert.deepEqual([lines, leaders], [405, 120]);
});
