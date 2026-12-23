import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import vm from 'node:vm';
import { load } from './fixtures/browser.ts';
import { ruleset } from '../src/rulesets/index.ts';
import { KT18_STARTERS } from '../src/rulesets/kt18/starters.ts';
import { KT24_STARTERS } from '../src/rulesets/kt24/starters.ts';
import type { AnyKillTeam, AnyOperative, DataPack, Edition } from '../src/core/types.ts';

interface Override { id: string; packId: string; teamId: string; operative: AnyOperative; updatedAt: string }
const { applyOverrides, saveOverride } = await load<{
  applyOverrides: (team: AnyKillTeam, packId: string, overrides: Override[]) => AnyKillTeam;
  saveOverride: (packId: string, teamId: string, op: AnyOperative) => Promise<void>;
}>('data/packs.ts');
const { db } = await load<{ db: { overrides: { put: (o: Override) => Promise<void> } } }>('core/db.ts');

const url = (p: string) => new URL(p, import.meta.url);

function teamsOf(edition: Edition): AnyKillTeam[] {
  return readdirSync(url('../../data/')).filter((f) => f.endsWith('.json')).flatMap((f) => {
    const pack = JSON.parse(readFileSync(url(`../../data/${f}`), 'utf8')) as Partial<DataPack>;
    return pack.edition === edition && Array.isArray(pack.teams) ? pack.teams : [];
  });
}

for (const edition of ['kt18', 'kt24'] as Edition[]) {
  const rs = ruleset(edition);
  const limits = edition === 'kt18' ? [100, 125, 200] : [undefined];
  test(`${edition}: ready-made teams are legal, and complete a team that was started`, () => {
    let filled = 0;
    for (const team of teamsOf(edition)) {
      for (const pointsLimit of limits) {
        const settings = { ...rs.defaultRosterSettings(), ...(pointsLimit ? { pointsLimit } : {}) };
        const roster = { id: 'r', edition, schemaVersion: 1, name: '', packId: 'p', teamId: team.id, equipmentIds: [], createdAt: '', updatedAt: '', settings };
        const operatives = rs.fillTeam({ settings, operatives: [] }, team);
        // A text that no longer fits its pack offers nothing instead of throwing, so say so here
        assert.equal(operatives.length > 0, team.name in (edition === 'kt18' ? KT18_STARTERS : KT24_STARTERS), `${team.name}: ready-made team`);
        if (!operatives.length) continue;
        filled++;
        const issues = rs.validate({ ...roster, operatives }, team).filter((i) => i.level !== 'info');
        assert.deepEqual(issues, [], `${team.name} ${pointsLimit ?? ''}`);
        assert.deepEqual(rs.fillTeam({ settings, operatives }, team), [], `${team.name}: a full team needs nothing`);
        const rest = rs.fillTeam({ settings, operatives: operatives.slice(0, 2) }, team);
        const both = rs.validate({ ...roster, operatives: [...operatives.slice(0, 2), ...rest] }, team).filter((i) => i.level === 'error');
        assert.deepEqual(both, [], `${team.name}: filling the rest`);
      }
    }
    assert.ok(filled >= (edition === 'kt18' ? 72 : Object.keys(KT24_STARTERS).length), `${filled} filled`);
  });
}

for (const edition of ['kt18', 'kt24'] as Edition[]) {
  const rs = ruleset(edition);
  const settings = rs.defaultRosterSettings();
  const starters = edition === 'kt18' ? KT18_STARTERS : KT24_STARTERS;
  const taken = (t: AnyKillTeam) => rs.fillTeam({ settings, operatives: [] }, t).map(({ uid: _, ...o }) => o);
  const edits = (team: AnyKillTeam, change: (op: AnyOperative) => AnyOperative) =>
    (team.operatives as AnyOperative[]).map((op) => ({ id: op.id, packId: 'p', teamId: team.id, operative: change(structuredClone(op)), updatedAt: '' }));
  const renamed = (op: AnyOperative) => ({ ...op, name: 'Corrected', weapons: op.weapons.map((w) => ({ ...w, name: `${w.id} corrected` })) }) as AnyOperative;

  test(`${edition}: a ready-made team is the same after its operatives and weapons were renamed`, () => {
    for (const team of teamsOf(edition).filter((t) => t.name in starters)) {
      const edited = applyOverrides(team, 'p', edits(team, renamed));
      assert.equal(edited.operatives[0].name, 'Corrected');
      assert.deepEqual(taken(edited), taken(team), team.name);
      // Also when the edit was saved with an older name of the pack in it
      assert.deepEqual(taken(applyOverrides(team, 'p', edits(team, (op) => Object.assign(renamed(op), { baseName: 'Old' })))), taken(team), team.name);
    }
  });

  test(`${edition}: no ready-made team, and no error, when the cards don't fit its text`, () => {
    const team = teamsOf(edition).find((t) => t.name in starters)!;
    assert.deepEqual(taken({ ...team, operatives: [] } as AnyKillTeam), []);
    assert.deepEqual(taken({ ...team, operatives: (team.operatives as AnyOperative[]).map(renamed) } as AnyKillTeam), []);
    // An edit that is damaged, here without weapons, is not applied: the ready-made team is that of the pack's own cards
    assert.deepEqual(taken(applyOverrides(team, 'p', edits(team, (op) => ({ id: op.id }) as AnyOperative))), taken(team));
  });
}

test("a saved datacard edit doesn't keep the pack's names", async () => {
  const team = teamsOf('kt24')[0];
  const op = (team.operatives as AnyOperative[])[0];
  const override = { id: '', packId: 'p', teamId: team.id, operative: { ...op, name: 'Corrected' }, updatedAt: '' };
  const shown = (applyOverrides(team, 'p', [override]).operatives as (AnyOperative & { baseName?: string })[])[0];
  assert.equal(shown.baseName, op.name);
  let put: Override | undefined;
  db.overrides.put = async (o) => { put = o; };
  await saveOverride('p', team.id, shown);
  assert.equal(put!.operative.name, 'Corrected');
  assert.doesNotMatch(JSON.stringify(put), /baseName/);
});

interface Op { opid: string; fireteamid: string; opname: string; keywords: string }
interface Fill {
  starter(f: string, k: string): { parts: { size: number; ops: { op: Op; weapons: { weptype: string }[] }[] }[] } | null;
  rest(r: object): { op: Op }[]; countText(r: object): string; STARTERS: Record<string, string>;
}
const page: { window?: object; KT21DATA?: { killteams: { factionid: string; killteamid: string; killteamname: string; fireteams: { operatives: { weapons: { weptype: string }[] }[] }[] }[] }; KTFill?: Fill } = {};
page.window = page;
vm.createContext(page);
for (const f of ['../../data/kt21.js', '../../js/fill-team.js']) vm.runInContext(readFileSync(url(f), 'utf8'), page);
const fill = page.KTFill!;
const rosterOf = (factionid: string, killteamid: string, ops: Op[]) => ({ factionid, killteamid, operatives: ops.map((o) => ({ ...o, optype: o.opname })) });

test('kt21: every kill team has a ready-made team that reads, with one leader and a weapon of each kind', () => {
  for (const k of page.KT21DATA!.killteams) {
    const s = fill.starter(k.factionid, k.killteamid);
    assert.ok(s, k.killteamname);
    const all = s.parts.flatMap((p) => p.ops);
    assert.ok(all.filter((o) => /\bLEADER\b/.test(o.op.keywords))
      .length <= (k.killteamname === 'Warpdivers' ? 2 : 1), `${k.killteamname}: leaders`);
    for (const o of all) {
      const base = k.fireteams.flatMap((f) => f.operatives).find((x) => x === (o.op as unknown))!;
      assert.equal(new Set(o.weapons.map((w) => w.weptype)).size > 0, base.weapons.length > 0, `${k.killteamname}: ${o.op.opname}`);
    }
    assert.equal(fill.rest(rosterOf(k.factionid, k.killteamid, [])).length, all.length, k.killteamname);
    assert.equal(fill.rest(rosterOf(k.factionid, k.killteamid, all.map((o) => o.op))).length, 0, k.killteamname);
    const two = all.slice(0, 2).map((o) => o.op);
    assert.equal(fill.rest(rosterOf(k.factionid, k.killteamid, two)).length, all.length - 2, k.killteamname);
  }
  assert.equal(Object.keys(fill.STARTERS).length, page.KT21DATA!.killteams.length);
});

test('kt21: "X of X"', () => {
  const ops = (f: string, k: string) => fill.starter(f, k)!.parts.flatMap((p) => p.ops.map((o) => o.op));
  assert.equal(fill.countText(rosterOf('IMP', 'KAS', ops('IMP', 'KAS').slice(1))), '9 of 10 operatives');
  assert.equal(fill.countText(rosterOf('CHAOS', 'WC', ops('CHAOS', 'WC'))), '7 operatives, 12 of 12 selections');
  const ig = page.KT21DATA!.killteams.find((k) => k.killteamname === 'Imperial Guard')!;
  assert.match(fill.countText(rosterOf(ig.factionid, ig.killteamid, ops(ig.factionid, ig.killteamid))), /^Guardsm[ae]n 7 of 7, Tempestus Scions 5 of 5$/);
});
