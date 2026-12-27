// What the page of a kill team, a roster and a game have in common: the team's colour and its picture.
import { useLayoutEffect, type ReactNode } from 'react';
import type { Edition } from '../../core/types.ts';
import { teamAccent } from '../../data/teamAccents.ts';
import { useApp } from '../../store/appStore.ts';
import { accentProps, cx, portraitUrl } from './ui.tsx';

/**
 * Around everything on the page. The element is there for every team, also one without a colour: if it came and went with the side
 * shown in a game, React would build the page anew and lose what was opened or typed. Its style sheet rules must not give it
 * `overflow`, `transform`, `filter` or `z-index`: the bars that stay in view and the picture behind the page would break.
 */
export function TeamPage({ edition, teamId, children }: { edition: Edition; teamId: string | undefined; children: ReactNode }) {
  const accent = teamAccent(edition, teamId);
  // PopupHost is drawn outside this page and takes the colour from the store
  useLayoutEffect(() => {
    useApp.setState({ accent });
    return () => useApp.setState({ accent: undefined });
  }, [accent]);
  const { className, style } = accentProps(accent);
  return <div className={cx('kt-team', className)} style={style}>{children}</div>;
}

/** A team's picture, dimmed behind its page: the first of the pictures there is. Without one nothing is drawn, not the "no image" picture. */
export function Backdrop({ portraits }: { portraits: (string | undefined)[] }) {
  if (!portraits.some(Boolean)) return null;
  return <div className="kt-backdrop noprint" style={{ backgroundImage: `url("${portraitUrl(...portraits)}")` }} />;
}
