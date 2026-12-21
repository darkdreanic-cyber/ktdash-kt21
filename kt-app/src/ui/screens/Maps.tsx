import { useLiveQuery } from 'dexie-react-hooks';
import { useMemo, useState } from 'react';
import { db } from '../../core/db.ts';
import type { MapEntry } from '../../core/types.ts';
import { useApp } from '../../store/appStore.ts';
import { Button, Card, Chip, Empty, Modal, SectionTitle, TextInput } from '../components/ui.tsx';

export function MapsScreen() {
  const edition = useApp((s) => s.edition);
  const packs = useLiveQuery(() => db.maps.toArray(), []) ?? [];
  const [q, setQ] = useState('');
  const [open, setOpen] = useState<MapEntry | null>(null);
  const [broken, setBroken] = useState<Record<string, boolean>>({});
  const groups = useMemo(() => {
    const all = packs.flatMap((p) => p.maps).filter((m) => m.editions.includes(edition));
    const f = all.filter((m) => !q || `${m.title} ${m.packName} ${m.killzone}`.toLowerCase().includes(q.toLowerCase()));
    const g = new Map<string, MapEntry[]>();
    for (const m of f) g.set(m.packName, [...(g.get(m.packName) ?? []), m]);
    return [...g.entries()];
  }, [packs, edition, q]);
  if (edition === 'kt18') return <Empty>No KT18 map packs are imported. KT18 boards are 22" × 30"; use your mission's deployment map.</Empty>;
  return (
    <div>
      <TextInput value={q} onChange={setQ} placeholder="Search maps or killzones" />
      {!groups.length && <div className="mt-3"><Empty>No maps loaded. Run the importer with --ktdash to bring in your KTDash map packs.</Empty></div>}
      {groups.map(([pack, maps]) => (
        <section key={pack}>
          <SectionTitle>{pack}</SectionTitle>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
            {maps.map((m) => (
              <Card key={m.id} onClick={() => setOpen(m)} className="p-2">
                {m.thumb && !broken[m.id] ? (
                  <img src={m.thumb} alt={m.title} loading="lazy" className="aspect-[30/22] w-full rounded object-cover" onError={() => setBroken((b) => ({ ...b, [m.id]: true }))} />
                ) : (
                  <div className="flex aspect-[30/22] items-center justify-center rounded bg-zinc-800 text-xs text-zinc-500">{m.boardInches.join('" × ')}"</div>
                )}
                <div className="mt-1 text-sm font-semibold leading-tight">{m.title}</div>
                <Chip>{m.killzone || 'Open'}</Chip>
              </Card>
            ))}
          </div>
        </section>
      ))}
      {open && (
        <Modal title={open.title} onClose={() => setOpen(null)} wide>
          {open.image && !broken[`${open.id}-full`] ? (
            <img src={open.image} alt={open.title} className="w-full rounded" onError={() => setBroken((b) => ({ ...b, [`${open.id}-full`]: true }))} />
          ) : (
            <Empty>Image not bundled. Re-run the importer without --no-images to copy map images into public/maps.</Empty>
          )}
          <div className="mt-2 flex flex-wrap gap-2 text-sm text-zinc-300">
            <Chip>{open.packName}</Chip>
            <Chip>{open.boardInches.join('" × ')}"</Chip>
            {open.note && <span>{open.note}</span>}
          </div>
          <Button className="mt-3" onClick={() => setOpen(null)}>Done</Button>
        </Modal>
      )}
    </div>
  );
}
