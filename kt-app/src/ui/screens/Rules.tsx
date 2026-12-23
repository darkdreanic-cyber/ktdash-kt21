// KTDash's Rules page with each edition's own rules (src/rulesets/<edition>/rules), and the dice calculator.
import { useCallback, useEffect, useLayoutEffect, useMemo, useState } from 'react';
import type { Edition } from '../../core/types.ts';
import { addOnOf, findRule, matches, titled } from '../../rulesets/book.ts';
import { ruleset } from '../../rulesets/index.ts';
import type { RuleSection } from '../../rulesets/types.ts';
import { HOSTED, KTDASH } from '../../site.ts';
import { go, useApp } from '../../store/appStore.ts';
import { routeHref } from '../../store/route.ts';
import { Calculator } from '../components/Calculator.tsx';
import { BookContext, Explanation, Marked, Section, newTab, spotId, type Explained } from '../components/RuleBook.tsx';
import { Button, Checkbox, Icon, TitleBar } from '../components/ui.tsx';
import { useTitle } from '../hooks.ts';

/** On a phone only the guide starts open: the closed sections are the list of contents. */
const startsClosed = (s: RuleSection) => !!s.folded || (s.id !== 'first-game' && matchMedia('(max-width: 767.98px)').matches);
const without = (set: ReadonlySet<string>, id: string): ReadonlySet<string> => new Set([...set].filter((x) => x !== id));

/** What was searched for, closed and shown at each step of the browser's history, to find it that way when going Back to it. */
const left = new Map<string, { q: string; closed: ReadonlySet<string>; folded: ReadonlySet<string>; addOns: ReadonlySet<string> }>();
const entry = () => (history.state as { entry?: string } | null)?.entry ?? '';

/** The expansions whose rules are shown: all, until some are switched off. */
function useAddOns(edition: Edition, before?: ReadonlySet<string>) {
  const { addOns } = ruleset(edition).rules;
  const storageKey = (id: string) => `kt-app.rules.${edition}.${id}`;
  const [on, setOn] = useState<ReadonlySet<string>>(() => {
    if (before) return before;
    const off = (id: string) => {
      try {
        return localStorage.getItem(storageKey(id)) === '0';
      } catch {
        return false; // storage unavailable
      }
    };
    return new Set(addOns.map((a) => a.id).filter((id) => !off(id)));
  });
  /** A link to a rule of an expansion shows it for now; only the user's own choice is kept. */
  const set = (id: string, show: boolean, keep = true) => {
    setOn((x) => (show ? new Set([...x, id]) : without(x, id)));
    if (!keep) return;
    try {
      localStorage.setItem(storageKey(id), show ? '1' : '0');
    } catch {
      /* storage unavailable: until the page is left */
    }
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
  const sections = useMemo(() => {
    const on = (a?: string) => !a || addOns.has(a);
    return book.sections.map((section) => {
      const whole = titled(section, words);
      return { section, items: on(section.addOn) ? section.items.filter((i) => on(i.addOn) && (whole || matches(i, words, addOns))) : [] };
    });
  }, [book, addOns, words]);
  const found = sections.reduce((n, s) => n + s.items.length, 0);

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
    show(far || arriving ? 'instant' : 'smooth');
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
    // A term in the explanation takes its place
    setExplained((x) => (x && el.closest('.rpop') ? { ...x, key } : { key, words: el, at: { left: left + scrollX, top: top + scrollY, bottom: bottom + scrollY } }));
  }, []);
  const close = useCallback(() => setExplained(null), []);
  const [shut, setShut] = searching ? [folded, setFolded] : [closed, setClosed];
  const all = new Set(book.sections.map((s) => s.id));

  return (
    <BookContext value={{ edition, book, addOns, explain }}>
      <TitleBar icon="book">Rules</TitleBar>
      <div className="container rules-page">
        <div className="rules-toolbar noprint">
          <input id="rulesSearch" className="form-control form-control-sm" type="search" placeholder="Search the rules (e.g. cover, charge)" aria-label="Search the rules" value={q} onChange={(e) => search(e.target.value)} />
          {book.addOns.map((a) => (
            <span key={a.id} className="rules-itd-toggle" title={a.hint}><Checkbox checked={addOns.has(a.id)} onChange={(on) => toggleAddOn(a.id, on)}>{a.label}</Checkbox></span>
          ))}
          <span className="rules-buttons">
            <Button small onClick={() => setShut(new Set())}><Icon name="expand-alt" /> Expand All</Button>
            <Button small onClick={() => setShut(all)}><Icon name="compress-alt" /> Collapse All</Button>
          </span>
          <span className="greytext small" role="status">{searching && (found ? `${found} rule${found === 1 ? '' : 's'} found` : 'Nothing found')}</span>
        </div>
        <nav className="rules-toc noprint" aria-label="Sections">
          {sections.filter((s) => s.items.length).map(({ section: s }) => (
            <a key={s.id} className="rtoc-link" title={s.hint} href={routeHref({ edition, page: 'rules', id: s.id })} onClick={(e) => { if (newTab(e)) return; e.preventDefault(); goTo(s.id); }}>
              <Icon name={s.icon} /> {s.title}
            </a>
          ))}
          <a className="rtoc-link rtoc-page" href={routeHref({ edition, page: 'dice' })}><Icon name="dice-d6" /> Dice Calculator</a>
        </nav>
        <p className="small greytext rules-help noprint">
          Click an underlined term to see the rule it refers to without leaving your place.
          {book.addOns.length > 0 && (
            <> The parts marked {book.addOns.map((a, i) => <span key={a.id}>{i > 0 && (i === book.addOns.length - 1 ? ' or ' : ', ')}<span className="rbadge-itd">{a.badge}</span></span>)} can be switched off above.</>
          )}
        </p>
        {sections.map(({ section: s, items }) => (
          <Section
            key={s.id} section={s} items={items} searching={searching} flash={spot?.key}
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
            Shooting and fighting odds with the KT21 weapon rules. Everything else for Kill Team 2021 is on the KTDash pages:{' '}
            <a href={KTDASH.factions}>Factions</a>, <a href={KTDASH.rosters}>My Rosters</a>, <a href={KTDASH.dashboard}>Dashboard</a> and <a href={KTDASH.rules}>Rules</a>.
          </p>
        )}
        <div className="pt-2 mx-auto" style={{ maxWidth: 720 }}><Calculator edition={edition} /></div>
      </div>
    </>
  );
}
