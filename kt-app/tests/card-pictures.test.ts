// The operative pictures made to the standard of M370: that each file is the one tools/books/card-pictures.json describes, in the
// card's shape, that the cards it names show it and no others do, and that the way back stays. That a picture is well framed is
// measured where it is made (tools/books/card_picture.py); that it is the right model was seen by people.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { readPictures } from '../scripts/import/portraits.ts';
import type { DataPack } from '../src/core/types.ts';
import { convertKtdash21, parseKt21Data } from '../src/data/ktdash21.ts';
import { browser, read, visit } from './fixtures/old-pages.ts';

interface Row {
  file: string; operative: string; shows: { edition: 'kt18' | 'kt21' | 'kt24'; id: string; was: string; wasSha256: string }[];
  number: number; book: string; page: number; frame: number[]; size: [number, number]; sha256: string; seen: string | null; painter?: string;
}
const ROWS = JSON.parse(read('kt-app/tools/books/card-pictures.json')) as Row[];
const CARDS = new URL('../../img/portraits/CARDS/', import.meta.url);
const bytes = (p: string) => readFileSync(new URL(`../../img/portraits/${p}`, import.meta.url));
const sha = (b: Buffer) => createHash('sha256').update(b).digest('hex');

/** Width and height, from the frame header of a JPEG. */
function sizeOf(b: Buffer): [number, number] {
  for (let i = 2; i < b.length; i += 2 + b.readUInt16BE(i + 2)) {
    if (b[i + 1] >= 0xc0 && b[i + 1] <= 0xc2) return [b.readUInt16BE(i + 7), b.readUInt16BE(i + 5)];
  }
  throw new Error('no frame header');
}

/** Every operative's picture by `<edition> <id>`: KT21 as in portraitRenames, faction/team/fire team/operative. */
function shown(): Map<string, string | undefined> {
  const all = new Map<string, string | undefined>();
  for (const [e, id] of [['kt18', 'kt18-battlescribe'], ['kt24', 'kt24-ktdash']]) {
    for (const t of (JSON.parse(read(`data/${id}.json`)) as DataPack).teams) for (const o of t.operatives) all.set(`${e} ${t.id}/${o.id}`, o.portrait);
  }
  const raw = parseKt21Data(read('data/kt21.js'));
  const app = new Map(convertKtdash21(raw).teams.flatMap((t) => t.operatives.map((o) => [`${t.id}/${o.id}`, o.portrait] as const)));
  for (const k of raw.killteams as { factionid: string; killteamid: string; fireteams: { fireteamid: string; operatives: { opid: string }[] }[] }[]) {
    for (const f of k.fireteams) for (const o of f.operatives) all.set(`kt21 ${k.factionid}/${k.killteamid}/${f.fireteamid}/${o.opid}`, app.get(`${k.factionid}-${k.killteamid}/${f.fireteamid}-${o.opid}`));
  }
  return all;
}

test('card pictures: the table and the folder', () => {
  assert.ok(ROWS.length, 'the table has rows');
  const onDisk = readdirSync(CARDS, { recursive: true }).map((f) => `CARDS/${String(f).replaceAll('\\', '/')}`).filter((f) => f.endsWith('.jpg'));
  assert.deepEqual(onDisk.sort(), ROWS.map((r) => r.file).sort());
  for (const r of ROWS) {
    const b = bytes(r.file);
    assert.equal(sha(b), r.sha256, `${r.file} is not the picture of its row`);
    assert.deepEqual(sizeOf(b), r.size, r.file);
    assert.ok(Math.abs(r.size[1] - (r.size[0] * 140) / 152) <= 0.5, `${r.file}: the card's shape`);
    assert.ok(r.size[0] <= r.frame[2], `${r.file}: enlarged`);
    assert.ok(b.length <= 130_000, `${r.file}: ${b.length} bytes`);
    assert.ok(r.book && r.page, `${r.file}: where it comes from`);
    assert.ok(r.seen, `${r.file}: the owner has not seen it`);
  }
});

test('card pictures: each card shows its own, in the packs, in the import list and on the old pages', () => {
  const now = shown();
  const list = readPictures();
  const local = visit(browser()).KTLocal as unknown as { opDefaultPortraitUrl(op: Record<string, string>): string };
  for (const r of ROWS) {
    assert.deepEqual([...now].filter(([, p]) => p === r.file).map(([id]) => id).sort(), r.shows.map((s) => `${s.edition} ${s.id}`).sort(), `${r.file}: who shows it`);
    for (const s of r.shows) {
      const ids = s.id.split('/');
      if (s.edition !== 'kt21') assert.equal(list[s.edition][ids[0]].operatives[ids[1]], r.file, `${s.id} in the import list`);
      else {
        const [factionid, killteamid, fireteamid, opid] = ids;
        assert.equal(local.opDefaultPortraitUrl({ factionid, killteamid, fireteamid, opid }), `img/portraits/${r.file}`, `${s.id} on the old pages`);
      }
    }
  }
  const files = new Set(ROWS.map((r) => r.file));
  for (const [id, p] of now) assert.ok(!p?.startsWith('CARDS/') || files.has(p), `${id}: ${p} has no row`);
});

test('card pictures: the way back stays, and no name is used twice', () => {
  for (const s of ROWS.flatMap((r) => r.shows)) assert.equal(sha(bytes(s.was)), s.wasSha256, `${s.id}: ${s.was}`);
  for (const r of ROWS) assert.ok(r.shows.every((s) => s.was !== r.file), `${r.file}: a phone keeps the old picture under an old name`);
});

test('card pictures: the credits name every magazine and codex, and who painted the model where a page says it', () => {
  for (const f of ['about.html', 'kt-app/src/ui/screens/Settings.tsx', 'README.md']) {
    const said = (/Photos of single operatives.*?already on this site\)\./.exec(read(f).replace(/\s+/g, ' '))?.[0] ?? '')
      .replace(/(White Dwarf|Warhammer Visions) (\d+(?:, \d+)*(?: and \d+)?)/g, (_, title: string, n: string) => n.split(/, | and /).map((x) => `${title} ${x};`).join(' '));
    const books = said.split('The light cruiser')[0]; // the painters' names after it name issues too
    for (const book of new Set(ROWS.map((r) => r.book).filter((b) => /^(White Dwarf|Warhammer Visions)/.test(b)))) assert.ok(books.includes(`${book};`), `${f}: ${book}`);
    for (const book of new Set(ROWS.map((r) => r.book).filter((b) => b.startsWith('Codex: ')))) assert.ok(books.includes(book), `${f}: ${book}`);
    for (const r of ROWS) if (r.painter) assert.ok(new RegExp(`${r.operative} by ${r.painter}`).test(said), `${f}: ${r.painter}`);
  }
});
