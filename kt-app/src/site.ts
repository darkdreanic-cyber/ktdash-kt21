// The build published with KTDash KT21 (`npm run build:site`). KTDash itself covers Kill Team 2021 there, with newer
// data and its own rosters, so this app links to it instead of keeping a second copy of the KT21 teams and rosters.
export const HOSTED = import.meta.env.MODE === 'site';

/** KTDash pages, relative to app/index.html. */
export const KTDASH = {
  home: '../index.html',
  factions: '../compendium.html',
  rosters: '../rosters.html',
  dashboard: '../dashboard.html',
  maps: '../maps.html',
  rules: '../rules.html',
} as const;
