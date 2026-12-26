// The picture of each kill team, in all three editions: which file it is, that the old pages find the same one, that the files
// are the ones tools/books/site-pictures.json describes, that a device which already has the packs fetches them again, and that
// the books are named. README.md, "Operative pictures", says how to go back.
// tests/fixtures/kill-team-pictures.json holds every kill team id and its picture: a change of one changes that file too.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { readPictures } from '../scripts/import/portraits.ts';
import type { DataPack } from '../src/core/types.ts';
import { convertKtdash21, parseKt21Data } from '../src/data/ktdash21.ts';
import { browser, read, visit } from './fixtures/old-pages.ts';

type Edition = 'kt18' | 'kt21' | 'kt24';
interface Row {
  file: string; shows: { edition: Edition; id: string; was: string; wasSha256: string }[]; number: string | null; book: string;
  source: string; sourceSha256: string; frame: number[]; quality: number; sha256: string;
}

const PICTURES = JSON.parse(read('kt-app/tests/fixtures/kill-team-pictures.json')) as Record<Edition, Record<string, string>>;
const FOLDER = 'MINIS/kill-teams/', FACTIONS = 'MINIS/factions/';
const ALL = JSON.parse(read('kt-app/tools/books/site-pictures.json')) as Row[];
const ROWS = ALL.filter((r) => r.file.startsWith(FOLDER));
/** `importedAt` in data/index.json before the pictures changed: a device with these packs has the old pictures. */
const BEFORE: Record<string, string> = { 'kt18-battlescribe': '2026-12-26T05:01:49.977Z', 'kt24-ktdash': '2026-12-26T05:01:50.043Z' };

const bytes = (p: string) => readFileSync(new URL(`../../img/portraits/${p}`, import.meta.url));
const sha = (p: string) => createHash('sha256').update(bytes(p)).digest('hex');
const pack = (id: string) => JSON.parse(read(`data/${id}.json`)) as DataPack;
const shown = (p: DataPack) => Object.fromEntries(p.teams.map((t) => [t.id, t.portrait]));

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

test('kill team pictures: every kill team\'s picture', () => {
  assert.deepEqual([PICTURES.kt18, PICTURES.kt21, PICTURES.kt24].map((l) => Object.keys(l).length), [25, 52, 56]);
  assert.deepEqual(shown(pack('kt18-battlescribe')), PICTURES.kt18);
  assert.deepEqual(shown(pack('kt24-ktdash')), PICTURES.kt24);
  // Kill Team 2021 is listed by the ids of data/kt21.js, faction/team; the app writes them with a dash
  const dashed = Object.fromEntries(Object.entries(PICTURES.kt21).map(([id, p]) => [id.replace('/', '-'), p]));
  assert.deepEqual(shown(convertKtdash21(parseKt21Data(read('data/kt21.js')))), dashed);
  // The old pages
  const local = visit(browser()).KTLocal as unknown as { killteamPortraitUrl(faction: string, team: string): string };
  const urls = Object.fromEntries(Object.keys(PICTURES.kt21).map((id) => [id, local.killteamPortraitUrl(...id.split('/') as [string, string])]));
  assert.deepEqual(urls, Object.fromEntries(Object.entries(PICTURES.kt21).map(([id, p]) => [id, `img/portraits/${p}`])));
});

test('kill team pictures: the import list says the same', () => {
  const list = readPictures();
  for (const e of ['kt18', 'kt24'] as const) {
    assert.deepEqual(Object.fromEntries(Object.entries(list[e]).map(([id, t]) => [id, t.portrait])), PICTURES[e], e);
  }
});

test('kill team pictures: the table and the folder', () => {
  const onDisk = [FOLDER, FACTIONS].flatMap((f) => readdirSync(new URL(`../../img/portraits/${f}`, import.meta.url)).map((name) => f + name));
  assert.deepEqual(onDisk.sort(), ALL.map((r) => r.file).sort());
  assert.equal(new Set(ALL.map((r) => r.sha256)).size, ALL.length, 'no two are the same');
  const shownBy = (e: Edition): [string, string | undefined][] => {
    const factions = e === 'kt21' ? convertKtdash21(parseKt21Data(read('data/kt21.js'))).factions : pack(e === 'kt18' ? 'kt18-battlescribe' : 'kt24-ktdash').factions;
    return [...Object.entries(PICTURES[e]), ...factions.map((f): [string, string | undefined] => [f.id, f.portrait])];
  };
  const shows = { kt18: shownBy('kt18'), kt21: shownBy('kt21'), kt24: shownBy('kt24') };
  for (const r of ALL) {
    const b = bytes(r.file);
    const { markers, size } = jpeg(b);
    assert.deepEqual(size, [900, 600], r.file);
    assert.ok(b.length <= 200_000, `${r.file}: ${b.length} bytes`);
    assert.deepEqual(markers.filter((m) => m === 0xe1 || m === 0xfe), [], `${r.file}: Exif or a comment`);
    assert.equal(sha(r.file), r.sha256, `${r.file} is not the picture of its row`);
    const teams = (['kt18', 'kt21', 'kt24'] as const).flatMap((e) => shows[e].filter(([, p]) => p === r.file).map(([id]) => `${e} ${id}`));
    assert.deepEqual(r.shows.map((s) => `${s.edition} ${s.id}`).sort(), teams.sort(), `${r.file}: who shows it`);
  }
  const files = new Set(ROWS.map((r) => r.file));
  for (const p of Object.values(PICTURES).flatMap((l) => Object.values(l))) assert.ok(!p.startsWith(FOLDER) || files.has(p), `${p} has no row`);
});

test('kill team pictures: the way back stays', () => {
  for (const s of ALL.flatMap((r) => r.shows)) assert.equal(sha(s.was), s.wasSha256, `${s.edition} ${s.id}: ${s.was}`);
});

test('kill team pictures: devices fetch the packs again', () => {
  const index = JSON.parse(read('data/index.json')) as { id: string; importedAt: string }[];
  assert.deepEqual(index.map((e) => e.id).sort(), Object.keys(BEFORE));
  for (const e of index) {
    assert.ok(e.importedAt > BEFORE[e.id], `${e.id}: ${e.importedAt} is not later, so a device that has the site keeps the old pictures`);
    assert.equal(pack(e.id).source.importedAt, e.importedAt, e.id);
  }
});

test('kill team pictures: the credits name every book', () => {
  for (const f of ['about.html', 'kt-app/src/ui/screens/Settings.tsx']) {
    const said = /Photos of kill teams, in all editions[^.]*\./.exec(read(f).replace(/\s+/g, ' '))?.[0];
    assert.ok(said, `${f}: no sentence on the photos of kill teams`);
    for (const book of new Set(ROWS.map((r) => r.book))) assert.ok(said.includes(book), `${f}: ${book}`);
  }
});
