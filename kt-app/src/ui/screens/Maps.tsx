// Map pictures, only in builds without KTDash's own Maps page.
import { useLiveQuery } from 'dexie-react-hooks';
import { useMemo, useState } from 'react';
import { db } from '../../core/db.ts';
import type { Edition, MapEntry } from '../../core/types.ts';
import { useApp } from '../../store/appStore.ts';
import { Badge, Empty, TextInput, TitleBar } from '../components/ui.tsx';
import { useTitle } from '../hooks.ts';

export function MapsScreen({ edition }: { edition: Edition }) {
  const packs = useLiveQuery(() => db.maps.toArray(), []);
  const showPopup = useApp((s) => s.showPopup);
  const [q, setQ] = useState('');
  const [absent, setAbsent] = useState<ReadonlySet<string>>(new Set()); // pictures left out with --no-images
  useTitle('Maps');
  const groups = useMemo(() => {
    const n = q.trim().toLowerCase();
    const g = new Map<string, MapEntry[]>();
    for (const m of (packs ?? []).flatMap((p) => p.maps)) {
      if (m.editions.includes(edition) && `${m.title} ${m.packName} ${m.killzone}`.toLowerCase().includes(n)) g.set(m.packName, [...(g.get(m.packName) ?? []), m]);
    }
    return [...g.entries()];
  }, [packs, edition, q]);
  const facts = (m: MapEntry) => [m.packName, `${m.boardInches.join('" × ')}"`, m.note].filter(Boolean).join(' · ');
  return (
    <>
      <TitleBar icon="map">Maps</TitleBar>
      {edition === 'kt18' ? <Empty>No KT18 map packs are imported. KT18 boards are 22" × 30"; use your mission's deployment map.</Empty> : (
        <>
          <TextInput className="p-1" type="search" label="Search maps" hideLabel value={q} onChange={setQ} placeholder="Search maps or killzones" />
          {packs && !groups.length && <Empty>No maps loaded. Run the importer with --ktdash to bring in your KTDash map packs.</Empty>}
          {groups.map(([pack, maps]) => (
            <section key={pack}>
              <h2 className="px-2 pt-2">{pack}</h2>
              <div className="row m-0">
                {maps.map((m) => (
                  <div key={m.id} className="col-6 col-md-4 col-xl-3 p-1">
                    <button
                      type="button" className="kt-plain card darkcard h-100 w-100"
                      onClick={() => showPopup(m.image && !absent.has(m.id) ? { title: `${m.title} (${facts(m)})`, image: m.image } : { title: m.title, body: `${facts(m)}\n\nImage not bundled. Re-run the importer without --no-images to copy map images into public/maps.` })}
                    >
                      {m.thumb && !absent.has(m.id)
                        ? <img src={m.thumb} alt="" loading="lazy" className="w-100" style={{ aspectRatio: '30 / 22', objectFit: 'cover' }} onError={() => setAbsent((a) => new Set(a).add(m.id))} />
                        : <span className="h3 center w-100 m-0 py-4">{m.boardInches.join('" × ')}"</span>}
                      <span className="p-1">{m.title}<br /><Badge>{m.killzone || 'Open'}</Badge></span>
                    </button>
                  </div>
                ))}
              </div>
            </section>
          ))}
        </>
      )}
    </>
  );
}
