// What shows where something can't be drawn, so one damaged record or a fault in one screen never takes the whole app with it.
import { Component, type ReactNode } from 'react';
import { reasonOf } from '../../data/packs.ts';
import { useApp } from '../../store/appStore.ts';
import { allKept } from '../../store/matchStore.ts';
import { Button, Icon, Menu, TitleBar, ask, type MenuItem } from './ui.tsx';

interface Props {
  children: ReactNode;
  /** Another value here tries again: the address of the page, or the record that is drawn. */
  resetKey: unknown;
  fallback: (error: Error) => ReactNode;
}

/** Only catches what is thrown inside the components in it, not in the one that renders it. */
export class ErrorBoundary extends Component<Props, { error: Error | null }> {
  state = { error: null as Error | null };

  static getDerivedStateFromError(e: unknown) {
    return { error: e instanceof Error ? e : new Error(String(e)) };
  }

  componentDidUpdate(before: Props) {
    if (this.state.error && before.resetKey !== this.props.resetKey) this.setState({ error: null });
  }

  render() {
    return this.state.error ? this.props.fallback(this.state.error) : this.props.children;
  }
}

/** A game that could not be stored is open: what this page of the app holds is the only copy of it. */
export interface Held {
  /** Where the game is. */
  game: string;
  /** This is the game's own page, which cannot be drawn: its button Try Again is not there. */
  here: boolean;
  /** Try Again: tries to store it, and says so when that fails. True once it is stored. */
  retry: () => Promise<boolean>;
}

/** How long Reload waits for the browser to store the game: a storage that the browser has closed may never answer. */
const PATIENCE = 3000;

/** Also true of a game that was never stored at all, as on a device that was full from the start. */
export const RELOAD_QUESTION = {
  title: 'Reload without saving your open game?',
  body: 'It is still not saved. If you reload, you lose every change since the last save, or the whole game if it was never saved.',
  yes: 'Reload Anyway', no: 'Stay Here', danger: true,
};

/** One Reload at a time: a second tap while the first one waits would only ask again after the answer. */
let reloading = false;

/** Reload throws the page away, and with it a game that is only here. So the game is stored first; when that fails, the person decides. */
export async function reloadKeeping(
  keep: () => Promise<boolean>,
  sure = () => ask(RELOAD_QUESTION),
  reload = () => location.reload(),
  patience = PATIENCE,
  kept = allKept,
): Promise<void> {
  if (reloading) return;
  reloading = true;
  try {
    // Without an answer in time it may still be stored by now, by an earlier write
    const stored = await Promise.race([keep(), new Promise<boolean>((late) => { setTimeout(() => late(kept()), patience); })]);
    if (stored || await sure()) reload();
  } finally {
    reloading = false;
  }
}

/**
 * In place of a page. The menu above it still works. `unread`: the browser did not give out the game that was asked for. `keep` stores the
 * open game before a reload, if need be: also a change that the browser has not answered yet, of which this page does not know.
 */
export function PageError({ error, rosters, backup, games, unread, keep, held }: { error: Error; rosters: string; backup: string; games?: string; unread?: boolean; keep: () => Promise<boolean>; held?: Held }) {
  const notify = useApp((s) => s.notify);
  const tryAgain = async () => { if (await held!.retry()) notify('The game is saved.'); };
  // While a game is only here, no button may leave the app's page: the old Kill Team 2021 page (../rosters.html) would take its place
  const stays = !held || rosters.startsWith('#');
  return (
    <>
      <TitleBar icon="exclamation-triangle">This Page Can't Be Shown</TitleBar>
      <div className="kt-page-error" role="alert">
        {unread && !held
          ? <p>The browser could not read this game. This app has not deleted anything. Tap Reload. If that does not help, close the app or the browser and open it again.</p>
          : <p>Something in it could not be read. This app has not deleted anything.{!held && ' Try Reload first.'}</p>}
        {held && <p><strong>Your open game has changes that are not saved yet. Do not reload or close the app: you would lose them. {held.here ? 'Tap Try Again.' : 'Go back to the game and tap Try Again.'}</strong></p>}
        <p className="d-flex flex-wrap justify-content-center gap-2">
          {held && (held.here
            ? <Button kind="primary" onClick={() => void tryAgain()}><Icon name="save" />&nbsp;Try Again</Button>
            : <a className="btn btn-primary" href={held.game}><Icon name="dice" />&nbsp;Back to the Game</a>)}
          {games && !held && <a className="btn btn-secondary" href={games}><Icon name="dice" />&nbsp;Saved Games</a>}
          {stays && <a className="btn btn-secondary" href={rosters}><Icon name="users" />&nbsp;My Rosters</a>}
          {/* A backup file made now would lack the changes that are at risk (M397) */}
          {!held && <a className="btn btn-secondary" href={backup}><Icon name="save" />&nbsp;Backup</a>}
          <Button kind={held ? 'secondary' : 'primary'} onClick={() => void reloadKeeping(keep)}><Icon name="redo-alt" />&nbsp;Reload</Button>
        </p>
        <p className="small greytext m-0">{reasonOf(error)}</p>
      </div>
    </>
  );
}

/** In place of one card. Its menu holds what still works on a damaged record, such as Delete. */
export function BrokenCard({ name, what, menu }: { name: unknown; what: 'roster' | 'operative' | 'model' | 'game'; menu?: MenuItem[] }) {
  const title = typeof name === 'string' && name ? name : `Damaged ${what}`;
  return (
    <article className="card darkcard h-100">
      <div className="orange d-flex p-1">
        <h4 className="m-0 flex-grow-1 text-break">{title}</h4>
        {menu && <Menu label={`More for ${title}`} items={menu} />}
      </div>
      <div className="p-2"><Icon name="exclamation-triangle" className="text-warning" /> This {what} can't be shown: its saved data is damaged.</div>
    </article>
  );
}
