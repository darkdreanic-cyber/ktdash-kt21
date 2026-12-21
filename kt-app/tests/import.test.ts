import { test } from 'node:test';
import assert from 'node:assert/strict';
import { deflateRawSync } from 'node:zlib';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { parseXml, kids } from '../scripts/import/xml.ts';
import { readZip } from '../scripts/import/zip.ts';
import { importKt18Catalogs } from '../scripts/import/battlescribe18.ts';
import { convertKtdash21, htmlToText, parseKt21Data } from '../src/data/ktdash21.ts';
import { convertKtdash24, markdownToText, weaponRules, type KtdashSeed } from '../scripts/import/ktdash24.ts';
import { decorate, readPictures } from '../scripts/import/portraits.ts';
import { cleanWeaponRules, convertOcrTeam, levenshtein } from '../scripts/import/kt24ocr.ts';
import { uniqueIds } from '../src/core/ids.ts';
import { migrateMatch, migratePack, migrateRoster, MigrationError } from '../src/core/migrations.ts';
import { SAMPLE_PACKS } from '../src/data/samples.ts';
import type { DataPack, Kt18Operative, Kt21Operative, MatchState, Roster } from '../src/core/types.ts';

function zipOf(name: string, content: string): Buffer {
  const data = deflateRawSync(Buffer.from(content));
  const nameBuf = Buffer.from(name);
  const local = Buffer.alloc(30);
  local.writeUInt32LE(0x04034b50, 0);
  local.writeUInt16LE(8, 8);
  local.writeUInt32LE(data.length, 18);
  local.writeUInt16LE(nameBuf.length, 26);
  const central = Buffer.alloc(46);
  central.writeUInt32LE(0x02014b50, 0);
  central.writeUInt16LE(8, 10);
  central.writeUInt32LE(data.length, 20);
  central.writeUInt16LE(nameBuf.length, 28);
  central.writeUInt32LE(0, 42);
  const cdOffset = local.length + nameBuf.length + data.length;
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(1, 10);
  eocd.writeUInt32LE(central.length + nameBuf.length, 12);
  eocd.writeUInt32LE(cdOffset, 16);
  return Buffer.concat([local, nameBuf, data, central, nameBuf, eocd]);
}

test('zip reader inflates entries', () => {
  const z = readZip(zipOf('team.cat', '<catalogue name="X"/>'));
  assert.equal(z[0].name, 'team.cat');
  assert.equal(z[0].data.toString(), '<catalogue name="X"/>');
});

test('xml parser handles namespaces, entities and nesting', () => {
  const root = parseXml('<?xml version="1.0"?><ns:catalogue xmlns:ns="x" name="Orks &amp; Co"><profiles><profile name="A"><characteristics><characteristic name="M">6&quot;</characteristic></characteristics></profile></profiles></ns:catalogue>');
  assert.equal(root.tag, 'catalogue');
  assert.equal(root.attrs.name, 'Orks & Co');
  const p = kids(root, 'profiles', 'profile')[0];
  assert.equal(kids(p, 'characteristics', 'characteristic')[0].text, '6"');
});

test('html to text', () => {
  assert.equal(htmlToText('Line one<br/>Line <strong>two</strong><ul><li>A</li><li>B &amp; C</li></ul>'), 'Line one\nLine two\n• A\n• B & C');
});

test('OCR drafts become reviewable KT24 teams', () => {
  const fixture = JSON.parse(readFileSync(new URL('./fixtures/ocr-sample.json', import.meta.url), 'utf8'));
  const team = convertOcrTeam(fixture);
  assert.equal(team.keyword, 'VANGUARD');
  assert.equal(team.factionId, 'imperium');
  assert.deepEqual(team.archetypes, ['Infiltration', 'Recon']);
  assert.equal(team.operatives.length, 2);
  const sarge = team.operatives[0];
  assert.equal(sarge.name, 'Vanguard Sergeant');
  assert.ok(sarge.isLeader);
  assert.deepEqual(sarge.stats, { APL: 3, move: 6, save: 4, wounds: 9 });
  assert.equal(sarge.weapons.length, 2);
  assert.equal(sarge.weapons[0].profiles.length, 2, 'profiles with the same base name are grouped');
  assert.ok(sarge.abilities.some((a) => a.name === 'Steady Aim'), 'back-of-card text is merged');
  assert.ok(team.operatives[1].notes?.includes('Save'), 'missing stats are flagged');
  assert.equal(team.ploys.length, 1);
  assert.equal(team.ploys[0].kind, 'firefight');
  assert.equal(team.equipment.length, 1);
  assert.equal(levenshtein('VANGUARO', 'VANGUARD'), 1);
});

test('migrations refuse records from the future or unknown editions', () => {
  const r = { id: 'r', edition: 'kt24', schemaVersion: 99, name: '', packId: '', teamId: '', operatives: [], equipmentIds: [], settings: {}, createdAt: '', updatedAt: '' } as Roster;
  assert.throws(() => migrateRoster(r), MigrationError);
  assert.throws(() => migrateRoster({ ...r, schemaVersion: 1, edition: 'kt99' as never }), MigrationError);
  assert.equal(migrateRoster({ ...r, schemaVersion: 1 }).schemaVersion, 1);
});

test('repeated ids are told apart and the first keeps its id', () => {
  assert.deepEqual(uniqueIds([{ id: 'a' }, { id: 'a' }, { id: 'a-2' }, { id: 'b' }]).map((x) => x.id), ['a', 'a-2', 'a-2-2', 'b']);
});

test('OCR weapon rules: sure misreads are fixed, unclear ones are kept', () => {
  assert.deepEqual(
    cleanWeaponRules(['Ranges"', 'Range8"', "Range 6'", 'Lethal5+', 'Blast2" :', 'Torrent 0"\'', 'Blast 1', 'Piercing1', '=', ':', 'Range é"', 'Poison*', '1" Devastating 3']),
    ['Range 8"', 'Range 8"', 'Range 6"', 'Lethal 5+', 'Blast 2"', 'Torrent 0"', 'Blast 1"', 'Piercing 1', 'Range é"', 'Poison*', '1" Devastating 3'],
  );
});

test('OCR cards without a title keep all their text and their old id', () => {
  const fixture = JSON.parse(readFileSync(new URL('./fixtures/ocr-sample.json', import.meta.url), 'utf8'));
  const card = { kind: 'card', page: 9, header: 'FACTION EQUIPMENT', title: '', text: 'Once per battle, a friendly\nVANGUARD operative can do this.' };
  const team = convertOcrTeam({ ...fixture, cards: [...fixture.cards, card, card] });
  const [a, b] = team.equipment.slice(-2);
  assert.equal(a.id, 'once-per-battle-a-friendly');
  assert.equal(b.id, 'once-per-battle-a-friendly-2');
  assert.match(a.name, /^Name not read/);
  assert.equal(a.text, card.text);
});

test('files that are not what they claim to be are refused', () => {
  const r = { id: 'r', edition: 'kt24', schemaVersion: 1, name: 'r', packId: 'p', teamId: 't', operatives: [], equipmentIds: [], settings: {}, createdAt: '', updatedAt: '' };
  assert.throws(() => migratePack(r as unknown as DataPack), MigrationError);
  assert.throws(() => migrateMatch(r as unknown as MatchState), MigrationError);
  assert.throws(() => migrateRoster({ ...r, operatives: undefined } as unknown as Roster), MigrationError);
  for (const p of SAMPLE_PACKS) assert.equal(migratePack(p).id, p.id);
});

test('KTDash 2024: Markdown becomes readable plain text', () => {
  assert.equal(markdownToText('**Bold** and *italic*,\rjoined line.  \nNew line.\n\n- One\n  - Two\n- Gun*\n\n---\n\n|**A**|**B**|\n|---|:-:|\n|1|2+|'),
    'Bold and italic, joined line.\nNew line.\n\n• One\n\u2003• Two\n• Gun*\n\nA · B\n1 · 2+');
});

test('KTDash 2024: weapon rule codes are spelled out', () => {
  assert.deepEqual(weaponRules('Rng 8", Prc1, PrcCrit 1, Rnd, Hvy(Repos), Tor2", 1" Dev3, Lim1, *Poison, Minimum Rng8"'),
    ['Range 8"', 'Piercing 1', 'Piercing Crits 1', 'Rending', 'Heavy (Reposition only)', 'Torrent 2"', '1" Devastating 3', 'Limited 1', 'Poison*', 'Minimum Range 8"']);
  assert.deepEqual(weaponRules('Paired: Pick one weapon, then add 1.'), ['Paired: Pick one weapon, then add 1.']);
  assert.deepEqual(weaponRules(''), []);
});

test('KTDash 2024: tables become a kill team', () => {
  const seed: KtdashSeed = {
    factions: [{ factionId: 'F', factionName: 'Makers', description: 'They make.' }, { factionId: 'X', factionName: 'Unused' }],
    killteams: [{ killteamId: 'F-T', factionId: 'F', killteamName: 'Hands Of The Forge', composition: '- 1 BOSS', archetypes: 'Seek And Destroy/Recon' }],
    optypes: [
      { opTypeId: 'F-T-B', killteamId: 'F-T', opTypeName: 'Boss', MOVE: '6"', APL: 3, SAVE: '3+', WOUNDS: 12, keywords: 'FORGE, LEADER, BOSS', basesize: 32 },
      { opTypeId: 'F-T-H', killteamId: 'F-T', opTypeName: 'Hand', MOVE: '5"', APL: 2, SAVE: '4+', WOUNDS: 8, keywords: 'FORGE, HAND', basesize: 28 },
    ],
    weapons: [{ wepId: 'W', opTypeId: 'F-T-B', wepName: 'Hammer', wepType: 'M', isDefault: true }],
    weaponprofiles: [{ wepId: 'W', profileName: '', ATK: '4', HIT: '3+', DMG: '4/5', WR: 'Brutal' }],
    abilities: [
      { abilityId: 'R1', opTypeId: 'F-T-B', abilityName: 'Forge Rule', description: 'Shared.', AP: null, isFactionRule: true },
      { abilityId: 'A1', opTypeId: 'F-T-B', abilityName: 'Shout', description: 'Loud.', AP: 1, isFactionRule: false },
      { abilityId: 'R2', opTypeId: 'F-T-H', abilityName: 'Forge Rule', description: 'Shared.', AP: null, isFactionRule: true },
    ],
    options: [{ optionId: 'O', opTypeId: 'F-T-B', optionName: '[CT] Sturdy', description: 'More wounds.', effects: 'W|+1' }],
    equipments: [{ eqId: 'E', killteamId: 'F-T', eqName: 'Tongs', description: 'Has this weapon:\n\n|Name|ATK|\n|---|---|\n|Tongs|3|', effects: 'ADDWEP:Tongs|M|3|4+|2/3|Shock' }],
    ploys: [{ ployId: 'P', killteamId: 'F-T', ployType: 'F', ployName: 'Strike', description: 'Now.' }],
    weaponrules: [
      { ruleName: 'Range _', description: 'Range limit.' }, { ruleName: 'Range _', description: 'Range limit.' },
      { ruleName: 'Mortal Wounds _', description: 'KT21.' },
    ],
  };
  const { teams, factions, universalEquipment, weaponRules: explained } = convertKtdash24(seed, [{ eqId: 'U', killteamId: null, eqName: 'Rope', description: 'Long.', effects: '' }]);
  assert.deepEqual(factions, [{ id: 'F', name: 'Makers', description: 'They make.' }]);
  assert.deepEqual(explained, [{ name: 'Range _', text: 'Range limit.' }], 'each rule once, without those of other editions');
  assert.equal(universalEquipment?.[0].name, 'Rope');
  const t = teams[0] as import('../src/core/types.ts').Kt24Team;
  assert.equal(t.name, 'Hands of the Forge');
  assert.deepEqual(t.archetypes, ['Seek & Destroy', 'Recon']);
  assert.deepEqual(t.rules.map((r) => r.name), ['Forge Rule'], 'a shared rule is listed once');
  const boss = t.operatives[0];
  assert.deepEqual(boss.stats, { APL: 3, move: 6, save: 3, wounds: 12 });
  assert.ok(boss.isLeader && !t.operatives[1].isLeader);
  assert.deepEqual(boss.abilities.map((a) => a.kind), ['action', 'rule']);
  assert.deepEqual(boss.options?.map((o) => [o.name, o.wounds]), [['Chapter Tactic: Sturdy', 1]]);
  assert.equal(t.equipment[0].text, 'Has this weapon:');
  assert.deepEqual(t.equipment[0].weapon?.profiles[0], { name: undefined, atk: 3, hit: 4, dmg: 2, crit: 3, wr: ['Shock'] });
  assert.equal(t.ploys[0].kind, 'firefight');
});

const readPack = (file: string) => JSON.parse(readFileSync(new URL(`../../data/${file}`, import.meta.url), 'utf8')) as DataPack;

test('BattleScribe: unnamed category links and misspelt weapon types are put right', () => {
  const chars = (o: Record<string, string>) => `<characteristics>${Object.entries(o).map(([k, v]) => `<characteristic name="${k}">${v}</characteristic>`).join('')}</characteristics>`;
  const dir = mkdtempSync(join(tmpdir(), 'kt18-'));
  try {
    writeFileSync(join(dir, 'Team.cat'), `<catalogue id="c" name="Team">
      <categoryEntries><categoryEntry id="k1" name="Commander"/></categoryEntries>
      <selectionEntries><selectionEntry id="m1" name="Boss" type="model">
        <profiles>
          <profile id="p1" name="Boss" typeName="Model">${chars({ M: '6"', WS: '3+', BS: '3+', S: '4', T: '4', W: '4', A: '3', Ld: '8', Sv: '3+' })}</profile>
          <profile id="p2" name="Ward" typeName="Ability">${chars({ Description: 'This model has an invulnerable save of 4+.' })}</profile>
        </profiles>
        <categoryLinks><categoryLink id="l1" name="New CategoryLink" targetId="k1"/><categoryLink id="l2" name="New CategoryLink" targetId="gone"/><categoryLink id="l3" name="Infantry" targetId="k2"/></categoryLinks>
        <selectionEntries><selectionEntry id="w1" name="Arc maul" type="upgrade">
          <profiles><profile id="p3" name="Arc maul" typeName="Weapon">${chars({ Range: '-', Type: 'Mele', S: '+2', AP: '-1', D: '1' })}</profile></profiles>
        </selectionEntry></selectionEntries>
      </selectionEntry></selectionEntries></catalogue>`);
    const [boss] = importKt18Catalogs(dir).teams[0].operatives as Kt18Operative[];
    assert.deepEqual(boss.keywords, ['COMMANDER', 'INFANTRY']);
    assert.equal(boss.stats.inv, 4);
    assert.equal(boss.weapons[0].type, 'melee');
    assert.deepEqual([boss.weapons[0].profiles[0].range, boss.weapons[0].profiles[0].type], [null, 'Melee']);
  } finally {
    rmSync(dir, { recursive: true });
  }
});

test('pictures: KT18 teams move under a KTDash faction, ids stay', () => {
  const pack = structuredClone(SAMPLE_PACKS.find((p) => p.edition === 'kt18')!);
  const [team] = pack.teams;
  const [first] = team.operatives;
  const next = decorate(
    pack,
    { factions: { IMP: 'IMP/IMP.jpg' }, kt24: {}, kt18: { [team.id]: { faction: 'IMP', description: 'IMP/X', portrait: 'IMP/X/X.jpg', operatives: { [first.id]: 'IMP/X/X/A.jpg' } } } },
    { factions: [{ factionid: 'IMP', factionname: 'Imperium', description: 'Big.<br/>Old.' }, { factionid: 'ORK', factionname: 'Orks' }], killteams: [{ factionid: 'IMP', killteamid: 'X', description: 'Few &amp; good.' }] },
  );
  assert.equal(next.teams[0].factionId, 'IMP');
  assert.equal(next.teams[0].description, 'Few & good.');
  assert.equal(next.teams[0].operatives[0].portrait, 'IMP/X/X/A.jpg');
  assert.deepEqual(next.teams.map((t) => [t.id, t.operatives.map((o) => o.id)]), pack.teams.map((t) => [t.id, t.operatives.map((o) => o.id)]));
  assert.deepEqual(next.factions.find((f) => f.id === 'IMP'), { id: 'IMP', name: 'Imperium', description: 'Big.\nOld.', portrait: 'IMP/IMP.jpg' });
  assert.ok(!next.factions.some((f) => f.id === 'ORK'), 'only factions with kill teams');
});

test('pictures: every published kill team has one, and every file exists', () => {
  const pictures = readPictures();
  for (const pack of [readPack('kt18-battlescribe.json'), readPack('kt24-ktdash.json')]) {
    const shown = [...pack.factions, ...pack.teams, ...pack.teams.flatMap((t): { name: string; portrait?: string }[] => t.operatives.filter((o) => o.portrait))];
    for (const x of shown) assert.ok(x.portrait && existsSync(new URL(`../../img/portraits/${x.portrait}`, import.meta.url)), `${pack.edition} ${x.name}: ${x.portrait}`);
    for (const t of pack.teams) {
      const own = pictures[pack.edition as 'kt18' | 'kt24'][t.id].operatives;
      for (const o of t.operatives) {
        assert.equal(o.portrait, own[o.id], `${t.name}: ${o.name}`);
        assert.ok(!o.keywords.includes('NEW CATEGORYLINK'), `${t.name}: ${o.name}`);
      }
      assert.ok(pack.factions.some((f) => f.id === t.factionId), `${t.name} has a faction`);
    }
  }
});

test("the dice calculator can read KTDash's own KT21 file", () => {
  const src = readFileSync(new URL('../../data/kt21.js', import.meta.url), 'utf8');
  assert.doesNotMatch(src, /"D":"\d+\/"/, 'a critical damage is missing');
  const pack = convertKtdash21(parseKt21Data(src));
  assert.equal(pack.edition, 'kt21');
  assert.ok(pack.teams.length > 50);
  for (const team of pack.teams) {
    assert.ok(pack.factions.some((f) => f.id === team.factionId), team.name);
    for (const o of team.operatives as Kt21Operative[]) {
      const offBoard = / Assets$/.test(o.name); // strikes from elsewhere: weapons, no body
      assert.ok(offBoard ? o.stats.W === 0 : o.stats.W > 0 && o.stats.DF > 0 && o.stats.SV >= 2, `${team.name} ${o.name}`);
      for (const w of o.weapons) for (const p of w.profiles) assert.ok([p.A, p.hit, p.D, p.DC].every(Number.isFinite), `${team.name} ${o.name} ${w.name}`);
      if (o.portrait) assert.ok(existsSync(new URL(`../../img/portraits/${o.portrait}`, import.meta.url)), o.portrait);
    }
  }
  assert.throws(() => parseKt21Data('not found'));
});
