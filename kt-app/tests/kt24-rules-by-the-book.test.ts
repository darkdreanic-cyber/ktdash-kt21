// The Kill Team 2024 Rules page says what the books say (WP-92): the key facts of each corrected entry are there, the old words are gone,
// and each rule is told once. The pieces are facts (a number, a limit, a timing, an exception), not whole sentences, so that a rewording can pass.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { KT24_RULES } from '../src/rulesets/kt24/rules.ts';
import { ruleLines, sectionLines } from '../src/rulesets/book.ts';
import { plainText } from '../src/core/markup.ts';

const TEXTS = KT24_RULES.sections.flatMap((s) => [
  ...sectionLines(s).filter(Boolean).map((t) => ({ key: s.id, section: s.id, text: plainText(t) })),
  ...s.items.flatMap((i) => ruleLines(i).filter(Boolean).map((t) => ({ key: i.key, section: s.id, text: plainText(t) }))),
]);
const wordsOf = (key: string): string => TEXTS.filter((t) => t.key === key).map((t) => t.text).join('\n');

/** The facts each corrected entry must hold, and words of the old line that must not come back. */
const FACTS: Record<string, { has: RegExp[]; gone?: RegExp[] }> = {
  // group 1
  'first-goal': { has: [/turning points \(rounds\)/] },
  'first-turn': { has: [/\(goes first\)/, /\(command points/] },
  'first-activation': { has: [/action points \(AP\)/, /APL is how many AP/, /each activation/], gone: [/spend its APL/] },
  'first-target': { has: [/on Conceal and in cover\? Then no/, /terrain is between you and within 1" of it/, /more than 2" away/, /on Conceal and in cover/] },
  'first-forget': { has: [/half its wounds/, /slower/, /some of theirs not/, /shoots and fights worse/, /on Engage/, /1AP action for free/, /no more than 2"/], gone: [/worse shot/] },
  counteract: { has: [/all your operatives are expended/, /opponent still has ready/, /Engage order/, /one 1AP action/, /cost after changes/, /free/, /not Guard/, /once per turning point/, /optional/, /opponent activates next/, /not an activation/, /can't move more than 2"/, /extra distance for terrain counts/, /set up again more than 2" away/] },
  moving: { has: [/can't stop partway/, /climb, a drop or a jump/, /can't reach a place/, /can't begin/] },
  apl: { has: [/of an operative or a weapon/, /once that action is over/, /weapon rule counts at once/, /At most 1 above or below/] },
  obscured: { has: [/shooter or the target/, /doesn't obscure the target/, /fire steps/, /Volkus/, /still can/], gone: [/either stands on/] },
  'fight-sequence': { has: [/can't retaliate/, /still fight it/, /no attack dice/] },
  incapacitated: { has: [/At 0 wounds/, /removed from the killzone/, /used in this order/, /1\. .*"would be"/, /stop here/, /2\. .*"is"/, /operative that did it/, /3\. .*"before"/, /Within a step, its own player picks the order/, /one free action at most/, /besides Place Marker/, /Healing .* doesn't save it/] },
  'action-reposition': { has: [/can't do this with an enemy in control range/, /same activation as Fall Back or Charge/], gone: [/Not with/] },
  'wr-blast': { has: [/exactly if the first target was/, /better cover save if it did/] },
  'wr-heavy': { has: [/can't use this weapon in an activation or counteraction in which it has moved/, /can't move in one in which it has used it/], gone: [/before or after/] },
  'eq-mines': { has: [/D3\+3 damage/, /D3 is a D6 halved, rounding up/] },
  // group 2
  'terrain-blocking': { has: [/partly under/, /only where a line crosses it before reaching the base/] },
  'action-operate-hatch': { has: [/That move ends/, /unless a rule lets it/] },
  'kz-volkus': { has: [/No base can stand over the small pieces/, /edge of a stronghold/, /base is too big for that top level/, /onto it as far as possible, or it can't complete that move/, /put it to one side and treat it as being there/, /control range, visibility or a distance, hold it there, as far onto the level as possible/] },
  'kz-bheta-decima': { has: [/floors touch/, /one piece of terrain/] },
  'kz-armageddon': { has: [/lowest part of the rampart/, /Searchlight:/, /touches the inside of the rampart/, /to or from the searchlight/, /never obscured/, /nobody is obscured from it/, /over 32mm/, /only if it touches both low parts/, /no other operative there/] },
  'kz-armageddon-bunker': {
    has: [/can enter at the end of a Reposition, Dash or Fall Back/, /start of any action in which it moves/, /can't do both in the same activation or counteraction/, /no visibility or control range between it and the roof/, /entrance is in its control range/, /inside of the rampart/, /four in all/, /50mm or 60x35mm/, /Nobody can enter with enemies inside/, /free window/, /FLY don't work there/,
      /to or from the open part of its window/, /still goes by the bases/, /control range included/, /alcove if that is closer/, /If it gets a cover save/, /one more, or make one a crit/, /doesn't add to the better cover save/, /through a window, it resolves first/,
      /no room for it at such a place, it can't come out, and that action is cancelled/, /doesn't fit under its window is put to one side and treated as being there/, /marker the size of its base/],
    gone: [/^One more cover save/m],
  },
  'kz-armageddon-fight': { has: [/on the killzone floor/, /From outside, the entrance must be in your control range/, /From inside, the enemy must be within 2" of the entrance/, /can't be done with an enemy in control range/] },
  'kz-descent': { has: [/3" of its move/, /matching marker in control range/, /as close as possible/, /not in an enemy's control range unless/, /ignoring Range, cover and obscured/, /but not an enemy with one of yours in its control range/, /Lethal 5\+/, /from the other board/, /FLY can't/] },
  // group 3
  'op-kill': { has: [/1VP at once for each new grade/, /operatives are incapacitated/, /number of operatives the enemy started with/, /must be incapacitated/, /higher than your opponent's/], gone: [/by incapacitating/] },
  'op-ignored': { has: [/Expendable/, /others their rules exclude/, /not as kills, and not in the number the enemy started with/, /Confirm Kill/, /Overrun/, /Champion/, /Sweep & Clear/, /Dominate/, /Martyrs/, /Rout/, /Steal Intelligence/], gone: [/and the like/] },
  'crit-energy-cells': { has: [/removes the carrier and sets it up again can't place it more than 6" away/] },
  'crit-reboot': { has: [/secretly pick a marker/, /both picked the same marker, it is inert this TP/, /different ones, the third marker is/] },
  'crit-upload': { has: [/opponent's Upload points off/, /gained one of yours this TP/, /already scored from it/], gone: [/paid you before\./] },
  'crit-extraction': { has: [/Hit 1 worse/, /can't Charge or Dash/, /removes the carrier and sets it up again can't place it more than 6" away/] },
  'tac-ops': { has: [/Max 2VP per turning point \(TP\) unless stated/, /End TP2-4/, /cost 1AP/, /not in TP1/, /stays secret until you first use its action, gambit, marker or token, or score/, /when to reveal them instead/] },
  'tac-steal-intelligence': { has: [/End TP2-4: 1VP if any/, /1VP for each one carried/, /6VP an op can give/], gone: [/no limit/] },
  'tac-track-enemy': { has: [/End TP2-4/, /within 6"/, /valid target for that operative/, /on Conceal/, /must not be a valid target for that same enemy/, /must not be in any enemy's control range/, /1VP \(2VP in TP4\)/, /two or more give 2VP/] },
  'tac-implant': { has: [/From TP2/, /implanted once/, /instead of striking or blocking/, /discard that dice/, /doesn't work while retaliating/, /within 6"/, /instead of doing its damage/, /doesn't work with a weapon whose Dmg is 0/, /First enemy you implant each TP: 1VP/, /End TP2-4: 1VP if any implanted enemy is still in the killzone/] },
  'tac-take-ground': { has: [/APL of each side's operatives/, /higher total controls/, /stronghold only if they are wholly within it/, /any other feature if it is in their control range/, /underneath its Vantage/] },
  // group 4
  'npo-activation': { has: [/take turns with the players/, /only if there is still a tie/, /1\. One that can Fight or Shoot/, /most threatening/, /2\. One that isn't in cover/, /3\. The one closest/, /none of them, it is expended/, /or pass/], gone: [/activate the first here/] },
  'npo-threat': { has: [/worst for you/, /are a guide/, /if another choice would be worse for you, take that one/, /If you can't decide/, /pick at random/, /1\. It isn't obscured\. 2\. It isn't in cover\. 3\. It has an objective marker in its control range\. 4\. It is the closest\. 5\. It is wounded.* 6\. It is ready/, /has lost any wounds/, /1\. It is wounded\. 2\. It has an objective marker in its control range\. 3\. It is ready/, /Newer mission packs/, /best target/] },
  'npo-brawler': { has: [/2\. Charge the closest, by the shortest route/, /called Heavy can perform two Fight actions/] },
  'npo-marksman': { has: [/1\. Fall Back into cover\. 2\. Shoot\. 3\. Reposition and 4\. Dash into cover/, /valid target that isn't obscured/, /or else where it can see an objective marker/, /own card has another list/, /called Heavy can perform two Shoot actions/] },
  'npo-cards': { has: [/13 cards/, /even if all NPOs are expended/, /that turn is skipped/, /turning point still ends once all player operatives and NPOs are expended/, /No counteract/, /each Ready step/, /deck is empty/] },
  'npo-adversary': { has: [/after the last player/, /don't counteract/, /roll off to decide which/, /roll off if equal/, /opponent controls it/, /Typhon and Shadowhunt .* it can see/, /only if it sees none/, /do nothing until they are damaged, shot at/, /within 5" of their objective marker/, /Typhon and Tomb World, NPOs give no VP/] },
  'game-airborne': { has: [/six missions/, /In four of them Offence drops in/] },
  'game-compound': { has: [/four turning points/, /higher kill grade wins/, /equal grades are a draw/] },
  'game-tomb-world': { has: [/Also Adversary Ops/, /from 0 to 15/, /goes up by 1 when one of yours shoots/, /unless the weapon is Silent/, /unless that incapacitates the NPO and no other enemy can see/, /damages an NPO with any other action/, /each time an NPO shoots or fights/, /one of yours performs Operate Hatch, roll a D6: on a 4\+ it goes up by 1/, /one of yours performs Breach, it goes up by 1, and by 1 more on a 4\+/, /While the threat level is 0, the players automatically have initiative/, /expended and can't be readied/, /no longer 0, all NPOs are readied/, /Gambit step of each turning point after the first/, /1 if the threat level is then 1 to 5, 2 if it is 6 to 10, 3 if it is 11 to 15/, /which ones and where/, /no more than 10 NPOs in the killzone/], gone: [/opening doors/] },
  'game-nemesis': { has: [/twice per turning point/, /In the whole turning point it can spend 5AP and move 12" at most/] },
  'game-nemesis-ops': { has: [/Four missions for two players/, /without tac, kill or primary op/, /mission's own goals/, /end of the battle/, /2VP if the enemy's nemesis is incapacitated/, /1VP if it is only injured/] },
  // group 5: the nine rarer points; those of kz-volkus, kz-armageddon-bunker, npo-brawler and game-tomb-world stand with their entries above
  activation: { has: [/first those for when it "would be" activated, then those for when it "is" activated, starting with the ones that inflict damage/] },
  'joint-ops': { has: [/missions of the Core Book and of the Volkus Compound they can also have universal equipment/, /set it up as seems right/, /Most other packs give them none/] },
  'npo-team': { has: [/different kill teams/, /names a keyword works only on operatives with that keyword/, /may not work on the other/] },
  'kz-tomb-teleport-pads': { has: [/swaps places/, /an enemy, its own player sets it up/, /can't end a move closer to something/, /can't do so by teleporting either/] },
  'action-guard': { has: [/must Shoot with a certain weapon, it can still go on guard/, /Shoots when interrupting, it must use that weapon/, /pay extra AP to use the same weapon for both/, /Guard still costs them 1AP/, /that weapon again only if they had the extra AP left in their activation/] },
};

for (const [key, { has, gone = [] }] of Object.entries(FACTS)) {
  test(`kt24 by the book: ${key} says all of it`, () => {
    const words = wordsOf(key);
    assert.ok(words, `${key}: not on the page`);
    for (const piece of has) assert.match(words, piece, key);
    for (const piece of gone) assert.doesNotMatch(words, piece, key);
  });
}

/** Words only this rule needs, and the one place that has them. The first-game section is a shorter telling on purpose. */
const ONCE: [string, RegExp, string][] = [
  ['no stopping partway through a climb', /partway through a climb/i, 'moving'],
  ['pick at random for an NPO', /pick at random/i, 'npo-threat'],
  ['how the threat level rises', /unless the weapon is Silent/i, 'game-tomb-world'],
  ['the searchlight', /\bsearchlight\b/i, 'kz-armageddon'],
  ['what a D3 is', /D6 halved/i, 'eq-mines'],
  ['how a feature is controlled', /underneath its Vantage/i, 'tac-take-ground'],
];

test('kt24 by the book: each rule is told once', () => {
  const page = TEXTS.filter((t) => t.section !== 'first-game');
  for (const [what, words, key] of ONCE) assert.deepEqual([...new Set(page.filter((t) => words.test(t.text)).map((t) => t.key))], [key], what);
  const seen = new Map<string, string>();
  for (const { key, text } of TEXTS.filter((t) => t.text.length > 60)) {
    assert.ok(!seen.has(text), `${key} repeats a line of ${seen.get(text)}: ${text}`);
    seen.set(text, key);
  }
});

test('kt24 by the book: a number and its unit are written together, so that no line end parts them', () => {
  for (const { key, text } of TEXTS) assert.doesNotMatch(text, /\d\s+(?:AP|VP|CP|mm|["″”])(?![A-Za-z0-9])|[▲△●○■□⬟⬠]/, `${key}: ${text}`);
});
