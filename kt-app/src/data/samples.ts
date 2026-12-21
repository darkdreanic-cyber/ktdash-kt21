// Small invented teams (not from any published kill team) so the app and tests work before you import data.
import type { DataPack, Kt18Team, Kt21Team, Kt24Team } from '../core/types.ts';
import { DATA_SCHEMA_VERSION } from '../core/types.ts';

const source = { kind: 'sample' as const, label: 'Built-in sample data (invented)', importedAt: '2026-01-01T00:00:00.000Z' };

export const SAMPLE_KT18: Kt18Team = {
  id: 'sample-militia', edition: 'kt18', factionId: 'sample', name: 'Sample: Frontier Militia',
  operatives: [
    {
      id: 'trooper', name: 'Militia Trooper', cost: 5, max: 20, specialisms: ['Leader', 'Comms', 'Medic', 'Scout', 'Veteran', 'Sniper'],
      stats: { M: 6, WS: 4, BS: 4, S: 3, T: 3, W: 1, A: 1, Ld: 6, Sv: 5 }, keywords: ['INFANTRY', 'MILITIA'],
      weapons: [
        { id: 'rifle', name: 'Long rifle', type: 'ranged', cost: 0, isDefault: true, profiles: [{ range: 24, type: 'Rapid Fire 1', S: '3', AP: 0, D: '1' }] },
        { id: 'knife', name: 'Utility knife', type: 'melee', cost: 0, isDefault: true, profiles: [{ range: null, type: 'Melee', S: 'User', AP: 0, D: '1' }] },
      ],
      abilities: [], equipmentIds: ['flares'],
    },
    {
      id: 'gunner', name: 'Militia Gunner', cost: 6, max: 2, specialisms: ['Heavy', 'Demolitions', 'Veteran'],
      stats: { M: 6, WS: 4, BS: 4, S: 3, T: 3, W: 1, A: 1, Ld: 6, Sv: 5 }, keywords: ['INFANTRY', 'MILITIA'],
      weapons: [
        { id: 'rifle', name: 'Long rifle', type: 'ranged', cost: 0, isDefault: true, profiles: [{ range: 24, type: 'Rapid Fire 1', S: '3', AP: 0, D: '1' }] },
        { id: 'cannon', name: 'Rail cannon', type: 'ranged', cost: 4, profiles: [{ range: 36, type: 'Heavy 1', S: '7', AP: -2, D: 'D3' }] },
      ],
      abilities: [],
    },
  ],
  ploys: [],
  equipment: [{ id: 'flares', name: 'Signal flares', text: 'Invented sample wargear.', cost: 1, category: 'Wargear' }],
  rules: [{ id: 'note', name: 'Sample team', kind: 'rule', text: 'An invented team for trying the app. Import your own data from the Data tab.' }],
};

export const SAMPLE_KT21: Kt21Team = {
  id: 'sample-salvage', edition: 'kt21', factionId: 'sample', name: 'Sample: Salvage Crew', archetypes: ['Recon'],
  composition: 'Invented sample: 1 Crew Boss and up to 7 Crew Hands.',
  operatives: [
    {
      id: 'boss', name: 'Crew Boss', isLeader: true, stats: { M: 6, mShape: 'circle', mCount: 3, APL: 2, GA: 1, DF: 3, SV: 4, W: 9 },
      keywords: ['SALVAGE CREW', 'LEADER', 'BOSS'],
      weapons: [
        { id: 'pistol', name: 'Scrap pistol', type: 'ranged', isDefault: true, profiles: [{ A: 4, hit: 3, D: 3, DC: 4, SR: ['Rng ⬟'] }] },
        { id: 'maul', name: 'Shock maul', type: 'melee', isDefault: true, profiles: [{ A: 4, hit: 3, D: 4, DC: 5, SR: ['Stun'] }] },
      ],
      abilities: [{ id: 'orders', name: 'Barked orders', kind: 'ability', text: 'Invented sample ability.' }],
    },
    {
      id: 'hand', name: 'Crew Hand', max: 7, stats: { M: 6, mShape: 'circle', mCount: 3, APL: 2, GA: 1, DF: 3, SV: 5, W: 7 },
      keywords: ['SALVAGE CREW', 'HAND'],
      weapons: [
        { id: 'carbine', name: 'Rivet carbine', type: 'ranged', isDefault: true, profiles: [{ A: 4, hit: 4, D: 2, DC: 3, SR: ['AP1'] }] },
        { id: 'fists', name: 'Fists', type: 'melee', isDefault: true, profiles: [{ A: 3, hit: 4, D: 2, DC: 3, SR: [] }] },
      ],
      abilities: [],
    },
  ],
  ploys: [{ id: 'S-dig', name: 'Dig In', kind: 'strategic', cp: 1, text: 'Invented sample ploy.' }],
  equipment: [
    { id: 'grapnel', name: 'Grapnel', text: 'Invented sample equipment.', cost: 2, category: 'Equipment' },
    { id: 'plates', name: 'Spare plates', text: 'Invented sample equipment.', cost: 3, category: 'Equipment' },
  ],
  rules: [],
  tacOps: [],
};

export const SAMPLE_KT24: Kt24Team = {
  id: 'sample-recon', edition: 'kt24', factionId: 'sample', name: 'Sample: Recon Cell', archetypes: ['Recon', 'Infiltration'],
  composition: 'Invented sample: 1 Cell Leader and 5 Cell Scouts.',
  operatives: [
    {
      id: 'leader', name: 'Cell Leader', isLeader: true, stats: { APL: 3, move: 6, save: 4, wounds: 9 }, keywords: ['RECON CELL', 'LEADER'],
      weapons: [
        { id: 'carbine', name: 'Marksman carbine', type: 'ranged', isDefault: true, profiles: [{ atk: 4, hit: 3, dmg: 3, crit: 4, wr: ['Lethal 5+'] }] },
        { id: 'blade', name: 'Combat blade', type: 'melee', isDefault: true, profiles: [{ atk: 4, hit: 3, dmg: 4, crit: 5, wr: [] }] },
      ],
      abilities: [],
    },
    {
      id: 'scout', name: 'Cell Scout', max: 5, stats: { APL: 2, move: 6, save: 5, wounds: 8 }, keywords: ['RECON CELL', 'SCOUT'],
      weapons: [
        { id: 'smg', name: 'Suppressed SMG', type: 'ranged', isDefault: true, profiles: [{ atk: 4, hit: 4, dmg: 3, crit: 4, wr: ['Range 8"', 'Silent'] }] },
        { id: 'fists', name: 'Fists', type: 'melee', isDefault: true, profiles: [{ atk: 3, hit: 4, dmg: 2, crit: 3, wr: [] }] },
      ],
      abilities: [],
    },
  ],
  ploys: [{ id: 'F-vanish', name: 'Vanish', kind: 'firefight', cp: 1, text: 'Invented sample ploy.' }],
  equipment: [
    { id: 'smoke', name: 'Smoke charges', text: 'Invented sample equipment.' },
    { id: 'scopes', name: 'Scopes', text: 'Invented sample equipment.' },
  ],
  rules: [],
};

export const SAMPLE_PACKS: DataPack[] = [
  { id: 'sample-kt18', edition: 'kt18', schemaVersion: DATA_SCHEMA_VERSION, title: 'Sample (KT18)', source, factions: [{ id: 'sample', name: 'Samples' }], teams: [SAMPLE_KT18] },
  { id: 'sample-kt21', edition: 'kt21', schemaVersion: DATA_SCHEMA_VERSION, title: 'Sample (KT21)', source, factions: [{ id: 'sample', name: 'Samples' }], teams: [SAMPLE_KT21] },
  { id: 'sample-kt24', edition: 'kt24', schemaVersion: DATA_SCHEMA_VERSION, title: 'Sample (KT24)', source, factions: [{ id: 'sample', name: 'Samples' }], teams: [SAMPLE_KT24] },
];
