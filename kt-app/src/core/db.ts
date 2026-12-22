// IndexedDB storage via Dexie. All app data lives on the device; nothing is uploaded.
import Dexie, { type Table } from 'dexie';
import type { ColourScheme } from './paint.ts';
import type { AnyOperative, DataPack, MapsPack, MatchState, Roster } from './types.ts';

export interface OperativeOverride {
  /** `${packId}/${teamId}/${operativeId}` */
  id: string;
  packId: string;
  teamId: string;
  operative: AnyOperative;
  updatedAt: string;
}

class KtDb extends Dexie {
  packs!: Table<DataPack, string>;
  maps!: Table<MapsPack, string>;
  rosters!: Table<Roster, string>;
  matches!: Table<MatchState, string>;
  overrides!: Table<OperativeOverride, string>;
  schemes!: Table<ColourScheme, string>;

  constructor() {
    super('kt-app');
    this.version(1).stores({
      packs: 'id, edition',
      maps: 'id',
      rosters: 'id, edition, teamId, updatedAt',
      matches: 'id, edition, updatedAt',
      overrides: 'id, packId, teamId',
      settings: 'key', // unused, kept so databases made by earlier builds still match
    });
    this.version(2).stores({ schemes: 'id, updatedAt' }); // the tables of version 1 stay as they are
  }
}

export const db = new KtDb();
