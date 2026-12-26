// The picture of each faction, in all three editions: which file it is, that the old pages find the same one, that a device
// which already has the packs fetches them again, and that the books are named. Imperium, Orks and Necrons are photographs of
// painted miniatures since WP-65, Chaos and Aeldari since WP-72; tools/books/site-pictures.json says where each comes from,
// README.md, "Operative pictures", how to go back.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { readPictures } from '../scripts/import/portraits.ts';
import type { DataPack } from '../src/core/types.ts';
import { convertKtdash21, parseKt21Data } from '../src/data/ktdash21.ts';
import { browser, read, visit } from './fixtures/old-pages.ts';

const PICTURES: Record<string, string> = {
  IMP: 'MINIS/factions/imperium-novitiates.jpg',
  CHAOS: 'MINIS/factions/chaos-white-dwarf-469.jpg',
  AEL: 'MINIS/factions/aeldari-white-dwarf-498.jpg',
  ORK: 'MINIS/factions/orks-wrecka-krew.jpg',
  TAU: 'TAU/TAU.jpg',
  TYR: 'TYR/TYR.jpg',
  NEC: 'MINIS/factions/necrons-tomb-world.jpg',
  VOT: 'VOT/VOT.jpg',
  SPEC: 'SPEC/SPEC.jpg',
};
/** Each file and its sha256. */
const NEW: Record<string, string> = {
  'aeldari-white-dwarf-498.jpg': '9f9c0816970191b8e066e5bde12adf2de226ea9597119fc87e94aff4d7642ae2',
  'chaos-white-dwarf-469.jpg': 'f168b73da5d10cce92fdb5771c1fe7cc9ed65118edf43ce332ed9d0b58ac5dbc',
  'imperium-novitiates.jpg': 'f446bcf29bde6527fe7ae015abdee03234fb8161a0224fb952048ef1ab7f8fcb',
  'necrons-tomb-world.jpg': '912fcafc004eb6938cde4baf06edd469f5720a71ba918da59b47be3c72a08990',
  'orks-wrecka-krew.jpg': '4ebd57d5e5daae763a35516602cb988c45eb5f8d6745c1430879c0093d7786e7',
};
/** `importedAt` in data/index.json before the pictures changed: a device with these packs has the old pictures. */
const BEFORE: Record<string, string> = { 'kt18-battlescribe': '2026-12-26T05:01:49.977Z', 'kt24-ktdash': '2026-12-26T05:01:50.043Z' };

const bytes = (p: string) => readFileSync(new URL(`../../img/portraits/${p}`, import.meta.url));
const pack = (id: string) => JSON.parse(read(`data/${id}.json`)) as DataPack;
const shown = (p: DataPack) => Object.fromEntries(p.factions.map((f) => [f.id, f.portrait]));

/** The markers of a JPEG up to the picture itself, and its size. */
function jpeg(b: Buffer) {
  assert.equal(b.readUInt16BE(0), 0xffd8, 'a JPEG');
  const markers: number[] = [];
  let size: [number, number] | undefined;
  for (let i = 2; i < b.length;) {
    assert.equal(b[i], 0xff);
    const m = b[i + 1];
    markers.push(m);
    if (m === 0xda) break;
    if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) size = [b.readUInt16BE(i + 7), b.readUInt16BE(i + 5)];
    i += 2 + b.readUInt16BE(i + 2);
  }
  return { markers, size };
}

test('faction pictures: one picture for all editions', () => {
  const { VOT: _, ...without } = PICTURES;
  assert.deepEqual(readPictures().factions, PICTURES);
  assert.deepEqual(shown(pack('kt24-ktdash')), PICTURES);
  assert.deepEqual(shown(convertKtdash21(parseKt21Data(read('data/kt21.js')))), PICTURES);
  assert.deepEqual(shown(pack('kt18-battlescribe')), without, 'Kill Team 2018 has no Votann');
});

test('faction pictures: the old pages too', () => {
  const local = visit(browser()).KTLocal as unknown as { factionPortraitUrl(id: string): string };
  const urls = Object.fromEntries(Object.keys(PICTURES).map((id) => [id, local.factionPortraitUrl(id)]));
  assert.deepEqual(urls, Object.fromEntries(Object.entries(PICTURES).map(([id, p]) => [id, `img/portraits/${p}`])));
});

test('faction pictures: the files are 900x600, small enough and without notes in them', () => {
  assert.deepEqual(readdirSync(new URL('../../img/portraits/MINIS/factions/', import.meta.url)).sort(), Object.keys(NEW));
  for (const [name, sha256] of Object.entries(NEW)) {
    const b = bytes(`MINIS/factions/${name}`);
    const { markers, size } = jpeg(b);
    assert.deepEqual(size, [900, 600], name);
    assert.ok(b.length <= 200_000, `${name}: ${b.length} bytes`);
    assert.deepEqual(markers.filter((m) => m === 0xe1 || m === 0xfe), [], `${name}: Exif or a comment`);
    assert.equal(createHash('sha256').update(b).digest('hex'), sha256, `${name} is another picture`);
  }
});

test('faction pictures: the way back stays', () => {
  const sha = (id: string) => createHash('sha256').update(bytes(`${id}/${id}.jpg`)).digest('hex').slice(0, 12);
  assert.deepEqual([sha('IMP'), sha('ORK'), sha('NEC'), sha('CHAOS'), sha('AEL')], ['052767acb7d9', '8828185297c4', 'ef4f848bd6cf', '748069b1dcd9', 'b32b1868751f']);
});

test('faction pictures: devices fetch the packs again', () => {
  const index = JSON.parse(read('data/index.json')) as { id: string; importedAt: string }[];
  assert.deepEqual(index.map((e) => e.id).sort(), Object.keys(BEFORE));
  for (const e of index) {
    assert.ok(e.importedAt > BEFORE[e.id], `${e.id}: ${e.importedAt} is not later, so a device that has the site keeps the old pictures`);
    assert.equal(pack(e.id).source.importedAt, e.importedAt, e.id);
  }
});

test('faction pictures: the credits name every book, each in the sentence on its factions', () => {
  for (const f of ['about.html', 'kt-app/src/ui/screens/Settings.tsx']) {
    const text = read(f).replace(/\s+/g, ' ');
    for (const [start, books] of [
      ['The pictures of Imperium, Orks and Necrons are photos from', ['Novitiates', 'Wrecka Krew', 'Tomb World']],
      ['The pictures of Chaos and the Aeldari are photos from White Dwarf', ['469', '498']],
    ] as const) {
      const said = text.split(start)[1]?.split('.')[0];
      assert.ok(said, `${f}: no sentence "${start} ..."`);
      for (const book of books) assert.ok(said.includes(book), `${f}: ${book}`);
    }
  }
});
