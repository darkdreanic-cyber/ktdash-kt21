// KTDash's Factions, faction and kill team pages.
import { useLayoutEffect, useRef, useState, type ReactElement, type ReactNode } from 'react';
import { flushSync } from 'react-dom';
import {
  EDITION_LABEL, type AnyKillTeam, type AnyOperative, type DataPack, type Edition, type EquipmentItem, type Faction, type Ploy, type SourceInfo, type TacOp, type Weapon,
} from '../../core/types.ts';
import { printedIn } from '../../data/kt21Sources.ts';
import { isBorrowed, isSamplePack, type TeamRef } from '../../data/packs.ts';
import { ruleset } from '../../rulesets/index.ts';
import { figureWords } from '../../rulesets/words.ts';
import { kt18OwnPrices } from '../../rulesets/kt18/index.ts';
import { describedFireTeams, fireTeamBlocks, fireTeamKind } from '../../rulesets/kt21/fireTeams.ts';
import { SHAPE_INCHES } from '../../rulesets/kt21/gauges.ts';
import { HOSTED } from '../../site.ts';
import { useApp } from '../../store/appStore.ts';
import { pageHref } from '../../store/links.ts';
import { routeHref } from '../../store/route.ts';
import { OpCard, OpGrid, WeaponTable, type CardHeadProps } from '../components/Datacard.tsx';
import { OldPageLink } from '../components/OldPageLink.tsx';
import { OperativeEditor } from '../components/OperativeEditor.tsx';
import { Shape } from '../components/Shapes.tsx';
import { Backdrop, TeamPage } from '../components/TeamPage.tsx';
import {
  Badge, Banner, CardImage, Empty, Icon, Loading, PopupButton, RuleEntry, RulesText, Tabs, TextInput, TitleBar, cx, portraitUrl, type TabOption,
} from '../components/ui.tsx';
import { still } from '../fade.ts';
import { equipmentFor, offeredTeams, teamHref, usePrinted, useTeam, useTeams, useTitle } from '../hooks.ts';

interface Group {
  faction: Faction;
  teams: TeamRef[];
}

/** Factions in the pack's order, each with its kill teams by name. */
function byFaction(teams: TeamRef[], packs: DataPack[]): Group[] {
  const groups = new Map<string, Group>();
  for (const p of packs) for (const faction of p.factions) if (!groups.has(faction.id)) groups.set(faction.id, { faction, teams: [] });
  for (const t of offeredTeams(teams)) {
    const id = t.team.factionId;
    if (!groups.has(id)) groups.set(id, { faction: { id, name: id }, teams: [] });
    groups.get(id)?.teams.push(t);
  }
  for (const g of groups.values()) g.teams.sort((a, b) => a.team.name.localeCompare(b.team.name));
  return [...groups.values()].filter((g) => g.teams.length);
}

export function useFactions(edition: Edition) {
  const { teams, packs, loading } = useTeams(edition);
  const syncing = useApp((s) => s.syncing);
  const onlySamples = teams.length > 0 && teams.every((t) => isSamplePack(t.packId));
  return { groups: byFaction(teams, packs), packs, onlySamples, loading: loading || (!isBorrowed(edition) && syncing && (onlySamples || !teams.length)) };
}

export function SourceLink({ source }: { source: SourceInfo }) {
  return source.url ? <a href={source.url}>{source.label}</a> : <>{source.label}</>;
}

/** Marks what OCR read from card scans and nobody has checked yet. */
function Unchecked() {
  return <Badge tone="warn" title="Read from card images by OCR">Check vs cards</Badge>;
}

function Credits({ edition, packs }: { edition: Edition; packs: DataPack[] }) {
  return packs.filter((p) => !isSamplePack(p.id)).map((p) => (
    <p key={p.id} className="small greytext p-2 m-0">{EDITION_LABEL[edition]} data: <SourceLink source={p.source} />. Portraits: KTDash by vjosset, and Games Workshop. Thank you!</p>
  ));
}

/** A faction's text: three lines of it, and a button for the rest where there is more. The whole text is always on the page, the style sheet cuts it. */
function CutText({ children }: { children: string }) {
  const box = useRef<HTMLParagraphElement>(null);
  const [open, setOpen] = useState(false);
  const [cut, setCut] = useState(true); // comes back only when the text has folded
  const [more, setMore] = useState(false);
  const from = useRef<number>(undefined); // the height at the tap, also in the middle of a slide

  useLayoutEffect(() => {
    const el = box.current!;
    if (!cut) return;
    const measure = () => setMore(el.scrollHeight - el.clientHeight > 1);
    measure();
    const watch = new ResizeObserver(measure);
    watch.observe(el);
    void document.fonts.ready.then(measure);
    return () => watch.disconnect();
  }, [cut]);

  useLayoutEffect(() => {
    const el = box.current!;
    const start = from.current;
    if (start === undefined) return;
    from.current = undefined;
    const fold = () => flushSync(() => setCut(true));
    if (still()) { if (!open) setCut(true); return; }
    el.classList.toggle('kt-cut', !open);
    const end = el.getBoundingClientRect().height;
    el.classList.remove('kt-cut');
    const slide = el.animate(
      { maxHeight: [`${start}px`, `${end}px`] },
      { duration: open ? 240 : 160, easing: 'cubic-bezier(.16, 1, .3, 1)', fill: open ? 'none' : 'forwards' },
    );
    if (!open) slide.onfinish = () => { fold(); slide.cancel(); };
    return () => { slide.onfinish = null; slide.cancel(); };
  }, [open]);

  const turn = () => {
    from.current = box.current!.getBoundingClientRect().height;
    setCut(false);
    setOpen(!open);
  };
  return (
    <>
      <p ref={box} className={cx('card-text p-2 m-0 kt-rules kt-lines', cut && 'kt-cut')}>{children}</p>
      {(more || open) && <button type="button" className="kt-plain kt-more text-decoration-underline noprint" aria-expanded={open} onClick={turn}>{open ? 'Read less' : 'Read more'}</button>}
    </>
  );
}

export function FactionsScreen({ edition }: { edition: Edition }) {
  const { groups, packs, onlySamples, loading } = useFactions(edition);
  const [q, setQ] = useState('');
  useTitle('Factions');
  usePrinted(edition); // asked for a page early, so that a kill team page has its line when it is first drawn; nothing here waits for it
  const settings = routeHref({ edition, page: 'settings' });
  const n = q.trim().toLowerCase();
  const shown = groups
    .map((g) => ({ ...g, teams: g.teams.filter(({ team }) => `${team.name} ${team.keyword ?? ''} ${g.faction.name}`.toLowerCase().includes(n)) }))
    .filter((g) => g.teams.length);
  return (
    <>
      <TitleBar icon="book-dead">Factions</TitleBar>
      <OldPageLink />
      {loading ? <Loading>Loading Factions…</Loading> : (
        <>
          {onlySamples && <Empty>Only an invented sample team is here. <a href={settings}>Load your {EDITION_LABEL[edition]} data file</a> to see every kill team.</Empty>}
          {groups.length > 0 && <TextInput className="p-1" type="search" label="Search kill teams" hideLabel placeholder="Search kill teams" value={q} onChange={setQ} />}
          {!shown.length && (
            <Empty>
              {q ? `No kill teams match “${q}”.` : <NotLoaded edition={edition} />}
            </Empty>
          )}
          <div className="card-group kt-banner-row">
            {shown.map(({ faction, teams }) => (
              <div key={faction.id} className="col-12 col-md-6 col-xl-4 p-1 kt-banner-col">
                <div className="card darkcard h-100 kt-faction">
                  <CardImage src={portraitUrl(faction.portrait, teams[0].team.portrait)} />
                  <h1 className="card-title orange text-center"><a href={routeHref({ edition, page: 'faction', id: faction.id })}>{faction.name}</a></h1>
                  {faction.description && <CutText>{faction.description}</CutText>}
                  <div className="card-footer m-0 p-1 line-top-light">
                    <div className="kt-teams">
                      {teams.map(({ packId, team }) => <div key={`${packId}/${team.id}`}><a href={teamHref(team, packId)}>{team.name}</a>{team.needsReview && <> <Unchecked /></>}</div>)}
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
          <Credits edition={edition} packs={packs} />
        </>
      )}
    </>
  );
}

/** Picture left, description right, as at the top of KTDash's faction and kill team pages. `children` stand under the description. */
export function Hero({ portrait, description, children }: { portrait: string; description?: string; children?: ReactNode }) {
  return (
    <div className="kt-banner-beside">
      <div className="row m-0 p-0">
        <div className="col-12 col-sm-5 col-lg-4 p-0"><Banner className="noprint" src={portrait} /></div>
        <div className="col-12 col-sm-7 col-lg-8">{description && <p className="kt-rules kt-lede">{description}</p>}{children}</div>
      </div>
    </div>
  );
}

export function FactionScreen({ edition, id }: { edition: Edition; id: string }) {
  const { groups, packs, loading } = useFactions(edition);
  const group = groups.find((g) => g.faction.id === id);
  useTitle(group?.faction.name);
  usePrinted(edition); // as on the list of factions
  if (loading) return <Loading>Loading Faction…</Loading>;
  if (!group) return <NotFound edition={edition} what="Faction" unread={isBorrowed(edition) && !packs.length} />;
  const { faction, teams } = group;
  const portrait = portraitUrl(faction.portrait, teams[0].team.portrait);
  return (
    <>
      <div className="kt-backdrop noprint" style={{ backgroundImage: `url("${portrait}")` }} />
      <TitleBar back={{ label: 'Factions', href: routeHref({ edition, page: 'factions' }) }}>{faction.name}</TitleBar>
      <OldPageLink />
      <div className="pt-2"><Hero portrait={portrait} description={faction.description} /></div>
      <br />
      <h1 className="px-2">Kill Teams</h1>
      <div className="card-group kt-banner-row">
        {teams.map(({ packId, team }) => (
          <div key={`${packId}/${team.id}`} className="col-12 col-md-6 col-xl-4 col-xxl-3 kt-five p-1 kt-banner-col">
            <div className="card darkcard h-100">
              <CardImage src={portraitUrl(team.portrait, faction.portrait)} />
              <h2 className="card-title orange text-center"><a href={teamHref(team, packId)}>{team.name}</a>{team.needsReview && <> <Unchecked /></>}</h2>
              {team.description && <p className="card-text p-2 m-0 kt-rules">{team.description}</p>}
              <div className="p-2 mt-auto small">{team.operatives.length} kinds of {figureWords(edition).op}{team.archetypes?.length ? ` · ${team.archetypes.join(', ')}` : ''}</div>
            </div>
          </div>
        ))}
      </div>
      <Credits edition={edition} packs={packs} />
    </>
  );
}

function NotLoaded({ edition }: { edition: Edition }) {
  const settings = routeHref({ edition, page: 'settings' });
  if (isBorrowed(edition)) return <>The kill team data could not be loaded. Check your connection, then reload the page.</>;
  return HOSTED
    ? <>The kill team data could not be loaded. Check your connection, then use Reload Data in <a href={settings}>Settings</a>.</>
    : <>No kill teams for this edition yet. <a href={settings}>Import your data</a>.</>;
}

/** `unread`: the screen that leads here could not read a borrowed edition's file. It is read again here, and when that works "not found" would be wrong. */
function NotFound({ edition, what, unread }: { edition: Edition; what: string; unread: boolean }) {
  const { teams, loading } = useTeams(edition);
  return (
    <>
      <TitleBar icon="book-dead">Factions</TitleBar>
      <OldPageLink />
      {!loading && (
        <Empty>
          {teams.length && !unread ? <>{what} not found. <a href={routeHref({ edition, page: 'factions' })}>Show all factions</a>.</> : <NotLoaded edition={edition} />}
        </Empty>
      )}
    </>
  );
}

type TeamTab = 'operatives' | 'ploys' | 'equipment' | 'rules' | 'tacops';

export function TeamScreen({ edition, id, packId }: { edition: Edition; id: string; packId?: string }) {
  const { team, pack, loading } = useTeam(edition, packId, id);
  const syncing = useApp((s) => s.syncing);
  const [picked, setTab] = useState<TeamTab>('operatives');
  const [editing, setEditing] = useState<AnyOperative | null>(null);
  const lines = usePrinted(edition);
  const edits = !isBorrowed(edition);
  useTitle(team?.name);
  if (loading || (!team && syncing && edits)) return <Loading>Loading Kill Team…</Loading>;
  if (!team || !pack) return <NotFound edition={edition} what="Kill team" unread={isBorrowed(edition) && !pack} />;
  const equipment = listedEquipment(team, pack);
  const rs = ruleset(edition);
  const size = rs.costs({ operatives: [], equipmentIds: [], settings: rs.defaultRosterSettings() }, team).find((c) => c.key === 'ops');
  // The counted size stays in pieces, as it was drawn before there were words for some teams: one string draws the letters a hair differently
  const sized = rs.teamSize?.(team) ?? (size?.limit && <>{size.limit} {size.label.toLowerCase()} in a team</>);
  const printed = printedIn(lines, team);
  const faction = pack.factions.find((f) => f.id === team.factionId);
  const tabs: TabOption<TeamTab>[] = [{ value: 'operatives', label: figureWords(edition).Ops }];
  if (team.ploys.length) tabs.push({ value: 'ploys', label: 'Ploys' });
  if (equipment.length) tabs.push({ value: 'equipment', label: edition === 'kt18' ? 'Wargear' : 'Equipment' });
  if (team.rules.length) tabs.push({ value: 'rules', label: 'Rules' });
  if (team.tacOps?.length) tabs.push({ value: 'tacops', label: 'Tac Ops' });
  const tab = tabs.some((t) => t.value === picked) ? picked : 'operatives';
  const portrait = portraitUrl(team.portrait, faction?.portrait);
  return (
    <TeamPage edition={edition} teamId={id}>
      <Backdrop portraits={[team.portrait, faction?.portrait]} />
      <TitleBar back={{ label: 'Factions', href: routeHref({ edition, page: 'factions' }) }}>{faction && faction.name !== team.name ? <><a href={routeHref({ edition, page: 'faction', id: faction.id })}>{faction.name}</a> : {team.name}</> : team.name}</TitleBar>
      <OldPageLink />
      <div className="pt-2"><Hero portrait={portrait} description={team.description}>{printed && <p className="small greytext m-0"><span className="kt-words p-0">Rules printed in {printed}</span></p>}</Hero></div>
      <br />
      {team.needsReview && (
        <p className="p-2 m-0"><Icon name="exclamation-triangle" /> This kill team was read from card scans by OCR. Check stats and weapons against the printed cards; use Edit on a datacard to fix anything.</p>
      )}
      <Tabs<TeamTab> label="Kill team" value={tab} onChange={setTab} options={tabs} />
      {edition === 'kt21' && <ShapeLegend />}
      {tab === 'operatives' && (
        <>
          {team.composition && (
            <h1 className="px-2 py-1 m-0">
              <PopupButton title="Kill Team Composition" body={<Composition team={team} />}>Kill Team Composition <sup className="h5"><Icon name="far question-circle" /></sup></PopupButton>
              {sized && <span className="d-block small oswald fs-6">{sized}</span>}
            </h1>
          )}
          <Operatives
            team={team}
            card={(op) => <OpCard key={op.id} edition={edition} op={op} team={team} pack={pack} head={CompendiumHeading({ edition, op, onEdit: edits ? () => setEditing(op) : undefined })} />}
          />
        </>
      )}
      {tab === 'ploys' && <PloyColumns team={team}>{(p) => <RuleEntry key={p.id} name={p.name} right={<>{p.needsReview && <Unchecked />} <span className="h5 cinzel kt-price">{p.cpText ?? p.cp} CP</span></>} text={p.text} />}</PloyColumns>}
      {tab === 'equipment' && <EquipmentTab edition={edition} team={team} items={equipment} pack={pack} />}
      {tab === 'rules' && <Columns>{team.rules.map((r) => <RuleEntry key={r.id} name={r.name} text={r.text} />)}</Columns>}
      {tab === 'tacops' && <TacOpList tacOps={team.tacOps ?? []} />}
      <p className="small greytext p-2 m-0">Source: <SourceLink source={pack.source} />{edits && <> · imported {pack.source.importedAt.slice(0, 10)}</>}</p>
      {edits && editing && <OperativeEditor edition={edition} packId={pack.id} teamId={team.id} op={editing} onClose={() => setEditing(null)} />}
    </TeamPage>
  );
}

/** The cards of a kill team page: in one grid, or where a Kill Team 2021 team has several fire teams in a grid for each, under its name. */
export function Operatives({ team, card }: { team: AnyKillTeam; card: (op: AnyOperative) => ReactElement }) {
  const blocks = team.edition === 'kt21' ? fireTeamBlocks(team) : [];
  if (!blocks.length) return <OpGrid>{(team.operatives as AnyOperative[]).map((op) => card(op))}</OpGrid>;
  return blocks.map(({ fireTeam, fireTeam: { id, name, composition }, operatives }) => (
    <section key={id}>
      <h2 className="kt-fireteam">
        {composition ? <PopupButton title={`${fireTeamKind(fireTeam)}: ${name}`} body={composition}>{name} <sup className="h5"><Icon name="far question-circle" /></sup></PopupButton> : name}
      </h2>
      <OpGrid>{operatives.map((op) => card(op))}</OpGrid>
    </section>
  ));
}

/** Kill Team 2021: the four range shapes with their inches, in one line that leads to the rule. */
export function ShapeLegend() {
  const shapes = Object.entries(SHAPE_INCHES);
  return (
    <p className="m-0 noprint kt-legend">
      <a href={pageHref({ edition: 'kt21', page: 'rules', id: 'distances' })} aria-label={`Distances: ${shapes.map(([name, inches]) => `${name} ${inches}"`).join(', ')}`}>
        Distances {shapes.map(([name, inches]) => <span key={name}><Shape name={name} text={`${inches}"`} /> {inches}"</span>)}
      </a>
    </p>
  );
}

export function Composition({ team }: { team: AnyKillTeam }) {
  const fireTeams = team.edition === 'kt21' ? describedFireTeams(team) : [];
  return (
    <>
      {team.archetypes?.length ? <p className="p-1 m-0"><span className="h6 cinzel">Archetypes</span>: {team.archetypes.join(', ')}</p> : null}
      <RulesText text={team.composition ?? ''} />
      {fireTeams.map((f) => <div key={f.id} className="line-top-light pt-2"><h6 className="px-1 m-0">{fireTeamKind(f)}: {f.name}</h6><RulesText text={f.composition ?? ''} /></div>)}
    </>
  );
}

/** The head of a datacard on a kill team page: its name, and under it what the pack says besides. Kill Team 2021 gets the name only: its old page shows no more, and nobody has checked its 43 "max" numbers. */
export function CompendiumHeading({ edition, op, onEdit }: { edition: Edition; op: AnyOperative; onEdit?: () => void }): CardHeadProps {
  const facts = edition === 'kt21' ? '' : [op.max === 0 ? 'Not bought with points' : op.cost !== undefined && `${op.cost} pts`, op.max && `max ${op.max}`, op.baseSize && `${op.baseSize}mm base`].filter(Boolean).join(' · ');
  return {
    name: op.name,
    edit: onEdit && { label: `Edit datacard ${op.name}`, title: 'Edit datacard', onEdit },
    note: (facts || op.needsReview) && <>{facts} {op.needsReview && <Badge tone="warn" title="Read from card images by OCR">Check vs card</Badge>}</>,
  };
}

/** Entries in one box, down its columns on the screen and in rows on paper. */
export function Columns({ children }: { children: React.ReactNode[] }) {
  return <div className="row p-0 m-0 pt-2 kt-rulings">{children.map((c, i) => <div key={i} className="col-12 col-lg-6 col-xl-4">{c}</div>)}</div>;
}

const PLOY_TITLES: Record<Ploy['kind'], string> = {
  strategy: 'Strategy Ploys', firefight: 'Firefight Ploys', strategic: 'Strategic Ploys', tactical: 'Tactical Ploys',
};

/** Ploys side by side by kind, as on KTDash. */
export function PloyColumns({ team, children }: { team: AnyKillTeam; children: (p: Ploy) => React.ReactNode }) {
  const kinds = [...new Set(team.ploys.map((p) => p.kind))];
  return (
    <div className="row m-0 p-0 pt-2">
      {kinds.map((k) => (
        <div key={k} className={cx('col-12', kinds.length > 1 && 'col-md-6')}>
          <h3>{PLOY_TITLES[k]}</h3>
          <div className="kt-rulings">{team.ploys.filter((p) => p.kind === k).map(children)}</div>
        </div>
      ))}
    </div>
  );
}

/** Tac Ops by archetype, each with its number in it, as on the old Kill Team 2021 page. The order is the data's. */
function TacOpList({ tacOps }: { tacOps: TacOp[] }) {
  return [...new Set(tacOps.map((t) => t.archetype))].map((a) => (
    <section key={a}>
      <h3 className="px-2 pt-2 m-0">{a}</h3>
      <Columns>{tacOps.filter((t) => t.archetype === a).map((t, i) => <RuleEntry key={t.id} name={t.name} right={<em>{a} {i + 1}</em>} text={t.text} />)}</Columns>
    </section>
  ));
}

/**
 * What the Equipment tab of a kill team page lists. Kill Team 2021: the items its old page lists. The choices made when a team is built
 * (Chapter Tactics and so on) are in `equipment` too, and are not shown yet (DECISIONS M23).
 */
function listedEquipment(team: AnyKillTeam, pack: DataPack): EquipmentItem[] {
  const items = equipmentFor(team, pack);
  return team.edition === 'kt21' ? items.filter((e) => e.category === 'Equipment') : items;
}

/** The Equipment tab of a kill team page: the edition's lines about choices that are not listed and about marked items, if it has them, and the list. */
export function EquipmentTab({ team, ...list }: { edition: Edition; team: AnyKillTeam; items: EquipmentItem[]; pack?: DataPack }) {
  const rs = ruleset(list.edition);
  const [choices, marks] = [rs.choicesNote?.(team), rs.equipmentNote?.(team)];
  return <>{choices && <p className="p-2 m-0">{choices}</p>}{marks && <p className="p-2 m-0">{marks}</p>}<EquipmentList {...list} team={team} /></>;
}

export function EquipmentList({ edition, items, pack, team }: { edition: Edition; items: EquipmentItem[]; pack?: DataPack; team?: AnyKillTeam }) {
  const categories = [...new Set(items.map((e) => e.category ?? ''))];
  return categories.map((c) => (
    <section key={c}>
      {categories.length > 1 && c && <h3 className="px-2 pt-2 m-0">{c}</h3>}
      <Columns>
        {items.filter((e) => (e.category ?? '') === c).map((e) => (
          <RuleEntry key={e.id} name={e.name} right={e.cost ? <span className="h5 cinzel kt-price">{e.costText ?? e.cost} {edition === 'kt18' ? 'pts' : 'EP'}</span> : undefined} text={e.text}>
            {team?.edition === 'kt18' && kt18OwnPrices(team, e).map((o) => <p key={o.name} className="small m-0">{o.name}: {o.cost} pts</p>)}
            {e.weapon && <WeaponTable edition={edition} weapons={[e.weapon as Weapon<unknown>]} pack={pack} />}
          </RuleEntry>
        ))}
      </Columns>
    </section>
  ));
}
