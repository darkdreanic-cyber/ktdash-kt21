// IndexedDB storage via Dexie. All app data lives on the device; nothing is uploaded.
import Dexie, { type Table } from 'dexie';
import { migrateScheme } from './migrations.ts';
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
    this.version(3).upgrade((tx) => tx.table<ColourScheme, string>('schemes').toCollection().modify((s, ref) => {
      try {
        ref.value = migrateScheme(s);
      } catch { /* one odd scheme must not keep the database, with all rosters, from opening */ }
    }));
    // The joined technique tags became four: the screens read a stored scheme as it is, so the old words are replaced here
    this.version(4).upgrade((tx) => tx.table<ColourScheme, string>('schemes').toCollection().modify((s, ref) => {
      try {
        ref.value = migrateScheme(s);
      } catch { /* as in version 3 */ }
    }));
  }
}

export const db = new KtDb();
