// The home page of an edition, laid out like KTDash's (../index.html): your rosters, then every section of the app on
// an orange bar with a line about it.
import { useState } from 'react';
import { EDITION_LABEL, type Edition } from '../../core/types.ts';
import { ruleset } from '../../rulesets/index.ts';
import { figureWords } from '../../rulesets/words.ts';
import { HOSTED, KTDASH, ROOT, mapsOf } from '../../site.ts';
import { useApp } from '../../store/appStore.ts';
import { routeHref, type Page } from '../../store/route.ts';
import { Button, Icon } from '../components/ui.tsx';
import { offeredTeams, useTeams, useTitle } from '../hooks.ts';
import { NewRoster, importRoster, useRosters } from './Rosters.tsx';

/** What each edition's dashboard keeps track of. */
const DASHBOARD: Record<Edition, string> = {
  kt18: "Play a game: the app keeps the score and tracks each model's wounds and turns.",
  kt21: "Play a game: the app keeps the score and tracks each operative's wounds and turns.",
  kt24: "Play a game: the app keeps the score and tracks each operative's wounds and turns.",
};

/** Under "Your First Game", made from the hint beside that chapter on the Rules page. */
const FIRST_GAME: Record<Edition, string> = {
  kt18: 'Never played? One page to start with: the goal, a battle round, moving, shooting and fighting.',
  kt21: 'Never played? One page to start with: the goal, a turn, orders, shooting and fighting.',
  kt24: 'Never played? One page to start with: the goal, a turn, orders, shooting and fighting.',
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
      {rosters?.length === 0 && <p className="m-0 py-1">You have no roster yet. {ruleset(edition).rosterIs} Build one, or start from a ready-made one.</p>}
      {rosters && rosters.length > 3 && <p className="m-0 py-1"><a href={all}>All {rosters.length} rosters</a></p>}
      <div className="d-flex flex-wrap justify-content-center gap-2 py-2">
        <Button kind="primary" disabled={!teams.length} title="Build a roster for one of the kill teams" onClick={() => setCreating(true)}><Icon name="far plus-square" /> New Roster</Button>
        <Button title="Add a roster from a roster file" onClick={() => void importRoster(edition, notify)}><Icon name="file-import" /> Import Roster File</Button>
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
  const { ops } = figureWords(edition);
  const maps = HOSTED ? mapsOf(edition) : to('maps');
  return (
    <>
      <div
        className="kt-head"
        // The veil keeps the orange line at 3 and the sentence at 4.5 on the lightest point the picture could have
        style={{ background: `linear-gradient(rgba(22, 22, 24, 0.84), rgba(22, 22, 24, 0.84) 60%, var(--blackbg)), url("${ROOT}img/homesplash_5.jpg") center / cover` }}
      >
        <h4 className="m-0 p-0 text-center orangetext">{EDITION_LABEL[edition]} &middot; Works Offline</h4>
        <p className="kt-hero-text">
          KTDash {short} is an unofficial app for running your {EDITION_LABEL[edition]} games.
        </p>
      </div>
      <div className="kt-home">
        <h3 className="orange"><a className="nav-link" href={to('rosters')}><Icon name="users" /> My Rosters</a></h3>
        {!blocked && <MyRosters edition={edition} />}
        {/* Outside the grid: in it, it would stand alone in the last row */}
        <Tile icon="flag-checkered" title="Your First Game" href={routeHref({ edition, page: 'rules', id: 'first-game' })} about={FIRST_GAME[edition]} />
        <div className="kt-tiles pt-1">
          <Tile icon="dice" title="Play" href={to('dashboard')} about={DASHBOARD[edition]} />
          <Tile icon="book-dead" title="Factions" href={to('factions')} about={`Every kill team, with its ${ops}, weapons${edition === 'kt18' ? ' and wargear' : ', ploys and equipment'}.`} />
          <Tile icon="book" title="Rules" href={to('rules')} about="Search the rules, or tap an underlined term to see the rule it refers to." />
          <Tile icon="palette" title="Painting" href={to('paint')} about="Colour schemes for every faction, painting guides for single models, and a paint library." />
          <Tile icon="dice-d6" title="Dice Calculator" href={to('dice')} about="Pick the attacker, the weapon and the target, and see the odds." />
          <Tile icon="map" title="Maps" href={maps} about={`Killzone maps: measure, place range rings and line up your ${ops}, or print terrain templates.`} />
          {HOSTED && <Tile icon="signature" title="Names" href={KTDASH.names} about={`Random names for your ${ops}.`} />}
          <Tile icon="cogs" title="Settings" href={to('settings')} about="Player name, display and game options, starting CP and VP, and backups." />
        </div>
      </div>
    </>
  );
}
