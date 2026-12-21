import { useLiveQuery } from 'dexie-react-hooks';
import { useMemo, useState } from 'react';
import { db } from '../../core/db.ts';
import { nowIso, uid } from '../../core/ids.ts';
import { migrateRoster } from '../../core/migrations.ts';
import type { AnyKillTeam, AnyOperative, DataPack, Edition, EquipmentItem, Kt18Team, Roster, RosterOperative } from '../../core/types.ts';
import { EDITION_LABEL, ROSTER_SCHEMA_VERSION } from '../../core/types.ts';
import { updateRoster, type TeamRef } from '../../data/packs.ts';
import { ruleset } from '../../rulesets/index.ts';
import { KT18_POINTS_PRESETS, KT18_SPECIALISMS, kt18ModelCost } from '../../rulesets/kt18/index.ts';
import { KT24_EQUIPMENT_LIMIT } from '../../rulesets/kt24/index.ts';
import { useApp } from '../../store/appStore.ts';
import { Datacard } from '../components/Datacard.tsx';
import { Button, Card, Chip, DraftInput, DraftTextarea, Empty, FileButton, Modal, RulesText, SectionTitle, Select, TextInput, cx } from '../components/ui.tsx';
import { download } from '../files.ts';
import { equipmentFor, offeredTeams, useTeam, useTeams } from '../hooks.ts';

export function RostersScreen() {
  const { edition, rosterId } = useApp();
  return rosterId ? <RosterEditor key={rosterId} id={rosterId} /> : <RosterList edition={edition} />;
}

function RosterList({ edition }: { edition: Edition }) {
  const rosters = useLiveQuery(() => db.rosters.where('edition').equals(edition).reverse().sortBy('updatedAt'), [edition]);
  const { teams, loading } = useTeams(edition);
  const openRoster = useApp((s) => s.openRoster);
  const notify = useApp((s) => s.notify);
  const [creating, setCreating] = useState(false);
  const importFile = async (f: File) => {
    try {
      const r = migrateRoster(JSON.parse(await f.text()) as Roster);
      await db.rosters.put({ ...r, id: uid('roster'), updatedAt: nowIso() });
      notify(`Imported ${r.name}${r.edition === edition ? '' : ` (under ${EDITION_LABEL[r.edition]})`}`);
    } catch (e) {
      notify(`Couldn't import: ${(e as Error).message}`);
    }
  };
  return (
    <div>
      <div className="flex flex-wrap gap-2">
        <Button kind="primary" onClick={() => setCreating(true)} disabled={!teams.length}>New roster</Button>
        <FileButton onFiles={([f]) => importFile(f)}>Import roster file</FileButton>
      </div>
      <SectionTitle>My rosters</SectionTitle>
      {!rosters?.length && <Empty>No rosters for this edition yet.</Empty>}
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {rosters?.map((r) => {
          const t = teams.find((x) => x.packId === r.packId && x.team.id === r.teamId)?.team;
          const issues = t ? ruleset(edition).validate(r, t) : [];
          const errors = issues.filter((i) => i.level === 'error').length;
          return (
            <Card key={r.id} onClick={() => openRoster(r.id)}>
              <div className="font-display text-lg uppercase">{r.name}</div>
              <div className="text-sm text-zinc-400">{t?.name ?? (loading ? '…' : 'Kill team not loaded')}</div>
              <div className="mt-1 flex flex-wrap gap-1">
                <Chip>{r.operatives.length} operatives</Chip>
                {t && ruleset(edition).costs(r, t).filter((c) => c.limit).map((c) => (
                  <Chip key={c.key} tone={c.value > (c.limit ?? Infinity) ? 'bad' : 'default'}>{c.label}: {c.value}/{c.limit}</Chip>
                ))}
                {errors > 0 && <Chip tone="bad">{errors} problem{errors > 1 ? 's' : ''}</Chip>}
                {t && !errors && r.operatives.length > 0 && <Chip tone="ok">No problems found</Chip>}
              </div>
            </Card>
          );
        })}
      </div>
      {creating && <NewRoster edition={edition} teams={offeredTeams(teams)} onClose={() => setCreating(false)} />}
    </div>
  );
}

function NewRoster({ edition, teams, onClose }: { edition: Edition; teams: TeamRef[]; onClose: () => void }) {
  const openRoster = useApp((s) => s.openRoster);
  const [name, setName] = useState('');
  const options = [...teams].sort((a, b) => a.team.name.localeCompare(b.team.name)).map((t) => ({ value: `${t.packId}|${t.team.id}`, label: t.team.name }));
  const [picked, setPicked] = useState('');
  const key = picked || (options[0]?.value ?? ''); // the teams may still be loading when this opens
  const create = async () => {
    const [packId, teamId] = key.split('|');
    const t = teams.find((x) => x.packId === packId && x.team.id === teamId)?.team;
    if (!t) return;
    const now = nowIso();
    const r: Roster = {
      id: uid('roster'), edition, schemaVersion: ROSTER_SCHEMA_VERSION, name: name || t.name, packId, teamId,
      operatives: [], equipmentIds: [], settings: ruleset(edition).defaultRosterSettings(), createdAt: now, updatedAt: now,
    };
    await db.rosters.put(r);
    onClose();
    openRoster(r.id);
  };
  return (
    <Modal title="New roster" onClose={onClose}>
      <div className="space-y-3">
        <Select
          label="Kill team"
          value={key}
          onChange={setPicked}
          options={options}
        />
        <TextInput label="Roster name" value={name} onChange={setName} placeholder="e.g. Tuesday league list" />
        <Button kind="primary" onClick={create} disabled={!key}>Create</Button>
      </div>
    </Modal>
  );
}

function RosterEditor({ id }: { id: string }) {
  const roster = useLiveQuery(async () => (await db.rosters.get(id)) ?? null, [id]);
  const { team, pack, loading } = useTeam(roster?.packId, roster?.teamId);
  const openRoster = useApp((s) => s.openRoster);
  const setTab = useApp((s) => s.setTab);
  const [adding, setAdding] = useState(false);
  const back = () => openRoster(null);
  if (roster === null) return <Empty>This roster was deleted. <Button onClick={back}>Back</Button></Empty>;
  if (!roster || loading) return <Empty>Loading roster…</Empty>;
  const update = (fn: (r: Roster) => Partial<Roster>) => updateRoster(id, (r) => ({ ...r, ...fn(r) }));
  if (!team) return <Empty>The kill team for this roster isn't loaded. Load its data in the Data tab. <Button onClick={back}>Back</Button></Empty>;
  const rs = ruleset(roster.edition);
  const issues = rs.validate(roster, team);
  const costs = rs.costs(roster, team);
  const updateOp = (u: string, fn: (o: RosterOperative) => Partial<RosterOperative>) =>
    update((r) => ({ operatives: r.operatives.map((o) => (o.uid === u ? { ...o, ...fn(o) } : o)) }));
  const removeOp = (u: string) => update((r) => ({ operatives: r.operatives.filter((o) => o.uid !== u) }));
  const remove = async () => {
    if (!confirm(`Delete roster "${roster.name}"? This can't be undone.`)) return;
    await db.rosters.delete(roster.id);
    back();
  };
  return (
    <div>
      <div className="mb-2 flex flex-wrap items-center gap-2">
        <Button kind="ghost" onClick={back}>← Rosters</Button>
        <DraftInput
          aria-label="Roster name"
          value={roster.name}
          onChange={(name) => update(() => ({ name }))}
          className="min-w-0 flex-1 rounded-lg bg-transparent font-display text-2xl uppercase outline-none focus:bg-zinc-900"
        />
      </div>
      <div className="text-sm text-zinc-400">{team.name}</div>
      <div className="sticky top-0 z-10 -mx-3 mt-2 flex flex-wrap items-center gap-2 border-b border-zinc-800 bg-zinc-950/95 px-3 py-2 backdrop-blur">
        {costs.map((c) => (
          <Chip key={c.key} tone={c.limit && c.value > c.limit ? 'bad' : 'accent'}>{c.label}: {c.value}{c.limit ? ` / ${c.limit}` : ''}</Chip>
        ))}
        {roster.edition === 'kt18' && (
          <Select
            value={roster.settings.pointsLimit ?? 100}
            onChange={(pointsLimit) => update((r) => ({ settings: { ...r.settings, pointsLimit } }))}
            options={KT18_POINTS_PRESETS}
          />
        )}
        <div className="ml-auto flex gap-2">
          <Button kind="primary" onClick={() => setAdding(true)}>Add operative</Button>
          <Button onClick={() => setTab('game')}>Play</Button>
        </div>
      </div>
      {issues.length > 0 && (
        <ul className="mt-2 space-y-1">
          {issues.map((i, n) => (
            <li key={n} className={cx('rounded-md px-2 py-1 text-sm', i.level === 'error' ? 'bg-red-950 text-red-200' : i.level === 'warn' ? 'bg-yellow-950 text-yellow-200' : 'bg-zinc-900 text-zinc-300')}>
              {i.message}
            </li>
          ))}
        </ul>
      )}
      {team.composition && (
        <details className="mt-2 rounded-lg border border-zinc-800 p-2">
          <summary className="cursor-pointer text-sm font-semibold">Composition rules</summary>
          <RulesText text={team.composition} />
        </details>
      )}
      <SectionTitle>Operatives</SectionTitle>
      {!roster.operatives.length && <Empty>Add operatives to start building.</Empty>}
      <div className="space-y-3">
        {roster.operatives.map((ro) => {
          const type = team.operatives.find((o) => o.id === ro.typeId);
          return (
            <RosterOperativeRow
              key={ro.uid} edition={roster.edition} team={team} pack={pack} ro={ro} type={type}
              onChange={(fn) => updateOp(ro.uid, fn)} onRemove={() => removeOp(ro.uid)}
              onDuplicate={() => update((r) => ({ operatives: [...r.operatives, { ...ro, uid: uid('op'), name: undefined }] }))}
            />
          );
        })}
      </div>
      {roster.edition === 'kt24' && <TeamEquipment roster={roster} team={team} pack={pack} onChange={(fn) => update((r) => ({ equipmentIds: fn(r.equipmentIds) }))} />}
      <SectionTitle>Notes</SectionTitle>
      <DraftTextarea
        aria-label="Notes"
        value={roster.notes ?? ''}
        onChange={(notes) => update(() => ({ notes }))}
        className="min-h-20 w-full rounded-lg border border-zinc-800 bg-zinc-950 p-2 text-sm"
        placeholder="Tac ops, plans, painting notes…"
      />
      <div className="mt-4 flex flex-wrap gap-2">
        <Button onClick={() => download(`${roster.name}.ktroster.json`, roster)}>Export roster file</Button>
        <Button onClick={async () => { const now = nowIso(); const c = { ...roster, id: uid('roster'), name: `${roster.name} (copy)`, createdAt: now, updatedAt: now }; await db.rosters.put(c); openRoster(c.id); }}>Duplicate</Button>
        <Button kind="danger" onClick={remove}>Delete roster</Button>
      </div>
      {adding && (
        <AddOperative
          edition={roster.edition} team={team} roster={roster} onClose={() => setAdding(false)}
          onAdd={(type) => update((r) => ({ operatives: [...r.operatives, rs.newRosterOperative(type)] }))}
        />
      )}
    </div>
  );
}

function toggled(ids: string[], id: string): string[] {
  return ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id];
}

function RosterOperativeRow(props: {
  edition: Edition; team: AnyKillTeam; pack?: DataPack; ro: RosterOperative; type?: AnyOperative;
  onChange: (fn: (o: RosterOperative) => Partial<RosterOperative>) => void; onRemove: () => void; onDuplicate: () => void;
}) {
  const { edition, team, pack, ro, type } = props;
  const [open, setOpen] = useState(false);
  if (!type) return <Card>Unknown operative type {ro.typeId}. <Button kind="danger" onClick={props.onRemove}>Remove</Button></Card>;
  const toggleWeapon = (wid: string) => props.onChange((o) => ({ weaponIds: toggled(o.weaponIds, wid) }));
  const toggleEq = (eid: string) => props.onChange((o) => ({ equipmentIds: toggled(o.equipmentIds, eid) }));
  const eqOptions: EquipmentItem[] = edition === 'kt18'
    ? team.equipment.filter((e) => !type.equipmentIds || type.equipmentIds.includes(e.id))
    : edition === 'kt21' ? equipmentFor(team, pack) : type.options ?? [];
  return (
    <Card>
      <div className="flex flex-wrap items-center gap-2">
        <DraftInput
          aria-label="Operative name"
          value={ro.name ?? ''}
          placeholder={type.name}
          onChange={(name) => props.onChange(() => ({ name: name || undefined }))}
          className="min-w-0 flex-1 rounded-md bg-zinc-950 px-2 py-1 font-semibold outline-none focus:ring-1 focus:ring-accent"
        />
        <span className="text-xs text-zinc-400">{type.name}</span>
        {edition === 'kt18' && <Chip tone="accent">{kt18ModelCost(team as Kt18Team, ro)} pts</Chip>}
        {edition === 'kt18' && (
          <Select
            value={ro.specialism ?? ''}
            onChange={(v) => props.onChange(() => ({ specialism: v || undefined }))}
            options={[{ value: '', label: 'No specialism' }, ...(type.specialisms?.length ? type.specialisms : KT18_SPECIALISMS).map((s) => ({ value: s, label: s }))]}
          />
        )}
        <Button kind="ghost" onClick={() => setOpen(!open)}>{open ? 'Hide card' : 'Card'}</Button>
        <Button kind="ghost" onClick={props.onDuplicate}>Copy</Button>
        <Button kind="danger" onClick={props.onRemove}>Remove</Button>
      </div>
      {type.weapons.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1">
          {type.weapons.map((w) => (
            <button
              type="button"
              key={w.id}
              onClick={() => toggleWeapon(w.id)}
              className={cx('min-h-9 rounded-md px-2 text-sm', ro.weaponIds.includes(w.id) ? 'bg-accent/25 text-orange-200 ring-1 ring-accent' : 'bg-zinc-800 text-zinc-400')}
            >
              {w.type === 'melee' ? '⚔' : '⌖'} {w.name}{w.cost ? ` (${w.cost})` : ''}
            </button>
          ))}
        </div>
      )}
      {eqOptions.length > 0 && (
        <details className="mt-2">
          <summary className="cursor-pointer text-xs font-semibold uppercase text-zinc-400">
            {edition === 'kt18' ? 'Wargear' : edition === 'kt21' ? 'Equipment' : 'Options'} ({ro.equipmentIds.length})
          </summary>
          <div className="mt-1 flex flex-wrap gap-1">
            {eqOptions.map((e) => (
              <button
                type="button"
                key={e.id}
                title={e.text}
                onClick={() => toggleEq(e.id)}
                className={cx('min-h-9 rounded-md px-2 text-sm', ro.equipmentIds.includes(e.id) ? 'bg-accent/25 text-orange-200 ring-1 ring-accent' : 'bg-zinc-800 text-zinc-400')}
              >
                {e.name}{e.cost !== undefined ? ` (${e.cost}${edition === 'kt18' ? 'pts' : 'EP'})` : ''}
              </button>
            ))}
          </div>
        </details>
      )}
      {open && <div className="mt-2"><Datacard edition={edition} op={type} selectedWeapons={ro.weaponIds} selectedOptions={ro.equipmentIds} title={ro.name ?? type.name} /></div>}
    </Card>
  );
}

function AddOperative(props: { edition: Edition; team: AnyKillTeam; roster: Roster; onClose: () => void; onAdd: (t: AnyOperative) => void }) {
  const [q, setQ] = useState('');
  const counts = useMemo(() => {
    const m = new Map<string, number>();
    for (const o of props.roster.operatives) m.set(o.typeId, (m.get(o.typeId) ?? 0) + 1);
    return m;
  }, [props.roster.operatives]);
  const list = (props.team.operatives as AnyOperative[]).filter((o) => !q || o.name.toLowerCase().includes(q.toLowerCase()));
  const fireteamName = (id?: string) => props.team.fireteams?.find((f) => f.id === id)?.name;
  return (
    <Modal title="Add operative" onClose={props.onClose} wide>
      <TextInput value={q} onChange={setQ} placeholder="Search" />
      <div className="mt-2 grid gap-2 sm:grid-cols-2">
        {list.map((o) => {
          const n = counts.get(o.id) ?? 0;
          const atMax = !!o.max && n >= o.max;
          return (
            <div key={o.id} className="flex items-center justify-between gap-2 rounded-lg border border-zinc-800 p-2">
              <div className="min-w-0">
                <div className="truncate font-semibold">{o.name}</div>
                <div className="flex flex-wrap gap-1 text-xs text-zinc-400">
                  {fireteamName(o.fireteamId) && <Chip>{fireteamName(o.fireteamId)}</Chip>}
                  {props.edition === 'kt18' && <Chip tone="accent">{o.cost ?? 0} pts</Chip>}
                  <span>{n} taken{o.max ? ` / max ${o.max}` : ''}</span>
                </div>
              </div>
              <Button kind={atMax ? 'subtle' : 'primary'} className="shrink-0 whitespace-nowrap" onClick={() => props.onAdd(o)}>+ Add</Button>
            </div>
          );
        })}
      </div>
    </Modal>
  );
}

function TeamEquipment({ roster, team, pack, onChange }: { roster: Roster; team: AnyKillTeam; pack?: DataPack; onChange: (fn: (ids: string[]) => string[]) => void }) {
  const options = equipmentFor(team, pack);
  return (
    <>
      <SectionTitle right={<Chip tone={roster.equipmentIds.length > KT24_EQUIPMENT_LIMIT ? 'bad' : 'accent'}>{roster.equipmentIds.length} / {KT24_EQUIPMENT_LIMIT}</Chip>}>Equipment</SectionTitle>
      {!options.length && <Empty>No equipment in this data pack. Universal equipment can be added by editing your data.</Empty>}
      <div className="grid gap-2 sm:grid-cols-2">
        {options.map((e) => (
          <button
            type="button"
            key={e.id}
            onClick={() => onChange((ids) => toggled(ids, e.id))}
            className={cx('rounded-lg border p-2 text-left', roster.equipmentIds.includes(e.id) ? 'border-accent bg-accent/10' : 'border-zinc-800 bg-zinc-900')}
          >
            <div className="font-semibold">{e.name}</div>
            <div className="line-clamp-3 text-xs text-zinc-400">{e.text}</div>
          </button>
        ))}
      </div>
    </>
  );
}
