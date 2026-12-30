// KTDash's Dashboard: one kill team at a time, the opponent on the second tab.
import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useLayoutEffect, useRef, useState, type MouseEvent } from 'react';
import { flushSync } from 'react-dom';
import { db } from '../../core/db.ts';
import {
  belowHalfWounds, endBattle, ployUsed, renameSide, setBroken, setCp, setInitiative, setOrder, setPrimaryOp, setVp, spendPloy, startingVp, toggleFlag,
  type OperativeFlag,
} from '../../core/match.ts';
import type { AnyKillTeam, AnyOperative, DataPack, Edition, Kt18Operative, MatchOperative, MatchState, RosterOperative, Roster } from '../../core/types.ts';
import { loadTeam, updateRoster } from '../../data/packs.ts';
import { ruleset } from '../../rulesets/index.ts';
import { figureWords } from '../../rulesets/words.ts';
import { notReady } from '../../rulesets/loadout.ts';
import { newGame, type Pair } from '../../rulesets/start.ts';
import { kt18BrokenCheck, kt18PlayOn, kt18ResolveInjury, kt18Rounds } from '../../rulesets/kt18/index.ts';
import { kt24CountedGrade, kt24CpWaiting, kt24LeftReady, kt24PloyBarred, kt24SetInitiative, kt24SetKillGrade } from '../../rulesets/kt24/game.ts';
import { ROOT } from '../../site.ts';
import { go, useApp } from '../../store/appStore.ts';
import { announceMatch, useMatch } from '../../store/matchStore.ts';
import { routeHref } from '../../store/route.ts';
import { usePlayerName, useSettings } from '../../store/settings.ts';
import { Calculator } from '../components/Calculator.tsx';
import { OpCard, OpGrid, OpName, cardNames } from '../components/Datacard.tsx';
import { BrokenCard, ErrorBoundary } from '../components/ErrorBoundary.tsx';
import { Backdrop, TeamPage } from '../components/TeamPage.tsx';
import { teamKey } from '../components/UnitPicker.tsx';
import {
  Badge, Button, DraftTextarea, Empty, Halves, Icon, Loading, Menu, Modal, Pulse, RuleEntry, Select, Stepper, Tabs, TextInput, TitleBar, ask, cx, type MenuItem, type TabOption,
} from '../components/ui.tsx';
import { still } from '../fade.ts';
import { equipmentFor, teamHref, useKeepTeam, useTitle } from '../hooks.ts';
import { quickTaps } from '../steady.ts';
import { Columns, EquipmentList, PloyColumns } from './Factions.tsx';

type Side = 0 | 1;

const isGame = (id: string | undefined) => !!id?.startsWith('match_');

/** `id` is a game to show, or a roster to deploy. */
export function DashboardScreen({ edition, id }: { edition: Edition; id?: string }) {
  const match = useMatch((s) => s.match);
  const missing = useMatch((s) => s.missing);
  const load = useMatch((s) => s.load);
  const wanted = isGame(id) ? id : undefined;
  useTitle('Play');
  useEffect(() => {
    if (!wanted || useMatch.getState().match?.id === wanted) return;
    void load(wanted);
  }, [wanted, load]);
  if (wanted && missing !== wanted) return match?.id === wanted ? <Tracker match={match} /> : <Loading>Loading…</Loading>;
  return <GameSetup edition={edition} rosterId={id} />;
}

function GameSetup({ edition, rosterId }: { edition: Edition; rosterId?: string }) {
  const notify = useApp((s) => s.notify);
  const rosters = useLiveQuery(() => db.rosters.where('edition').equals(edition).reverse().sortBy('updatedAt'), [edition]);
  const matches = useLiveQuery(() => db.matches.where('edition').equals(edition).reverse().sortBy('updatedAt'), [edition]) ?? [];
  const start = useMatch((s) => s.start);
  const [pickedA, setA] = useState<string | null>(null);
  const [b, setB] = useState('');
  const settings = useSettings(edition);
  const me = usePlayerName();
  const [names, setNames] = useState<[string, string]>([me || 'Player 1', 'Player 2']);
  const rs = ruleset(edition);
  if (!rosters) return <Loading>Loading…</Loading>;
  // Until you choose: the roster to deploy, else the last one changed. "None" stays a real choice.
  const a = pickedA ?? (rosters.find((r) => r.id === rosterId) ?? rosters[0])?.id ?? '';
  const begin = async () => {
    const picked: Pair<Roster> = [rosters.find((r) => r.id === a), rosters.find((r) => r.id === b)];
    const teams = (await Promise.all(picked.map(async (r) => (await loadTeam(r?.packId, r?.teamId)).team))) as Pair<AnyKillTeam>;
    const missing = picked.find((r, i) => r && !teams[i]);
    if (missing) return notify(`The kill team for ${missing.name} isn't loaded. Load its data in Settings first.`, true);
    const m = newGame(edition, picked, teams, names, settings);
    await start(m);
    go({ edition, page: 'dashboard', id: m.id });
    notify(`Game started. Set up, then use Begin Battle to start ${rs.turnLabel.toLowerCase()} 1.`);
  };
  const chosen = [a, b].flatMap((id, i) => (id && !(i && a === b) ? rosters.filter((r) => r.id === id) : []));
  const list = rosters.map((r) => ({ value: r.id, label: r.name }));
  const remove = async (m: MatchState) => {
    if (!await ask({ title: `Delete the game "${m.title}"?`, body: "This can't be undone.", yes: 'Delete', no: 'Keep It', danger: true })) return;
    if (useMatch.getState().match?.id === m.id) useMatch.getState().close();
    await db.matches.delete(m.id);
    announceMatch(m.id);
  };
  return (
    <>
      <TitleBar icon="dice">Play</TitleBar>
      <div className="container">
        <h2 className="pt-2">New Game</h2>
        {!rosters.length && <p><a href={routeHref({ edition, page: 'rosters' })}>Build a roster</a> first to see its {figureWords(edition).ops} here. You can also keep score without one.</p>}
        <div className="row">
          <div className="col-12 col-md-6">
            <TextInput className="pb-2" label="Your Name" value={names[0]} onChange={(v) => setNames([v, names[1]])} />
            <Select className="pb-2" label="Your Roster" value={a} onChange={setA} options={[{ value: '', label: '(none)' }, ...list]} />
          </div>
          <div className="col-12 col-md-6">
            <TextInput className="pb-2" label="Opponent's Name" value={names[1]} onChange={(v) => setNames([names[0], v])} />
            <Select className="pb-2" label="Opponent's Roster" value={b} onChange={setB} options={[{ value: '', label: 'not on this phone' }, ...list]} />
          </div>
        </div>
        {chosen.map((r) => (
          <ErrorBoundary
            key={r.id} resetKey={r}
            fallback={() => (
              <div className="pb-2">
                <Icon name="exclamation-triangle" className="text-warning" /> <strong>{r.name}</strong> can't be checked: part of it is damaged.
                {' '}<a href={routeHref({ edition, page: 'roster', id: r.id })}>Open the roster</a>
              </div>
            )}
          >
            <RosterCheck roster={r} />
          </ErrorBoundary>
        ))}
        {/* With no roster yet, building one is the first step */}
        {!rosters.length && <><a className="btn btn-primary" href={routeHref({ edition, page: 'rosters' })}><Icon name="far plus-square" /> New Roster</a>{' '}</>}
        <Button kind={rosters.length ? 'primary' : 'secondary'} onClick={begin}><Icon name="dice" /> Start Game</Button>
        <br /><br />
        <h2 className="line-top-light pt-2">Saved Games</h2>
        {!matches.length && <p>No saved games for this edition.</p>}
        <div className="row">
          {matches.map((m) => {
            const menu = [{ icon: 'trash-alt', label: 'Delete Game', onClick: () => void remove(m) }];
            return (
              <div key={m.id} className="col-12 col-md-6 p-1">
                <ErrorBoundary resetKey={m} fallback={() => <BrokenCard name={m.title} what="game" menu={menu} />}>
                  <SavedGame match={m} menu={menu} />
                </ErrorBoundary>
              </div>
            );
          })}
        </div>
      </div>
    </>
  );
}

function SavedGame({ match: m, menu }: { match: MatchState; menu: MenuItem[] }) {
  const rs = ruleset(m.edition);
  return (
    <div className="card darkcard h-100">
      <div className="orange d-flex p-1">
        <h4 className="m-0 flex-grow-1 text-break"><a href={routeHref({ edition: m.edition, page: 'dashboard', id: m.id })}>{m.title}</a></h4>
        <Menu label={`More for ${m.title}`} items={menu} />
      </div>
      <div className="p-1">{m.sides[0].name} {rs.totalVp(m, 0)} - {rs.totalVp(m, 1)} {m.sides[1].name}</div>
      <div className="small p-1">
        {m.finished ? 'Finished' : m.turn === 0 ? 'Setup' : `${rs.turnLabel} ${m.turn} · ${m.phase}`} · {new Date(m.updatedAt).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}
      </div>
    </div>
  );
}

/** What is still missing in a roster about to be played; the game can start all the same. */
function RosterCheck({ roster }: { roster: Roster }) {
  const team = useLiveQuery(async () => (await loadTeam(roster.packId, roster.teamId)).team, [roster.packId, roster.teamId]);
  const missing = team ? notReady(roster, team) : [];
  if (!missing.length) return null;
  return (
    <div className="pb-2">
      <Icon name="exclamation-triangle" className="text-warning" /> <strong>{roster.name}</strong> isn't ready:
      {' '}<a href={routeHref({ edition: roster.edition, page: 'roster', id: roster.id })}>edit the roster</a>
      <ul className="m-0">{missing.map((m) => <li key={m}>{m}</li>)}</ul>
    </div>
  );
}

interface SideData {
  team?: AnyKillTeam;
  pack?: DataPack;
  roster?: Roster;
}

function useSides(match: MatchState): SideData[] {
  const data = useLiveQuery(
    () => Promise.all(match.sides.map(async (s): Promise<SideData> => {
      const roster = s.rosterId ? await db.rosters.get(s.rosterId) : undefined;
      // Games saved before the kill team was stored with them: look it up through the roster.
      const from = s.teamId ? s : roster;
      return { ...(await loadTeam(from?.packId, from?.teamId)), roster };
    })),
    [match.id],
  );
  useKeepTeam(data?.[0]?.team);
  useKeepTeam(data?.[1]?.team);
  return data ?? [{}, {}];
}

/**
 * What the band over a game needs measured: how the name fits (at full size, smaller on one line, or on two, or `cut` there), and the height of the
 * band, which the page keeps free at the top when it scrolls to something (--kt-held in index.css; <html> reads it, so it stands there).
 */
function useBand(title: string) {
  const band = useRef<HTMLDivElement>(null);
  const name = useRef<HTMLHeadingElement>(null);
  const [cut, setCut] = useState(false);
  useLayoutEffect(() => {
    const [bar, h] = [band.current!, name.current!];
    const { style } = document.documentElement;
    const measure = () => {
      const fits = (how: string) => { h.dataset.fit = how; return h.scrollWidth <= h.clientWidth && h.scrollHeight <= h.clientHeight * 1.25; };
      setCut(!fits('one') && !fits('small') && !fits('two')); // A third line, not a letter that reaches out of its own
      style.setProperty('--kt-held', `${bar.offsetHeight}px`);
    };
    measure();
    const seen = new ResizeObserver(measure);
    for (const el of [bar, h]) seen.observe(el);
    document.fonts.addEventListener('loadingdone', measure);
    return () => {
      seen.disconnect();
      document.fonts.removeEventListener('loadingdone', measure);
      style.removeProperty('--kt-held');
    };
  }, [title]);
  return { band, name, cut };
}

type TrackerTab = 'ops' | 'ploys' | 'equipment' | 'tacops' | 'notes';

export function Tracker({ match }: { match: MatchState }) {
  const { apply, undo, redo, past, future, close, unsaved, retry } = useMatch();
  const sides = useSides(match);
  const rs = ruleset(match.edition);
  const [side, setSide] = useState<Side>(0);
  const [picked, setTab] = useState<TrackerTab>('ops');
  const [sticky, setSticky] = useState(true);
  const [dialog, setDialog] = useState<'dice' | 'name' | null>(null);
  const [folded, setFolded] = useState<ReadonlySet<string>>(new Set());
  const { team, pack, roster } = sides[side];
  const s = match.sides[side];
  const ops = match.operatives.filter((o) => o.side === side);
  // A game under way follows the roster, so weapons and equipment chosen later still show; a finished one keeps what it was played with
  const live = match.finished ? undefined : roster;
  const equipmentIds = live?.equipmentIds ?? s.equipmentIds;
  const equipment = team && equipmentFor(team, pack).filter((e) => equipmentIds?.includes(e.id));
  const pickInitiative = (x: Side) => apply((m) => (m.edition === 'kt24' ? kt24SetInitiative(m, x) : setInitiative(m, x)));
  const keyOf = (x: Side) => {
    const { team: t, pack: p } = sides[x];
    return t && p && teamKey(p.id, t.id);
  };
  const nextPhase = async () => {
    const left = match.edition === 'kt24' ? kt24LeftReady(match) : 0;
    const ends = match.turn >= rs.maxTurns ? 'the battle' : `turning point ${match.turn}`;
    if (left > 0 && !await ask({ title: `${left} ${left === 1 ? 'operative has' : 'operatives have'} not been activated.`, body: `End ${ends}?`, yes: 'End It', no: 'Go Back' })) return;
    const now = useMatch.getState().match; // another tab may have played on while the question stood here
    if (now?.id !== match.id || now.turn !== match.turn || now.phase !== match.phase) return;
    apply((m) => rs.nextPhase(m));
  };
  const leave = () => {
    close();
    go({ edition: match.edition, page: 'dashboard' });
  };
  const tabs: TabOption<TrackerTab>[] = [{ value: 'ops', label: 'Operatives' }];
  if (team?.ploys.length) tabs.push({ value: 'ploys', label: 'Ploys' });
  if (equipment?.length) tabs.push({ value: 'equipment', label: 'Equip' });
  if (team?.tacOps?.length) tabs.push({ value: 'tacops', label: 'Tac Ops' });
  tabs.push({ value: 'notes', label: roster ? 'Notes & Log' : 'Log' });
  const playOn = match.edition === 'kt18' ? kt18PlayOn(match) : undefined;
  const tab = tabs.some((t) => t.value === picked) ? picked : 'ops';
  const column = 'col-4 center';
  const phase = match.turn === 0 ? 'Setup' : match.phase;
  const cpWaiting = match.edition === 'kt24' && kt24CpWaiting(match);
  const settings = useSettings(match.edition);
  const title = roster?.name ?? s.teamName ?? s.name;
  const { band, name, cut } = useBand(title);
  return (
    <TeamPage edition={match.edition} teamId={s.teamId ?? team?.id}>
      {settings.portraits && <Backdrop portraits={[team?.portrait, pack?.factions.find((f) => f.id === team?.factionId)?.portrait]} />}
      <Tabs<string>
        label="Side" value={String(side)} onChange={(v) => setSide(Number(v) as Side)}
        options={match.sides.map((x, i) => ({
          value: String(i),
          label: <>{match.initiative === i && <><Icon name="flag" /><span className="visually-hidden">Has initiative: </span></>}{x.name} <Badge tone="accent">{rs.totalVp(match, i as Side)} VP</Badge></>,
        }))}
      />
      <div ref={band} className={cx('orange container-fluid kt-game', sticky && 'sticky-top')}>
        <div className="d-flex kt-game-top">
          <h1 ref={name} className="m-0 flex-grow-1 text-break">{title}</h1>
          <div className="h3 m-0 kt-game-ends">
            <button type="button" className="kt-plain kt-undo" title="Undo" disabled={!past.length} onClick={undo}><Icon name="undo-alt" /><span className="visually-hidden">Undo</span></button>
            <Menu
              label="More"
              items={[
                { icon: 'dice-d6', label: 'Dice Calculator', onClick: () => setDialog('dice') },
                { icon: 'thumbtack', label: sticky ? 'Unstick Tracker' : 'Sticky Tracker', onClick: () => setSticky(!sticky) },
                { icon: 'compress-arrows-alt', label: 'Collapse All', onClick: () => setFolded(new Set(match.operatives.map((o) => o.uid))) },
                { icon: 'expand-arrows-alt', label: 'Expand All', onClick: () => setFolded(new Set()) },
                { icon: 'edit', label: 'Edit Player Name', onClick: () => setDialog('name') },
                ...(roster ? [{ icon: 'users', label: 'Go to Roster', href: routeHref({ edition: match.edition, page: 'roster', id: roster.id }) }] : []),
                ...(match.finished ? [] : [{ icon: 'flag-checkered', label: 'End Battle', onClick: () => apply(endBattle) }]),
                { icon: 'sign-out-alt', label: 'Close Game', onClick: leave },
              ]}
            />
          </div>
        </div>
        <div className="row h3 cinzel m-0 kt-game-row">
          <div className={column}><div>CP</div><div><Stepper key={side} game label="CP" value={s.cp} onChange={(cp) => apply((m) => setCp(m, side, cp))} /></div></div>
          <div className={column}>
            {/* The turn is one line of text by itself, as tools/check/phone.mjs and kt18-game.js look for it */}
            <div>Turn</div><div>{match.finished ? 'Over' : match.turn === 0 ? '-' : `${match.turn}/${match.edition === 'kt18' ? kt18Rounds(match) : rs.maxTurns}`}</div>
            {!match.finished && <div>{phase}</div>}
          </div>
          <div className={column}><div>VP</div><div><Pulse key={side} value={rs.totalVp(match, side)} /></div></div>
        </div>
      </div>
      <div className="orange container-fluid kt-game-team">
        {cut && <strong>{title}</strong>}
        {team ? <a href={teamHref(team, s.packId ?? pack?.id ?? '')}>{team.name}</a> : <span>{s.teamName ?? 'Untracked team'}</span>}
      </div>
      <div className="d-flex flex-wrap align-items-center gap-2 kt-phase">
        <span className="h5 cinzel m-0 kt-words">{match.finished ? 'Battle Over' : phase}</span>
        {!match.finished && <Button kind={cpWaiting ? undefined : 'primary'} onClick={nextPhase}>{match.turn === 0 ? 'Begin Battle' : <>Next Phase <Icon name="arrow-right" /></>}</Button>}
        <Button onClick={redo} disabled={!future.length} title="Redo"><Icon name="redo-alt" /><span className="visually-hidden">Redo</span></Button>
        <div className="d-flex flex-wrap align-items-center gap-2 kt-initiative">
          <span className={cx('h6 cinzel m-0 kt-words', cpWaiting ? 'text-warning' : 'orangetext')}>{cpWaiting ? 'Set initiative to gain CP' : 'Initiative'}</span>
          {/* While CP waits neither is chosen: a game of the first build of 21 December can hold last turn's initiative then, and a tap on that player gives the CP */}
          <Halves
            label="Initiative" className={cpWaiting ? 'kt-waits' : undefined} value={cpWaiting || match.initiative === null ? undefined : String(match.initiative)}
            onChange={(v) => pickInitiative(Number(v) as Side)} options={[{ value: '0', label: match.sides[0].name }, { value: '1', label: match.sides[1].name }]}
          />
        </div>
        {match.edition === 'kt24' && match.turn >= 2 && !match.finished && match.initiative === null && !cpWaiting && <Badge tone="warn">Set initiative</Badge>}
        {playOn && <span className="small kt-words"><Icon name="dice-d6" /> Variable length? Roll a D6 after this phase: play on with {playOn}+, else <button type="button" className="kt-plain text-decoration-underline" onClick={() => apply(endBattle)}>end the battle</button>.</span>}
      </div>
      <Score match={match} side={side} team={team} />
      <Tabs<TrackerTab> label="Kill team" value={tab} onChange={setTab} options={tabs} />
      {tab === 'ops' && (
        <>
          {!!team?.archetypes?.length && <div className="p-1 kt-archetype"><span className="kt-words"><span className="h6 cinzel orangetext">Archetype</span>: <small>{team.archetypes.join(', ')}</small></span></div>}
          {!ops.length && <Empty>Operatives aren't tracked for this side.</Empty>}
          <OpGrid>
            {ops.map((o, n) => (
              <ErrorBoundary key={o.uid} resetKey={o} fallback={() => <BrokenCard name={o.name} what="operative" />}>
                <TrackedOp
                  index={n} match={match} op={o} taken={live?.operatives.find((r) => `${o.side}-${r.uid}` === o.uid) ?? o} team={team} pack={pack} folded={folded.has(o.uid)}
                  onFold={() => setFolded((f) => { const next = new Set(f); if (!next.delete(o.uid)) next.add(o.uid); return next; })}
                />
              </ErrorBoundary>
            ))}
          </OpGrid>
        </>
      )}
      {tab === 'ploys' && team && <Ploys match={match} side={side} team={team} />}
      {tab === 'equipment' && equipment && <EquipmentList edition={match.edition} items={equipment} pack={pack} />}
      {tab === 'tacops' && <Columns>{(team?.tacOps ?? []).map((t) => <RuleEntry key={t.id} name={t.name} right={<em>{t.archetype}</em>} text={t.text} />)}</Columns>}
      {tab === 'notes' && (
        <div className="p-2">
          {roster && <DraftTextarea label="Roster notes" rows={8} value={roster.notes ?? ''} onChange={(notes) => void updateRoster(roster.id, (r) => ({ ...r, notes }))} placeholder="Roster notes" />}
          <h3 className="pt-2">Log</h3>
          <ol className="list-unstyled">
            {[...match.log].reverse().map((l, i) => <li key={match.log.length - i}><span className="greytext small">{l.turn ? `${rs.turnLabel} ${l.turn}` : 'Setup'}</span> {l.msg}</li>)}
          </ol>
        </div>
      )}
      {dialog === 'dice' && <Modal title="Dice Calculator" icon="dice-d6" onClose={() => setDialog(null)}><Calculator edition={match.edition} start={[keyOf(side), keyOf((1 - side) as Side)]} /></Modal>}
      {dialog === 'name' && (
        <PlayerName name={s.name} onClose={() => setDialog(null)} onSave={(name) => apply((m) => renameSide(m, side, name))} />
      )}
      {unsaved && (
        <div className="kt-unsaved" role="alert">
          <span><Icon name="exclamation-triangle" className="text-warning" /> This game is not being saved. Keep this page open: every change tries again.</span>
          <Button onClick={retry}>Try Again</Button>
        </div>
      )}
    </TeamPage>
  );
}

function PlayerName({ name, onSave, onClose }: { name: string; onSave: (n: string) => void; onClose: () => void }) {
  const [text, setText] = useState(name);
  const save = () => {
    if (text.trim()) onSave(text.trim());
    onClose();
  };
  return (
    <Modal title="Edit Player Name" icon="edit" onClose={onClose} changed={text !== name} footer={<><Button onClick={onClose}>Cancel</Button><Button kind="primary" onClick={save}>Save</Button></>}>
      <TextInput className="p-1" label="Player Name" value={text} onChange={setText} />
    </Modal>
  );
}

/** How the Score of a phone opens and shuts, in ms. The curve is --kt-glide of index.css. */
const SLIDES = { open: 240, shut: 160 };

/** Victory points by category and what else belongs to one side, on lines like KTDash's "Elite Points". On a phone they fold away under a line "Score". */
function Score({ match, side, team }: { match: MatchState; side: Side; team?: AnyKillTeam }) {
  const apply = useMatch((x) => x.apply);
  const rs = ruleset(match.edition);
  const s = match.sides[side];
  const derived = rs.derivedVp?.(match, side);
  const ldOf = (o: MatchOperative) => ((team?.operatives as AnyOperative[] | undefined)?.find((t) => t.id === o.typeId) as Kt18Operative | undefined)?.stats.Ld ?? 0;
  const broken = match.edition === 'kt18' ? kt18BrokenCheck(match, side, ldOf) : undefined;
  const counted = match.edition === 'kt24' ? kt24CountedGrade(match, side) : 0;
  const [open, setOpen] = useState(false);
  const body = useRef<HTMLDivElement>(null);
  const slide = useRef<Animation | null>(null);
  const [moves, setMoves] = useState<keyof typeof SLIDES>();
  const tap = () => {
    if (!still()) setMoves(open ? 'shut' : 'open');
    setOpen(!open);
  };
  // As a section of the Rules slides (components/RuleBook.tsx): from where it is, also when a second tap turns it round. It is on the page until it has slid shut
  useLayoutEffect(() => {
    const el = body.current;
    if (!moves || !el) return;
    const now = () => getComputedStyle(el).height;
    const from = slide.current || moves === 'shut' ? now() : '0px';
    slide.current?.cancel();
    const going = el.animate([{ height: from }, { height: moves === 'open' ? now() : '0px' }], { duration: SLIDES[moves], easing: 'cubic-bezier(.16, 1, .3, 1)', fill: 'forwards' });
    slide.current = going;
    going.onfinish = () => {
      if (slide.current !== going) return;
      flushSync(() => setMoves(undefined)); // Off the page first, or it would show whole for a moment
      going.cancel();
      slide.current = null;
    };
  }, [moves]);
  const begun = startingVp(s.vp);
  const points = [...(begun ? [`Start ${begun}`] : []), ...rs.vpCategories.map((c) => `${c.label} ${s.vp[c.key] ?? 0}`), ...(match.edition === 'kt24' && derived ? [`Kill Op ${derived.kill}`] : [])];
  return (
    <>
      <button type="button" className="kt-plain kt-score-open" aria-expanded={open} onClick={tap}>
        <span className="kt-words"><span className="h5 cinzel m-0 orangetext"><Icon name="chevron-right" /> Score</span> <span>{points.join(' · ')}</span></span>
      </button>
      <div ref={body} className={cx('kt-score', (open || moves === 'shut') && 'kt-open')} data-moves={moves}>
        <div className="d-flex flex-wrap align-items-center gap-3 kt-score-row">
          {begun > 0 && <span className="h5 cinzel m-0 text-nowrap kt-words">Start {begun}</span>}
          {rs.vpCategories.map((c) => (
            <span key={c.key} className="h5 cinzel m-0 text-nowrap kt-words">{c.label} <Stepper key={side} game label={c.label} value={s.vp[c.key] ?? 0} max={c.max ?? 99} onChange={(v) => apply((m) => setVp(m, side, c.key, v))} /></span>
          ))}
          {match.edition === 'kt24' && derived && (
            <>
              <span className="h5 cinzel m-0 text-nowrap kt-words">Kill Op <Pulse key={side} value={derived.kill} /></span>
              <span className="h5 cinzel m-0 kt-words">
                Kill Grade <Stepper key={side} game label="Kill grade" value={derived.killGrade} max={5} onChange={(v) => apply((m) => kt24SetKillGrade(m, side, v))} />
                {derived.killGrade !== counted && <small style={{ textTransform: 'none' }}> (counted {counted})</small>}
              </span>
              <Select
                label="Primary op" hideLabel value={s.primaryOp ?? ''}
                onChange={(v) => apply((m) => setPrimaryOp(m, side, (v || undefined) as typeof s.primaryOp))}
                options={[{ value: '', label: 'Primary op: secret' }, { value: 'crit', label: 'Primary: Crit Op' }, { value: 'tac', label: 'Primary: Tac Op' }, { value: 'kill', label: 'Primary: Kill Op' }]}
              />
              {s.primaryOp && <Badge>{match.finished ? `+${derived.primary} VP` : `+${derived.primary} VP at the end`}</Badge>}
            </>
          )}
        </div>
      </div>
      {broken && (broken.kind !== 'none' || s.broken) && (
        <div className="p-1">
          <Icon name="exclamation-triangle" className={broken.kind === 'auto' || s.broken ? 'text-danger' : 'text-warning'} />{' '}
          {s.broken
            ? 'This kill team is broken.'
            : broken.kind === 'auto'
            ? 'Every model is flesh-wounded, shaken or out of action: the kill team is broken.'
            : `Broken test: ${broken.affected}/${broken.total} models affected. Roll 2D6; above ${broken.target} means broken.`}{' '}
          <label className="pointer"><input type="checkbox" checked={!!s.broken} onChange={(e) => { const v = e.target.checked; apply((m) => setBroken(m, side, v)); }} /> Broken</label>
        </div>
      )}
    </>
  );
}

export function Ploys({ match, side, team }: { match: MatchState; side: Side; team: AnyKillTeam }) {
  const apply = useMatch((x) => x.apply);
  const s = match.sides[side];
  const [taps] = useState(quickTaps);
  return (
    <PloyColumns team={team}>
      {(p) => {
        const used = ployUsed(match, side, p.id);
        const barred = !used && match.edition === 'kt24' ? kt24PloyBarred(match, side, p) : undefined;
        return (
          <RuleEntry
            key={p.id} name={p.name} text={p.text}
            right={<Button small className="my-1 text-nowrap kt-use" disabled={used || !!barred || s.cp < p.cp} onClick={(e) => { if (taps.counts(`${side} ${p.id}`, e)) apply((m) => spendPloy(m, side, p)); }}>{used ? 'Used' : barred ?? `Use (${p.cp} CP)`}</Button>}
          />
        );
      }}
    </PloyColumns>
  );
}

/** The order of an operative in Kill Team 2024, and its change. */
function OrderSwitch({ op, onOrder }: { op: MatchOperative; onOrder: (order: 'engage' | 'conceal') => void }) {
  const half = (value: 'engage' | 'conceal', label: string) => ({ value, label, picture: <img style={{ height: '1.375rem' }} alt="" src={`${ROOT}img/icons/${label}White.png`} /> });
  return <Halves label={`${op.name}: order`} value={op.order} onChange={onOrder} options={[half('engage', 'Engage'), half('conceal', 'Conceal')]} />;
}

export function TrackedOp(props: { index: number; match: MatchState; op: MatchOperative; taken: Pick<MatchOperative, 'weaponIds' | 'equipmentIds'> & Pick<RosterOperative, 'specialism'>; team?: AnyKillTeam; pack?: DataPack; folded: boolean; onFold: () => void }) {
  const { match, op, team, pack, folded } = props;
  const apply = useMatch((s) => s.apply);
  const rs = ruleset(match.edition);
  const { edition } = match;
  const type = (team?.operatives as AnyOperative[] | undefined)?.find((o) => o.id === op.typeId);
  const [taps] = useState(quickTaps);
  const damage = (by: number, e: MouseEvent) => { if (taps.counts(String(by), e)) apply((m) => rs.applyDamage(m, op.uid, by)); };
  const settings = useSettings(edition);
  const badges = rs.statusBadges(op, type, settings);
  const { title, below } = cardNames(settings, props.index, type?.name ?? op.name, op.name);
  const down = op.incapacitated;
  const hurt = badges.some((b) => /Injur|flesh/i.test(b));
  const mark = down ? { icon: 'skull', title: badges[0] } : hurt ? { icon: 'heartbeat', title: 'Injured' } : undefined;
  const orders = !down && (
    <>
      <label className="pointer d-flex align-items-center gap-2 py-1">
        <input
          type="checkbox" className="pointer" style={{ width: 22, height: 22, flexShrink: 0 }} checked={op.activated} aria-label={`${op.name}: ${edition === 'kt18' ? 'acted' : 'activated'}`}
          onChange={() => apply((m) => toggleFlag(m, op.uid, 'activated'))}
        />
        {edition === 'kt18' ? 'Acted' : 'Activated'}
      </label>
      {op.order && <OrderSwitch op={op} onOrder={(x) => apply((m) => setOrder(m, op.uid, x))} />}
    </>
  );
  const wounds = (
    <span className="d-flex justify-content-between align-items-center kt-tally" style={{ touchAction: 'manipulation' }}>
      <button type="button" className="kt-plain kt-tap" aria-label={`${op.name}: 1 damage`} disabled={op.wounds <= 0} onClick={(e) => damage(1, e)}><Icon name="minus" /></button>
      <span><Pulse value={op.wounds} />{edition !== 'kt18' && <span className="h6 kt-tally-most">/{op.maxWounds}</span>}</span>
      <button type="button" className="kt-plain kt-tap" aria-label={`${op.name}: heal 1`} disabled={op.wounds >= op.maxWounds} onClick={(e) => damage(-1, e)}><Icon name="plus" /></button>
    </span>
  );
  const toggle = (flag: OperativeFlag, label: string) => (
    <button type="button" aria-pressed={!!op[flag]} className={cx('btn', op[flag] ? 'btn-primary' : 'btn-secondary')} onClick={() => apply((m) => toggleFlag(m, op.uid, flag))}>{label}</button>
  );
  const status = (
    <div className="kt-status">
      {op.maxWounds > 1 && !down && (
        <div className="d-flex flex-wrap align-items-center gap-2 kt-deal" style={{ touchAction: 'manipulation' }}>
          <span className="h6 cinzel m-0">{edition === 'kt18' && `Wounds ${op.wounds}/${op.maxWounds} · `}Damage</span>
          <div className="d-flex gap-2 ms-auto">{[2, 3, 4].map((d) => <button key={d} type="button" className="btn btn-secondary" aria-label={`${op.name}: ${d} damage`} onClick={(e) => damage(d, e)}>−{d}</button>)}</div>
        </div>
      )}
      {edition === 'kt24' && op.activated && !down && <div className="d-flex kt-even">{toggle('counteracted', op.counteracted ? 'Counteracted' : 'Counteract')}</div>}
      {edition === 'kt18' && !down && <div className="d-flex gap-2 kt-even">{toggle('shaken', 'Shaken')}{toggle('readied', 'Readied')}</div>}
      {!!badges.length && <div>{badges.map((b) => <Badge key={b} tone={/Injur|Out|Incap|Shaken/.test(b) ? 'bad' : 'warn'}>{b}</Badge>)}</div>}
      {edition === 'kt18' && !down && op.wounds === 0 && (
        <div className="d-flex gap-2 kt-even">
          <Button onClick={() => apply((m) => kt18ResolveInjury(m, op.uid, 'flesh'))}>Flesh Wound</Button>
          <Button kind="danger" onClick={() => apply((m) => kt18ResolveInjury(m, op.uid, 'ooa'))}>Out of Action</Button>
        </div>
      )}
    </div>
  );
  if (!type) {
    return (
      // Its type is not in the data: a plain card, without the look and the head of the others
      <article className="card darkcard h-100 p-1 kt-untyped">
        <div className="d-flex align-items-start gap-2">
          <h2 className={cx('m-0 flex-grow-1 text-break', down ? 'greytext' : !op.activated && 'orangetext')}>
            <button type="button" className="kt-plain" aria-expanded={!folded} onClick={props.onFold}><span className="h6"><Icon name={folded ? 'chevron-right' : 'chevron-down'} /></span> <OpName name={title} /></button>
          </h2>
          {mark && <span className={cx('h2 m-0', down && 'greytext')} title={mark.title}><Icon name={mark.icon} /></span>}
        </div>
        {orders && <div className="d-flex justify-content-between align-items-center gap-2 kt-orders">{orders}</div>}
        {!folded && <><div className="h3 cinzel m-0 kt-hits" style={{ maxWidth: '12rem' }}>{wounds}</div>{status}</>}
      </article>
    );
  }
  return (
    <OpCard
      edition={edition} op={type} team={team!} pack={pack} game framed collapsed={folded} wounds={wounds} status={status}
      head={{ name: title, tone: down ? 'down' : op.activated ? undefined : 'ready', fold: { folded, onFold: props.onFold }, mark, orders }}
      injured={belowHalfWounds(op.wounds, op.maxWounds)}
      selectedWeapons={props.taken.weaponIds} selectedOptions={props.taken.equipmentIds}
      sub={<div className="d-flex justify-content-between small"><span>{[below, props.taken.specialism].filter(Boolean).join(' · ')}</span>{down && <span>{badges[0]}</span>}</div>}
    />
  );
}
