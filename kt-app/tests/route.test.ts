import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EDITIONS } from '../src/core/types.ts';
import { PAGES, inEdition, isSpot, parseHash, routeHref, type Page, type Route } from '../src/store/route.ts';

test('addresses: pages, ids and round trips', () => {
  const routes: [string, Route][] = [
    ['#kt24', { edition: 'kt24', page: 'home' }],
    ['#kt24/factions', { edition: 'kt24', page: 'factions' }],
    ['#kt18/rules/flesh-wound', { edition: 'kt18', page: 'rules', id: 'flesh-wound' }],
    ['#kt18/faction/IMP', { edition: 'kt18', page: 'faction', id: 'IMP' }],
    ['#kt24/team/IMP-KAS', { edition: 'kt24', page: 'team', id: 'IMP-KAS' }],
    ['#kt24/team/IMP-KAS/my%20pack', { edition: 'kt24', page: 'team', id: 'IMP-KAS', packId: 'my pack' }],
    ['#kt21/dice', { edition: 'kt21', page: 'dice' }],
    ['#kt18/paint/words', { edition: 'kt18', page: 'paint', id: 'words' }],
    ['#kt21/paint/orks.goffs', { edition: 'kt21', page: 'paint', id: 'orks.goffs' }],
    ['#kt21/paint/guides.orks.goffs', { edition: 'kt21', page: 'paint', id: 'guides.orks.goffs' }],
    ['#kt24/dashboard/match_1', { edition: 'kt24', page: 'dashboard', id: 'match_1' }],
  ];
  const schemes: [string, Route][] = [
    ['#kt24/scheme/scheme_1', { edition: 'kt24', page: 'scheme', id: 'scheme_1' }],
    ['#kt21/scheme/scheme_1/guide', { edition: 'kt21', page: 'scheme', id: 'scheme_1', view: 'guide' }],
  ];
  for (const [hash, route] of schemes) {
    assert.deepEqual(parseHash(hash), route, hash);
    assert.equal(routeHref(route), hash);
  }
  for (const [hash, route] of routes) {
    assert.deepEqual({ ...parseHash(hash) }, { ...(route.id ? { packId: undefined } : {}), ...route }, hash);
    assert.equal(routeHref(route), hash);
  }
});

test('addresses: old links still work, broken ones lead somewhere', () => {
  assert.equal(parseHash('#kt24/data')?.page, 'settings');
  assert.equal(parseHash('#kt18/teams')?.page, 'factions');
  assert.equal(parseHash('#kt18/game')?.page, 'dashboard');
  assert.deepEqual(parseHash('#kt24/team'), { edition: 'kt24', page: 'factions' });
  assert.deepEqual(parseHash('#kt24/roster/'), { edition: 'kt24', page: 'rosters' });
  assert.equal(parseHash('#kt24/nonsense')?.page, 'home');
  assert.equal(parseHash('#kt24/team/%E0%A4%A')?.id, '%E0%A4%A');
  assert.equal(parseHash(''), null);
  assert.equal(parseHash('#kt99/rules'), null);
});

test('addresses: switching edition keeps Rules, Dice, Painting and Settings, and leads Home from the rest', () => {
  assert.deepEqual(inEdition({ edition: 'kt24', page: 'team', id: 'IMP-KAS' }, 'kt18'), { edition: 'kt18', page: 'home' });
  assert.deepEqual(inEdition({ edition: 'kt24', page: 'rules', id: 'counteract' }, 'kt18'), { edition: 'kt18', page: 'rules' });
  // A colour scheme belongs to no edition
  assert.deepEqual(inEdition({ edition: 'kt24', page: 'scheme', id: 'scheme_1', view: 'guide' }, 'kt18'), { edition: 'kt18', page: 'scheme', id: 'scheme_1', view: 'guide' });
});

test('addresses: where the edition buttons lead from every page, in all three editions', () => {
  // Written by hand: from the page with an id, to the address after the edition. A new page fails here until it is named.
  const table: Record<Page, string> = {
    home: '', factions: '', faction: '', team: '', rosters: '', roster: '', dashboard: '', maps: '',
    rules: '/rules', dice: '/dice', settings: '/settings',
    paint: '/paint/x', scheme: '/scheme/x',
  };
  assert.deepEqual(Object.keys(table).sort(), [...PAGES].sort());
  for (const page of PAGES) {
    for (const from of EDITIONS) {
      for (const to of EDITIONS) { // the edition you are in included
        assert.equal(routeHref(inEdition({ edition: from, page, id: 'x' }, to)), `#${to}${table[page]}`, `${from}/${page}/x to ${to}`);
        const bare = page === 'paint' ? '/paint' : page === 'scheme' ? '/scheme' : table[page];
        assert.equal(routeHref(inEdition({ edition: from, page }, to)), `#${to}${bare}`, `${from}/${page} to ${to}`);
      }
    }
  }
});

test('addresses: a rule or a heading is a spot in its page, a team is a page of its own', () => {
  assert.equal(isSpot(parseHash('#kt24/rules/cover')!), true);
  assert.equal(isSpot(parseHash('#kt24/settings/data')!), true);
  assert.equal(isSpot(parseHash('#kt24/rules')!), false);
  assert.equal(isSpot(parseHash('#kt24/team/IMP-KAS')!), false);
});
