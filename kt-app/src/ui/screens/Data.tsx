import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../core/db.ts';
import { nowIso } from '../../core/ids.ts';
import { EDITION_LABEL } from '../../core/types.ts';
import { exportBackup, importPackFile, restoreBackup, syncBundledPacks } from '../../data/packs.ts';
import { HOSTED } from '../../site.ts';
import { useApp } from '../../store/appStore.ts';
import { Button, Card, Chip, FileButton, SectionTitle } from '../components/ui.tsx';
import { download } from '../files.ts';

export function DataScreen() {
  const notify = useApp((s) => s.notify);
  const packs = useLiveQuery(() => db.packs.toArray(), []) ?? [];
  const maps = useLiveQuery(() => db.maps.toArray(), []) ?? [];
  const overrides = useLiveQuery(() => db.overrides.count(), []) ?? 0;
  const reload = async () => {
    const changed = await syncBundledPacks(true);
    notify(changed.length ? `Reloaded: ${changed.join(', ')}` : HOSTED ? 'The data could not be loaded. Check your connection and try again.' : 'No bundled data found in data/index.json. Run npm run import first.');
  };
  const importFiles = async (files: File[]) => {
    const results: string[] = [];
    for (const f of files) results.push(await importPackFile(f).catch((e: Error) => `${f.name} not imported: ${e.message}`));
    notify(results.join(' · '));
  };
  const restore = ([f]: File[]) => restoreBackup(f).then(notify, (e: Error) => notify(`Restore failed: ${e.message}`));
  return (
    <div>
      <SectionTitle>Data packs</SectionTitle>
      <div className="grid gap-2 md:grid-cols-2">
        {packs.map((p) => {
          const ops = p.teams.reduce((a, t) => a + t.operatives.length, 0);
          const review = p.teams.reduce((a, t) => a + t.operatives.filter((o) => o.needsReview).length, 0);
          return (
            <Card key={p.id}>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="font-semibold">{p.title}</div>
                  <div className="text-xs text-zinc-400">{EDITION_LABEL[p.edition]} · {p.source.label} · {p.source.importedAt.slice(0, 10)}</div>
                </div>
                {!HOSTED && p.source.kind !== 'sample' && (
                  <Button kind="danger" onClick={async () => { if (confirm(`Remove ${p.title}? Rosters using it will show as missing until you import it again. Bundled packs come back when the app restarts.`)) await db.packs.delete(p.id); }}>Remove</Button>
                )}
              </div>
              <div className="mt-1 flex flex-wrap gap-1">
                <Chip>{p.teams.length} kill team{p.teams.length === 1 ? '' : 's'}</Chip>
                <Chip>{ops} operatives</Chip>
                {review > 0 && <Chip tone="warn">{review} to check vs cards</Chip>}
              </div>
            </Card>
          );
        })}
        {maps.map((m) => (
          <Card key={m.id}>
            <div className="font-semibold">Maps: {m.source.label}</div>
            <Chip>{m.maps.length} maps</Chip>
          </Card>
        ))}
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        <Button kind={HOSTED ? undefined : 'primary'} onClick={reload}>{HOSTED ? 'Reload data' : 'Reload bundled data'}</Button>
        {!HOSTED && <FileButton multiple onFiles={importFiles}>Import data packs (.json)</FileButton>}
      </div>
      {HOSTED && (
        <p className="mt-2 text-sm text-zinc-400">
          The KT24 data is the work of vjosset, who makes <a href="https://ktdash.app" className="text-accent underline">KTDash</a>. The KT18 data
          comes from the BattleScribe catalogues of BSData. To correct a datacard, open it and tap Edit; your corrections are kept on this device.
        </p>
      )}
      <SectionTitle>Backup</SectionTitle>
      <p className="text-sm text-zinc-400">
        Rosters, games and your {overrides} datacard edits live only on this device. Save a backup now and then.
        {HOSTED && ' KT21 rosters are backed up separately, in KTDash Settings.'}
      </p>
      <div className="mt-2 flex flex-wrap gap-2">
        <Button onClick={async () => download(`kt-app-backup-${nowIso().slice(0, 10)}.json`, await exportBackup())}>Save backup file</Button>
        <FileButton onFiles={restore}>Restore backup</FileButton>
      </div>
      {!HOSTED && (
        <>
          <SectionTitle>Importing your data</SectionTitle>
          <Card>
            <ol className="list-decimal space-y-1 pl-5 text-sm text-zinc-300">
              <li>KT18: <code>npm run import -- --kt18 "…\BattleScribe\data\Warhammer 40,000 Kill Team (2018)"</code></li>
              <li>KT21 + maps: <code>npm run import -- --ktdash "…\Downloads\ktdash-2\ktdash-offline"</code></li>
              <li>KT24: run <code>tools/kt24_ocr.py</code> on your deck PDFs, then <code>npm run import -- --kt24-ocr data-raw/kt24-ocr</code></li>
              <li>Rebuild or restart the dev server, then tap Reload bundled data.</li>
            </ol>
          </Card>
        </>
      )}
    </div>
  );
}
