// What shows where something can't be drawn, so one damaged record or a fault in one screen never takes the whole app with it.
import { Component, type ReactNode } from 'react';
import { OldPageLink } from './OldPageLink.tsx';
import { Button, Icon, Menu, TitleBar, type MenuItem } from './ui.tsx';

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

/** In place of a page. The menu above it still works. */
export function PageError({ error, rosters, backup, games }: { error: Error; rosters: string; backup: string; games?: string }) {
  return (
    <>
      <TitleBar icon="exclamation-triangle">This Page Can't Be Shown</TitleBar>
      <OldPageLink />
      <div className="kt-page-error" role="alert">
        <p>Something in it could not be read. Nothing was deleted: what you saved is still on this device.</p>
        <p className="d-flex flex-wrap justify-content-center gap-2">
          {games && <a className="btn btn-secondary" href={games}><Icon name="dice" />&nbsp;Saved Games</a>}
          <a className="btn btn-secondary" href={rosters}><Icon name="users" />&nbsp;My Rosters</a>
          <a className="btn btn-secondary" href={backup}><Icon name="save" />&nbsp;Backup</a>
          <Button kind="primary" onClick={() => location.reload()}><Icon name="redo-alt" />&nbsp;Reload</Button>
        </p>
        <p className="small greytext m-0">{error.message}</p>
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
