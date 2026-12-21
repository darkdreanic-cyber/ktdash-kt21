// Killzone maps from the KTDash offline build (data/maps.js + maps/ images).
import { cpSync, existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Edition, MapEntry, MapsPack } from '../../src/core/types.ts';
import { DATA_SCHEMA_VERSION } from '../../src/core/types.ts';

type Raw = Record<string, any>;

/** CYRAC's layouts are for Approved Ops 2024; everything else in KTDash comes from KT21 books. */
function editionsFor(pack: string): Edition[] {
  return pack.startsWith('cyrac-') ? ['kt24'] : ['kt21', 'kt24'];
}

export function importKtdashMaps(ktdashDir: string, copyImagesTo?: string): MapsPack {
  const src = readFileSync(join(ktdashDir, 'data', 'maps.js'), 'utf8');
  const d = JSON.parse(src.slice(src.indexOf('{'), src.lastIndexOf('}') + 1)) as Raw;
  const maps: MapEntry[] = (d.maps ?? []).map((m: Raw) => ({
    id: String(m.id), pack: String(m.pack), packName: String(m.packName ?? m.pack), title: String(m.title ?? m.id),
    killzone: String(m.killzone ?? ''), boardInches: (m.boardInches ?? [30, 22]) as [number, number],
    image: m.image ? `maps/${m.image}` : undefined, thumb: m.thumb ? `maps/${m.thumb}` : undefined,
    note: m.note || undefined, editions: editionsFor(String(m.pack)),
  }));
  if (copyImagesTo && existsSync(join(ktdashDir, 'maps'))) cpSync(join(ktdashDir, 'maps'), copyImagesTo, { recursive: true });
  return {
    id: 'maps-ktdash', schemaVersion: DATA_SCHEMA_VERSION,
    source: { kind: 'ktdash', label: 'KTDash offline killzone maps', importedAt: new Date().toISOString(), files: ['data/maps.js'] },
    maps,
  };
}
