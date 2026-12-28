// Kill Team 2021 importer for the KTDash offline data file (data/kt21.js).
import { readFileSync } from 'node:fs';
import type { DataPack } from '../../src/core/types.ts';
import { convertKtdash21, parseKt21Data } from '../../src/data/ktdash21.ts';

export function readKt21Data(path: string): ReturnType<typeof parseKt21Data> {
  try {
    return parseKt21Data(readFileSync(path, 'utf8'));
  } catch (e) {
    throw new Error(`${path}: ${(e as Error).message}`, { cause: e });
  }
}

export function importKtdash21(path: string): DataPack {
  return convertKtdash21(readKt21Data(path), [path]);
}
