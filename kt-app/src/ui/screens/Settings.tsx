// KTDash's Settings page: backup and game data. KTDash's own display settings are for its KT21 pages.
import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect } from 'react';
import { db } from '../../core/db.ts';
import { EDITION_LABEL } from '../../core/types.ts';
import { importPackFile, restoreBackup, syncBundledPacks } from '../../data/packs.ts';
import { HOSTED, ROOT } from '../../site.ts';
import { useApp } from '../../store/appStore.ts';
import { announceMatch, useMatch } from '../../store/matchStore.ts';
import { saveBackup } from '../components/Keep.tsx';
import { Badge, Button, Icon, TitleBar, pickFiles } from '../components/ui.tsx';
import { useTitle } from '../hooks.ts';
import { SourceLink } from './Factions.tsx';

export function SettingsScreen({ id }: { id?: string }) {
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
    notify(changed.length ? [`Reloaded: ${changed.join(', ')}.`, missed].join(' ').trim() : missed || (HOSTED ? 'The data could not be loaded. Check your connection and try again.' : 'No bundled data found in data/index.json. Run npm run import first.'));
  };
  const importFiles = async () => {
    const results: string[] = [];
    for (const f of await pickFiles(true)) results.push(await importPackFile(f).catch((e: Error) => `${f.name} not imported: ${e.message}`));
    if (results.length) notify(results.join(' · '));
  };
  const restore = async () => {
    const [f] = await pickFiles();
    if (!f) return;
    try {
      const done = await restoreBackup(f);
      useMatch.getState().close(); // the open game may be an older or newer copy of a restored one
      announceMatch();
      notify(done);
    } catch (e) {
      notify(`Restore failed: ${(e as Error).message}`);
    }
  };
  return (
    <>
      <TitleBar icon="cogs">Settings</TitleBar>
      <div className="container">
        <h2 className="pt-2" id="backup">Backup &amp; Restore</h2>
        <div className="m-2">
          <p>
            Your rosters, games, datacard edits and colour schemes are saved in this browser only. Clearing the browser's site data removes them, so keep a
            backup file somewhere safe. A backup file also moves them to another device or browser.
            {HOSTED && <> KT21 rosters are not in it: they have <a href={`${ROOT}settings.html#backup`}>their own backup</a>. On an iPhone or iPad, <a href={`${ROOT}about.html#home-screen`}>add KTDash to your Home Screen</a>, or Safari can delete them.</>}
          </p>
          <div className="offline-box">
            <span className="offline-stat"><strong>{counts?.rosters ?? '…'}</strong> rosters</span>
            <span className="offline-stat"><strong>{counts?.games ?? '…'}</strong> games</span>
            <span className="offline-stat"><strong>{counts?.edits ?? '…'}</strong> datacard edits</span>
            <span className="offline-stat"><strong>{counts?.schemes ?? '…'}</strong> colour schemes</span>
          </div>
          <Button kind="primary" className="btn-wide" onClick={saveBackup}><Icon name="save" /> Save Backup File</Button>{' '}
          <Button className="btn-wide" onClick={restore}><Icon name="undo-alt" /> Restore Backup</Button>
        </div>
        <br />
        <h2 className="line-top-light pt-2" id="data">Game Data</h2>
        <div className="m-2">
          {packs.map((p) => {
            const ops = p.teams.reduce((a, t) => a + t.operatives.length, 0);
            const review = p.teams.reduce((a, t) => a + t.operatives.filter((o) => o.needsReview).length, 0);
            return (
              <p key={p.id}>
                <span className="h5 cinzel">{EDITION_LABEL[p.edition]}</span><br />
                {p.teams.length} kill team{p.teams.length === 1 ? '' : 's'} and {ops} operatives. {review > 0 && <Badge tone="warn">{review} to check vs cards</Badge>}<br />
                <span className="small greytext">{p.title} · <SourceLink source={p.source} /> · {p.source.importedAt.slice(0, 10)}</span>
                {!HOSTED && p.source.kind !== 'sample' && (
                  <>
                    {' '}<Button small kind="danger" onClick={async () => { if (confirm(`Remove ${p.title}? Rosters using it will show as missing until you import it again. Bundled packs come back when the app restarts.`)) await db.packs.delete(p.id); }}>Remove</Button>
                  </>
                )}
              </p>
            );
          })}
          {maps.map((m) => <p key={m.id}><span className="h5 cinzel">Maps</span><br />{m.maps.length} maps · {m.source.label}</p>)}
          <Button kind={HOSTED ? 'secondary' : 'primary'} className="btn-wide" onClick={reload}><Icon name="sync-alt" /> {HOSTED ? 'Reload Data' : 'Reload Bundled Data'}</Button>{' '}
          {!HOSTED && <Button className="btn-wide" onClick={importFiles}><Icon name="file-import" /> Import Data Packs</Button>}
          {HOSTED ? (
            <p className="pt-3">
              The KT24 data is the work of vjosset, who makes <a href="https://ktdash.app">KTDash</a>. The KT18 data comes from the BattleScribe
              catalogues of BSData. The photos of painted miniatures come from Games Workshop's free Kill Team downloads and its books, the other portraits from
              KTDash. Operatives without a picture of their own show the closest one. The paint colours are approximations, most of them measured
              from the <a href="https://taleofpainters.com/paint-swatches/">paint swatches</a> of Stahly, the others based on the makers' charts and the databases <a href="https://github.com/Arcturus5404/miniature-paints">miniature-paints</a> by Rick Fleuren,{' '}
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
