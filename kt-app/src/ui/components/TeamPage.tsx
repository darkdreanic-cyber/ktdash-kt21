// What the page of a kill team, a roster and a game have in common.
import { portraitUrl } from './ui.tsx';

/** A team's picture, dimmed behind its page: the first of the pictures there is. Without one nothing is drawn, not the "no image" picture. */
export function Backdrop({ portraits }: { portraits: (string | undefined)[] }) {
  if (!portraits.some(Boolean)) return null;
  return <div className="kt-backdrop noprint" style={{ backgroundImage: `url("${portraitUrl(...portraits)}")` }} />;
}
