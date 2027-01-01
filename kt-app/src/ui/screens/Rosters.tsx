// KTDash's My Rosters and roster pages.
import { useLiveQuery } from 'dexie-react-hooks';
import { useMemo, useRef, useState } from 'react';
import { db } from '../../core/db.ts';
import { nowIso, uid } from '../../core/ids.ts';
import { migrateRoster } from '../../core/migrations.ts';
import { optionTaken, toggleOption } from '../../core/options.ts';
import type { AnyKillTeam, AnyOperative, DataPack, Edition, EquipmentItem, Issue, Kt18Operative, Kt18Team, Kt24Operative, Roster, RosterOperative, RuleText, Weapon } from '../../core/types.ts';
import { EDITION_LABEL, ROSTER_SCHEMA_VERSION } from '../../core/types.ts';
import { saved, updateRoster, type TeamRef } from '../../data/packs.ts';
import { ruleset } from '../../rulesets/index.ts';
import type { CostLine } from '../../rulesets/types.ts';
import { openWeaponKinds, readyToPlay, takeable } from '../../rulesets/loadout.ts';
import { figureWords } from '../../rulesets/words.ts';
import { KT18_POINTS_PRESETS, kt18Offered, kt18GearCost, kt18ModelCost } from '../../rulesets/kt18/index.ts';
import { isSpecialTeam } from '../../rulesets/kt24/composition.ts';
import { KT24_EQUIPMENT_LIMIT, isLeader } from '../../rulesets/kt24/index.ts';
import { go, useApp } from '../../store/appStore.ts';
import { routeHref } from '../../store/route.ts';
import { useSettings } from '../../store/settings.ts';
import { BrokenCard, ErrorBoundary } from '../components/ErrorBoundary.tsx';
import { BackupReminder, HomeScreenHint } from '../components/Keep.tsx';
import { Moves, type Tapped } from '../components/Moves.tsx';
import { CardNotes, OpCard, OpGrid, WeaponTable, cardNames } from '../components/Datacard.tsx';
import { Backdrop, TeamPage } from '../components/TeamPage.tsx';
import {
  Badge, Button, CardImage, Checkbox, DraftTextarea, Empty, Icon, Loading, Menu, Modal, PopupButton, Select, TextInput, TitleBar, ask, cx, pickFiles, portraitUrl,
  type MenuItem,
} from '../components/ui.tsx';
import { download } from '../files.ts';
import { loadNames, randomName, withNames } from '../names.ts';
import { equipmentFor, offeredTeams, teamHref, useTeam, useTeams, useTitle } from '../hooks.ts';
import { Composition } from './Factions.tsx';

const openRoster = (r: Roster) => go({ edition: r.edition, page: 'roster', id: r.id });

async function cloneRoster(r: Roster): Promise<Roster> {
  const now = nowIso();
  const copy = { ...r, id: uid('roster'), name: `${r.name} (copy)`, createdAt: now, updatedAt: now };
  await db.rosters.put(copy);
  return copy;
}

async function deleteRoster(r: Roster): Promise<boolean> {
  if (!await ask({ title: `Delete roster "${r.name}"?`, body: "This can't be undone.", yes: 'Delete', no: 'Keep It', danger: true })) return false;
  await db.rosters.delete(r.id);
  return true;
}

const saveFile = (r: Roster) => download(`kt-primer-20${r.edition.slice(2)}-${r.name}.json`, r);

/** Adds a roster from a file the person picks. */
export async function importRoster(edition: Edition, notify: (msg: string, stays?: boolean) => void): Promise<void> {
  const [f] = await pickFiles();
  if (!f) return;
  try {
    const r = migrateRoster(JSON.parse(await f.text()) as Roster);
    await db.rosters.put({ ...r, id: uid('roster'), updatedAt: nowIso() });
    notify(`Imported ${r.name}${r.edition === edition ? '' : ` (under ${EDITION_LABEL[r.edition]})`}`);
  } catch (e) {
    notify(`Couldn't import: ${(e as Error).message}`, true);
  }
}

/** Newest first; undefined while they are being read. */
export function useRosters(edition: Edition): Roster[] | undefined {
  return useLiveQuery(() => db.rosters.where('edition').equals(edition).reverse().sortBy('updatedAt'), [edition]);
}

/** "9 of 10 operatives" */
const costText = (c: CostLine): string => `${c.value}${c.limit ? ` of ${c.limit}` : ''} ${c.label.toLowerCase()}`;

export function RostersScreen({ edition }: { edition: Edition }) {
  const rosters = useRosters(edition);
  const { teams, loading } = useTeams(edition);
  const syncing = useApp((s) => s.syncing);
  const notify = useApp((s) => s.notify);
  const [creating, setCreating] = useState(false);
  const [renaming, setRenaming] = useState<Roster | null>(null);
  useTitle('My Rosters');
  const importFile = () => void importRoster(edition, notify);
  const create = () => setCreating(true);
  return (
    <>
      <TitleBar
        icon="users"
        menu={[
          { icon: 'far plus-square', label: 'New Roster', onClick: create, disabled: !teams.length },
          { icon: 'file-import', label: 'Import Roster File', onClick: importFile },
          { icon: 'save', label: 'Backup & Restore', href: routeHref({ edition, page: 'settings' }) },
        ]}
      >
        My Rosters
      </TitleBar>
      <HomeScreenHint />
      {!rosters ? <Loading>Loading Rosters…</Loading> : (
        <div className="p-2">
          {!rosters.length && <p className="mb-2">You have no roster yet. {ruleset(edition).rosterIs} Build one, or start from a ready-made one.</p>}
          <Button kind="primary" onClick={create} disabled={!teams.length}><Icon name="far plus-square" /> New Roster</Button>{' '}
          <Button onClick={importFile}><Icon name="file-import" /> Import Roster File</Button>
          {rosters.length > 0 && <BackupReminder />}
          {!teams.length && (loading || syncing) && <p className="m-0 pt-2 greytext" role="status">Loading the kill teams…</p>}
        </div>
      )}
      <div className="row p-0 m-0 kt-banner-row">
        {rosters?.map((r) => {
          const ref = teams.find((x) => x.packId === r.packId && x.team.id === r.teamId);
          return (
            <ErrorBoundary
              key={r.id} resetKey={r}
              fallback={() => (
                <div className="col-12 col-md-6 col-lg-4 col-xl-3 m-0 p-1 kt-banner-col">
                  <BrokenCard
                    name={r.name} what="roster"
                    menu={[
                      { icon: 'share-square', label: 'Save Roster File', onClick: () => saveFile(r) },
                      { icon: 'trash-alt', label: 'Delete Roster', onClick: () => void deleteRoster(r) },
                    ]}
                  />
                </div>
              )}
            >
              <RosterCard roster={r} team={ref?.team} loading={loading} onRename={() => setRenaming(r)} />
            </ErrorBoundary>
          );
        })}
      </div>
      {creating && <NewRoster edition={edition} teams={offeredTeams(teams)} onClose={() => setCreating(false)} />}
      {renaming && <RenameRoster roster={renaming} onClose={() => setRenaming(null)} />}
    </>
  );
}

function RosterCard({ roster: r, team, loading, onRename }: { roster: Roster; team?: AnyKillTeam; loading: boolean; onRename: () => void }) {
  const rs = ruleset(r.edition);
  const { portraits } = useSettings(r.edition);
  const w = figureWords(r.edition);
  const errors = team ? rs.validate(r, team).filter((i) => i.level === 'error').length : 0;
  const costs = team ? rs.costs(r, team) : [];
  const href = routeHref({ edition: r.edition, page: 'roster', id: r.id });
  const names = r.operatives.map((o) => o.name || (team?.operatives as AnyOperative[] | undefined)?.find((t) => t.id === o.typeId)?.name || w.Op);
  const menu: MenuItem[] = [
    { icon: 'users', label: 'View Roster', href },
    { icon: 'edit', label: 'Edit Name', onClick: onRename },
    { icon: 'dice', label: 'Play with this roster', href: routeHref({ edition: r.edition, page: 'dashboard', id: r.id }) },
    { icon: 'share-square', label: 'Save Roster File', onClick: () => saveFile(r) },
    { icon: 'far copy', label: 'Clone Roster', onClick: () => void cloneRoster(r) },
    { icon: 'trash-alt', label: 'Delete Roster', onClick: () => void deleteRoster(r) },
  ];
  return (
    <div className="col-12 col-md-6 col-lg-4 col-xl-3 m-0 p-1 kt-banner-col">
      <div className="card darkcard h-100">
        {portraits && <a href={href} aria-label={`View ${r.name}`} tabIndex={-1}><CardImage src={portraitUrl(team?.portrait)} /></a>}
        <div className="orange d-flex p-1">
          <h4 className="m-0 flex-grow-1 text-break"><a href={href}>{r.name}</a></h4>
          <Menu label={`More for ${r.name}`} items={menu} />
        </div>
        <div className="p-1">{team ? <a href={teamHref(team, r.packId)}>{team.name}</a> : loading ? '…' : 'Kill team not loaded'}</div>
        <div className="p-1">
          {!team && <Badge>{r.operatives.length} {r.operatives.length === 1 ? w.op : w.ops}</Badge>}
          {costs.map((c) => (
            <Badge key={c.key} tone={c.value > (c.limit ?? Infinity) ? 'bad' : undefined}>{costText(c)}</Badge>
          ))}
          {errors > 0 && <Badge tone="bad">{errors} problem{errors > 1 ? 's' : ''}</Badge>}
        </div>
        {r.notes ? <p className="card-text p-1 m-0" style={{ whiteSpace: 'pre-wrap', maxHeight: 250, overflow: 'auto' }}>{r.notes}</p>
          : <p className="p-1 m-0 kt-crew"><em>{names.join(', ')}</em></p>}
      </div>
    </div>
  );
}

export function NewRoster({ edition, teams, onClose }: { edition: Edition; teams: TeamRef[]; onClose: () => void }) {
  const [name, setName] = useState('');
  const options = [...teams].sort((a, b) => a.team.name.localeCompare(b.team.name))
    .map((t) => ({ value: `${t.packId}|${t.team.id}`, label: t.team.name, ...(edition === 'kt24' && isSpecialTeam(t.team) && { group: 'Missions & Co-op' }) }));
  const [key, setKey] = useState('');
  const [fill, setFill] = useState(true);
  const rs = ruleset(edition);
  const chosen = useSettings(edition);
  const [settings, setSettings] = useState(() => (edition === 'kt18' ? { pointsLimit: chosen.pointsLimit } : rs.defaultRosterSettings()));
  const [packId, teamId] = key.split('|');
  const t = teams.find((x) => x.packId === packId && x.team.id === teamId)?.team;
  const [first] = useState(settings);
  const ready = useMemo(() => (t ? rs.fillTeam({ settings, operatives: [] }, t) : []), [rs, settings, t]);
  const names = new Map<string, number>();
  for (const ro of ready) {
    const type = (t?.operatives as AnyOperative[] | undefined)?.find((o) => o.id === ro.typeId)?.name ?? '';
    names.set(type, (names.get(type) ?? 0) + 1);
  }
  const create = async () => {
    if (!t) return;
    if (chosen.randomNames) await loadNames();
    const now = nowIso();
    const r: Roster = {
      id: uid('roster'), edition, schemaVersion: ROSTER_SCHEMA_VERSION, name: name || t.name, packId, teamId,
      operatives: !fill ? [] : chosen.randomNames ? withNames(ready, t, []) : ready, equipmentIds: [], settings, createdAt: now, updatedAt: now,
    };
    if (!(await saved('The roster', () => db.rosters.put(r)))) return;
    void navigator.storage?.persist?.().catch(() => false); // asks the browser not to clear it when space runs low
    onClose();
    openRoster(r);
  };
  return (
    <Modal
      title="New Roster" icon="far plus-square" onClose={onClose} changed={!!name || !!key || !fill || settings !== first}
      footer={<><Button onClick={onClose}>Cancel</Button><Button kind="primary" onClick={create} disabled={!key}>Create</Button></>}
    >
      <p className="p-1 m-0">Pick the kill team whose models you have. <span className={fill && (!t || ready.length > 0) ? undefined : 'invisible'}>It comes filled in.</span></p>
      <Select className="p-1" label="Kill Team" value={key} onChange={setKey} options={[{ value: '', label: 'Choose a kill team' }, ...options]} />
      <TextInput className="p-1" label="Roster Name" value={name} onChange={setName} placeholder={options.find((o) => o.value === key)?.label ?? 'Same as the kill team'} />
      {edition === 'kt18' && (
        <Select className="p-1" label="Points" value={settings.pointsLimit ?? 100} options={KT18_POINTS_PRESETS} onChange={(pointsLimit) => setSettings({ ...settings, pointsLimit })} />
      )}
      {ready.length > 0 && (
        <div className="p-1">
          <Checkbox checked={fill} onChange={setFill}><strong>Fill my team</strong>: {ready.length} {figureWords(edition).ops}, ready to play</Checkbox>
          <p className="small m-0 pt-1">{fill ? `${[...names].map(([n, x]) => (x > 1 ? `${x} ${n}` : n)).join(', ')}. You can swap any of them later.` : `Starts empty, for you to add ${figureWords(edition).ops} one by one.`}</p>
        </div>
      )}
    </Modal>
  );
}

function RenameRoster({ roster, onClose }: { roster: Roster; onClose: () => void }) {
  const [name, setName] = useState(roster.name);
  const save = async () => {
    await updateRoster(roster.id, (r) => ({ ...r, name: name.trim() || r.name }));
    onClose();
  };
  return (
    <Modal title="Edit Roster" icon="edit" onClose={onClose} changed={name !== roster.name} footer={<><Button onClick={onClose}>Cancel</Button><Button kind="primary" onClick={save}>Save</Button></>}>
      <TextInput className="p-1" label="Roster Name" value={name} onChange={setName} />
    </Modal>
  );
}

const ISSUE_ICONS: Record<Issue['level'], string> = { error: 'times-circle', warn: 'exclamation-triangle', info: 'info-circle' };

export function RosterScreen({ edition, id }: { edition: Edition; id: string }) {
  const roster = useLiveQuery(async () => (await db.rosters.get(id)) ?? null, [id]);
  if (roster === undefined) return <Loading>Loading Roster…</Loading>;
  if (roster) return <RosterView roster={roster} />;
  return (
    <>
      <TitleBar icon="users">My Rosters</TitleBar>
      <Empty>This roster was deleted. <a href={routeHref({ edition, page: 'rosters' })}>Show all rosters</a>.</Empty>
    </>
  );
}

function RosterView({ roster }: { roster: Roster }) {
  const { id, edition } = roster;
  const { team, pack, loading } = useTeam(edition, roster.packId, roster.teamId);
  const syncing = useApp((s) => s.syncing);
  const showPopup = useApp((s) => s.showPopup);
  const [adding, setAdding] = useState(false);
  const [renaming, setRenaming] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const tapped = useRef<Tapped['current']>(null);
  const settings = useSettings(edition);
  useTitle(roster.name);
  if (loading || (!team && syncing)) return <Loading>Loading Roster…</Loading>;
  if (!team) {
    return (
      <>
        <TitleBar back={{ label: 'My Rosters', href: routeHref({ edition, page: 'rosters' }) }}>{roster.name}</TitleBar>
        <Empty>The kill team for this roster isn't loaded. Load its data in <a href={routeHref({ edition, page: 'settings' })}>Settings</a>.</Empty>
      </>
    );
  }
  const rs = ruleset(edition);
  const w = figureWords(edition);
  const update = (fn: (r: Roster) => Partial<Roster>) => updateRoster(id, (r) => ({ ...r, ...fn(r) }));
  const updateOps = (fn: (ops: RosterOperative[]) => RosterOperative[]) => update((r) => ({ operatives: fn(r.operatives) }));
  const edited = roster.operatives.find((o) => o.uid === editing);
  const move = (from: number, by: number) => {
    tapped.current = { id: roster.operatives[from].uid, at: performance.now() };
    return updateOps((ops) => {
      const next = [...ops];
      next.splice(from + by, 0, ...next.splice(from, 1));
      return next;
    });
  };
  const add = () => setAdding(true);
  const rest = rs.fillTeam(roster, team);
  const join = async (added: (ops: RosterOperative[]) => RosterOperative[]) => {
    if (settings.randomNames) await loadNames();
    await updateOps((ops) => [...ops, ...(settings.randomNames ? withNames(added(ops), team, ops) : added(ops))]);
  };
  const fill = () => void join((ops) => rs.fillTeam({ ...roster, operatives: ops }, team));
  const deploy = routeHref({ edition: edition, page: 'dashboard', id: roster.id });
  const issues = rs.validate(roster, team);
  return (
    <TeamPage edition={edition} teamId={roster.teamId}>
      {settings.portraits && <Backdrop portraits={[team.portrait, pack?.factions.find((f) => f.id === team.factionId)?.portrait]} />}
      <TitleBar
        back={{ label: 'My Rosters', href: routeHref({ edition, page: 'rosters' }) }}
        menu={[
          { icon: 'far plus-square', label: w.Ops, onClick: add },
          { icon: 'edit', label: 'Edit Name', onClick: () => setRenaming(true) },
          { icon: 'dice', label: 'Play with this roster', href: deploy },
          { icon: 'share-square', label: 'Save Roster File', onClick: () => saveFile(roster) },
          { icon: 'far copy', label: 'Clone Roster', onClick: async () => openRoster(await cloneRoster(roster)) },
          { icon: 'trash-alt', label: 'Delete Roster', onClick: async () => { if (await deleteRoster(roster)) go({ edition, page: 'rosters' }, true); } },
        ]}
        sub={(
          <>
            <a href={teamHref(team, roster.packId)}>{team.name}</a>{'  '}<span className="d-inline-block">{rs.costs(roster, team).map((c) => <span key={c.key} className="d-inline-block me-2">{costText(c)}</span>)}</span>
          </>
        )}
      >
        {roster.name}{' '}
        {team.composition && (
          <button type="button" className="kt-plain kt-tap kt-icon" aria-label="Kill team composition" title="Kill team composition" onClick={() => showPopup({ title: team.name, body: <Composition team={team} /> })}>
            <sup className="h5"><Icon name="info-circle" /></sup>
          </button>
        )}
      </TitleBar>
      {/* Its line stays when the words go, so that nothing moves under the finger, as on the old roster page */}
      {roster.operatives.length > 0 && <p className={cx('m-1 text-center noprint', !readyToPlay(roster, team) && 'invisible')}>This is a complete team, ready to play.</p>}
      <div className="p-1 d-flex flex-wrap gap-1 align-items-center justify-content-center">
        <Button className="noprint" kind={roster.operatives.length ? 'secondary' : 'primary'} onClick={add}><Icon name="users" /> {roster.operatives.length ? 'Change' : 'Add'} {w.Ops}</Button>
        {rest.length > 0 && <Button className="noprint" onClick={fill}><Icon name="magic" /> {roster.operatives.length ? `Fill the Rest (${rest.length})` : 'Fill My Team'}</Button>}
        <a className={cx('btn noprint', roster.operatives.length ? 'btn-primary' : 'btn-secondary')} href={deploy} aria-label="Play with this roster"><Icon name="dice" /> Play</a>
        {edition === 'kt18' && (
          <Select
            label="Points limit" hideLabel value={roster.settings.pointsLimit ?? 100} options={KT18_POINTS_PRESETS}
            onChange={(pointsLimit) => update((r) => ({ settings: { ...r.settings, pointsLimit } }))}
          />
        )}
      </div>
      {issues.length > 0 && roster.operatives.length > 0 && <Issues className="px-2" issues={issues} />}
      {!roster.operatives.length && (
        <Empty>
          This roster has no {w.ops} yet: {rest.length > 0 && <><button type="button" className="kt-plain text-decoration-underline" onClick={fill}>start with a ready-made team</button> or{' '}</>}
          <button type="button" className="kt-plain text-decoration-underline" onClick={add}>choose your own</button>.
        </Empty>
      )}
      <Moves order={roster.operatives.map((o) => o.uid)} tapped={tapped} list={() => document.querySelector('.kt-ops')} follow>
      <OpGrid>
        {roster.operatives.map((ro, n) => {
          const name = ro.name || (team.operatives as AnyOperative[]).find((o) => o.id === ro.typeId)?.name || `this ${w.op}`;
          const remove: MenuItem = {
            icon: 'trash-alt', label: 'Delete',
            onClick: async () => { if (await ask({ title: `Delete ${name}?`, body: 'Its weapons and notes go with it.', yes: 'Delete', no: 'Keep It', danger: true })) await updateOps((ops) => ops.filter((o) => o.uid !== ro.uid)); },
          };
          return (
            <ErrorBoundary key={ro.uid} resetKey={ro} fallback={() => <BrokenCard name={ro.name} what={w.op} menu={[remove]} />}>
              <RosterOpCard
                ro={ro} index={n} team={team} pack={pack} edition={edition}
                onEdit={() => setEditing(ro.uid)}
                onWeapon={(w) => updateOps((ops) => ops.map((o) => (o.uid === ro.uid ? { ...o, weaponIds: toggled(o.weaponIds, w) } : o)))}
                onNotes={(notes) => updateOps((ops) => ops.map((o) => (o.uid === ro.uid ? { ...o, notes } : o)))}
                menu={[
                  { icon: 'edit', label: `Edit ${w.Op}`, onClick: () => setEditing(ro.uid) },
                  { icon: 'far copy', label: 'Clone', onClick: () => join(() => [{ ...ro, uid: uid('op'), name: undefined }]) },
                  { icon: 'arrow-up', label: 'Move Up', disabled: n === 0, onClick: () => move(n, -1) },
                  { icon: 'arrow-down', label: 'Move Down', disabled: n === roster.operatives.length - 1, onClick: () => move(n, 1) },
                  remove,
                ]}
              />
            </ErrorBoundary>
          );
        })}
      </OpGrid>
      </Moves>
      {edition === 'kt24' && (
        <TeamEquipment ids={roster.equipmentIds} items={equipmentFor(team, pack)} onChange={(fn) => update((r) => ({ equipmentIds: fn(r.equipmentIds) }))} />
      )}
      <div className="p-2">
        <h3>Notes</h3>
        <DraftTextarea label="Roster notes" rows={4} value={roster.notes ?? ''} onChange={(notes) => update(() => ({ notes }))} placeholder={`${edition === 'kt18' ? 'Tactics' : 'Tac ops'}, plans, painting notes…`} />
      </div>
      {adding && <AddOperative team={team} pack={pack} roster={roster} onClose={() => setAdding(false)} onFill={rest.length ? fill : undefined} onAdd={(type) => join(() => [rs.newRosterOperative(type, team)])} onRemove={(type) => updateOps((ops) => withoutOne(ops, type.id))} />}
      {renaming && <RenameRoster roster={roster} onClose={() => setRenaming(false)} />}
      {edited && (
        <EditOperative
          key={edited.uid} ro={edited} edition={edition} team={team} pack={pack} onClose={() => setEditing(null)}
          onSave={(next) => { void updateOps((ops) => ops.map((o) => (o.uid === next.uid ? { ...o, ...next, notes: o.notes } : o))); setEditing(null); }}
        />
      )}
    </TeamPage>
  );
}

function Issues({ issues, className }: { issues: Issue[]; className: string }) {
  return (
    <ul className={cx('list-unstyled m-0', className)}>
      {issues.map((i, n) => <li key={n}><Icon name={ISSUE_ICONS[i.level]} className={i.level === 'error' ? 'text-danger' : i.level === 'warn' ? 'text-warning' : undefined} /> {i.message}</li>)}
    </ul>
  );
}

function RosterOpCard(props: { ro: RosterOperative; index: number; team: AnyKillTeam; pack?: DataPack; edition: Edition; menu: MenuItem[]; onEdit: () => void; onWeapon: (id: string) => void; onNotes: (v: string) => void }) {
  const { ro, team, pack, edition } = props;
  const settings = useSettings(edition);
  const w = figureWords(edition);
  const type = (team.operatives as AnyOperative[]).find((o) => o.id === ro.typeId);
  if (!type) {
    return (
      <article className="card darkcard h-100 p-2">
        <div className="d-flex"><h2 className="flex-grow-1">{ro.name ?? `Unknown ${w.op}`}</h2><Menu label="More" items={props.menu.filter((m) => m.icon !== 'edit')} /></div>
        Unknown {w.op} type {ro.typeId}.
      </article>
    );
  }
  const name = ro.name || type.name;
  const { title, below } = cardNames(settings, props.index, type.name, ro.name);
  const open = openWeaponKinds(edition, team, type, ro);
  return (
    <OpCard
      edition={edition} op={type} team={team} pack={pack} framed selectedWeapons={ro.weaponIds} selectedOptions={ro.equipmentIds} onWeapon={props.onWeapon}
      head={{ name: title, edit: { label: `Edit ${name}`, title: `Edit ${w.Op}`, onEdit: props.onEdit }, menu: { label: `More for ${name}`, items: props.menu } }}
      sub={(
        <div className="d-flex justify-content-between">
          <span>{below}</span>
          {edition === 'kt18' && <span>{ro.specialism && <em>{ro.specialism} · </em>}{kt18ModelCost(team as Kt18Team, ro)} pts</span>}
        </div>
      )}
      status={open.length > 0 && (
        <p className="kt-remark">
          <Icon name="info-circle" /> No {open.join(' or ')} weapon chosen: <button type="button" className="kt-plain text-decoration-underline" onClick={props.onEdit}>choose weapons</button>
        </p>
      )}
    >
      <CardNotes filled={!!ro.notes}><DraftTextarea label={`Notes on ${name}`} rows={3} value={ro.notes ?? ''} onChange={props.onNotes} /></CardNotes>
    </OpCard>
  );
}

/** Without the last operative of a type, one that was given a name or notes only if there is no other. */
function withoutOne(ops: RosterOperative[], typeId: string): RosterOperative[] {
  const own = ops.filter((o) => o.typeId === typeId);
  const gone = own.filter((o) => !o.name && !o.notes).at(-1) ?? own.at(-1);
  return ops.filter((o) => o !== gone);
}

function toggled(ids: string[], id: string): string[] {
  return ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id];
}

/** Two columns of checkboxes, each with a (?) for its rules, as in KTDash's operative editor. */
function CheckList({ items, selected, onToggle }: { items: (RuleText & { cost?: number })[]; selected: string[]; onToggle: (id: string) => void }) {
  return (
    <div className="row m-0">
      {items.map((e) => (
        <div key={e.id} className="col-6 p-0 pe-1">
          <Checkbox checked={selected.includes(e.id)} onChange={() => onToggle(e.id)}>{e.name}</Checkbox>{' '}
          {e.text && <PopupButton title={e.name} body={e.text} />}
        </div>
      ))}
    </div>
  );
}

function EditOperative(props: { ro: RosterOperative; edition: Edition; team: AnyKillTeam; pack?: DataPack; onClose: () => void; onSave: (o: RosterOperative) => void }) {
  const { edition, team, pack } = props;
  const [ro, setRo] = useState(props.ro);
  const [first] = useState(ro);
  const { randomNames } = useSettings(edition);
  const type = (team.operatives as AnyOperative[]).find((o) => o.id === ro.typeId);
  if (!type) return null;
  const options: (EquipmentItem & { was?: string[] })[] = edition === 'kt18'
    ? (team.equipment as EquipmentItem[]).filter((e) => !type.equipmentIds || type.equipmentIds.includes(e.id)).map((e) => ({ ...e, cost: kt18GearCost(type as Kt18Operative, e) }))
    : edition === 'kt21' ? equipmentFor(team, pack) : type.options ?? [];
  const unit = edition === 'kt18' ? 'pts' : 'EP';
  return (
    <Modal
      title={ro.name || type.name} icon="edit" sub={type.name} onClose={props.onClose} changed={ro !== first}
      footer={<><Button onClick={props.onClose}>Cancel</Button><Button kind="primary" onClick={() => props.onSave({ ...ro, name: ro.name?.trim() || undefined })}>Save</Button></>}
    >
      <TextInput label={`${figureWords(edition).Op} Name`} value={ro.name ?? ''} placeholder={type.name} onChange={(name) => setRo({ ...ro, name })} />
      {randomNames && (
        <button type="button" className="kt-plain kt-tap small text-decoration-underline" onClick={async () => { await loadNames(); const name = randomName(team); if (name) setRo((x) => ({ ...x, name })); }}>Generate a name</button>
      )}
      {edition === 'kt18' && (
        <div className="d-flex gap-2 align-items-end pt-2">
          <Select
            label="Specialism" className="flex-grow-1" value={ro.specialism ?? ''} onChange={(v) => setRo({ ...ro, specialism: v || undefined })}
            options={kt18Offered(type as Kt18Operative, ro.specialism)}
          />
          <span className="h4 cinzel">{kt18ModelCost(team as Kt18Team, ro)} pts</span>
        </div>
      )}
      <br />
      <WeaponTable
        edition={edition} weapons={type.weapons as Weapon<unknown>[]} op={type} pack={pack} selected={ro.weaponIds}
        onToggle={(id) => setRo({ ...ro, weaponIds: toggled(ro.weaponIds, id) })}
      />
      {options.length > 0 && (
        <div className="line-top-light mt-3">
          <h6>{edition === 'kt18' ? 'Wargear' : edition === 'kt21' ? 'Equipment' : 'Options'}</h6>
          <CheckList
            items={options.map((e) => ({ ...e, name: e.cost !== undefined ? `${e.name} (${e.cost} ${unit})` : e.name }))}
            selected={options.filter((e) => optionTaken(e, ro.equipmentIds)).map((e) => e.id)}
            onToggle={(id) => setRo({ ...ro, equipmentIds: toggleOption(options.find((e) => e.id === id)!, ro.equipmentIds) })}
          />
        </div>
      )}
    </Modal>
  );
}

function AddOperative({ team, pack, roster, onClose, onAdd, onRemove, onFill }: {
  team: AnyKillTeam; pack?: DataPack; roster: Roster; onClose: () => void; onAdd: (t: AnyOperative) => void; onRemove: (t: AnyOperative) => void; onFill?: () => void;
}) {
  const rs = ruleset(roster.edition);
  const w = figureWords(roster.edition);
  const { portraits } = useSettings(roster.edition);
  const [q, setQ] = useState('');
  const [reading, setReading] = useState<AnyOperative | null>(null);
  const counts = useMemo(() => {
    const m = new Map<string, number>();
    for (const o of roster.operatives) m.set(o.typeId, (m.get(o.typeId) ?? 0) + 1);
    return m;
  }, [roster.operatives]);
  const list = takeable(roster.edition, team).filter((o) => o.name.toLowerCase().includes(q.trim().toLowerCase()));
  const costs = rs.costs(roster, team).filter((c) => c.key !== 'equipment');
  const fireteamName = (id?: string) => team.fireteams?.find((f) => f.id === id)?.name;
  // What the roster page says is wrong, here too: a plus at the limit can still be tapped
  const issues = roster.operatives.length ? rs.validate(roster, team) : [];
  // The longest the line under the title gets, with 0 as the widest digit: eight commanders are over a thousand points, a selection can be a half, and nobody takes a hundred of anything
  const longest = costs.map((c) => costText(c).replace(/^[\d.]+/, { points: '0000', ops: '00.0' }[c.key] ?? '00')).join(', ');
  return (
    <Modal
      title={w.Ops} icon="users" onClose={onClose}
      sub={<div className="kt-room" data-longest={longest}><span role="status">{costs.map(costText).join(', ')}</span></div>}
      footer={<>
        {/* A fixed place in the foot, there also without a warning: whatever grows here or under the title moves or covers the rows under the finger */}
        <div role="status" className="kt-foot-issues w-100 m-0">{issues.length > 0 && <Issues className="px-1 pb-1" issues={issues} />}</div>
        {onFill && <Button onClick={onFill}><Icon name="magic" /> {roster.operatives.length ? 'Fill the Rest' : 'Fill My Team'}</Button>}
        <Button kind="primary" onClick={onClose}>Done</Button>
      </>}
    >
      <TextInput className="pb-1" type="search" label={`Search ${w.ops}`} hideLabel value={q} onChange={setQ} placeholder="Search" />
      {team.composition && <details className="pb-1"><summary className="pointer">Who you can take</summary><Composition team={team} /></details>}
      {list.map((o) => {
        const n = counts.get(o.id) ?? 0;
        const max = rs.typeLimit?.(o, team);
        const facts = [roster.edition === 'kt24' && isLeader(o as Kt24Operative) && 'Leader', fireteamName(o.fireteamId), roster.edition === 'kt18' && `${o.cost ?? 0} pts`].filter(Boolean).join(' · ');
        return (
          <div key={o.id} className="line-top-light d-flex align-items-center gap-2 py-1">
            {portraits && <img src={portraitUrl(o.portrait, team.portrait)} alt="" loading="lazy" width="48" height="48" style={{ objectFit: 'cover', objectPosition: '50% 0%' }} />}
            <button type="button" className="kt-plain flex-grow-1" aria-haspopup="dialog" onClick={() => setReading(o)}>
              <span className="h6 cinzel d-block m-0">{o.name}</span>
              <span className="small">{facts}</span>
            </button>
            <div className="kt-stepper">
              <Button disabled={!n} onClick={() => onRemove(o)}><Icon name="minus" /><span className="visually-hidden">Remove {o.name}</span></Button>
              <output className={max && n > max ? 'text-danger' : undefined}>{n}{max ? ` of ${max}` : ''}</output>
              <Button onClick={() => onAdd(o)}><Icon name="plus" /><span className="visually-hidden">Add {o.name}</span></Button>
            </div>
          </div>
        );
      })}
      {!list.length && <Empty>No {w.ops} match “{q}”.</Empty>}
      {reading && (
        <Modal title={reading.name} onClose={() => setReading(null)}>
          <OpCard edition={roster.edition} op={reading} team={team} pack={pack} head="none" />
        </Modal>
      )}
    </Modal>
  );
}

function TeamEquipment({ ids, items, onChange }: { ids: string[]; items: EquipmentItem[]; onChange: (fn: (ids: string[]) => string[]) => void }) {
  if (!items.length) return null;
  const categories = [...new Set(items.map((e) => e.category ?? ''))];
  return (
    <section className="p-2">
      <h3>Equipment <small className={ids.length > KT24_EQUIPMENT_LIMIT ? 'text-danger' : undefined}>{ids.length}/{KT24_EQUIPMENT_LIMIT}</small></h3>
      <div className="row m-0">
        {categories.map((c) => (
          <div key={c} className="col-12 col-md-6 p-0 pb-2">
            {c && <h6>{c}</h6>}
            <CheckList items={items.filter((e) => (e.category ?? '') === c)} selected={ids} onToggle={(id) => onChange((x) => toggled(x, id))} />
          </div>
        ))}
      </div>
    </section>
  );
}
