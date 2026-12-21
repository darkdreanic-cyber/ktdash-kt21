import { test } from 'node:test';
import assert from 'node:assert/strict';
import { deflateRawSync } from 'node:zlib';
import { readFileSync } from 'node:fs';
import { parseXml, kids } from '../scripts/import/xml.ts';
import { readZip } from '../scripts/import/zip.ts';
import { htmlToText } from '../scripts/import/ktdash21.ts';
import { convertKtdash24, markdownToText, weaponRules, type KtdashSeed } from '../scripts/import/ktdash24.ts';
import { cleanWeaponRules, convertOcrTeam, levenshtein } from '../scripts/import/kt24ocr.ts';
import { uniqueIds } from '../src/core/ids.ts';
import { migrateMatch, migratePack, migrateRoster, MigrationError } from '../src/core/migrations.ts';
import { SAMPLE_PACKS } from '../src/data/samples.ts';
import type { DataPack, MatchState, Roster } from '../src/core/types.ts';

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
    factions: [{ factionId: 'F', factionName: 'Makers' }, { factionId: 'X', factionName: 'Unused' }],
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
  };
  const { teams, factions, universalEquipment } = convertKtdash24(seed, [{ eqId: 'U', killteamId: null, eqName: 'Rope', description: 'Long.', effects: '' }]);
  assert.deepEqual(factions, [{ id: 'F', name: 'Makers' }]);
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
