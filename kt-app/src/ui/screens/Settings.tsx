// KTDash's Settings page, laid out like the one of its KT21 pages (../settings.html), with the settings that fit each edition's rules.
import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { db } from '../../core/db.ts';
import { aboutMB, allPictures, PAINTING_BYTES, pictureStatus, PORTRAIT_BYTES } from '../../core/pictures.ts';
import type { AnySetting, SettingGroup, Settings } from '../../core/settings.ts';
import { TEXT_SIZES } from '../../core/textSize.ts';
import { EDITION_LABEL, type DataPack, type Edition } from '../../core/types.ts';
import { importPackFile, restoreBackup, syncBundledPacks } from '../../data/packs.ts';
import { ruleset } from '../../rulesets/index.ts';
import { figureWords } from '../../rulesets/words.ts';
import { HOSTED, ROOT } from '../../site.ts';
import { useApp } from '../../store/appStore.ts';
import { pageHref } from '../../store/links.ts';
import { announceMatch, useMatch } from '../../store/matchStore.ts';
import { addOnShown, chooseTextSize, setPlayerName, setSetting, showAddOn, usePlayerName, useSettings, useTextSize } from '../../store/settings.ts';
import { saveBackup } from '../components/Keep.tsx';
import { ScreenOnSetting } from '../components/ScreenOn.tsx';
import { Badge, Button, Checkbox, Halves, Icon, Select, TitleBar, ask, pickFiles } from '../components/ui.tsx';
import { useTitle } from '../hooks.ts';
import { lookForWorker, paintingAddress, portraitAddress, removePictures, saveRow, showRow, usePictures } from '../offline.ts';
import { SourceLink } from './Factions.tsx';

const GROUPS: { id: SettingGroup; title: string; spot: string; note?: string }[] = [
  { id: 'display', title: 'Display', spot: 'display' },
  { id: 'game', title: 'Game Options', spot: 'game-options' },
  { id: 'dashboard', title: 'Play Defaults', spot: 'dashboard-defaults', note: 'For the games you start from now on.' },
];

function Player() {
  const saved = usePlayerName();
  const notify = useApp((s) => s.notify);
  const [name, setName] = useState(saved);
  useEffect(() => setName(saved), [saved]);
  return (
    <>
      <h2 className="pt-2" id="player">Player</h2>
      <form className="m-2 pb-3" onSubmit={(e) => { e.preventDefault(); setPlayerName(name); notify('Player name saved.'); }}>
        <h5><label htmlFor="player-name">Player Name</label></h5>
        Your name in new games. It is the same in every edition.
        <div className="input-group mt-1" style={{ maxWidth: 360 }}>
          <input id="player-name" type="text" className="form-control" maxLength={40} value={name} placeholder="Player 1" onChange={(e) => setName(e.target.value)} />
          <button type="submit" className="btn btn-primary">Save</button>
        </div>
      </form>
    </>
  );
}

function Setting({ edition, def, settings }: { edition: Edition; def: AnySetting; settings: Settings }) {
  const options = def.options as { value: string | number | boolean; label: string; icon?: string }[];
  const value = settings[def.key];
  if (options.some((o) => o.icon)) {
    // A switch works with words. What is stored is the option's own value: the word 'false' would be thrown away as unknown when it is next read
    const half = (o: (typeof options)[number]) => ({ value: String(o.value), label: o.label });
    return (
      <div className="col-12 col-md-6 p-0 pe-md-3 pb-4">
        <h5>{def.title}</h5>
        {def.about}
        <div className="pt-2">
          <Halves
            fill label={def.title} value={String(value)} options={[half(options[0]), half(options[1])]}
            onChange={(word) => setSetting(edition, def.key, options.find((o) => String(o.value) === word)!.value)}
          />
        </div>
      </div>
    );
  }
  return (
    <div className="col-12 col-md-6 p-0 pe-md-3 pb-4">
      <div className="d-flex align-items-center gap-3 pb-1">
        <h5 className="m-0">{def.title}</h5>
        <Select label={def.title} hideLabel value={value as string | number | boolean} options={options} onChange={(v) => setSetting(edition, def.key, v)} />
      </div>
      {def.about}
    </div>
  );
}

/** For every page of the app, and kept on this device only. */
export function TableSize() {
  return (
    <div className="col-12 col-md-6 p-0 pe-md-3 pb-4">
      <div className="d-flex flex-wrap align-items-center gap-3 pb-1">
        <h5 className="m-0">Table Size</h5>
        <Select hideLabel label="Table Size" className="w-auto" value={useTextSize()} options={TEXT_SIZES} onChange={chooseTextSize} />
      </div>
      How large the letters are. Same as Device follows the text size set on your iPhone or iPad. The older Kill Team 2021 pages keep their size.
    </div>
  );
}

/** The expansions of the Rules page, which has the same checkboxes. */
function Expansions({ edition }: { edition: Edition }) {
  const { addOns } = ruleset(edition).rules;
  const [on, setOn] = useState(() => new Set(addOns.map((a) => a.id).filter((a) => addOnShown(edition, a))));
  if (!addOns.length) return null;
  const set = (id: string, show: boolean) => {
    showAddOn(edition, id, show);
    setOn((x) => new Set(show ? [...x, id] : [...x].filter((y) => y !== id)));
  };
  return (
    <div className="col-12 col-md-6 p-0 pe-md-3 pb-4">
      <h5>Expansions</h5>
      Which add-ons the Rules page shows.
      <div className="d-flex flex-wrap gap-3 pt-1">
        {addOns.map((a) => <Checkbox key={a.id} checked={on.has(a.id)} onChange={(v) => set(a.id, v)}>{a.label}</Checkbox>)}
      </div>
    </div>
  );
}

function EditionSettings({ edition }: { edition: Edition }) {
  const settings = useSettings(edition);
  // The random names come from KTDash, so only the published site has them
  const defs = ruleset(edition).settings.filter((d) => HOSTED || d.key !== 'randomNames');
  return GROUPS.map((g) => {
    const own = defs.filter((d) => d.group === g.id);
    if (!own.length) return null;
    return (
      <section key={g.id} id={g.spot}>
        <h2 className="line-top-light pt-2">{g.title}</h2>
        {g.note && <p className="mx-2 mb-2 greytext">{g.note}</p>}
        <div className="row m-2">
          {g.id === 'display' && <TableSize />}
          {g.id === 'display' && <ScreenOnSetting />}
          {own.map((d) => <Setting key={d.key} edition={edition} def={d} settings={settings} />)}
          {g.id === 'game' && <Expansions edition={edition} />}
        </div>
      </section>
    );
  });
}

const watchConnection = (changed: () => void) => {
  window.addEventListener('online', changed);
  window.addEventListener('offline', changed);
  return () => { window.removeEventListener('online', changed); window.removeEventListener('offline', changed); };
};

/** One list of pictures: its size, how many are on the device, and the button that saves them. */
function PictureRow({ id, title, urls, bytesEach }: { id: string; title: string; urls: string[]; bytesEach: number }) {
  const able = usePictures((s) => s.able);
  const removing = usePictures((s) => s.removing);
  const row = usePictures((s) => s.rows[id]);
  const online = useSyncExternalStore(watchConnection, () => navigator.onLine);
  useEffect(() => showRow(id, urls, bytesEach), [id, urls, bytesEach]);
  const again = !!row && row.phase !== 'idle' && row.phase !== 'saving';
  return (
    <div className="pb-3">
      <h5>{title}: {urls.length} pictures, about {aboutMB(urls.length, bytesEach)} MB</h5>
      <div aria-live={row?.phase === 'saving' ? 'off' : 'polite'}>{!able ? 'Getting ready…' : row ? pictureStatus(row, online) : '…'}</div>
      <Button
        className="btn-wide" onClick={() => saveRow(id)}
        disabled={!able || removing || !online || !row || row.kept === null || row.kept >= row.total || row.phase === 'saving'}
      >
        {again ? 'Try Again' : 'Save All'}
      </Button>
    </div>
  );
}

/** The pictures that are not saved by themselves. The published site's service worker keeps them, so only that build has this. */
function PicturesForOffline({ edition, packs }: { edition: Edition; packs: DataPack[] | undefined }) {
  const able = usePictures((s) => s.able);
  const busy = usePictures((s) => s.removing || Object.values(s.rows).some((r) => r.phase === 'saving'));
  const online = useSyncExternalStore(watchConnection, () => navigator.onLine);
  const [photos, setPhotos] = useState<string[]>();
  useEffect(() => {
    lookForWorker();
    // Not at the top of this file: the list is long, and everyone loads this file first
    import('../../data/presets/photos.ts').then((m) => setPhotos(m.photoFiles().map(paintingAddress))).catch((e: unknown) => console.warn('No list of the Painting photos', e));
  }, []);
  const portraits = useMemo(() => allPictures((packs ?? []).filter((p) => p.edition === edition)).map(portraitAddress), [packs, edition]);
  const remove = async () => {
    if (await ask({
      title: 'Remove every picture saved for offline, of all editions and Painting?', body: 'Maps you have opened, rosters, games and schemes stay.',
      yes: 'Remove', no: 'Keep It', danger: true,
    })) void removePictures();
  };
  return (
    <>
      <h2 className="line-top-light pt-2" id="pictures">Pictures for Offline</h2>
      <div className="m-2 kt-pictures">
        <p className="kt-prose">
          The Factions pictures and those of your own teams are saved automatically. Here you save the rest, for when there is no connection.
        </p>
        {able === false ? <p>Pictures can't be saved in this browser.</p> : (
          <>
            {portraits.length > 0 && <PictureRow key={edition} id={edition} title={`Every picture of ${EDITION_LABEL[edition]}`} urls={portraits} bytesEach={PORTRAIT_BYTES} />}
            {photos && <PictureRow id="painting" title="Every Painting photo" urls={photos} bytesEach={PAINTING_BYTES} />}
            <Button className="btn-wide" onClick={remove} disabled={!able || busy || !online}>Remove Saved Pictures</Button>
          </>
        )}
        <p className="small pt-2">
          <a href={`${pageHref({ edition: 'kt21', page: 'settings' })}#pictures`}>Kill Team 2021 pictures are saved on its own Settings page</a>
        </p>
      </div>
      <br />
    </>
  );
}

export function SettingsScreen({ edition, id }: { edition: Edition; id?: string }) {
  const notify = useApp((s) => s.notify);
  const stored = useLiveQuery(() => db.packs.toArray(), []);
  const packs = stored ?? [];
  const maps = useLiveQuery(() => db.maps.toArray(), []) ?? [];
  const counts = useLiveQuery(async () => ({ rosters: await db.rosters.count(), games: await db.matches.count(), edits: await db.overrides.count(), schemes: await db.schemes.count() }), []);
  useTitle('Settings');
  const loaded = !!stored; // until then the page is too short to get there
  const route = useApp((s) => s.route); // a new one each time, also when the same address is gone to again
  useEffect(() => { if (id && loaded && !useApp.getState().returning) document.getElementById(id)?.scrollIntoView({ behavior: 'instant' }); }, [route, id, loaded]);
  const reload = async () => {
    const { changed, failed } = await syncBundledPacks(true);
    const missed = failed.length ? `Could not load ${failed.join(', ')}. Check your connection and try again.` : '';
    notify(changed.length ? [`Reloaded: ${changed.join(', ')}.`, missed].join(' ').trim() : missed || (HOSTED ? 'The data could not be loaded. Check your connection and try again.' : 'No bundled data found in data/index.json. Run npm run import first.'), !changed.length || !!missed);
  };
  const importFiles = async () => {
    const results: string[] = [];
    let failed = false;
    for (const f of await pickFiles(true)) results.push(await importPackFile(f).catch((e: Error) => { failed = true; return `${f.name} not imported: ${e.message}`; }));
    if (results.length) notify(results.join(' · '), failed);
  };
  const restore = async () => {
    const [f] = await pickFiles();
    if (!f) return;
    try {
      const done = await restoreBackup(f);
      useMatch.getState().close(); // the open game may be an older or newer copy of a restored one
      announceMatch();
      notify(done, done.includes('Left out, because damaged'));
    } catch (e) {
      notify(`Restore failed: ${(e as Error).message}`, true);
    }
  };
  return (
    <>
      <TitleBar icon="cogs">Settings</TitleBar>
      <div className="container kt-links">
        <Player />
        <EditionSettings edition={edition} />
        <h2 className="line-top-light pt-2" id="backup">Backup &amp; Restore</h2>
        <div className="m-2">
          <p className="kt-prose">
            Your rosters, games, datacard edits, colour schemes and settings are saved in this browser only. Clearing the browser's site data removes them, so keep a
            backup file somewhere safe. A backup file also moves them to another device or browser.
            {HOSTED && <> KT21 rosters are not in it: they have <a href={`${ROOT}settings.html#backup`}>their own backup</a>. On an iPhone or iPad, <a href={`${ROOT}about.html#home-screen`}>add KT Primer to your Home Screen</a>, or Safari can delete them.</>}
          </p>
          <div className="offline-box">
            <span className="offline-stat"><strong>{counts?.rosters ?? '…'}</strong> rosters</span>
            <span className="offline-stat"><strong>{counts?.games ?? '…'}</strong> games</span>
            <span className="offline-stat"><strong>{counts?.edits ?? '…'}</strong> datacard edits</span>
            <span className="offline-stat"><strong>{counts?.schemes ?? '…'}</strong> colour schemes</span>
          </div>
          <Button className="btn-wide" onClick={saveBackup}><Icon name="save" /> Save Backup File</Button>{' '}
          <Button className="btn-wide" onClick={restore}><Icon name="undo-alt" /> Restore Backup</Button>
        </div>
        <br />
        {HOSTED && <PicturesForOffline edition={edition} packs={stored} />}
        <h2 className="line-top-light pt-2" id="data">Game Data</h2>
        <div className="m-2">
          {packs.map((p) => {
            const ops = p.teams.reduce((a, t) => a + t.operatives.length, 0);
            const review = p.teams.reduce((a, t) => a + t.operatives.filter((o) => o.needsReview).length, 0);
            return (
              <p key={p.id}>
                <span className="h5 cinzel">{EDITION_LABEL[p.edition]}</span><br />
                {p.teams.length} kill team{p.teams.length === 1 ? '' : 's'} and {ops} {figureWords(p.edition).ops}. {review > 0 && <Badge tone="warn">{review} to check vs cards</Badge>}<br />
                <span className="small greytext">{p.title} · <SourceLink source={p.source} /> · {p.source.importedAt.slice(0, 10)}</span>
                {!HOSTED && p.source.kind !== 'sample' && (
                  <>
                    {' '}<Button
                      small kind="danger"
                      onClick={async () => {
                        const body = 'Rosters using it will show as missing until you import it again. Bundled packs come back when the app restarts.';
                        if (await ask({ title: `Remove ${p.title}?`, body, yes: 'Remove', no: 'Keep It', danger: true })) await db.packs.delete(p.id);
                      }}
                    >
                      Remove
                    </Button>
                  </>
                )}
              </p>
            );
          })}
          {maps.map((m) => <p key={m.id}><span className="h5 cinzel">Maps</span><br />{m.maps.length} maps · {m.source.label}</p>)}
          <Button className="btn-wide" onClick={reload}><Icon name="sync-alt" /> {HOSTED ? 'Reload Data' : 'Reload Bundled Data'}</Button>{' '}
          {!HOSTED && <Button className="btn-wide" onClick={importFiles}><Icon name="file-import" /> Import Data Packs</Button>}
          {HOSTED ? (
            <p className="pt-3 kt-credits">
              The KT24 data is the work of vjosset, who makes <a href="https://ktdash.app">KTDash</a>. The KT18 data comes from the BattleScribe
              catalogues of BSData. The photos of painted miniatures come from Games Workshop's free Kill Team downloads, its books and its magazines, the other portraits from
              KTDash. The pictures of Imperium, Orks and Necrons are photos from Games Workshop's Novitiates and Wrecka Krew team rules and its
              Joint Ops: Tomb World mission pack. The pictures of Chaos and the Aeldari are photos from White Dwarf 469 and 498. The pictures of the T'au,
              the Tyranids and the Leagues of Votann are photos from Warhammer Visions 22 and 27 and White Dwarf 516. Photos of kill teams, in all
              editions, also come from Games Workshop's team rules for Angels of Death, Blades of Khaine, Blooded, Brood Brothers, Canoptek Circle,
              Celestian Insidiants, Chaos Cult, Corsair Voidscarred, Death Korps, Deathwatch, Elucidian Starstriders, Exaction Squad, Exodite Dragon
              Masters, Farstalker Kinband, Fellgor Ravagers, Gellerpox Infected, Hand of the Archon, Hearthkyn Salvagers, Hernkyn Yaegirs, Hierotek
              Circle, Hunter Clade, Imperial Navy Breachers, Inquisitorial Agents, Kasrkin, Kommandos, Legion of the Damned, Legionaries, Mandrakes,
              Murderwing, Nemesis Claw, Nobz Mob, Novitiates, Pathfinders, Phobos Strike Team, Ratlings, Scout Squad, Spectre Squad,
              Tempestus Aquilon, Vespid Stingwings, Void-Dancer Troupe, Warp Coven, Wolf Scouts, Wrecka Krew, Wyrmblade and XV26 Stealth Battlesuits, from its Terror on Devlan and
              Joint Ops: Tomb World mission packs, White Dwarf 409, 412, 420, 427, 447, 452, 462, 489 and 505, Warhammer Visions 18 and 30, Codex:
              Chaos Daemons (7th edition) and the Blackstone Fortress: Escalation booklet. Photos of single operatives also come from White Dwarf 341,
              361, 393, 410, 413, 419, 424 and 456, Warhammer Visions 17, 22 and 29, the weekly White Dwarf 13, Codex: Orks (4th edition), Codex:
              Adepta Sororitas (6th edition, digital), Codex: Astra Militarum (6th edition), Codex: Chaos Daemons (7th edition), Codex: Deathwatch
              (7th edition), Codex: Orks (7th edition), Codex: Space Marines (7th edition), Codex: Chaos Space Marines (8th edition), Codex: Necrons
              (9th edition), Codex: Genestealer Cults (10th edition), Codex: Necrons (10th edition), the Battlefleet Gothic rulebook, the Hierotek
              Circle team rules and the T'au Empire Combat Patrol rules. The light cruiser was painted by its designer, Dave Andrews (Battlefleet
              Gothic rulebook), the Acolyte Hybrid Gunner and the Hybrid Metamorph Leader by Tom Winstone (White Dwarf 424), and the Battle Sister
              Icon Bearer by Damien Tomasina (White Dwarf 456). The Acolyte Hybrid Icon Bearer is completed from several photographs (Kill Team:
              Compendium, White Dwarf 411 and a photo already on this site). Operatives without a picture of
              their own show the closest one. The paint colours are approximations, most of
              them measured from the <a href="https://taleofpainters.com/paint-swatches/">paint swatches</a> of Stahly, the others based on
              the makers' charts and the databases <a href="https://github.com/Arcturus5404/miniature-paints">miniature-paints</a> by Rick Fleuren,{' '}
              <a href="https://github.com/paintcommons/catalog">Paint Commons</a>, <a href="https://github.com/s10-steve/paintdex">Paintdex</a> and{' '}
              <a href="https://github.com/alexparlett/hobby-desk-data">Hobby Desk</a> by Alex Parlett (<a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>,
              adapted). The painting recipes come from White Dwarf, Games Workshop's books and the guides of{' '}
              <a href="https://www.patreon.com/elminiaturista">Elminiaturista</a> and <a href="https://www.patreon.com/nrmpaint">NRM Paint</a>, and so do the photos
              of the painted models. To correct a datacard, use its <Icon name="edit" /> button; your corrections are kept on this device.
            </p>
          ) : (
            <>
              <h5 className="pt-3">Importing Your Data</h5>
              <ol>
                <li>KT18: <code>npm run import -- --kt18 "…\BattleScribe\data\Warhammer 40,000 Kill Team (2018)"</code></li>
                <li>KT21 + maps: <code>npm run import -- --ktdash "…\Downloads\ktdash-2\ktdash-offline"</code></li>
                <li>KT24: run <code>tools/kt24_ocr.py</code> on your deck PDFs, then <code>npm run import -- --kt24-ocr data-raw/kt24-ocr</code></li>
                <li>Rebuild or restart the dev server, then use Reload Bundled Data.</li>
              </ol>
            </>
          )}
        </div>
      </div>
    </>
  );
}
