// The cases of changes.mjs that need no browser: made-up pages with a known answer. selftest.mjs runs them in the group `changes`.
// Alone: node changes-cases.mjs
import assert from 'node:assert/strict';
import { cli, say } from './common.mjs';
import { changesExit, judge, leveller, readPlan, sum, walk } from './changes.mjs';

const pic = (name) => `img/portraits/${name}.jpg`;
const card = (picture, name, more = '') => `<div class="card"><img src="${picture}" alt=""><h5>${name}</h5>${more}</div>`;
const page = (...cards) => `<html><body><h1>Team</h1>${cards.join('')}<p>End of the page.</p></body></html>`;
/** A look as the browser would hand it over, made from HTML by simple rules. */
export const side = (html, more = {}) => ({
  where: 'team.html', html, wide: 0, errors: [], refused: [], unseen: [], outside: [],
  text: html.replace(/<[^>]*>/g, '\n').replace(/\n+/g, '\n').replaceAll('&amp;', '&').trim(),
  drawn: [...html.matchAll(/<img src="([^"]+)"/g)].map(([, path]) => ({ path, box: '152x140', bytes: `bytes of ${path}` })), ...more,
});
const [OLD, NEW, OTHER, NEXT] = [pic('OLD/one'), pic('NEW/one'), pic('OLD/two'), pic('NEW/two')];
const plan = (more = {}, looks = ['team.html']) => readPlan({ groups: [{ sizes: ['390x844'], looks }], pictures: [{ from: OLD, to: NEW, on: ['team.html'] }], ...more });
const look = (p, a, b, name = 'team.html') => judge(p.groups.flatMap((g) => g.looks).find((l) => l.name === name), p, typeof a === 'string' ? side(a, { where: name }) : a, typeof b === 'string' ? side(b, { where: name }) : b);
const kinds = (r) => r.wrong.map((w) => (w.kind === 'unexpected' ? w.what : w.kind)).sort();
const refused = (raw, words) => assert.throws(() => readPlan(raw), words);

const A = page(card(OLD, 'Leader'), card(OTHER, 'Gunner'), card(pic('SAME/x'), 'Medic'));
const B = page(card(NEW, 'Leader'), card(OTHER, 'Gunner'), card(pic('SAME/x'), 'Medic'));
const TWO = { pictures: [{ from: OLD, to: NEW, on: ['team.html'] }, { from: OTHER, to: NEXT, on: ['team.html'] }] };
const uuid = (n) => `${String(n).repeat(8)}-aaaa-4bbb-8ccc-${String(n).repeat(12)}`;

export const CASES = [
  ['the change of the plan and nothing else is as expected', () => {
    const r = look(plan(), A, B);
    assert.deepEqual([r.verdict, r.wrong, r.done], ['changed as expected', [], [{ html: 1, shown: 1 }]]);
  }],
  ['nothing changed: the change is missing, and the old picture still shows', () => {
    const r = look(plan(), A, A);
    assert.deepEqual([r.verdict, kinds(r)], ['wrong', ['missing', 'still']]);
  }],
  ['an old picture planted back beside a card that did change is named, with its card (the fault the builder of 99b missed)', () => {
    const half = page(card(NEW, 'Leader'), card(OLD, 'Second'));
    const r = look(plan(), page(card(OLD, 'Leader'), card(OLD, 'Second')), half);
    assert.deepEqual([kinds(r), r.wrong[0].what, r.wrong[0].beside, r.done[0].html], [['still'], OLD, ['Second End of the page.'], 1]);
  }],
  ['one of two expected changes did not come: missing and still, beside the one that did', () => {
    const r = look(plan(TWO), A, B);
    assert.deepEqual([kinds(r), r.wrong.find((w) => w.kind === 'missing').from], [['missing', 'still'], OTHER]);
  }],
  ['a picture that changed and is not in the plan is unexpected, and both files are named', () => {
    const r = look(plan(), A, B.replace(OTHER, NEXT));
    assert.deepEqual(kinds(r), ['html', 'pictures shown']);
    assert.match(r.wrong[0].a, /OLD\/two/);
    assert.match(r.wrong[0].b, /NEW\/two/);
  }],
  ['the wrong new picture on a card is unexpected', () => assert(kinds(look(plan(TWO), A, page(card(NEXT, 'Leader'), card(NEW, 'Gunner'), card(pic('SAME/x'), 'Medic')))).includes('html'))],
  ['a change the plan expects on another look only is unexpected here, and says so', () => {
    const p = readPlan({ groups: [{ sizes: ['390x844'], looks: [{ at: 'team.html', shows: 'Team' }, { at: 'other.html', shows: 'Team' }] }], pictures: [{ from: OLD, to: NEW, on: ['other.html'] }] });
    const r = look(p, A, B);
    assert.equal(r.verdict, 'wrong');
    assert.match(r.wrong[0].note, /expects on other looks only/);
    // The replaced picture that stays on a look where no change was expected is told too, unless the plan says that it may
    assert.deepEqual(kinds(look(p, A, A)), ['still']);
    const may = readPlan({ groups: [{ sizes: ['390x844'], looks: [{ at: 'team.html', shows: 'Team' }, { at: 'other.html', shows: 'Team' }] }], pictures: [{ from: OLD, to: NEW, on: ['other.html'] }], stays: [{ what: OLD, on: ['team.html'], times: 1 }] });
    assert.equal(look(may, A, A).verdict, 'nothing differs, as expected');
  }],
  ['a look where nothing is expected and nothing differs is as expected, and is counted apart', () => {
    const p = readPlan({ groups: [{ sizes: ['390x844'], looks: [{ at: 'team.html', shows: 'Team' }, { at: 'other.html', shows: 'Team' }] }], pictures: [{ from: OLD, to: NEW, on: ['team.html'] }] });
    const same = page(card(OTHER, 'Gunner'));
    assert.equal(look(p, same, same, 'other.html').verdict, 'nothing differs, as expected');
  }],
  ['a picture that may stay: right with the number of the plan, wrong with one more or one less (SPEC/SPEC.jpg)', () => {
    const p = plan({ stays: [{ what: OLD, on: ['team.html'], times: 1 }] });
    const [before, good] = [page(card(OLD, 'Map'), card(OLD, 'Leader')), page(card(OLD, 'Map'), card(NEW, 'Leader'))];
    const r = look(p, before, good);
    assert.deepEqual([r.verdict, r.places], ['changed as expected', [{ became: NEW, before: 'Team Map', beside: 'Leader End of the page.' }, { stayed: OLD, before: 'Team', beside: 'Map Leader End of the page.' }]]);
    assert.deepEqual(kinds(look(p, before, before)), ['missing', 'still']);
    assert.deepEqual(kinds(look(p, before, page(card(NEW, 'Map'), card(NEW, 'Leader')))), ['still']);
  }],
  ['the name of a card stands above its picture and the stats are the same (the operatives of Kill Team 2021): `places` tells the right pair from the exchanged one', () => {
    const p = plan({ stays: [{ what: OLD, on: ['team.html'], times: 1 }] });
    // The > in the code of the tag is no end of it, and a comment is no words
    const above = (picture, name, label = '') => `<div><h5>${name}</h5><!-- ngIf: n > 0 --><img src="${picture}" ng-if="n > 0" alt="${label}"><p>M 6 APL 2</p></div>`;
    const both = (gunner, trooper, ...labels) => page(above(gunner, 'Acolyte Hybrid Gunner', labels[0]), above(trooper, 'Acolyte Hybrid Trooper', labels[1]));
    const [right, exchanged] = [[NEW, OLD], [OLD, NEW]].map((l) => look(p, both(OLD, OLD), both(...l)));
    assert.deepEqual([right.verdict, exchanged.verdict], ['changed as expected', 'changed as expected']);
    assert.notDeepEqual(right.places, exchanged.places);
    assert.deepEqual(right.places, [{ became: NEW, before: 'Team Acolyte Hybrid Gunner', beside: 'M 6 APL 2 Acolyte Hybrid Trooper M 6 APL' }, { stayed: OLD, before: 'Gunner M 6 APL 2 Acolyte Hybrid Trooper', beside: 'M 6 APL 2 End of the page.' }]);
    // A script and a style sheet between the name and the picture are no words, and what stands behind them is
    const code = '<script>if (a <b) x("</p>")</script> Elite <style>i > b { top: 0 }</style>';
    assert.deepEqual(look(p, page(card(OLD, 'Map'), code, card(OLD, 'Leader'), code), page(card(OLD, 'Map'), code, card(NEW, 'Leader'), code)).places, [{ became: NEW, before: 'Team Map Elite', beside: 'Leader Elite End of the page.' }, { stayed: OLD, before: 'Team', beside: 'Map Elite Leader Elite End of the page.' }]);
    // A picture that says itself who it is
    assert.deepEqual(look(p, both(OLD, OLD, 'Gunner', 'Trooper'), both(NEW, OLD, 'Gunner', 'Trooper')).places.map((v) => v.name), ['Gunner', 'Trooper']);
    // What is left over is told with the words before it too
    assert.match(look(plan(), both(OLD, OLD), both(NEW, OLD)).wrong[0].before[0], /Hybrid Trooper$/);
  }],
  ['a stand-in sign on many cards of which one gets a picture (noimg.jpg)', () => {
    const none = 'img/noimg.jpg';
    const p = readPlan({ groups: [{ sizes: ['390x844'], looks: ['team.html'] }], pictures: [{ from: none, to: NEW, on: ['team.html'] }], stays: [{ what: none, on: ['team.html'], times: 2 }] });
    const before = page(card(none, 'A'), card(none, 'B'), card(none, 'C'));
    assert.equal(look(p, before, page(card(none, 'A'), card(NEW, 'B'), card(none, 'C'))).verdict, 'changed as expected');
    assert.deepEqual(kinds(look(p, before, before)), ['missing', 'still']);
  }],
  ['the same file name with other bytes, and a picture in another box, are unexpected', () => {
    const [x, y] = [side(A), side(B)];
    y.drawn[2].bytes = 'others';
    assert.deepEqual(kinds(look(plan(), x, y)), ['picture with the same name and other bytes']);
    const z = side(B);
    z.drawn[0].box = '100x100';
    assert.deepEqual(kinds(look(plan(), x, z)), ['box of a picture']);
    assert.equal(look(readPlan({ groups: [{ sizes: ['390x844'], looks: [{ at: 'team.html', boxes: false }] }], pictures: [{ from: OLD, to: NEW, on: ['team.html'] }] }), x, z).verdict, 'changed as expected');
  }],
  ['a replaced picture that only the style sheet shows is found', () => {
    const [x, y] = [side(A), side(B)];
    for (const v of [x, y]) v.drawn.push({ path: OLD, box: '9x9', bytes: 'o' });
    assert.deepEqual([kinds(look(plan(), x, y)), look(plan(), x, y).wrong[0].times], [['still'], 1]);
  }],
  ['a replaced picture that may stay in the HTML, and that the style sheet shows once more, is left over', () => {
    const p = plan({ stays: [{ what: OLD, on: ['team.html'], times: 1 }] });
    const [x, y] = [side(page(card(OLD, 'Map'), card(OLD, 'Leader'))), side(page(card(OLD, 'Map'), card(NEW, 'Leader')))];
    assert.equal(look(p, x, y).verdict, 'changed as expected');
    for (const v of [x, y]) v.drawn.push({ path: OLD, box: '9x9', bytes: 'o' });
    assert.deepEqual([kinds(look(p, x, y)), look(p, x, y).wrong[0].times, look(p, x, y).wrong[0].mayStay], [['still'], 2, 1]);
  }],
  ['an old page holds a path twice for one picture (ng-src and src): one ground of a style sheet more is left over, though `stays` says 2', () => {
    const p = plan({ stays: [{ what: OLD, on: ['team.html'], times: 2 }] });
    const twice = (file, name) => `<div><img ng-src="${file}" src="${file}" alt=""><h5>${name}</h5></div>`;
    const drawn = (...l) => ({ drawn: l.map((path) => ({ path, box: '9x9', bytes: path })) });
    const [x, y] = [page(twice(OLD, 'Map'), twice(OLD, 'Leader')), page(twice(OLD, 'Map'), twice(NEW, 'Leader'))];
    assert.equal(look(p, side(x, drawn(OLD, OLD)), side(y, drawn(OLD, NEW))).verdict, 'changed as expected');
    const more = look(p, side(x, drawn(OLD, OLD, OLD)), side(y, drawn(OLD, NEW, OLD)));
    assert.deepEqual([kinds(more), more.wrong[0].times, more.wrong[0].mayStay], [['still'], 2, 1]);
    // A link to the picture draws nothing, so it is no reason for a second one either; a tag that has it as its own ground is
    const beside = (tag) => look(p, side(page(card(OLD, 'Map'), tag, card(OLD, 'Leader')), drawn(OLD, OLD, OLD)), side(page(card(OLD, 'Map'), tag, card(NEW, 'Leader')), drawn(OLD, OLD, NEW)));
    assert.deepEqual(kinds(beside(`<a href="${OLD}">Large</a>`)), ['still']);
    assert.equal(beside(`<i style="background-image: url(${OLD})"></i>`).verdict, 'changed as expected');
  }],
  ['the own photo of a visitor that is lost, or shows a site picture instead, is unexpected', () => {
    const [x, y] = [side(A), side(B)];
    x.drawn.push({ path: 'own photo 300x200', box: '9x9', bytes: '' });
    assert.deepEqual(kinds(look(plan(), x, y)), ['pictures shown']);
  }],
  ['words: a changed string, with & and quotes, in text, in a label and in capitals set by the style sheet', () => {
    const p = readPlan({ groups: [{ sizes: ['390x844'], looks: ['team.html'] }], texts: [{ from: 'Fire & "move"', to: 'Move & "fire"', on: ['team.html'] }] });
    const [x, y] = [['Fire', 'move'], ['Move', 'fire']].map(([a, b]) => side(`<html><body><button aria-label="${a} &amp; &quot;${b}&quot;">?</button><h2>${a} &amp; "${b}"</h2><p>End</p></body></html>`, { text: `${a} & "${b}"\n${`${a} & "${b}"`.toUpperCase()}\nEnd` }));
    const r = look(p, x, y);
    assert.deepEqual([r.verdict, r.done[0]], ['changed as expected', { html: 2, shown: 2 }]);
    assert.deepEqual(kinds(look(p, x, x)), ['missing', 'still']);
  }],
  ['words: the new wording holds the old one, or the old one the new one', () => {
    const p = (from, to) => readPlan({ groups: [{ sizes: ['390x844'], looks: ['team.html'] }], texts: [{ from, to, on: ['team.html'] }] });
    const say2 = (...w) => `<html><body>${w.map((s) => `<p>${s}</p>`).join('')}</body></html>`;
    assert.equal(look(p('Kasrkin', 'Kasrkin Trooper'), say2('Kasrkin', 'x'), say2('Kasrkin Trooper', 'x')).verdict, 'changed as expected');
    assert.equal(look(p('Kasrkin', 'Kasrkin Trooper'), say2('Kasrkin', 'Kasrkin Trooper'), say2('Kasrkin Trooper', 'Kasrkin Trooper')).verdict, 'changed as expected');
    assert.equal(look(p('Kasrkin Trooper', 'Kasrkin'), say2('Kasrkin Trooper', 'x'), say2('Kasrkin', 'x')).verdict, 'changed as expected');
    assert.deepEqual(kinds(look(p('Kasrkin Trooper', 'Kasrkin'), say2('Kasrkin Trooper', 'x'), say2('Kasrkin Trooper', 'x'))), ['missing', 'still']);
  }],
  ['words: one more letter beside the expected change is unexpected, and later differences are named too', () => {
    const p = readPlan({ groups: [{ sizes: ['390x844'], looks: ['team.html'] }], texts: [{ from: 'clicks', to: 'taps', on: ['team.html'] }] });
    const text = (a, b, c) => `<html><body><p>He ${a} once.</p><p>${b}</p><p>Quiet words.</p><p>${c}</p></body></html>`;
    const r = look(p, text('clicks', 'Two dice', 'Last'), text('taps', 'Three dice', 'Least'));
    assert.deepEqual([r.done[0].html, r.wrong.filter((w) => w.what === 'html').length], [1, 2]);
  }],
  ['words: one more letter in the same paragraph as the planned words: the letter is told, and the change that did come is not called missing', () => {
    const p = (from, to) => readPlan({ groups: [{ sizes: ['390x844'], looks: ['team.html'] }], texts: [{ from, to, on: ['team.html'] }] });
    const text = (s) => `<html><body><p>${s}</p><p>End</p></body></html>`;
    for (const [from, to] of [['clicks', 'taps'], ['Kasrkin', 'Kasrkin Trooper'], ['Kasrkin Trooper', 'Kasrkin']]) for (const [a, b] of [['Two dice', 'Tvo dice'], ['', 'More ']]) {
      const r = look(p(from, to), text(`${a} here. The ${from} once.`), text(`${b} here. The ${to} once.`));
      assert.deepEqual([kinds(r), r.done[0]], [['html', 'text'], { html: 1, shown: 1 }], `${from} to ${to}`);
      const none = look(p(from, to), text(`${a} here. The ${from} once.`), text(`${b} here. The ${from} once.`));
      assert.deepEqual([kinds(none), none.done[0]], [['html', 'missing', 'still', 'text'], { html: 0, shown: 0 }], `${from} left`);
    }
    // One new wording counts for one old one, and one that stood there before counts for none
    const html = (a, b) => look(p('clicks', 'taps'), text(a), text(b)).done[0].html;
    assert.equal(html('Two dice: clicks and clicks', 'Tvo dice: taps and clacks'), 1);
    assert.equal(html('Two dice: taps and clicks', 'Tvo dice: taps and clacks'), 0);
  }],
  ['words with tags: a link around a word goes under "markup"', () => {
    const p = readPlan({ groups: [{ sizes: ['390x844'], looks: ['team.html'] }], markup: [{ from: 'an Ork', to: 'an <a href="#ork">Ork</a>', on: ['team.html'] }] });
    const [x, y] = [side('<html><body><p>See an Ork now</p></body></html>', { text: 'See an Ork now' }), side('<html><body><p>See an <a href="#ork">Ork</a> now</p></body></html>', { text: 'See an Ork now' })];
    assert.equal(look(p, x, y).verdict, 'changed as expected');
  }],
  ['random ids and the address of a running game are level; two of them that changed places are not (the first faults of 99a)', () => {
    const html = (a, b) => page(`<a href="#kt18/roster/roster_${uuid(a)}">One</a><a href="#kt18/dashboard/match_${uuid(b)}">Two</a><a href="#kt18/roster/roster_${uuid(a)}">Again</a>`, card(OLD, 'Leader'));
    const [l, m, n] = ['http://127.0.0.1:1/', 'http://127.0.0.1:2/', 'http://127.0.0.1:2/'].map(leveller);
    const [x, y] = [l(html(1, 2)), m(html(3, 4))];
    assert.equal(x, y);
    assert.notEqual(x, n(html(3, 4).replace(`roster_${uuid(3)}">Again`, `roster_${uuid(5)}">Again`)));
    assert.equal(l(`#x/match_${uuid(2)}`), '#x/match_RANDOM2');
    assert.equal(leveller('http://127.0.0.1:1/')(`<img src="blob:http://127.0.0.1:1/${uuid(7)}">`), '<img src="BLOB">');
  }],
  ["React's own ids: numbered another way they are level beside the expected change; a label that points to another control is not", () => {
    const html = (one, two, label, picture) => page(`<b id="base-ui-_r_${one}_">Name</b><b id="base-ui-_r_${two}_">Range</b><button id="_r_${two}a_" aria-labelledby="base-ui-_r_${label}_">Go</button>`, card(picture, 'Leader'));
    const own = (n, text) => leveller(`http://127.0.0.1:${n}/`)(text);
    const good = look(plan(), own(1, html('d', 'e', 'd', OLD)), own(2, html('4', '5', '4', NEW)));
    assert.deepEqual([good.verdict, good.done[0].html], ['changed as expected', 1]);
    assert.deepEqual(kinds(look(plan(), own(1, html('d', 'e', 'd', OLD)), own(2, html('4', '5', '5', NEW)))), ['html']);
    assert.equal(own(1, 'mirror_r_d_ and for_r_4_'), 'mirror_r_d_ and for_r_4_');
  }],
  ['a picture that one pair replaces and another pair brings: where it stood and still stands it is left over, in whichever order the pairs are written', () => {
    const pairs = [{ from: OLD, to: NEW, on: ['team.html'] }, { from: OTHER, to: OLD, on: ['team.html'] }];
    const before = page(card(OLD, 'One'), card(OTHER, 'Two'), card(OLD, 'Three'));
    for (const pictures of [pairs, [...pairs].reverse()]) {
      assert.equal(look(plan({ pictures }), before, page(card(NEW, 'One'), card(OLD, 'Two'), card(NEW, 'Three'))).verdict, 'changed as expected');
      assert.deepEqual(kinds(look(plan({ pictures }), before, page(card(OLD, 'One'), card(OLD, 'Two'), card(NEW, 'Three')))), ['still']);
    }
  }],
  ['a known error excuses what both builds have, not one that only the newer build shows', () => {
    const p = plan({ known: ['TypeError: x'] });
    const bad = (...errors) => ({ errors });
    assert.equal(look(p, side(A, bad('TypeError: x')), side(B, bad('TypeError: x'))).verdict, 'changed as expected');
    assert.deepEqual(kinds(look(p, A, side(B, bad('TypeError: x')))), ['console error']);
    assert.deepEqual(kinds(look(p, side(A, bad('TypeError: x')), side(B, bad('TypeError: x', 'TypeError: x')))), ['console error']);
  }],
  ['words: a class, an address or a comment that holds the same letters is no word: changed it is unexpected, left alone it is not left over', () => {
    const p = readPlan({ groups: [{ sizes: ['390x844'], looks: ['team.html'] }], texts: [{ from: 'roster', to: 'team', on: ['team.html'] }] });
    const html = (cls, address, title, words) => `<html><body><a class="big ${cls}" href="${address}.html" title="My ${title}">A ${words}</a></body></html>`;
    const old = html('roster', 'roster', 'roster', 'roster');
    assert.equal(look(p, old, html('roster', 'roster', 'team', 'team')).verdict, 'changed as expected');
    assert.deepEqual(kinds(look(p, old, html('team', 'roster', 'team', 'team'))), ['html']);
    assert.deepEqual(kinds(look(p, old, html('roster', 'team', 'team', 'team'))), ['html']);
    assert.deepEqual(kinds(look(p, old, html('roster', 'roster', 'roster', 'team'))), ['still']);
    const noted = (words) => side(`<html><body><!-- the roster --><p>A ${words}</p></body></html>`, { text: `A ${words}` });
    assert.equal(look(p, noted('roster'), noted('team')).verdict, 'changed as expected');
    assert.deepEqual(kinds(look(p, noted('roster'), noted('roster'))), ['missing', 'still']);
  }],
  ['words: a class or an address behind an attribute with a > in it, and the code of a control, are no words: changed they are unexpected, kept they are not left over', () => {
    const p = readPlan({ groups: [{ sizes: ['390x844'], looks: ['team.html'] }], texts: [{ from: 'roster', to: 'team', on: ['team.html'] }] });
    const at = (tag, words) => side(`<html><body><button ${tag}>A ${words}</button><p>End</p></body></html>`, { text: `A ${words}\nEnd` });
    for (const before of ['', 'ng-show="n > 0" ', "ng-show='n > 0' ", 'title="a <b> c" ']) for (const name of ['class', 'href', 'id', 'ng-click', 'onclick', 'ng-if', 'ng-model', 'data-page', 'ng-bind-html']) {
      const tag = (w) => `${before}${name}="go(${w})"`;
      assert.deepEqual(kinds(look(p, at(tag('roster'), 'roster'), at(tag('team'), 'team'))), ['html'], `${tag('')} changed`);
      assert.equal(look(p, at(tag('roster'), 'roster'), at(tag('roster'), 'team')).verdict, 'changed as expected', `${tag('')} kept`);
    }
    // The name of an attribute, and one without a value
    assert.equal(look(p, at('roster disabled', 'roster'), at('roster disabled', 'team')).verdict, 'changed as expected');
  }],
  ['words: every attribute that a visitor can read counts as words, also behind a > in the same tag', () => {
    const p = readPlan({ groups: [{ sizes: ['390x844'], looks: ['team.html'] }], texts: [{ from: 'roster', to: 'team', on: ['team.html'] }] });
    const at = (name, label, words) => side(`<html><body><input ng-if="n > 0" ${name}="My ${label}"><p>A ${words}</p></body></html>`, { text: `A ${words}` });
    for (const name of ['alt', 'title', 'placeholder', 'label', 'value', 'content', 'aria-label', 'aria-description', 'aria-roledescription', 'aria-valuetext', 'data-bs-original-title']) {
      const good = look(p, at(name, 'roster', 'roster'), at(name, 'team', 'team'));
      assert.deepEqual([good.verdict, good.done[0]], ['changed as expected', { html: 2, shown: 1 }], name);
      assert.deepEqual(kinds(look(p, at(name, 'roster', 'roster'), at(name, 'roster', 'team'))), ['still'], name);
    }
  }],
  ['a roster that did not load, an empty page, and an error on both builds are not looked at', () => {
    const p = readPlan({ groups: [{ sizes: ['390x844'], looks: [{ at: 'team.html', shows: 'My Grey Knights' }] }], pictures: [{ from: OLD, to: NEW, on: ['team.html'] }] });
    assert.deepEqual([look(p, A, B).verdict, look(p, A, B).errors.length], ['not looked at', 2]);
    assert.equal(look(plan(), side(A, { text: '' }), side(B, { text: '' })).verdict, 'not looked at');
    const bad = { errors: ['TypeError: x'] };
    assert.equal(look(plan(), side(A, bad), side(B, bad)).verdict, 'not looked at');
    assert.equal(look(plan({ known: ['TypeError: x'] }), side(A, bad), side(B, bad)).verdict, 'changed as expected');
    for (const k of ['errors', 'refused', 'unseen', 'outside']) assert.equal(look(plan(), A, side(B, { [k]: ['new'] })).verdict, 'wrong', k);
  }],
  ['sideways scroll: more than before is unexpected, the same is a note', () => {
    assert.deepEqual(kinds(look(plan(), side(A, { wide: 5 }), side(B, { wide: 9 }))), ['sideways scroll']);
    const r = look(plan(), side(A, { wide: 5 }), side(B, { wide: 5 }));
    assert.deepEqual([r.verdict, r.notes.length], ['changed as expected', 1]);
  }],
  ['a page that lost its end, or got a longer one, is unexpected', () => {
    assert(kinds(look(plan(), A, B.replace('<p>End of the page.</p></body></html>', ''))).includes('html'));
    assert(kinds(look(plan(), A, `${B}<p>More</p>`)).includes('html'));
    assert.deepEqual(walk('', '', [], 'html').differences, []);
    assert.equal(walk('', '<p>x', [], 'html').differences.length, 1);
  }],
  ['a plan that could pass without looking is refused', () => {
    const good = () => ({ groups: [{ sizes: ['390x844'], looks: ['team.html'] }], pictures: [{ from: OLD, to: NEW, on: ['team.html'] }] });
    const but = (act) => { const p = good(); act(p); return p; };
    readPlan(good());
    refused(but((p) => { p.groups = []; }), /groups is an empty list/);
    refused(but((p) => { p.groups[0].looks = []; }), /looks of group 1 is an empty list/);
    refused(but((p) => { p.groups[0].sizes = []; }), /sizes of group 1 is an empty list/);
    refused(but((p) => { delete p.pictures; }), /expects no change at all/);
    refused(but((p) => { p.pictures[0].on = ['no.html']; }), /which is no look of this plan/);
    refused(but((p) => { p.pictures[0].on = []; }), /is an empty list/);
    refused(but((p) => { p.pictures[0].too = 1; }), /does not know/);
    refused(but((p) => { p.pictures[0].from = 'one.jpg'; }), /not a picture's path/);
    refused(but((p) => { p.pictures.push(p.pictures[0]); }), /twice/);
    refused(but((p) => { p.stays = [{ what: OLD, on: ['team.html'] }]; }), /how many times/);
    refused(but((p) => { p.stays = [{ what: OTHER, on: ['team.html'], times: 1 }]; }), /nothing replaces it/);
    refused(but((p) => { p.groups[0].looks.push('no-such-page.html'); }), /names "no-such-page\.html", so it needs "shows"/);
    refused(but((p) => { p.pictures[0].on = 'anywhere'; }), /so it needs "shows"/);
    refused(but((p) => { p.groups[0].fill = { at: 'rosters.html', script: 'f.js' }; }), /needs "shows"/);
  }],
  ['two rosters on one address need two names (the fault of 99b after its merge)', () => {
    const two = (a, b) => ({ groups: [a, b].map((l) => ({ sizes: ['390x844'], fill: { at: 'rosters.html', script: 'f.js' }, looks: [l] })), pictures: [{ from: OLD, to: NEW, on: 'anywhere' }] });
    refused(two({ at: 'dashboard.html', shows: 'A' }, { at: 'dashboard.html', shows: 'B' }), /two looks are called "dashboard\.html"/);
    assert.equal(readPlan(two({ name: 'game A', at: 'dashboard.html', shows: 'A' }, { name: 'game B', at: 'dashboard.html', shows: 'B' })).planned, 2);
  }],
  ['the whole run: 0, 1 or 2, and never 0 for a look that is missing', () => {
    const p = plan();
    const of = (r) => ({ look: 'team.html', size: '390x844', ...r });
    const [good, bad, none] = [look(p, A, B), look(p, A, A), { verdict: 'not looked at', done: [], wrong: [], errors: ['x'], notes: [], places: [] }];
    assert.deepEqual([[of(good)], [of(bad)], [of(none)], [], [of(good), of(good)]].map((l) => changesExit(sum(p, l))), [0, 1, 2, 2, 2]);
    const both = { ...p, planned: 2 };
    assert.deepEqual([[of(bad), of(none)], [of(good), of(none)]].map((l) => changesExit(sum(both, l))), [2, 2]);
    const free = plan({ pictures: [{ from: OLD, to: NEW, on: ['team.html'] }, { from: OTHER, to: NEXT, on: 'anywhere' }] });
    const r = sum(free, [of(look(free, page(card(OLD, 'Leader')), page(card(NEW, 'Leader'))))]);
    assert.deepEqual([changesExit(r), r.wrong], [1, [{ look: 'anywhere', kind: 'missing', from: OTHER, to: NEXT, why: 'no look showed it' }]]);
  }],
  ['a kill team that both builds do not have, or data that both could not load, is not looked at', () => {
    const p = readPlan({ groups: [{ sizes: ['390x844'], looks: ['team.html', { at: 'other.html', shows: 'all' }] }], pictures: [{ from: OLD, to: NEW, on: ['team.html'] }] });
    const none = side('<html><body><p>Kill team not found. <a href="#">Show all factions</a>.</p></body></html>', { where: 'other.html', text: 'Kill team not found. Show all factions.' });
    assert.deepEqual(look(p, none, none, 'other.html').errors.map((e) => /is not there/.test(e)), [true]);
    // Only the newer build lost it: that is a change
    const all = readPlan({ groups: [{ sizes: ['390x844'], looks: ['team.html', { at: 'other.html', shows: 'Show' }] }], pictures: [{ from: OLD, to: NEW, on: ['team.html'] }] });
    assert.equal(look(all, side('<html><body><p>Show Necrons</p></body></html>', { where: 'other.html' }), none, 'other.html').verdict, 'wrong');
  }],
  ['a page from which both builds send the visitor on is not looked at, unless a script went there', () => {
    const at = 'killteam.html?fa=IMP&kt=TYPO';
    const p = (more) => readPlan({ groups: [{ sizes: ['390x844'], looks: ['team.html', { at, shows: 'Team', ...more }] }], pictures: [{ from: OLD, to: NEW, on: ['team.html'] }] });
    const sent = () => side(page('Compendium'), { where: 'compendium.html' });
    assert.match(look(p(), sent(), sent(), at).errors.join(), /^both builds sent the visitor on to compendium\.html/);
    assert.equal(look(p({ then: 'go.js' }), sent(), sent(), at).verdict, 'nothing differs, as expected');
    assert.equal(look(p(), page('Necrons'), page('Necrons'), at).verdict, 'nothing differs, as expected');
    const added = () => side(page('Necrons'), { where: `${at}#top` });
    assert.equal(look(p(), added(), added(), at).verdict, 'nothing differs, as expected');
  }],
  ['the old photograph under the new name is unexpected', () => {
    const [x, y] = [side(A), side(B)];
    y.drawn[0].bytes = x.drawn[0].bytes;
    assert.deepEqual(kinds(look(plan(), x, y)), ['picture with a new name and the old bytes']);
  }],
  ['a new picture file that holds the old photograph of ANOTHER card is unexpected, and the old file is named', () => {
    const [x, y] = [side(A), side(B)];
    y.drawn[0].bytes = x.drawn[1].bytes;
    const r = look(plan(), x, y);
    assert.deepEqual([kinds(r), r.wrong[0].a, r.wrong[0].b], [['picture with a new name and the old bytes'], OTHER, NEW]);
    // Also where the two builds do not show as many pictures
    y.drawn.push({ path: pic('SAME/x'), box: '9x9', bytes: `bytes of ${pic('SAME/x')}` });
    assert(kinds(look(plan(), x, y)).includes('picture with a new name and the old bytes'));
    // A name that the older page had already is no new one
    const twins = [side(A), side(B)];
    for (const v of twins) v.drawn[2].bytes = v.drawn[1].bytes;
    assert.equal(look(plan(), ...twins).verdict, 'changed as expected');
  }],
  ['one photograph under two new names is a note', () => {
    const [x, y] = [side(A), side(page(card(NEW, 'Leader'), card(NEXT, 'Gunner'), card(pic('SAME/x'), 'Medic')))];
    assert.deepEqual(look(plan(TWO), x, y).notes, []);
    y.drawn[1].bytes = y.drawn[0].bytes;
    const r = look(plan(TWO), x, y);
    assert.deepEqual([r.verdict, r.notes], ['changed as expected', [`two new pictures hold the same photograph: ${NEW} and ${NEXT}`]]);
    // Two cards that both get the same file are one new name
    const p = plan({ pictures: [{ from: OLD, to: NEW, on: ['team.html'] }, { from: OTHER, to: NEW, on: ['team.html'] }] });
    assert.deepEqual(look(p, A, page(card(NEW, 'Leader'), card(NEW, 'Gunner'), card(pic('SAME/x'), 'Medic'))).notes, []);
  }],
  ['what a field holds is compared', () => {
    assert.deepEqual(kinds(look(plan(), side(A, { fields: 'My team' }), side(B, { fields: 'My teem' }))), ['what a field holds']);
    assert.equal(look(plan(), side(A, { fields: 'My team' }), side(B, { fields: 'My team' })).verdict, 'changed as expected');
  }],
  ['words that run over a line end in the source are found, also the old ones in a closed box', () => {
    const p = readPlan({ groups: [{ sizes: ['390x844'], looks: ['team.html'] }], texts: [{ from: 'Click a card', to: 'Tap a card', on: ['team.html'] }] });
    const at = (shown, closed) => side(`<html><body><p>${shown}</p><details><p>${closed}</p></details></body></html>`, { text: shown.replace(/\s+/g, ' ') });
    assert.equal(look(p, at('Click a\n\t\tcard', 'x'), at('Tap a card', 'x')).verdict, 'changed as expected');
    assert.deepEqual(kinds(look(p, at('Click a card', 'Click a\n\t\tcard'), at('Tap a card', 'Click a\n\t\tcard'))), ['still']);
  }],
  ['old words in a closed box that a tag or a fixed space breaks: not seen as words, and found once the plan names that wording under "markup"', () => {
    const at = (shown, closed) => side(`<html><body><p>${shown}</p><details><p>${closed}</p></details></body></html>`, { text: shown });
    for (const [from, to] of [['Click a <b>card</b>', 'Tap a <b>card</b>'], ['Click&nbsp;a card', 'Tap&nbsp;a card']]) {
      const p = (more) => readPlan({ groups: [{ sizes: ['390x844'], looks: ['team.html'] }], texts: [{ from: 'Click a card', to: 'Tap a card', on: ['team.html'] }], ...more });
      const markup = [{ from, to, on: ['team.html'] }];
      assert.equal(look(p(), at('Click a card', from), at('Tap a card', from)).verdict, 'changed as expected', 'the limit that the README names');
      assert.deepEqual(kinds(look(p({ markup }), at('Click a card', from), at('Tap a card', from))), ['missing', 'still']);
      assert.equal(look(p({ markup }), at('Click a card', from), at('Tap a card', to)).verdict, 'changed as expected');
    }
  }],
  ['a label that changed beside the planned words is unexpected', () => {
    const p = readPlan({ groups: [{ sizes: ['390x844'], looks: ['team.html'] }], texts: [{ from: 'clicks', to: 'taps', on: ['team.html'] }] });
    assert.deepEqual(kinds(look(p, side('<html><body><p title="One">He clicks</p></body></html>'), side('<html><body><p title="Two">He taps</p></body></html>'))), ['html']);
  }],
  ['what is wrong on a look that does not count is told, and the exit code stays 2', () => {
    const p = plan();
    const bad = { errors: ['TypeError: x'] };
    const r = sum(p, [{ look: 'team.html', size: '390x844', ...look(p, side(A, bad), side(A, bad)) }]);
    assert.deepEqual([changesExit(r), r.wrong.map((w) => w.kind).sort()], [2, ['missing', 'still']]);
  }],
  ['the height of the top bar on one side only is a note and no change; another height is one', () => {
    const p = readPlan({ groups: [{ sizes: ['390x844'], looks: [{ at: 'team.html', shows: 'Team' }, { at: 'other.html', shows: 'Team' }] }], pictures: [{ from: OLD, to: NEW, on: ['other.html'] }] });
    const at = (style) => `<html><body><nav class="top"${style}>Team</nav></body></html>`;
    for (const pair of [['', ' style="--kt-bar: 48px;"'], [' style="--kt-bar: 48px;"', '']]) {
      const r = look(p, ...pair.map(at));
      assert.deepEqual([r.verdict, r.wrong, r.notes.length], ['nothing differs, as expected', [], 1]);
      assert.match(r.notes[0], /--kt-bar/);
    }
    const other = look(p, at(' style="--kt-bar: 44px;"'), at(' style="--kt-bar: 48px;"'));
    assert.deepEqual([other.verdict, kinds(other), other.notes], ['wrong', ['html'], []]);
  }],
  ['pages made by chance, each with its answer written down as it was made', () => {
    // A fixed row of numbers, so that a failure comes again
    let seed = Number(process.env.CHANGES_SEED ?? 20261227);
    const chance = (n) => { seed = (Math.imul(seed, 1103515245) + 12345) & 0x7fffffff; return (seed >>> 8) % n; };
    const files = ['A/a', 'B/b', 'C/c', 'D/d', 'E/e'].map(pic);
    // Two old pictures become the same new one
    const news = { [files[0]]: pic('N/a'), [files[1]]: pic('N/b'), [files[2]]: pic('N/b') };
    const told = { good: 0, left: 0, odd: 0 };
    for (let n = 0; n < Number(process.env.CHANGES_PAGES ?? 1500); n++) {
      const truth = { changed: 0, still: 0, odd: 0 };
      const [x, y] = [[], []];
      for (let i = 0, many = 2 + chance(9); i < many; i++) {
        const [file, name] = [files[chance(5)], `Card ${i} ${chance(3)}`];
        x.push(card(file, name));
        const fate = chance(14);
        if (fate === 0) { truth.odd++; y.push(card(files[3 + chance(2)] === file ? pic('X/x') : pic('X/y'), name)); } else if (fate === 1) { truth.odd++; y.push(card(news[file] ?? file, `${name} more`)); if (news[file]) truth.changed++; } else if (fate === 2 && news[file]) { truth.still++; y.push(card(file, name)); } else { if (news[file]) truth.changed++; y.push(card(news[file] ?? file, name)); }
      }
      const p = readPlan({ groups: [{ sizes: ['390x844'], looks: [{ at: 'team.html', shows: 'Team' }] }], pictures: Object.entries(news).map(([from, to]) => ({ from, to, on: 'anywhere' })) });
      const r = look(p, page(...x), page(...y));
      const [still, odd] = [r.wrong.filter((v) => v.kind === 'still').reduce((m, v) => m + v.times, 0), r.wrong.filter((v) => v.what === 'html').length];
      const say2 = `page ${n}: ${JSON.stringify(truth)} against ${JSON.stringify([r.done, still, odd])}`;
      assert.equal(still, truth.still, say2);
      assert.equal(odd > 0, truth.odd > 0, say2);
      if (!truth.odd) assert.equal(r.done.reduce((m, d) => m + d.html, 0), truth.changed, say2);
      assert.equal(r.verdict, truth.odd || truth.still ? 'wrong' : truth.changed ? 'changed as expected' : 'nothing differs, as expected', say2);
      told[truth.odd ? 'odd' : truth.still ? 'left' : 'good']++;
    }
    assert(Object.values(told).every((v) => v > 50), `too few of a kind: ${JSON.stringify(told)}`);
  }],
];

await cli(import.meta, () => {
  const failed = [];
  for (const [name, act] of CASES) try { act(); say(`ok    ${name}`); } catch (e) { failed.push(name); say(`FAIL  ${name}\n      ${e.message.split('\n').slice(0, 14).join('\n      ')}`); }
  return { tool: 'changes-cases', cases: CASES.length, failed, code: failed.length ? 1 : 0 };
});
