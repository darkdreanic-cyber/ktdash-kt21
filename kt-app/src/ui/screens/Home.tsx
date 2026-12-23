// The home page of an edition, laid out like KTDash's (../index.html): your rosters, then every section of the app on
// an orange bar with a line about it.
import { useState } from 'react';
import { EDITION_LABEL, type Edition } from '../../core/types.ts';
import { ruleset } from '../../rulesets/index.ts';
import { HOSTED, KTDASH, ROOT } from '../../site.ts';
import { useApp } from '../../store/appStore.ts';
import { routeHref, type Page } from '../../store/route.ts';
import { Icon } from '../components/ui.tsx';
import { offeredTeams, useTeams, useTitle } from '../hooks.ts';
import { NewRoster, importRoster, useRosters } from './Rosters.tsx';

/** What each edition's dashboard keeps track of. */
const DASHBOARD: Record<Edition, string> = {
  kt18: 'Play a game: track wounds, injury rolls, flesh wounds, shaken models, CP, VP and the battle round.',
  kt21: 'Play a game: track wounds, orders, activations, ploys, CP, VP and the Turning Point.',
  kt24: 'Play a game: track wounds, orders, counteracting, ploys, CP, the kill grade, VP and the turning point.',
};

function Tile({ icon, title, href, about }: { icon: string; title: string; href: string; about: string }) {
  return (
    <section>
      <h3 className="orange"><a className="nav-link" href={href}><Icon name={icon} /> {title}</a></h3>
      <p className="kt-desc">{about}</p>
    </section>
  );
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

export function HomeScreen({ edition }: { edition: Edition }) {
  const blocked = useApp((s) => s.blocked);
  useTitle('Home');
  const to = (page: Page) => routeHref({ edition, page });
  const { short } = ruleset(edition);
  const maps = !HOSTED ? to('maps') : edition === 'kt24' ? KTDASH.mapsKt24 : undefined;
  return (
    <>
      <div
        className="m-0 p-0"
        style={{ background: `linear-gradient(rgba(32, 32, 32, 0.5), rgba(32, 32, 32, 0.75), rgba(32, 32, 32, 1)), url("${ROOT}img/homesplash_5.jpg") center / cover` }}
      >
        <br />
        <h1 className="m-0 p-0 text-center" style={{ fontSize: 64 }}>KTDash</h1>
        <h4 className="m-0 p-0 text-center orangetext">{EDITION_LABEL[edition]} &middot; Works Offline</h4>
        <p className="kt-hero-text">
          KTDash {short} is an unofficial app for running your {EDITION_LABEL[edition]} games. Your rosters stay in this browser, and the app
          keeps working without a connection.
        </p>
      </div>
      <div className="kt-home">
        <h3 className="orange"><a className="nav-link" href={to('rosters')}><Icon name="users" /> My Rosters</a></h3>
        {!blocked && <MyRosters edition={edition} />}
        <div className="kt-tiles pt-1">
          <Tile icon="dice" title="Dashboard" href={to('dashboard')} about={DASHBOARD[edition]} />
          <Tile icon="book-dead" title="Factions" href={to('factions')} about={`Every kill team, with its operatives, weapons${edition === 'kt18' ? ' and wargear' : ', ploys and equipment'}.`} />
          <Tile icon="book" title="Rules" href={to('rules')} about="Search the rules, or click an underlined term to see the rule it refers to." />
          <Tile icon="palette" title="Painting" href={to('paint')} about="Colour schemes for every faction, painting guides for single models, and a paint library." />
          <Tile icon="dice-d6" title="Dice Calculator" href={to('dice')} about="Pick the attacker, the weapon and the target, and see the odds." />
          {maps && <Tile icon="map" title="Maps" href={maps} about="Killzone maps: measure, place range rings and line up your operatives." />}
          {HOSTED && <Tile icon="signature" title="Names" href={KTDASH.names} about="Random names for your operatives." />}
          <Tile icon="cogs" title="Settings" href={to('settings')} about="Backups of your rosters, games and colour schemes, and the kill team data." />
          {HOSTED && !maps && <Tile icon="far question-circle" title="About & Help" href={KTDASH.about} about="How to use this app, and where its data comes from." />}
        </div>
      </div>
    </>
  );
}
