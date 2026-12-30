// KTDash's Rules page with each edition's own rules (src/rulesets/<edition>/rules), and the dice calculator.
import { useCallback, useEffect, useLayoutEffect, useMemo, useState } from 'react';
import type { Edition } from '../../core/types.ts';
import { addOnOf, findRule, foundIn, hiddenMatches, type HiddenMatch } from '../../rulesets/book.ts';
import { ruleset } from '../../rulesets/index.ts';
import type { RuleSection } from '../../rulesets/types.ts';
import { HOSTED } from '../../site.ts';
import { go, useApp } from '../../store/appStore.ts';
import { pageHref } from '../../store/links.ts';
import { routeHref } from '../../store/route.ts';
import { addOnShown, showAddOn } from '../../store/settings.ts';
import { Calculator } from '../components/Calculator.tsx';
import { OldPageLink } from '../components/OldPageLink.tsx';
import { BookContext, Explanation, Marked, Section, newTab, spotId, type Explained } from '../components/RuleBook.tsx';
import { Button, Checkbox, Icon, TitleBar } from '../components/ui.tsx';
import { still } from '../fade.ts';
import { choice } from '../steady.ts';
import { useTitle } from '../hooks.ts';

/** On a phone only the guide starts open: the closed sections are the list of contents. */
const startsClosed = (s: RuleSection) => !!s.folded || (s.id !== 'first-game' && matchMedia('(max-width: 767.98px)').matches);
const without = (set: ReadonlySet<string>, id: string): ReadonlySet<string> => new Set([...set].filter((x) => x !== id));

/** What was searched for, closed and shown at each step of the browser's history, to find it that way when going Back to it. */
const left = new Map<string, { q: string; closed: ReadonlySet<string>; folded: ReadonlySet<string>; addOns: ReadonlySet<string> }>();
const entry = () => (history.state as { entry?: string } | null)?.entry ?? '';

/** The expansions whose rules are shown: all, until some are switched off, but for those that start off. */
function useAddOns(edition: Edition, before?: ReadonlySet<string>) {
  const { addOns } = ruleset(edition).rules;
  const [on, setOn] = useState<ReadonlySet<string>>(() => {
    if (before) return before;
    return new Set(addOns.map((a) => a.id).filter((id) => addOnShown(edition, id)));
  });
  /** A link to a rule of an expansion shows it for now; only the user's own choice is kept. */
  const set = (id: string, show: boolean, keep = true) => {
    setOn((x) => (show ? new Set([...x, id]) : without(x, id)));
    if (keep) showAddOn(edition, id, show);
  };
  return [on, set, setOn] as const;
}

export function RulesScreen({ edition, id }: { edition: Edition; id?: string }) {
  const book = ruleset(edition).rules;
  const route = useApp((s) => s.route); // a new one each time, also when the same address is gone to again
  const [before] = useState(() => (useApp.getState().returning ? left.get(entry()) : undefined));
  const [q, setQ] = useState(before?.q ?? '');
  const [addOns, setAddOn, setAddOns] = useAddOns(edition, before?.addOns);
  const [closed, setClosed] = useState<ReadonlySet<string>>(() => before?.closed ?? new Set(book.sections.filter(startsClosed).map((s) => s.id)));
  const [folded, setFolded] = useState<ReadonlySet<string>>(before?.folded ?? new Set()); // closed in the search results
  const [explained, setExplained] = useState<Explained | null>(null);
  const [spot, setSpot] = useState<{ key: string } | null>(null);
  const [opened] = useState(() => performance.now());
  useTitle('Rules');

  const words = useMemo(() => q.toLowerCase().split(/\s+/).filter(Boolean), [q]);
  const searching = words.length > 0;
  // Sections without a match stay in the page, hidden: they keep the card drawn and the answers of their check
  const sections = useMemo(() => book.sections.map((section) => ({ section, items: foundIn(section, words, addOns) })), [book, addOns, words]);
  const found = sections.reduce((n, s) => n + s.items.length, 0);
  // Beside the search, or folded under "Extra rules"
  const boxes = book.addOns.filter((a) => !a.underExtras);
  const extras = book.addOns.filter((a) => a.underExtras);
  const badged = book.addOns.filter((a) => a.badge);
  const hidden = useMemo(() => hiddenMatches(book, words, addOns), [book, words, addOns]);

  /** Shows what the search found of an add-on that is off, for this visit, and goes to the first of it. */
  const showHidden = ({ addOn, first }: HiddenMatch) => {
    const hit = findRule(book, first);
    setAddOn(addOn.id, true, false);
    if (hit) setFolded((c) => without(c, hit.section.id));
    setSpot({ key: first });
  };
  /** Goes to a rule or section, whatever hides it. */
  const reveal = (key: string) => {
    const hit = findRule(book, key);
    if (!hit) return;
    for (const a of [hit.section.addOn, addOnOf(hit)]) if (a && !addOns.has(a)) setAddOn(a, true, false);
    if (searching && !sections.some((s) => s.section === hit.section && (hit.item ? s.items.includes(hit.item) : s.items.length))) search('');
    setClosed((c) => without(c, hit.section.id));
    setFolded((c) => without(c, hit.section.id));
    setSpot({ key });
  };
  useLayoutEffect(() => {
    setExplained(null);
    const { returning } = useApp.getState();
    const was = returning ? left.get(entry()) : undefined;
    if (was) {
      setQ(was.q);
      setClosed(was.closed);
      setFolded(was.folded);
      setAddOns(was.addOns);
    } else if (id && !returning) reveal(id);
    // only when an address is gone to
  }, [route]);
  useEffect(() => { left.set(entry(), { q, closed, folded, addOns }); }, [route, q, closed, folded, addOns]);
  useEffect(() => {
    const el = spot && document.getElementById(spotId(spot.key));
    if (!el) return;
    // A section, or anything taller than half the window, starts at its top (below the nav)
    const tall = el.tagName === 'DETAILS' || el.offsetHeight > innerHeight / 2;
    const show = (behavior: ScrollBehavior) => el.scrollIntoView({ behavior, block: tall ? 'start' : 'center' });
    const far = Math.abs(el.getBoundingClientRect().top) > 3 * innerHeight; // browsers give up on smooth scrolling over a long way
    const arriving = performance.now() - opened < 1000; // from another page
    show(far || arriving || still() ? 'instant' : 'smooth');
    const focus = el.querySelector<HTMLElement>(':scope > summary') ?? el; // the Tab key goes on from here
    if (focus === el) el.tabIndex = -1;
    focus.focus({ preventScroll: true });
    let here = true;
    if (document.fonts.status === 'loading') void document.fonts.ready.then(() => here && show('instant')); // the text above changes height
    const t = setTimeout(() => setSpot(null), 1800); // as long as .rflash takes
    return () => { here = false; clearTimeout(t); };
  }, [spot]);

  const search = (text: string) => {
    setQ(text);
    setFolded(new Set());
  };
  const goTo = (key: string) => {
    choice.chosen(); // The page moves under the finger: a trembling second tap opens nothing there
    setExplained(null);
    if (key === id) reveal(key);
    else go({ edition, page: 'rules', id: key }, true);
  };
  const toggleAddOn = (a: string, on: boolean) => {
    setAddOn(a, on);
    const hit = !on && id ? findRule(book, id) : undefined;
    if (hit && addOnOf(hit) === a) go({ edition, page: 'rules' }, true); // else the address would switch it on again
  };
  const explain = useCallback((key: string, el: HTMLElement) => {
    const { left, top, bottom } = el.getBoundingClientRect();
    choice.chosen(); // At a word of the page and of the box alike: a trembling second tap, on the word or beside it, does nothing more
    // A term in the explanation takes its place
    setExplained((x) => (x && el.closest('.rpop') ? { ...x, key } : { key, words: el, at: { left: left + scrollX, top: top + scrollY, bottom: bottom + scrollY } }));
  }, []);
  const close = useCallback(() => setExplained(null), []);
  const [shut, setShut] = searching ? [folded, setFolded] : [closed, setClosed];
  const all = new Set(book.sections.map((s) => s.id));

  return (
    <BookContext value={{ edition, book, addOns, explain }}>
      <TitleBar icon="book">Rules</TitleBar>
      <OldPageLink />
      <div className="container rules-page">
        <div className="rules-toolbar noprint">
          <input id="rulesSearch" className="form-control form-control-sm" type="search" placeholder="Search the rules (e.g. cover, charge)" aria-label="Search the rules" value={q} onChange={(e) => search(e.target.value)} />
          {boxes.map((a) => (
            <span key={a.id} className="rules-itd-toggle" title={a.hint}><Checkbox checked={addOns.has(a.id)} onChange={(on) => toggleAddOn(a.id, on)}>{a.label}</Checkbox></span>
          ))}
          <span className="rules-buttons">
            <Button small onClick={() => setShut(new Set())}><Icon name="expand-alt" /> Expand All</Button>
            <Button small onClick={() => setShut(all)}><Icon name="compress-alt" /> Collapse All</Button>
          </span>
          <span className="greytext small" role="status">{searching && (found ? `${found} rule${found === 1 ? '' : 's'} found` : hidden.length ? 'Nothing found in the rules shown' : 'Nothing found')}</span>
        </div>
        {hidden.length > 0 && (
          <div className="rules-hidden small noprint">
            <span role="status">Found in extra rules that are switched off. Show:</span>{' '}
            {hidden.map((h) => <Button key={h.addOn.id} small onClick={() => showHidden(h)}>{h.addOn.label} ({h.found})</Button>)}
          </div>
        )}
        <nav className="rules-toc noprint" aria-label="Sections">
          {sections.filter((s) => s.items.length).map(({ section: s }) => (
            <a key={s.id} className="rtoc-link" title={s.hint} href={routeHref({ edition, page: 'rules', id: s.id })} onClick={(e) => { if (newTab(e)) return; e.preventDefault(); goTo(s.id); }}>
              <Icon name={s.icon} /> {s.title}
            </a>
          ))}
          <a className="rtoc-link rtoc-page" href={routeHref({ edition, page: 'dice' })}><Icon name="dice-d6" /> Dice Calculator</a>
        </nav>
        {extras.length > 0 && (
          <details className="rules-extras noprint">
            <summary>Extra rules <span className="greytext">({extras.filter((a) => addOns.has(a.id)).length} of {extras.length} shown)</span></summary>
            <p className="small greytext m-0">Not needed for a first game. Tick one to add it to this page, untick it to take it off. {book.extrasNote && `${book.extrasNote} `}What a link or a search opens is here for this visit only.</p>
            <ul>
              {extras.map((a) => ({ a, section: book.sections.find((s) => s.addOn === a.id)?.id })).map(({ a, section }) => (
                <li key={a.id}>
                  <Checkbox checked={addOns.has(a.id)} onChange={(on) => toggleAddOn(a.id, on)}>{a.label}</Checkbox>{' '}
                  <span className="small greytext">{a.hint}</span>{' '}
                  {section && addOns.has(a.id) && <a href={routeHref({ edition, page: 'rules', id: section })} onClick={(e) => { if (newTab(e)) return; e.preventDefault(); goTo(section); }}>Go to it</a>}
                </li>
              ))}
            </ul>
          </details>
        )}
        <p className="small greytext rules-help noprint">
          Tap an underlined term to see the rule it refers to without leaving your place.
          {badged.length > 0 && (
            <> The parts marked {badged.map((a, i) => <span key={a.id}>{i > 0 && (i === badged.length - 1 ? ' or ' : ', ')}<span className="rbadge-itd">{a.badge}</span></span>)} can be switched off {boxes.length ? 'above' : 'under "Extra rules"'}.</>
          )}
        </p>
        {sections.map(({ section: s, items }) => (
          <Section
            key={s.id} section={s} items={items} searching={searching} spot={spot}
            open={!shut.has(s.id)} onToggle={(open) => { if (open === shut.has(s.id)) setShut(open ? without(shut, s.id) : new Set([...shut, s.id])); }}
          />
        ))}
        <p className="small greytext rules-source"><Marked text={book.source} /></p>
      </div>
      {explained && <Explanation shown={explained} onClose={close} onGo={goTo} />}
    </BookContext>
  );
}

export function DiceScreen({ edition }: { edition: Edition }) {
  useTitle('Dice Calculator');
  return (
    <>
      <TitleBar icon="dice-d6">Dice Calculator</TitleBar>
      <div className="container">
        {HOSTED && edition === 'kt21' && (
          <p className="pt-2 m-0 mx-auto" style={{ maxWidth: 720 }}>
            Shooting and fighting odds with the KT21 weapon rules. Everything else for Kill Team 2021:{' '}
            <a href={pageHref({ edition, page: 'factions' })}>Factions</a>, <a href={pageHref({ edition, page: 'rosters' })}>My Rosters</a>,{' '}
            <a href={pageHref({ edition, page: 'dashboard' })}>Play</a> and <a href={pageHref({ edition, page: 'rules' })}>Rules</a>.
          </p>
        )}
        <div className="pt-2 mx-auto" style={{ maxWidth: 720 }}>
          <p className="p-1 m-0">Pick who shoots and who is shot at, and see how it is likely to go.</p>
          <Calculator edition={edition} />
        </div>
      </div>
    </>
  );
}
