// Import your own Kill Team data into public/data so the app can load it offline.
//
//   npm run import -- --kt18 "C:\Users\you\BattleScribe\data\Warhammer 40,000 Kill Team (2018)"
//                     --ktdash "C:\Users\you\Downloads\ktdash-2\ktdash-offline"
//                     --ktdash24 <folder with clones of vjosset/ktdash-v4-public and vjosset/killteamjson>
//                     --kt24-ocr data-raw/kt24-ocr
//                     --portraits <clone of vjosset/ktdash>   (copies the pictures this site lacks; also redoes those of the packs in the output)
//                     --no-images   (map data without copying the map pictures)
//                     --prices <BattleScribe KT2018 folder>   (only the points of the KT18 pack in the output folder, without a fresh import)
//                     --cards   (puts the cards of kt18-cards.json into the KT18 pack of the output folder, without a fresh import)
//                     --models   (puts the models of kt18-models.json right in the KT18 pack of the output folder, without a fresh import)
//                     --names   (puts the names of kt24-names.json right in the KT24 pack of the output folder, without a fresh import)
//                     --texts <kt18, kt21 or kt24>   (puts the texts of kt18-texts.json, kt21-texts.json or kt24-texts.json right in the output folder, without a fresh import;
//                                                   kt24 also puts in the numbers and weapons of kt24-models.json and the rules of kt24-rules.json)
//                     --no-texts   (an import without those corrections, the cards of kt18-cards.json, the models of kt18-models.json and kt24-models.json and the rules of kt24-rules.json, for a source that is only a part: the tests)
//
// Any subset of flags works. Output: public/data/<pack>.json plus public/data/index.json.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import type { DataPack, MapsPack, PackIndexEntry } from '../../src/core/types.ts';
import { importKt18Catalogs } from './battlescribe18.ts';
import { importKtdash24 } from './ktdash24.ts';
import { importKtdash21 } from './ktdash21.ts';
import { importKt24Ocr } from './kt24ocr.ts';
import { importKtdashMaps } from './maps.ts';
import { withOwnCards } from './kt18-cards.ts';
import { withRightModels } from './kt18-models.ts';
import { withPricesOf, withRightPrices } from './kt18-prices.ts';
import { withRightKt24Models } from './kt24-models.ts';
import { withRightNames } from './kt24-names.ts';
import { withOwnRules } from './kt24-rules.ts';
import { copyPictures, withPictures } from './portraits.ts';
import { correctKt21File, withRightTexts } from './texts.ts';

function arg(name: string): string | undefined {
  const i = process.argv.indexOf(`--${name}`);
  if (i < 0) return undefined;
  const value = process.argv[i + 1];
  if (!value || value.startsWith('--')) throw new Error(`--${name} needs a folder after it`);
  return value;
}

const out = resolve(arg('out') ?? 'public/data');
mkdirSync(out, { recursive: true });
const indexPath = join(out, 'index.json');
const index: PackIndexEntry[] = existsSync(indexPath) ? JSON.parse(readFileSync(indexPath, 'utf8')) as PackIndexEntry[] : [];

function save(entry: PackIndexEntry, body: DataPack | MapsPack) {
  writeFileSync(join(out, entry.file), JSON.stringify(body));
  const i = index.findIndex((e) => e.id === entry.id);
  if (i >= 0) index[i] = entry;
  else index.push(entry);
  const counts = 'maps' in body ? `${body.maps.length} maps` : `${entry.teams} kill teams, ${entry.operatives} operatives`;
  console.log(`✔ ${entry.title}: ${counts} -> ${entry.file}`);
}

function dataEntry(p: DataPack): PackIndexEntry {
  return {
    id: p.id, edition: p.edition, kind: 'data', title: p.title, file: `${p.id}.json`,
    teams: p.teams.length, operatives: p.teams.reduce((a, t) => a + t.operatives.length, 0),
    importedAt: p.source.importedAt,
  };
}

const saved = new Set<string>();
/** What every pack gets before it is written: our own corrections of the texts, our own cards and rules, the pictures. */
const finished = (p: DataPack): DataPack => withPictures(process.argv.includes('--no-texts') ? p : withOwnRules(withRightKt24Models(withOwnCards(withRightModels(withRightTexts(p))))));
function savePack(p: DataPack) {
  const pack = finished(p);
  saved.add(pack.id);
  save(dataEntry(pack), pack);
}

const kt18 = arg('kt18');
if (kt18) {
  const pack = withRightPrices(importKt18Catalogs(kt18));
  savePack(pack);
}

const prices = arg('prices');
if (prices) {
  const pack = JSON.parse(readFileSync(join(out, 'kt18-battlescribe.json'), 'utf8')) as DataPack;
  const next = withPricesOf(pack, withOwnCards(withRightModels(withRightTexts(withRightPrices(importKt18Catalogs(prices))))));
  if (isDeepStrictEqual(next, pack)) console.log('✔ prices: nothing to put right');
  else savePack({ ...next, source: { ...next.source, importedAt: new Date().toISOString() } });
}

// Two names for one thing: finished() puts in all our own corrections, whichever is asked for
const own18 = ['--cards', '--models'].some((flag) => process.argv.includes(flag));
if (own18) {
  const pack = JSON.parse(readFileSync(join(out, 'kt18-battlescribe.json'), 'utf8')) as DataPack;
  if (JSON.stringify(finished(pack)) === JSON.stringify(pack)) console.log('✔ models and cards: nothing to put right');
  else savePack({ ...pack, source: { ...pack.source, importedAt: new Date().toISOString() } });
}

const ktdash = arg('ktdash');
if (ktdash) {
  const dataFile = existsSync(join(ktdash, 'data', 'kt21.js')) ? join(ktdash, 'data', 'kt21.js') : ktdash;
  const pack = importKtdash21(dataFile);
  savePack(pack);
  if (existsSync(join(ktdash, 'data', 'maps.js'))) {
    const maps = importKtdashMaps(ktdash, process.argv.includes('--no-images') ? undefined : resolve(out, '..', 'maps'));
    save({ id: maps.id, kind: 'maps', title: 'Killzone maps (KTDash)', file: `${maps.id}.json`, importedAt: maps.source.importedAt }, maps);
  }
}

const ktdash24 = arg('ktdash24');
if (ktdash24) {
  const pack = withRightNames(importKtdash24(ktdash24));
  savePack(pack);
}

const names = process.argv.includes('--names');
if (names) {
  const pack = JSON.parse(readFileSync(join(out, 'kt24-ktdash.json'), 'utf8')) as DataPack;
  const next = withRightNames(pack);
  if (JSON.stringify(next) === JSON.stringify(pack)) console.log('✔ names: nothing to put right');
  else savePack({ ...next, source: { ...next.source, importedAt: new Date().toISOString() } });
}

const texts = arg('texts');
if (texts === 'kt21') console.log(correctKt21File(join(out, 'kt21.js')) ? '✔ texts: kt21.js put right' : '✔ texts: nothing to put right');
else if (texts === 'kt18' || texts === 'kt24') {
  // The descriptions of the Kill Team 2018 factions come from data/kt21.js, so savePack brings those along
  const pack = JSON.parse(readFileSync(join(out, texts === 'kt18' ? 'kt18-battlescribe.json' : 'kt24-ktdash.json'), 'utf8')) as DataPack;
  if (JSON.stringify(finished(pack)) === JSON.stringify(pack)) console.log('✔ texts: nothing to put right');
  else savePack({ ...pack, source: { ...pack.source, importedAt: new Date().toISOString() } });
} else if (texts) throw new Error('--texts needs kt18, kt21 or kt24 after it');

const kt24 = arg('kt24-ocr');
if (kt24) {
  const pack = importKt24Ocr(kt24);
  savePack(pack);
}

const portraits = arg('portraits');
if (portraits) {
  console.log(`✔ ${copyPictures(portraits)} new pictures -> img/portraits`);
  for (const e of index.filter((x) => x.kind === 'data' && !saved.has(x.id))) {
    const pack = JSON.parse(readFileSync(join(out, e.file), 'utf8')) as DataPack;
    const next = withPictures(pack);
    if (JSON.stringify(next) !== JSON.stringify(pack)) savePack({ ...next, source: { ...next.source, importedAt: new Date().toISOString() } });
  }
}

writeFileSync(indexPath, JSON.stringify(index, null, 2));
if (!kt18 && !ktdash && !ktdash24 && !kt24 && !portraits && !own18 && !names && !texts && !prices) {
  console.log('Nothing to import. Pass --kt18 <BattleScribe KT2018 folder>, --ktdash <ktdash-offline folder>, --ktdash24 <folder>, --kt24-ocr <folder>, --portraits <folder>, --prices <BattleScribe KT2018 folder>, --cards, --models, --names and/or --texts <edition>.');
  process.exitCode = 1;
}
