// The home page of an edition, laid out like KTDash's (../index.html): every section of the app on an orange bar, with a
// line about it and links to its parts.
import { useState, type ReactNode } from 'react';
import { EDITIONS, EDITION_LABEL, type Edition } from '../../core/types.ts';
import { ruleset } from '../../rulesets/index.ts';
import { HOSTED, KTDASH, ROOT } from '../../site.ts';
import { useApp } from '../../store/appStore.ts';
import { routeHref } from '../../store/route.ts';
import { Icon } from '../components/ui.tsx';
import { offeredTeams, teamHref, useTeams, useTitle } from '../hooks.ts';
import { useFactions } from './Factions.tsx';
import { NewRoster, importRoster, useRosters } from './Rosters.tsx';

/** What each edition's rosters and dashboard keep track of. */
const ABOUT: Record<Edition, { rosters: string; dashboard: string }> = {
  kt18: {
    rosters: 'Build kill teams within the points limit, with their Leader, specialists and wargear.',
    dashboard: 'Play a game with one of your rosters: track wounds, injury rolls, flesh wounds, shaken models, CP, VP and the battle round.',
  },
  kt21: {
    rosters: 'Build kill teams from their fire teams, with weapons and equipment.',
    dashboard: 'Play a game with one of your rosters: track wounds, orders, activations, ploys, CP, VP and the Turning Point.',
  },
  kt24: {
    rosters: 'Build kill teams with their weapons and equipment, with each team\'s selection rules at hand.',
    dashboard: 'Play a game with one of your rosters: track wounds, orders, counteracting, ploys, CP, the kill grade, VP and the turning point.',
  },
};

function Tile({ icon, title, href, about, children }: { icon: string; title: string; href?: string; about?: string; children?: ReactNode }) {
  const name = <><Icon name={icon} /> {title}</>;
  return (
    <>
      <h3 className="orange">{href ? <a className="nav-link" href={href}>{name}</a> : <span className="nav-link text-reset">{name}</span>}</h3>
      {about && <p className="kt-desc">{about}</p>}
      {children}
    </>
  );
}

function Chips({ label, children }: { label: string; children: ReactNode }) {
  return <nav className="kt-chips px-2" aria-label={label}>{children}</nav>;
}

function Chip({ icon, title, href, children }: { icon: string; title: string; href: string; children: ReactNode }) {
  return <a className="kt-chip" href={href} title={title}><Icon name={icon} /> {children}</a>;
}

function MyRosters({ edition }: { edition: Edition }) {
  const rosters = useRosters(edition);
  const { teams } = useTeams(edition);
  const notify = useApp((s) => s.notify);
  const [creating, setCreating] = useState(false);
  const all = routeHref({ edition, page: 'rosters' });
  return (
    <div className="px-2">
      {rosters?.slice(0, 3).map((r) => (
        <div key={r.id} className="line-top-light py-1">
          <a href={routeHref({ edition, page: 'roster', id: r.id })}>{r.name}</a>{' '}
          <span className="small greytext">{teams.find((t) => t.packId === r.packId && t.team.id === r.teamId)?.team.name}</span>
        </div>
      ))}
      {rosters?.length === 0 && <p className="m-0 py-1">You don't have any rosters yet.</p>}
      {rosters && rosters.length > 3 && <p className="m-0 py-1"><a href={all}>All {rosters.length} rosters</a></p>}
      <div className="kt-chips py-1">
        <button type="button" className="kt-chip" disabled={!teams.length} title="Build a roster for one of the kill teams" onClick={() => setCreating(true)}><Icon name="far plus-square" /> New Roster</button>
        <button type="button" className="kt-chip" title="Add a roster from a roster file" onClick={() => void importRoster(edition, notify)}><Icon name="file-import" /> Import Roster File</button>
      </div>
      {creating && <NewRoster edition={edition} teams={offeredTeams(teams)} onClose={() => setCreating(false)} />}
    </div>
  );
}

function Factions({ edition }: { edition: Edition }) {
  const { groups, loading } = useFactions(edition);
  if (!groups.length) {
    return (
      <p className="p-2 m-0">
        {loading ? 'Loading the kill teams...' : <>No kill teams yet. {HOSTED ? 'Check your connection, then reload the data in' : 'Import your data in'} <a href={routeHref({ edition, page: 'settings', id: 'data' })}>Settings</a>.</>}
      </p>
    );
  }
  return (
    <div className="px-2" style={{ columnWidth: 150 }}>
      {groups.map(({ faction, teams }) => (
        <div key={faction.id} style={{ breakInside: 'avoid' }} className="line-top-light mt-2">
          <h6><a style={{ textDecoration: 'none' }} href={routeHref({ edition, page: 'faction', id: faction.id })}>{faction.name}</a></h6>
          {teams.map(({ packId, team }) => <div key={`${packId}/${team.id}`} className="ps-2"><a href={teamHref(team, packId)}>{team.name}</a></div>)}
        </div>
      ))}
    </div>
  );
}

export function HomeScreen({ edition }: { edition: Edition }) {
  const blocked = useApp((s) => s.blocked);
  useTitle('Home');
  const to = (page: 'factions' | 'paint' | 'rosters' | 'dashboard' | 'maps' | 'rules' | 'dice' | 'settings', id?: string) => routeHref({ edition, page, id });
  const { short, rules } = ruleset(edition);
  const column = 'm-0 p-0 col-12 col-md-6 col-xl-4';
  const dice = <Tile icon="dice-d6" title="Dice Calculator" href={to('dice')} about="Pick the attacker, the weapon and the target, and see the shooting or fighting odds." />;
  const painting = (
    <Tile icon="palette" title="Painting" href={to('paint')} about="Colour schemes with step-by-step recipes for the armies of Warhammer 40,000 and the kill teams. Load one, change it or build your own.">
      <Chips label="Painting">
        <Chip icon="folder-open" title="The colour schemes you saved" href={to('paint', 'saved')}>My Schemes</Chip>
        <Chip icon="fill-drip" title="Citadel, Vallejo, AK, Army Painter and fourteen more paint ranges, and the closest match of each" href={to('paint', 'paints')}>Paint Library</Chip>
      </Chips>
    </Tile>
  );
  const diceWithRules = HOSTED && edition === 'kt24'; // there the right column already has Maps, and Rules is the shortest
  return (
    <>
      <div
        className="m-0 p-0"
        style={{ background: `linear-gradient(rgba(32, 32, 32, 0.5), rgba(32, 32, 32, 0.75), rgba(32, 32, 32, 1)), url("${ROOT}img/homesplash_5.jpg") center / cover` }}
      >
        <br />
        <h1 className="m-0 p-0 text-center" style={{ fontSize: 64 }}>KTDash</h1>
        <h4 className="m-0 p-0 text-center orangetext">{EDITION_LABEL[edition]} &middot; Works Offline</h4>
        <div className="align-items-center justify-content-center m-0 p-0 mt-2 p-3 row">
          <div className="col-12 col-md-8 col-xl-6">
            KTDash {short} is an unofficial app for running your {EDITION_LABEL[edition]} games. Your rosters stay in this browser, and the app
            keeps working without a connection.
          </div>
        </div>
      </div>
      <div className="m-0 p-0 row">
        <div className={column}>
          <Tile icon="users" title="My Rosters" href={to('rosters')} about={ABOUT[edition].rosters}>
            {!blocked && <MyRosters edition={edition} />}
          </Tile>
          <Tile icon="dice" title="Dashboard" href={to('dashboard')} about={ABOUT[edition].dashboard} />
          {painting}
        </div>
        <div className={column}>
          <Tile icon="book" title="Rules" href={to('rules')} about="Search the rules, or click an underlined term to see the rule it refers to.">
            <Chips label="Rules sections">
              {rules.sections.map((s) => <Chip key={s.id} icon={s.icon} title={s.hint} href={to('rules', s.id)}>{s.title}</Chip>)}
            </Chips>
          </Tile>
          {diceWithRules && dice}
        </div>
        <div className={column}>
          {!HOSTED && <Tile icon="map" title="Maps" href={to('maps')} about="Killzone maps of your map packs." />}
          {HOSTED && edition === 'kt24' && (
            <Tile icon="map" title="Maps" href={KTDASH.mapsKt24} about="Killzone maps of the map packs: measure, place range rings and line up your operatives.">
              <Chips label="Maps">
                <Chip icon="map" title="Approved Ops 2024 layouts with their terrain keys" href={KTDASH.mapsKt24}>CYRAC Approved Ops</Chip>
              </Chips>
            </Tile>
          )}
          {!diceWithRules && dice}
          {HOSTED && <Tile icon="signature" title="Names" href={KTDASH.names} about="Random names for your operatives." />}
          <Tile icon="layer-group" title="Other Editions" about="Each edition has its own kill teams, rosters, games and rules.">
            <Chips label="Other editions">
              {EDITIONS.filter((e) => e !== edition).map((e) => {
                const ktdash = HOSTED && e === 'kt21';
                return [
                  <Chip key={e} icon="users" title={`${EDITION_LABEL[e]} teams, rosters and games`} href={ktdash ? KTDASH.home : routeHref({ edition: e, page: 'home' })}>{EDITION_LABEL[e]}</Chip>,
                  <Chip key={`${e}-rules`} icon="book" title={`${EDITION_LABEL[e]} rules`} href={ktdash ? KTDASH.rules : routeHref({ edition: e, page: 'rules' })}>{ruleset(e).short} Rules</Chip>,
                ];
              })}
            </Chips>
          </Tile>
        </div>
        <div className={`${column} order-xl-last`}>
          <Tile icon="cogs" title="Settings" href={to('settings')} about="Backups of your rosters, games and colour schemes, and the kill team data.">
            <Chips label="Settings">
              <Chip icon="save" title="Save a backup file, restore a backup" href={to('settings', 'backup')}>Backup &amp; Restore</Chip>
              <Chip icon="database" title="Where the kill teams come from, and reloading them" href={to('settings', 'data')}>Game Data</Chip>
            </Chips>
          </Tile>
          {HOSTED && (
            <Tile icon="far question-circle" title="About & Help" href={KTDASH.about} about="Where your rosters are saved, where the data comes from, and credits.">
              <Chips label="About and Help">
                <Chip icon="hdd" title="In this browser only: keep a backup file" href={`${KTDASH.about}#saving`}>Where Your Rosters Are Saved</Chip>
                <Chip icon="info-circle" title="KTDash by vjosset; an unofficial fan tool" href={`${KTDASH.about}#credits`}>Credits</Chip>
              </Chips>
            </Tile>
          )}
        </div>
        <div className="m-0 p-0 col-12 col-xl-8">
          <Tile icon="book-dead" title="Factions" href={to('factions')}>
            {!blocked && <Factions edition={edition} />}
          </Tile>
        </div>
      </div>
    </>
  );
}
