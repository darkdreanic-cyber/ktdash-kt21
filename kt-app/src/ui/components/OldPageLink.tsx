// The way back from a Kill Team 2021 page that has moved into the app, in case something is wrong with it at the table.
// The line on the old page that leads here is added by ../js/kt21-pages.js.
import { oldPage, switchOf } from '../../rulesets/kt21/oldPages.ts';
import { HOSTED, ROOT } from '../../site.ts';
import { useApp } from '../../store/appStore.ts';
import { isHere } from '../../store/links.ts';
import { newTab } from './RuleBook.tsx';

/** Under the title of a page. Nothing unless the old page is still beside this one. */
export function OldPageLink() {
  const route = useApp((s) => s.route);
  if (!HOSTED || route.edition !== 'kt21' || !switchOf(route.page) || !isHere(route)) return null;
  const address = ROOT + oldPage(route, true);
  const trial = window.KT21Pages?.onTrial?.(switchOf(route.page)) ?? false;
  return (
    <p className="kt-switch-line small greytext center noprint m-0">
      {trial ? 'This page is not finished. You are trying it on this device.' : 'This page is new.'}{' '}
      <a
        href={address}
        onClick={(e) => {
          if (newTab(e)) return;
          e.preventDefault();
          window.KT21Pages?.choose('old');
          location.replace(address);
        }}
      >
        Use the old page
      </a>
    </p>
  );
}
