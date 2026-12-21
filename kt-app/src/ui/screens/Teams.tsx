import { useMemo, useState } from 'react';
import { EDITION_LABEL, type AnyKillTeam, type AnyOperative, type DataPack, type Edition, type EquipmentItem, type SourceInfo, type Weapon } from '../../core/types.ts';
import { HOSTED } from '../../site.ts';
import { useApp } from '../../store/appStore.ts';
import { equipmentFor, offeredTeams, useTeam, useTeams } from '../hooks.ts';
import { isSamplePack } from '../../data/packs.ts';
import { Datacard, WeaponTable } from '../components/Datacard.tsx';
import { OperativeEditor } from '../components/OperativeEditor.tsx';
import { Button, Card, Chip, Empty, RulesText, SectionTitle, Tabs, TextInput } from '../components/ui.tsx';

export function TeamsScreen() {
  const { edition, team } = useApp();
  return team ? <TeamDetail edition={edition} packId={team.packId} teamId={team.teamId} /> : <TeamList edition={edition} />;
}

function TeamList({ edition }: { edition: Edition }) {
  const { teams, packs, loading } = useTeams(edition);
  const openTeam = useApp((s) => s.openTeam);
  const setTab = useApp((s) => s.setTab);
  const syncing = useApp((s) => s.syncing);
  const [q, setQ] = useState('');
  const onlySamples = teams.length > 0 && teams.every((t) => isSamplePack(t.packId));
  const groups = useMemo(() => {
    const factionName = (packId: string, id: string) => packs.find((p) => p.id === packId)?.factions.find((f) => f.id === id)?.name ?? id;
    const filtered = offeredTeams(teams).filter((t) => !q || `${t.team.name} ${t.team.keyword ?? ''}`.toLowerCase().includes(q.toLowerCase()));
    const m = new Map<string, typeof filtered>();
    for (const t of filtered) {
      const k = factionName(t.packId, t.team.factionId);
      m.set(k, [...(m.get(k) ?? []), t]);
    }
    const byFaction = [...m.entries()].sort((a, b) => a[0].localeCompare(b[0]));
    // KT18: each faction is one kill team, so a heading per faction would only repeat its name
    const oneEach = byFaction.length > 0 && byFaction.every(([f, list]) => list.length === 1 && list[0].team.name === f);
    return oneEach ? [['', byFaction.flatMap(([, list]) => list)] as (typeof byFaction)[number]] : byFaction;
  }, [teams, packs, q]);
  if (loading || (syncing && (onlySamples || !teams.length))) return <Empty>Loading kill teams…</Empty>;
  return (
    <div>
      {onlySamples && (
        <Card className="mb-3 flex flex-wrap items-center gap-3">
          <p className="min-w-0 flex-1 text-sm text-zinc-300">Only an invented sample team is here. Load your {EDITION_LABEL[edition]} data file to see every kill team.</p>
          <Button kind="primary" onClick={() => setTab('data')}>Load data</Button>
        </Card>
      )}
      <TextInput value={q} onChange={setQ} placeholder="Search kill teams" />
      {groups.length === 0 && <div className="mt-4"><Empty>{q ? `No kill teams match “${q}”.` : HOSTED ? 'The kill team data could not be loaded. Check your connection, then use Reload data in the Data tab.' : 'No kill teams for this edition yet. Import your data from the Data tab.'}</Empty></div>}
      {groups.map(([faction, list]) => (
        <section key={faction}>
          {faction ? <SectionTitle>{faction}</SectionTitle> : <div className="mt-3" />}
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {list.map(({ packId, team }) => (
              <Card key={`${packId}/${team.id}`} onClick={() => openTeam(packId, team.id)}>
                <div className="font-display text-lg uppercase">{team.name}</div>
                <div className="mt-1 flex flex-wrap gap-1">
                  <Chip>{team.operatives.length} operatives</Chip>
                  {team.archetypes?.map((a) => <Chip key={a} tone="accent">{a}</Chip>)}
                  {team.needsReview && <Chip tone="warn">Check vs cards</Chip>}
                </div>
              </Card>
            ))}
          </div>
        </section>
      ))}
      {packs.filter((p) => p.source.url).map((p) => (
        <p key={p.id} className="mt-4 text-sm text-zinc-400">{EDITION_LABEL[edition]} data: <SourceLink source={p.source} />. Thank you!</p>
      ))}
    </div>
  );
}

type TeamTab = 'operatives' | 'ploys' | 'equipment' | 'rules' | 'tacops';

function TeamDetail({ edition, packId, teamId }: { edition: Edition; packId: string; teamId: string }) {
  const { team, pack, loading } = useTeam(packId, teamId);
  const closeTeam = useApp((s) => s.closeTeam);
  const [tab, setTab] = useState<TeamTab>('operatives');
  const [editing, setEditing] = useState<AnyOperative | null>(null);
  if (loading) return <Empty>Loading…</Empty>;
  if (!team) return <Empty>Kill team not found. <Button onClick={closeTeam}>Back</Button></Empty>;
  const equipment = equipmentFor(team, pack);
  return (
    <div>
      <div className="mb-2 flex items-center gap-2">
        <Button kind="ghost" onClick={closeTeam}>← Teams</Button>
        <h1 className="font-display text-2xl uppercase">{team.name}</h1>
      </div>
      {team.needsReview && (
        <p className="mb-2 rounded-lg bg-yellow-900/30 p-2 text-sm text-yellow-200">
          This kill team was read from card scans by OCR. Check stats and weapons against the printed cards; tap Edit on a datacard to fix anything.
        </p>
      )}
      <Tabs<TeamTab>
        value={tab}
        onChange={setTab}
        options={[
          { value: 'operatives', label: 'Datacards', count: team.operatives.length },
          { value: 'ploys', label: 'Ploys', count: team.ploys.length },
          { value: 'equipment', label: 'Equipment', count: equipment.length },
          { value: 'rules', label: 'Rules & composition' },
          ...(team.tacOps?.length ? [{ value: 'tacops' as const, label: 'Tac Ops', count: team.tacOps.length }] : []),
        ]}
      />
      <div className="mt-3 space-y-3">
        {tab === 'operatives' && (
          <div className="grid gap-3 xl:grid-cols-2">
            {team.operatives.map((op) => <Datacard key={op.id} edition={edition} op={op} onEdit={() => setEditing(op)} />)}
          </div>
        )}
        {tab === 'ploys' && <PloyList team={team} />}
        {tab === 'equipment' && <EquipmentList edition={edition} items={equipment} />}
        {tab === 'rules' && <TeamRules team={team} pack={pack} />}
        {tab === 'tacops' &&
          team.tacOps?.map((t) => (
            <Card key={t.id}>
              <div className="font-semibold">{t.name} <Chip>{t.archetype}</Chip></div>
              <RulesText text={t.text} />
            </Card>
          ))}
      </div>
      {editing && <OperativeEditor edition={edition} packId={packId} teamId={team.id} op={editing} onClose={() => setEditing(null)} />}
    </div>
  );
}

function PloyList({ team }: { team: AnyKillTeam }) {
  if (!team.ploys.length) return <Empty>No ploys in this data pack.</Empty>;
  return (
    <div className="grid gap-2 md:grid-cols-2">
      {team.ploys.map((p) => (
        <Card key={p.id}>
          <div className="flex items-center justify-between gap-2">
            <div className="font-semibold">{p.name}</div>
            <div className="flex gap-1">
              <Chip tone="accent">{p.kind}</Chip>
              <Chip>{p.cp} CP</Chip>
              {p.needsReview && <Chip tone="warn">OCR</Chip>}
            </div>
          </div>
          <RulesText text={p.text} />
        </Card>
      ))}
    </div>
  );
}

function EquipmentList({ edition, items }: { edition: Edition; items: EquipmentItem[] }) {
  if (!items.length) return <Empty>No equipment in this data pack.</Empty>;
  return (
    <div className="grid gap-2 md:grid-cols-2">
      {items.map((e) => (
        <Card key={e.id}>
          <div className="flex items-center justify-between gap-2">
            <div className="font-semibold">{e.name}</div>
            <div className="flex gap-1">
              {e.category && <Chip>{e.category}</Chip>}
              {e.cost !== undefined && <Chip tone="accent">{e.cost} {edition === 'kt18' ? 'pts' : 'EP'}</Chip>}
            </div>
          </div>
          <RulesText text={e.text} />
          {e.weapon && <WeaponTable edition={edition} weapons={[e.weapon as Weapon<unknown>]} />}
        </Card>
      ))}
    </div>
  );
}

function SourceLink({ source }: { source: SourceInfo }) {
  return source.url ? <a href={source.url} className="text-accent underline">{source.label}</a> : <>{source.label}</>;
}

function TeamRules({ team, pack }: { team: AnyKillTeam; pack?: DataPack }) {
  return (
    <div className="space-y-2">
      {team.archetypes?.length ? <div className="flex gap-1">{team.archetypes.map((a) => <Chip key={a} tone="accent">{a}</Chip>)}</div> : null}
      {team.composition && (
        <Card>
          <div className="mb-1 font-semibold">Composition</div>
          <RulesText text={team.composition} />
        </Card>
      )}
      {team.rules.map((r) => (
        <Card key={r.id}>
          <div className="mb-1 font-semibold">{r.name}</div>
          <RulesText text={r.text} />
        </Card>
      ))}
      {pack && <p className="text-xs text-zinc-500">Source: <SourceLink source={pack.source} /> · imported {pack.source.importedAt.slice(0, 10)}</p>}
    </div>
  );
}
