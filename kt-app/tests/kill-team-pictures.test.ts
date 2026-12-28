// The picture of each kill team, in all three editions, and of the operatives with a photograph picked for them: which file it is,
// that the old pages find the same one, that the files are the ones tools/books/site-pictures.json describes, that a device which
// already has the packs fetches them again, and that the books are named. README.md, "Operative pictures", says how to go back.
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
  file: string; shows: { edition: Edition; id: string; was: string | null; wasSha256: string | null }[]; number: string | null; book: string | string[];
  source: string; sourceSha256: string; quality: number; sha256: string;
  frame?: number[]; kind?: 'whole'; also?: string; painter?: string; note?: string;
}

const PICTURES = JSON.parse(read('kt-app/tests/fixtures/kill-team-pictures.json')) as Record<Edition, Record<string, string>>;
const FOLDER = 'MINIS/kill-teams/', FACTIONS = 'MINIS/factions/', SINGLE = 'MINIS/operatives/';
const ALL = JSON.parse(read('kt-app/tools/books/site-pictures.json')) as Row[];
const ROWS = ALL.filter((r) => r.file.startsWith(FOLDER));
/** Every operative with a picked photograph: the file, and each card that shows it, as `shows` in the table writes them. */
const OPERATIVES: Record<string, string[]> = {
  'MINIS/operatives/daemonette-hornblower.jpg': ['kt18 chaos-daemons/156f-e491-3393-4fd8', 'kt21 CHAOS/DAEM/DETTE/HB'],
  'MINIS/operatives/daemonette-icon-bearer.jpg': ['kt18 chaos-daemons/2960-d0a6-7757-794b', 'kt21 CHAOS/DAEM/DETTE/IB'],
  'MINIS/operatives/cultist-champion.jpg': ['kt18 heretic-astartes/5af5-4c30-2a30-02bb', 'kt21 CHAOS/CSM/CC/CHA'],
  'MINIS/operatives/cultist-gunner.jpg': ['kt18 heretic-astartes/fbfb-6b86-a0fb-5600', 'kt21 CHAOS/CSM/CC/GNR'],
  'MINIS/operatives/plague-marine-gunner.jpg': ['kt18 death-guard/b751-39a0-8d76-ea16', 'kt21 CHAOS/DG/PM/GNR'],
  'MINIS/operatives/blue-horror.jpg': ['kt18 chaos-daemons/506b-bdff-15ca-69c2', 'kt21 CHAOS/DAEM/BH/BLUE'],
  'MINIS/operatives/brimstone-horrors.jpg': ['kt18 chaos-daemons/3e10-5811-8c26-6b73', 'kt21 CHAOS/DAEM/BH/BRIM'],
  'MINIS/operatives/loota.jpg': ['kt18 orks/6b76-a43f-6105-5e03', 'kt21 ORK/GSK/SPE/LOO'],
  'MINIS/operatives/loota-spanner.jpg': ['kt18 orks/ed83-4b83-7f92-099b', 'kt18 orks/026a-c710-eb0b-06f3', 'kt21 ORK/GSK/SPE/SPN'],
  'MINIS/operatives/deathleaper.jpg': ['kt18 tyranids/dd3b-d53c-f65a-0fb6'],
  'MINIS/operatives/ripper-swarm.jpg': ['kt24 SPEC-NPO/SPEC-NPO-TY-RS'],
  'MINIS/wyrmblade/sanctus-sniper.jpg': ['kt24 SPEC-NPO/SPEC-NPO-SNP'],
  'MINIS/operatives/metamorph-icon-bearer.jpg': ['kt21 TYR/BC/HM/IB'],
  'MINIS/operatives/acolyte-icon-bearer.jpg': ['kt21 TYR/BC/AH/IB'],
  'MINIS/operatives/atsumo-twinflame.jpg': ['kt18 tau-empire/b632-d7b8-09f0-da99', 'kt18 tau-empire/ffb5-d906-9b6e-d51c'],
  'BOOKS/tau-empire/mv1-gun-drone.jpg': ['kt21 TAU/HC/DRN/MV1', 'kt21 TAU/PF/PF/MV1', 'kt24 TAU-PF/TAU-PF-MV1'],
  'MINIS/operatives/marker-drone.jpg': ['kt18 tau-empire/0cfa-c4d3-6e31-166a', 'kt21 TAU/HC/DRN/MV7', 'kt21 TAU/PF/PF/MV7', 'kt24 TAU-PF/TAU-PF-MV7'],
  'MINIS/operatives/privateer-support-assets.jpg': ['kt21 IMP/ESS/ESS/PSA'],
  'MINIS/operatives/deathwatch-sergeant.jpg': ['kt18 deathwatch/3a43-b32d-507b-c8d3', 'kt21 IMP/SM/DW/SGT'],
  'MINIS/operatives/deathwatch-warrior.jpg': ['kt18 deathwatch/bdd0-e085-dacc-1f66', 'kt21 IMP/SM/DW/WAR'],
  'MINIS/operatives/deathwatch-fighter.jpg': ['kt21 IMP/SM/DW/FTR'],
  'MINIS/operatives/deathwatch-gunner.jpg': ['kt21 IMP/SM/DW/GNR'],
  'MINIS/operatives/deathwatch-heavy-gunner.jpg': ['kt18 deathwatch/c95f-1eae-da79-71af', 'kt21 IMP/SM/DW/HGNR'],
  'MINIS/operatives/deathwatch-veteran-gunner.jpg': ['kt18 deathwatch/fe35-3207-26cd-c3ce'],
  'MINIS/operatives/deathwatch-company-veteran.jpg': ['kt18 deathwatch/50e6-375c-f7a3-2a9d'],
  'MINIS/operatives/deathwatch-veteran-sergeant.jpg': ['kt18 deathwatch/e868-203a-914d-e11d'],
  'MINIS/operatives/black-shield.jpg': ['kt18 deathwatch/7bf0-9686-9554-6193'],
  'MINIS/operatives/gretchin.jpg': ['kt18 orks/92c6-fec5-4112-23bf', 'kt21 ORK/GSK/BOY/GRE'],
  'MINIS/operatives/plaguebearer-icon-bearer.jpg': ['kt18 chaos-daemons/f894-4ee0-0fe8-c2e1', 'kt21 CHAOS/DAEM/PB/IB'],
  'MINIS/operatives/acolyte-gunner.jpg': ['kt21 TYR/BC/AH/GNR'],
  'MINIS/operatives/metamorph-fighter.jpg': ['kt21 TYR/BC/HM/FTR'],
  'MINIS/operatives/metamorph-leader.jpg': ['kt21 TYR/BC/HM/LDR'],
  'MINIS/operatives/tyranid-warrior-leader.jpg': ['kt21 TYR/HF/TW/LDR'],
  'MINIS/operatives/exalted-champion.jpg': ['kt18 heretic-astartes/84a8-bc92-4068-06ac'],
  'MINIS/operatives/royal-warden.jpg': ['kt18 necrons/eff7-c84a-1e7e-ff51'],
  'MINIS/operatives/immortal-leader.jpg': ['kt21 NEC/TW/IMM/LDR'],
};
/** What the operatives showed whose photograph was on the site already: they have no row in the table that would hold it. */
const WAS = [
  ['TYR/WB/WB/SNP.jpg', '1fa7c91a78b46f5c8fa5f13e399d6256858e076039e1d8e0d0fd424a0c848877'],
  ['MINIS/xv26-stealth-battlesuits/mv15-gun-drone.jpg', '55f73494aede2e8d4064334e9dc1586cad467db269674bfc28766972269b9422'],
];
/** `importedAt` in data/index.json before the pictures changed: a device with these packs has the old pictures. */
const BEFORE: Record<string, string> = { 'kt18-battlescribe': '2026-12-27T22:28:51.899Z', 'kt24-ktdash': '2026-12-26T08:42:19.882Z' };

const bytes = (p: string) => readFileSync(new URL(`../../img/portraits/${p}`, import.meta.url));
const sha = (p: string) => createHash('sha256').update(bytes(p)).digest('hex');
const pack = (id: string) => JSON.parse(read(`data/${id}.json`)) as DataPack;
const shown = (p: DataPack) => Object.fromEntries(p.teams.map((t) => [t.id, t.portrait]));
/** Every operative's picture: `<team>/<operative>` in KT18 and KT24, faction/team/fire team/operative in KT21. */
function operatives(e: Edition): [string, string | undefined][] {
  if (e !== 'kt21') return pack(e === 'kt18' ? 'kt18-battlescribe' : 'kt24-ktdash').teams.flatMap((t) => t.operatives.map((o): [string, string | undefined] => [`${t.id}/${o.id}`, o.portrait]));
  const raw = parseKt21Data(read('data/kt21.js'));
  const app = new Map(convertKtdash21(raw).teams.flatMap((t) => t.operatives.map((o): [string, string | undefined] => [`${t.id}/${o.id}`, o.portrait])));
  type Team = { factionid: string; killteamid: string; fireteams: { fireteamid: string; operatives: { opid: string }[] }[] };
  return (raw.killteams as Team[]).flatMap((k) => k.fireteams.flatMap((f) => f.operatives.map(({ opid }): [string, string | undefined] =>
    [`${k.factionid}/${k.killteamid}/${f.fireteamid}/${opid}`, app.get(`${k.factionid}-${k.killteamid}/${f.fireteamid}-${opid}`)])));
}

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

test('kill team pictures: every operative\'s picture', () => {
  const now = Object.fromEntries((['kt18', 'kt21', 'kt24'] as const).flatMap((e) => operatives(e).map(([id, p]) => [`${e} ${id}`, p])));
  const list = readPictures();
  const local = visit(browser()).KTLocal as unknown as { opDefaultPortraitUrl(op: Record<string, string>): string };
  assert.equal(Object.values(OPERATIVES).flat().length, 57);
  for (const [file, cards] of Object.entries(OPERATIVES)) {
    for (const card of cards) {
      assert.equal(now[card], file, card);
      const [e, id] = card.split(' '), ids = id.split('/');
      if (e === 'kt21') {
        const [factionid, killteamid, fireteamid, opid] = ids;
        assert.equal(local.opDefaultPortraitUrl({ factionid, killteamid, fireteamid, opid }), `img/portraits/${file}`, `${card} on the old pages`);
      } else assert.equal(list[e as 'kt18' | 'kt24'][ids[0]].operatives[ids[1]], file, `${card} in the import list`);
    }
  }
  // The way back of those without a row
  for (const [was, sha256] of WAS) assert.equal(sha(was), sha256, was);
  // The table names the same cards, and no others
  const rows = ALL.filter((r) => r.file.startsWith(SINGLE));
  assert.deepEqual(Object.fromEntries(rows.map((r) => [r.file, r.shows.map((s) => `${s.edition} ${s.id}`).sort()])),
    Object.fromEntries(Object.entries(OPERATIVES).filter(([f]) => f.startsWith(SINGLE)).map(([f, cards]) => [f, [...cards].sort()])));
});

test('kill team pictures: the table and the folder', () => {
  const onDisk = [FOLDER, FACTIONS, SINGLE].flatMap((f) => readdirSync(new URL(`../../img/portraits/${f}`, import.meta.url)).map((name) => f + name));
  assert.deepEqual(onDisk.sort(), ALL.map((r) => r.file).sort());
  assert.equal(new Set(ALL.map((r) => r.sha256)).size, ALL.length, 'no two are the same');
  const shownBy = (e: Edition): [string, string | undefined][] => {
    const factions = e === 'kt21' ? convertKtdash21(parseKt21Data(read('data/kt21.js'))).factions : pack(e === 'kt18' ? 'kt18-battlescribe' : 'kt24-ktdash').factions;
    return [...Object.entries(PICTURES[e]), ...factions.map((f): [string, string | undefined] => [f.id, f.portrait]), ...operatives(e)];
  };
  const shows = { kt18: shownBy('kt18'), kt21: shownBy('kt21'), kt24: shownBy('kt24') };
  for (const r of ALL) {
    const b = bytes(r.file);
    const { markers, size } = jpeg(b);
    // A single operative is a finished picture, kept at its own size; the others are cut to one shape
    if (r.file.startsWith(SINGLE)) assert.ok(r.kind === 'whole' && !r.frame, `${r.file}: a whole picture`);
    else assert.deepEqual(size, [900, 600], r.file);
    assert.ok(b.length <= 200_000, `${r.file}: ${b.length} bytes`);
    assert.deepEqual(markers.filter((m) => m === 0xe1 || m === 0xfe), [], `${r.file}: Exif or a comment`);
    assert.equal(sha(r.file), r.sha256, `${r.file} is not the picture of its row`);
    const teams = (['kt18', 'kt21', 'kt24'] as const).flatMap((e) => shows[e].filter(([, p]) => p === r.file).map(([id]) => `${e} ${id}`));
    assert.deepEqual(r.shows.map((s) => `${s.edition} ${s.id}`).sort(), teams.sort(), `${r.file}: who shows it`);
  }
  const files = new Set(ALL.map((r) => r.file));
  for (const [, p] of Object.values(shows).flat()) assert.ok(!p || ![FOLDER, FACTIONS, SINGLE].some((f) => p.startsWith(f)) || files.has(p), `${p} has no row`);
});

test('kill team pictures: the way back stays', () => {
  const none: string[] = [];
  for (const s of ALL.flatMap((r) => r.shows)) {
    if (s.was === null) none.push(`${s.edition} ${s.id}`);
    else assert.equal(sha(s.was), s.wasSha256, `${s.edition} ${s.id}: ${s.was}`);
  }
  assert.deepEqual(none, ['kt21 IMP/ESS/ESS/PSA'], 'the cards that had no picture');
});

test('kill team pictures: devices fetch the packs again', () => {
  const index = JSON.parse(read('data/index.json')) as { id: string; importedAt: string }[];
  assert.deepEqual(index.map((e) => e.id).sort(), Object.keys(BEFORE));
  for (const e of index) {
    assert.ok(e.importedAt > BEFORE[e.id], `${e.id}: ${e.importedAt} is not later, so a device that has the site keeps the old pictures`);
    assert.equal(pack(e.id).source.importedAt, e.importedAt, e.id);
  }
});

/** One title, several numbers: "White Dwarf 341, 361 and 393" becomes "White Dwarf 341; White Dwarf 361; White Dwarf 393" */
const spelled = (said: string) => said.replace(/(White Dwarf|Warhammer Visions) (\d+(?:, \d+)*(?: and \d+)?)/g, (_, title: string, numbers: string) => numbers.split(/, | and /).map((n) => `${title} ${n}`).join('; '));
/** A book by its whole name: "White Dwarf 41" is not named by "White Dwarf 412". */
const names = (said: string, book: string) => new RegExp(`${book.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?!\\d)`).test(spelled(said));

test('kill team pictures: the credits name every book', () => {
  for (const f of ['about.html', 'kt-app/src/ui/screens/Settings.tsx']) {
    const said = /Photos of kill teams, in all editions[^.]*\./.exec(read(f).replace(/\s+/g, ' '))?.[0];
    assert.ok(said, `${f}: no sentence on the photos of kill teams`);
    for (const book of new Set(ROWS.flatMap((r) => r.book))) assert.ok(names(said, book), `${f}: ${book}`);
  }
});

test('kill team pictures: the credits name every source of the single operatives', () => {
  const books = new Set(ALL.filter((r) => r.file.startsWith(SINGLE)).flatMap((r) => r.book));
  const painters = new Set(ALL.flatMap((r) => r.painter ?? []));
  assert.ok(books.size > 5, 'the table names books');
  assert.ok(painters.size > 1, 'the table names painters');
  for (const f of ['about.html', 'kt-app/src/ui/screens/Settings.tsx', 'README.md']) {
    const said = /Photos of single operatives.*?already on this site\)\./.exec(read(f).replace(/\s+/g, ' '))?.[0];
    assert.ok(said, `${f}: nothing on the photos of single operatives`);
    // The sentence on the painters names two books again: the list of the sources must name them itself
    const sources = said.replace(/[^.]*\bpainted by\b[^.]*\./, '');
    for (const book of books) assert.ok(names(sources, book), `${f}: ${book}`);
    for (const painter of painters) assert.ok(said.includes(painter), `${f}: ${painter}`);
  }
});
