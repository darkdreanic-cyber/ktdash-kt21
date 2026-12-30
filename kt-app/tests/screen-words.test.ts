// The words Lawrence agreed for the app's pages outside a game (M135, M237, WP-114 part c). Whole pages are drawn, with rosters and kill
// teams put in the database's place. What a box holds is drawn in a browser only, so the last test reads every text of the source instead.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { registerHooks } from 'node:module';
import ts from 'typescript';
import { all, draw, has, parse, words, type El } from './fixtures/draw.ts';
import { load } from './fixtures/browser.ts';
import type { AnyKillTeam, DataPack, Edition, Roster, RosterOperative } from '../src/core/types.ts';
import { convertKtdash21, parseKt21Data } from '../src/data/ktdash21.ts';
import { ruleset } from '../src/rulesets/index.ts';
import { notReady, readyToPlay } from '../src/rulesets/loadout.ts';
import { figureWords } from '../src/rulesets/words.ts';

/** What the pages find when they ask the database, told apart by the words of the question. */
let answers: [RegExp, unknown][] = [];
Object.assign(globalThis, {
  matchMedia: () => ({ matches: false, addEventListener() {} }), window: { addEventListener() {} },
  askSaved: (question: string) => answers.find(([is]) => is.test(question))?.[1],
});
registerHooks({
  resolve: (name, context, next) => (name === 'dexie-react-hooks'
    ? { url: 'data:text/javascript,export const useLiveQuery = (q) => globalThis.askSaved(String(q))', shortCircuit: true } : next(name, context)),
});
const { RostersScreen, RosterScreen } = await load<Record<string, unknown>>('ui/screens/Rosters.tsx');
const { HomeScreen } = await load<Record<string, unknown>>('ui/screens/Home.tsx');
const { FactionScreen, TeamScreen } = await load<Record<string, unknown>>('ui/screens/Factions.tsx');
const { DashboardScreen } = await load<Record<string, unknown>>('ui/screens/Dashboard.tsx');
const { DiceScreen, RulesScreen } = await load<Record<string, unknown>>('ui/screens/Rules.tsx');
const { BrokenCard } = await load<Record<string, unknown>>('ui/components/ErrorBoundary.tsx');

const packs = Object.fromEntries((['kt18-battlescribe', 'kt24-ktdash'] as const).map((f) => {
  const pack = JSON.parse(readFileSync(new URL(`../../data/${f}.json`, import.meta.url), 'utf8')) as DataPack;
  return [pack.edition, pack];
})) as Record<'kt18' | 'kt24', DataPack>;
const TEAM = { kt18: 'Astra Militarum', kt24: 'Kasrkin' } as const;
const EDITIONS = ['kt18', 'kt24'] as const;
type E = (typeof EDITIONS)[number];
const teamOf = (e: E, name: string = TEAM[e]) => (packs[e].teams as AnyKillTeam[]).find((t) => t.name === name)!;
const made = (e: Edition, team: AnyKillTeam, settings: Roster['settings'] = ruleset(e).defaultRosterSettings()) => ({
  id: 'r', edition: e, schemaVersion: 1, name: 'Mine', packId: 'p', teamId: team.id, equipmentIds: [], settings, createdAt: '', updatedAt: '',
  operatives: ruleset(e).fillTeam({ settings, operatives: [] }, team),
}) as Roster;

/** The page with these rosters saved. */
function page(screen: unknown, e: E, rosters: Roster[] = [], id?: string): El {
  const team = teamOf(e), pack = packs[e];
  answers = [
    [/loadTeams\(/, { teams: (pack.teams as AnyKillTeam[]).map((t) => ({ packId: 'p', team: t })), packs: [pack] }],
    [/\bloadTeam\)?\(.*\)\)\.team/s, team], [/\bloadTeam\)?\(/, { team, pack }],
    [/rosters\.get\(/, rosters[0] ?? null], [/rosters\.where\(/, rosters], [/matches\.where\(/, []],
  ];
  return parse(draw(screen, { edition: e, id }));
}
/** What a visitor reads, and what a screen reader says besides. */
const read = (el: El) => [words(el), ...all(el, () => true).flatMap((x) => ['aria-label', 'title', 'alt', 'placeholder'].flatMap((a) => x.attrs[a] ?? []))].join('\n');
const text = (file: string) => readFileSync(new URL(`../src/${file}`, import.meta.url), 'utf8');

const IS = {
  kt18: 'A roster here is your saved kill team. (In the book, a command roster is the larger pool you pick a kill team from.)',
  kt21: 'A roster is your saved list of operatives. For each battle you pick your kill team from it.',
  kt24: 'A roster is your saved team.',
};
const READY = 'This is a complete team, ready to play.';

test('screen words: each edition says in its own words what a roster is, on Home and on My Rosters', () => {
  for (const e of ['kt18', 'kt21', 'kt24'] as const) assert.equal(ruleset(e).rosterIs, IS[e]);
  for (const e of EDITIONS) for (const screen of [HomeScreen, RostersScreen]) {
    assert.ok(words(page(screen, e)).includes(`You have no roster yet. ${IS[e]} Build one, or start from a ready-made one.`), e);
    assert.ok(!words(page(screen, e, [made(e, teamOf(e))])).includes('You have no roster yet'), e);
  }
});

test('screen words: a complete team is called ready to play, and nothing else is', () => {
  const ready = (r: Roster, team: AnyKillTeam) => readyToPlay(r, team);
  for (const e of EDITIONS) {
    const team = teamOf(e), full = made(e, team);
    assert.ok(ready(full, team), e);
    assert.ok(!ready({ ...full, operatives: [] }, team), `${e}: empty`);
    assert.ok(!ready({ ...full, operatives: full.operatives.slice(0, -1) }, team), `${e}: one short`);
    assert.ok(!ready({ ...full, operatives: full.operatives.map((o, i) => (i ? o : { ...o, weaponIds: [] })) }, team), `${e}: a weapon still to choose`);
    // How many of the published teams get it, so that a rule that never holds is seen
    const teams = (packs[e].teams as AnyKillTeam[]).map((t) => [made(e, t), t] as const).filter(([r]) => r.operatives.length);
    const n = teams.filter(([r, t]) => ready(r, t)).length;
    assert.ok(n > teams.length * 0.8, `${e}: ${n} of ${teams.length}`);
    for (const [r, t] of teams) assert.ok(!ready({ ...r, operatives: r.operatives.slice(0, 1) }, t), `${e} ${t.name}: one alone`);
  }
  // A single Leader of 2018 has nothing wrong with it, and is no team
  const guard = teamOf('kt18'), one = made('kt18', guard);
  one.operatives = one.operatives.filter((o) => o.specialism === 'Leader');
  assert.deepEqual([one.operatives.length, notReady(one, guard)], [1, []]);
  assert.ok(!ready(one, guard));
  const over = made('kt18', guard);
  assert.ok(!ready({ ...over, settings: { pointsLimit: 50 } }, guard), 'over the points');
  // One too many: nothing left to fill, and the size is only a remark here, not a warning
  const krieg = teamOf('kt24', 'Death Korps'), confidant = krieg.operatives.find((o) => o.name === 'Death Korps Confidant')!;
  const many = made('kt24', krieg);
  assert.ok(ready(many, krieg));
  many.operatives.push(ruleset('kt24').newRosterOperative(confidant as never, krieg as never));
  assert.deepEqual([notReady(many, krieg), ruleset('kt24').fillTeam(many, krieg)], [[], []]);
  assert.ok(!ready(many, krieg), 'one too many');
  // Nothing to hold it against
  const npo = (packs.kt24.teams as AnyKillTeam[]).filter((t) => !made('kt24', t).operatives.length);
  assert.ok(npo.length);
  for (const t of npo) {
    const some = { ...made('kt24', t), operatives: [ruleset('kt24').newRosterOperative(t.operatives[0] as never, t as never)] };
    assert.ok(!ready(some, t), t.name);
  }
});

test('screen words: only the ready-made team is called complete, in any order, until something is swapped', () => {
  const kasrkin = teamOf('kt24'), full = made('kt24', kasrkin);
  assert.ok(readyToPlay(full, kasrkin));
  const turned = [...full.operatives].reverse().map((o) => ({ ...o, uid: `${o.uid}x`, name: 'Vask', weaponIds: [...o.weaponIds].reverse() }));
  assert.ok(readyToPlay({ ...full, operatives: turned }, kasrkin), 'the order and the names do not matter');
  // Breaks a rule the app cannot check: without its Meltagun Gunner, "Fill the Rest" brings a second Plasma Gun Gunner
  const short = { ...full, operatives: full.operatives.filter((o) => !o.weaponIds.includes('IMP-KAS-GNR-MG')) };
  assert.equal(short.operatives.length, full.operatives.length - 1);
  const refilled = { ...short, operatives: [...short.operatives, ...ruleset('kt24').fillTeam(short, kasrkin)] };
  assert.equal(refilled.operatives.filter((o) => o.weaponIds.includes('IMP-KAS-GNR-PG')).length, 2);
  assert.deepEqual(notReady(refilled, kasrkin), []);
  assert.ok(!readyToPlay(refilled, kasrkin), 'a weapon option taken twice');
  // A swapped weapon option, a Leader left out and a team over its limit, each with the rest as it was
  const gunner = full.operatives.find((o) => o.typeId === 'IMP-KAS-GNR')!, trooper = full.operatives.find((o) => o.typeId === 'IMP-KAS-TRP')!;
  const swapped = full.operatives.map((o) => (o === gunner ? { ...o, weaponIds: ['IMP-KAS-GNR-PG', 'IMP-KAS-GNR-GB'] } : o));
  assert.notDeepEqual(gunner.weaponIds, ['IMP-KAS-GNR-PG', 'IMP-KAS-GNR-GB']);
  assert.ok(!readyToPlay({ ...full, operatives: swapped }, kasrkin), 'a swapped weapon');
  const leaderless = full.operatives.map((o) => (o.typeId === 'IMP-KAS-SGT' ? { ...trooper, uid: o.uid } : o));
  assert.equal(leaderless.length, full.operatives.length);
  assert.ok(!readyToPlay({ ...full, operatives: leaderless }, kasrkin), 'no Leader');
  assert.ok(!readyToPlay({ ...full, operatives: [...full.operatives, { ...trooper, uid: 'more' }] }, kasrkin), 'over its limit');
  // The ready-made team itself is not complete while a weapon is still to choose
  for (const name of ['Deathwatch', 'Grey Knights', 'Orks']) {
    const t = teamOf('kt18', name), r = made('kt18', t);
    assert.ok(r.operatives.length && notReady(r, t).length, name);
    assert.ok(!readyToPlay(r, t), name);
  }
  // Kill Team 2021 too, from the old pages' own data
  const teams21 = convertKtdash21(parseKt21Data(readFileSync(new URL('../../data/kt21.js', import.meta.url), 'utf8'))).teams as AnyKillTeam[];
  const taken = teams21.map((t) => [made('kt21', t), t] as const).filter(([r]) => r.operatives.length);
  const ready21 = taken.filter(([r, t]) => readyToPlay(r, t));
  assert.ok(ready21.length > taken.length / 2, `kt21: ${ready21.length} of ${taken.length}`);
  for (const [r, t] of ready21) assert.ok(!readyToPlay({ ...r, operatives: r.operatives.slice(1) }, t), `kt21 ${t.name}: one short`);
});

test('screen words: a damaged roster is not complete, and asking never throws', () => {
  for (const e of EDITIONS) {
    const team = teamOf(e), full = made(e, team);
    for (const weaponIds of [undefined, null, 7]) {
      const operatives = full.operatives.map((o, i) => (i ? o : { ...o, weaponIds } as unknown as RosterOperative));
      assert.equal(readyToPlay({ ...full, operatives }, team), false, `${e}: weaponIds ${String(weaponIds)}`);
    }
    assert.equal(readyToPlay({ ...full, operatives: [null as unknown as RosterOperative, ...full.operatives.slice(1)] }, team), false, `${e}: no record`);
  }
});

test('screen words: the line on a roster keeps its place when the team is not complete', () => {
  for (const e of EDITIONS) {
    const full = made(e, teamOf(e));
    const line = (r: Roster) => all(page(RosterScreen, e, [r], 'r'), (x) => x.tag === 'p' && words(x) === READY);
    assert.deepEqual(line(full).map((p) => [has(p, 'invisible'), has(p, 'noprint')]), [[false, true]]);
    assert.deepEqual(line({ ...full, operatives: full.operatives.slice(1) }).map((p) => has(p, 'invisible')), [true]);
    assert.equal(line({ ...full, operatives: [] }).length, 0);
  }
});

test('screen words: a switch reads On and Off and still stores true and false', () => {
  for (const e of ['kt18', 'kt21', 'kt24'] as const) {
    const switches = ruleset(e).settings.filter((s) => typeof s.initial === 'boolean' && s.key !== 'typeFirst');
    assert.ok(switches.length >= 3);
    for (const s of switches) assert.deepEqual(s.options.map((o) => [o.value, o.label]), [[true, 'On'], [false, 'Off']], `${e} ${s.key}`);
    assert.deepEqual(ruleset(e).settings.find((s) => s.key === 'typeFirst')!.options.map((o) => o.label), ['Show Name First', 'Show Type First']);
  }
  assert.ok(text('ui/screens/Settings.tsx').includes('those of your own teams are saved automatically. '));
});

test('screen words: Play without a game, the box New Roster, and "tap"', () => {
  for (const e of EDITIONS) {
    assert.ok(words(page(HomeScreen, e)).includes('Search the rules, or tap an underlined term to see the rule it refers to.'), e);
    assert.ok(words(page(RulesScreen, e)).includes('Tap an underlined term to see the rule it refers to without leaving your place.'), e);
    assert.match(read(page(DashboardScreen, e, [made(e, teamOf(e))])), /Opponent's Roster\W*not on this phone/, e);
  }
  const rosters = text('ui/screens/Rosters.tsx');
  // The second sentence goes, its room stays, while the tick is off and for a team with nothing to fill in (M248, point 4)
  const sentence = ">Pick the kill team whose models you have. <span className={fill && (!t || ready.length > 0) ? undefined : 'invisible'}>It comes filled in.</span></p>";
  assert.ok(rosters.includes(sentence));
  assert.ok(rosters.indexOf(sentence) < rosters.indexOf('label="Kill Team" value={key}'));
});

test('screen words: the Dice Calculator opens with a sentence and explains its red bars', () => {
  const caption = 'These odds are exact. They assume the defender uses the saves in the best way. A red bar means the target is incapacitated.';
  for (const e of ['kt18', 'kt21', 'kt24'] as const) {
    answers = [[/loadTeams\(/, { teams: [{ packId: 'p', team: teamOf('kt24') }], packs: [packs.kt24] }]];
    const said = words(parse(draw(DiceScreen, { edition: e })));
    assert.ok(said.includes('Pick who shoots and who is shot at, and see how it is likely to go.'), e);
    assert.equal(said.includes(caption), e !== 'kt18', e);
    if (e !== 'kt21') assert.ok(said.includes('Type the numbers myself'), e); // 2021 reads its teams elsewhere, and is still loading here
  }
  assert.ok(!text('ui/components/Calculator.tsx').includes('see how it is likely to go'), 'not in the box of a game');
});

test('screen words: every form of "model" and "operative", the card of a damaged one, and the keys the switches store under', () => {
  assert.deepEqual(figureWords('kt18'), { op: 'model', ops: 'models', anOp: 'a model', Op: 'Model', Ops: 'Models' });
  for (const e of ['kt21', 'kt24'] as const) assert.deepEqual(figureWords(e), { op: 'operative', ops: 'operatives', anOp: 'an operative', Op: 'Operative', Ops: 'Operatives' });
  const card = words(parse(draw(BrokenCard, { what: 'model' })));
  assert.ok(card.includes('Damaged model') && card.includes("This model can't be shown: its saved data is damaged."), card);
  assert.ok(text('ui/screens/Rosters.tsx').includes('<BrokenCard name={ro.name} what={w.op} '), 'the word of the edition');
  // What a visitor chose is saved under these keys: a renamed one would be forgotten
  const keys = (e: Edition) => ruleset(e).settings.filter((s) => s.group === 'display').map((s) => s.key);
  for (const e of ['kt18', 'kt21', 'kt24'] as const) assert.deepEqual(keys(e), ['portraits', 'typeFirst', 'randomNames', 'numbers'], e);
});

test('screen words: Kill Team 2018 says models and 2024 operatives', () => {
  const said = (e: E) => {
    const full = made(e, teamOf(e)), empty = { ...full, operatives: [] }, unknown = { ...full, operatives: [{ ...full.operatives[0], typeId: 'gone', name: undefined }] };
    const faction = teamOf(e).factionId;
    return {
      Home: read(page(HomeScreen, e)), 'My Rosters': read(page(RostersScreen, e, [full, { ...unknown, id: 's' }])), roster: read(page(RosterScreen, e, [full], 'r')),
      'empty roster': read(page(RosterScreen, e, [empty], 'r')), 'unknown type': read(page(RosterScreen, e, [unknown], 'r')),
      faction: read(page(FactionScreen, e, [], faction)), Play: read(page(DashboardScreen, e)), 'Play, empty roster': read(page(DashboardScreen, e, [empty])),
      Settings: ruleset(e).settings.map((s) => `${s.title}: ${s.about}`).join('\n'), tabs: all(page(TeamScreen, e, [], teamOf(e).id), (x) => x.attrs.role === 'tab').map(words).join('\n'),
    };
  };
  const expected = (op: string, Op: string) => ({
    Home: [`with its ${op}s, weapons`, `line up your ${op}s, or`, `Random names for your ${op}s.`], 'My Rosters': [], roster: [`Change ${Op}s`, `Edit ${Op}`],
    'empty roster': [`Add ${Op}s`, `This roster has no ${op}s yet`], 'unknown type': [`Unknown ${op} type gone`], faction: [`kinds of ${op}`],
    Play: [`first to see its ${op}s here`], 'Play, empty roster': [`It has no ${op}s yet.`],
    Settings: [`pictures of ${op}s and`, `${Op} Name/Type`, `Auto-Generate ${Op} Names`, `each ${op} you add`, `${Op} Numbers`, `Numbers the ${op}s`], tabs: [`${Op}s`],
  });
  for (const [e, op, Op] of [['kt18', 'model', 'Model'], ['kt24', 'operative', 'Operative']] as const) {
    const got = said(e) as Record<string, string>;
    for (const [where, lines] of Object.entries(expected(op, Op))) for (const l of lines) assert.ok(got[where].includes(l), `${e} ${where}: ${l}`);
  }
  // The help of both editions names the button as each edition has it
  assert.ok(readFileSync(new URL('../../about.html', import.meta.url), 'utf8').includes('under <em>Change Operatives</em> (<em>Change Models</em> in Kill Team 2018);'));
  // The page Settings asks the browser too much to be drawn here: each pack is counted in its own word
  assert.ok(text('ui/screens/Settings.tsx').includes('and {ops} {figureWords(p.edition).ops}. '));
  // Nothing of 2018 says "operative" but what the data brings
  const brought = JSON.stringify(packs.kt18);
  for (const [where, all18] of Object.entries(said('kt18'))) {
    const left = all18.split(/(?<=[.!?])\s|\n/).filter((s) => /operative/i.test(s) && !brought.includes(s.trim().slice(0, 60)));
    assert.deepEqual(left, [], where);
  }
});

test('screen words: an entry of a menu is left out by what it is, not by its words', () => {
  assert.ok(text('ui/screens/Rosters.tsx').includes("props.menu.filter((m) => m.icon !== 'edit')"));
  assert.equal(text('ui/screens/Rosters.tsx').split("icon: 'edit', label: `Edit ${w.Op}`").length, 2);
});

test('screen words: no screen writes "operative" itself where Kill Team 2018 can show it', () => {
  // What stays: the tile of 2021 and 2024 on Home, the game screen (WP-114 part d2), and the credits, which speak of every edition
  const STAYS: Record<string, number> = { 'ui/screens/Home.tsx': 2, 'ui/screens/Dashboard.tsx': 5, 'ui/screens/Settings.tsx': 1 };
  const files = [...['ui/screens/', 'ui/components/'].flatMap((d) => readdirSync(new URL(`../src/${d}`, import.meta.url)).map((f) => d + f)), 'core/settings.ts', 'rulesets/loadout.ts'];
  assert.ok(files.length > 20);
  for (const f of files) {
    const found: string[] = [];
    const look = (n: ts.Node): void => {
      if (ts.isImportDeclaration(n) || ts.isTypeNode(n)) return;
      const said = ts.isStringLiteralLike(n) || ts.isJsxText(n) || ts.isTemplateHead(n) || ts.isTemplateMiddleOrTemplateTail(n) ? n.text : '';
      if (/\boperatives?\b/i.test(said) && said !== 'operatives') found.push(said.replace(/\s+/g, ' ').trim()); // the lone word is the key of a tab
      ts.forEachChild(n, look);
    };
    look(ts.createSourceFile(f, text(f), ts.ScriptTarget.Latest, true, f.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS));
    assert.equal(found.length, STAYS[f] ?? 0, `${f}: ${JSON.stringify(found.map((x) => x.slice(0, 80)))}`);
  }
});
