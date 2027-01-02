// KTDash's operative card for every edition: portrait, stats, weapons, then rules by name that open in a popup.
import { useState, type ReactElement, type ReactNode } from 'react';
import type {
  AnyKillTeam, AnyOperative, DataPack, Edition, Kt18Operative, Kt18WeaponProfile, Kt21WeaponProfile, Kt24WeaponProfile, RuleText, Weapon,
} from '../../core/types.ts';
import { optionTaken } from '../../core/options.ts';
import type { Settings } from '../../core/settings.ts';
import { ruleset } from '../../rulesets/index.ts';
import { kt18Listed } from '../../rulesets/kt18/index.ts';
import { asPrinted } from '../../rulesets/kt18/shown.ts';
import { drawingUnder } from '../../rulesets/kt21/drawings.ts';
import { glyphify, moveInches } from '../../rulesets/kt21/gauges.ts';
import { printedCells } from '../../rulesets/kt21/shown.ts';
import { printedDamage } from '../../rulesets/kt24/shown.ts';
import { ROOT } from '../../site.ts';
import { useApp } from '../../store/appStore.ts';
import { pageHref } from '../../store/links.ts';
import { useSettings } from '../../store/settings.ts';
import { equipmentFor } from '../hooks.ts';
import { useUnfold } from '../slide.ts';
import { Icon, MenuButton, OpPortrait, PopupButton, RulesText, cx, drawn, portraitUrl, richText, type MenuItem } from './ui.tsx';

/** Headings as KTDash shortens them, so they fit next to the portrait. */
const SHORT: Record<string, string> = { move: 'MOV', save: 'SAV', wounds: 'WND' };

/** A stat of a Kill Team 2021 card: its range shapes drawn as on the Rules page, and under a Move the inches it stands for. */
function Kt21Stat({ printed }: { printed: string }) {
  const inches = moveInches(printed);
  return <>{drawn(printed, true)}{inches !== undefined && <> <small className="kt-inches">= {inches}"</small></>}</>;
}

/**
 * An operative's name, in every place that heads a card with it. On the screen it takes the largest of three sizes that keeps it to two lines
 * on a phone (three names of the packs need a third), and no word breaks, not at its hyphen either. Only a word longer than any we publish
 * (18 letters) may: a player typed it. Each word is a box of its own, so that the dark behind it is no wider than its letters.
 */
export function OpName({ name }: { name: string }) {
  const parts = name.split(/(\s+)/);
  const longest = Math.max(...parts.map((p) => p.length));
  const size = name.length <= 21 && longest <= 12 ? undefined : name.length <= 23 && longest <= 14 ? 'kt-name-28' : 'kt-name-24';
  return (
    <span className={cx('kt-name', size)}>
      {parts.map((p, i) => (p.trim() ? <span key={i} className={p.length > 20 ? 'kt-breaks' : 'kt-unbroken'}>{p}</span> : p))}
    </span>
  );
}

export interface CardHeadProps {
  name: string;
  /** Out of action, or still to act in a game: the colour of the name. */
  tone?: 'down' | 'ready';
  /** In a game: arrow and name fold the card. */
  fold?: { folded: boolean; onFold: () => void };
  /** The pencil: what it says and does. */
  edit?: { label: string; title: string; onEdit: () => void };
  menu?: { label: string; items: MenuItem[] };
  /** In a game, so with `fold`: the heart or the skull. */
  mark?: { icon: string; title?: string };
  /** What the small line under the name on a kill team page holds. */
  note?: ReactNode;
  /** What the row of a game holds: the tick and the orders. */
  orders?: ReactNode;
}

function HeadMenu({ label, items, align }: { label: string; items: MenuItem[]; align?: 'start' }) {
  const accent = useApp((s) => s.accent);
  return <div className="btn-group kt-ch-menu"><MenuButton items={items} label={label} icon="ellipsis-h" className="kt-plain kt-tap kt-icon" accent={accent} align={align} /></div>;
}

/**
 * The head of an operative's card. Each part has a class of its own, `kt-ch-...`, which the style sheet goes by; `kt-ch-row` is the first row,
 * whatever it is drawn as, and `kt-ch-with-...` on the head says that a part is there which moves another one.
 * `pictured`: the dots stand at the left of the card then, so their menu opens to the right, over this card and not over the one beside it.
 */
export function CardHead({ name, tone, fold, edit, menu, mark, note, orders, pictured }: CardHeadProps & { pictured?: boolean }) {
  // Beside a menu or a mark the name stands in a row with them
  const inRow = !!menu || !!fold;
  const title = (
    <h2 className={cx('m-0 kt-ch-name', inRow ? 'flex-grow-1' : 'kt-ch-row', tone === 'down' ? 'greytext' : tone === 'ready' && 'orangetext')}>
      {fold
        ? <button type="button" className="kt-plain kt-ch-fold" aria-expanded={!fold.folded} onClick={fold.onFold}><span className="h6 m-0"><Icon name={fold.folded ? 'chevron-right' : 'chevron-down'} /></span> <OpName name={name} /></button>
        : <OpName name={name} />}
      {edit && <>{' '}<button type="button" className="kt-plain kt-tap kt-icon kt-ch-edit" aria-label={edit.label} title={edit.title} onClick={edit.onEdit}><span className="h6 m-0"><Icon name="edit" /></span></button></>}
    </h2>
  );
  return (
    <div className={cx('card-title m-0 kt-ch', edit && 'kt-ch-with-edit', menu && 'kt-ch-with-menu', !!note && 'kt-ch-with-note', !!orders && 'kt-ch-with-orders')}>
      {inRow ? (
        <div className={cx('d-flex kt-ch-row', fold && 'align-items-start gap-2')}>
          {title}
          {mark && <span className={cx('kt-ch-mark', tone === 'down' && 'greytext')} title={mark.title}><Icon name={mark.icon} /></span>}
          {menu && <HeadMenu {...menu} align={pictured ? 'start' : undefined} />}
        </div>
      ) : title}
      {note && <div className="kt-ch-note">{note}</div>}
      {orders && <div className="d-flex justify-content-between align-items-center gap-2 kt-ch-orders">{orders}</div>}
    </div>
  );
}

/**
 * Stats, two per row for KT24, three for KT18 and KT21: so on paper. On the screen the style sheet makes one orange band of them (`.kt-band`), and
 * KT18's last four stand in a second line. A table drawn as a grid can lose its meaning for a screen reader: hence the roles by hand.
 * `wounds` replaces the wounds cell, which is then the widest.
 */
function StatTable({ edition, op, wounds }: { edition: Edition; op: AnyOperative; wounds?: ReactNode }) {
  const rs = ruleset(edition);
  const perRow = edition === 'kt24' ? 2 : 3;
  const rows = Array.from({ length: Math.ceil(rs.statColumns.length / perRow) }, (_, i) => rs.statColumns.slice(i * perRow, (i + 1) * perRow));
  const stat = (key: string) => {
    const printed = rs.formatStat(op as never, key);
    return edition === 'kt21' ? <Kt21Stat printed={printed} /> : glyphify(printed);
  };
  const isWounds = (key: string) => key === 'W' || key === 'wounds';
  const place = (key: string) => {
    const n = rs.statColumns.findIndex((c) => c.key === key);
    const low = edition === 'kt18' && n >= 5;
    return cx(low && 'kt-low', (n === 0 || (low && n === 5)) && 'kt-first', !!wounds && isWounds(key) && 'kt-wounds');
  };
  return (
    <table role="table" className={cx('text-center w-100 h3 cinzel mb-0 kt-band', `kt-band-${edition}`, !!wounds && 'kt-counts', edition === 'kt18' && 'kt-stats9')} style={{ tableLayout: 'fixed' }}>
      {rows.map((cols) => (
        <tbody key={cols[0].key} role="rowgroup">
          <tr role="row" className="orange">{cols.map((c) => <th key={c.key} role="columnheader" scope="col" className={cx('text-center', place(c.key))}>{SHORT[c.key] ?? c.label}</th>)}</tr>
          <tr role="row">
            {cols.map((c) => (
              <td key={c.key} role="cell" className={place(c.key) || undefined}>{wounds && isWounds(c.key) ? wounds : stat(c.key)}</td>
            ))}
          </tr>
        </tbody>
      ))}
    </table>
  );
}

const noStar = (name: string) => name.replace(/^\*|\*$/g, '');

/** What a weapon rule means: a rule of the same name on the datacard, else the edition's own text, else the pack's list of rules. */
export function explain(edition: Edition, rule: string, op?: AnyOperative, pack?: DataPack): { text: string; key?: string } | undefined {
  const bare = noStar(rule.replace(/^!/, ''));
  const own = op?.abilities.find((a) => noStar(a.name).toLowerCase() === bare.toLowerCase())?.text;
  if (own) return { text: own };
  const known = ruleset(edition).explainWeaponRule?.(bare);
  if (known) return known;
  for (const r of pack?.weaponRules ?? []) {
    const [before, after] = r.name.split('_');
    const re = new RegExp(`^${before.replace(/[()*+?.]/g, '\\$&')}${after === undefined ? '' : `(\\S+)${after}`}$`, 'i');
    const m = bare.match(re);
    if (m) return { text: r.text.replaceAll('_', m[1] ?? '_') };
  }
  return undefined;
}

/** The way to a rule on the Rules page. A component of its own, so that the address is worked out when the box opens and not with the card. */
function RuleLink({ edition, id }: { edition: Edition; id: string }) {
  return <div className="pb-2"><a className="rpop-goto d-inline-block py-1" href={pageHref({ edition, page: 'rules', id })}><Icon name="arrow-right" /> Show in the rules</a></div>;
}

export function WeaponRules({ edition, title, rules, op, pack }: { edition: Edition; title: string; rules: string[]; op?: AnyOperative; pack?: DataPack }) {
  if (!rules.length) return null;
  const body = rules.map((rule) => ({ rule, ...explain(edition, rule, op, pack) }));
  return (
    <em>
      {' ('}
      <PopupButton
        title={title} inline className="kt-opens"
        body={body.map(({ rule, text, key }) => (
          <div key={rule} className="p-1">
            <h6 className="m-0">{drawn(rule)}</h6>
            <div className="kt-rules">{text ? richText(text) : <span className="small greytext">See your rulebook.</span>}</div>
            {key && <RuleLink edition={edition} id={key} />}
          </div>
        ))}
      >
        {drawn(rules.join(', '))}
      </PopupButton>
      )
    </em>
  );
}

interface Line {
  name: string;
  extra?: ReactNode;
  below?: ReactNode;
  cells: string[];
}

const HEADINGS: Record<Edition, string[]> = { kt18: ['Rng', 'S', 'AP', 'D'], kt21: ['A', 'BS/WS', 'D'], kt24: ['ATK', 'HIT', 'DMG'] };

function line(edition: Edition, profile: unknown, title: string, op?: AnyOperative, pack?: DataPack): Omit<Line, 'name'> {
  if (edition === 'kt18') {
    const p = profile as Kt18WeaponProfile;
    return {
      cells: [p.range === null ? '-' : `${p.range}"`, p.S, asPrinted(p.AP, p.APText), p.D],
      extra: <em> ({p.type})</em>,
      below: p.abilities && <PopupButton title={title} body={p.abilities} className="kt-oneline kt-opens">{p.abilities}</PopupButton>,
    };
  }
  if (edition === 'kt21') {
    const p = profile as Kt21WeaponProfile;
    return { cells: printedCells(p), extra: <WeaponRules edition={edition} title={title} rules={[...p.SR, ...(p.crit ?? []).map((c) => `!${c}`)]} op={op} pack={pack} /> };
  }
  const p = profile as Kt24WeaponProfile;
  return {
    cells: [p.atk ? String(p.atk) : '-', p.hit ? `${p.hit}+` : '-', printedDamage(p)],
    extra: <WeaponRules edition={edition} title={title} rules={p.wr} op={op} pack={pack} />,
  };
}

/**
 * `onToggle` puts a checkbox before every weapon, as in KTDash's operative editor. With `folds`, only the weapons taken show
 * until "Show all" is pressed.
 */
export function WeaponTable(props: {
  edition: Edition; weapons: Weapon<unknown>[]; op?: AnyOperative; pack?: DataPack; selected?: string[]; onToggle?: (id: string) => void; folds?: boolean;
}) {
  const { edition, op, pack } = props;
  const [all, setAll] = useState(false);
  const taken = (w: Weapon<unknown>) => !props.selected || props.selected.includes(w.id);
  const folds = props.folds && !props.weapons.every(taken);
  const open = !props.folds || all;
  const shown = open && (props.folds || props.onToggle) ? props.weapons : props.weapons.filter(taken);
  const choose = open ? props.onToggle : undefined;
  if (!props.weapons.length || (!shown.length && !folds)) return null;
  // Black and grey by turns, through all the weapons: the name of one with several settings is a line too
  let lines = 0;
  const shade = () => (lines++ % 2 ? 'kt-light' : 'kt-dark');
  const heads = HEADINGS[edition];
  // KTDash's four pictures. Only Kill Team 2021 has weapons of a kind of their own
  const icon = (w: Weapon<unknown>) => (w.kind === 'equipment' ? ['E', 'Equipment'] : w.kind === 'psychic' ? ['P', 'Psychic'] : w.type === 'melee' ? ['M', 'Melee'] : ['R', 'Ranged']);
  const label = (w: Weapon<unknown>) => (
    <>
      <img src={`${ROOT}img/icons/weptype${icon(w)[0]}.png`} width="13" height="13" alt={icon(w)[1]} /> {w.name}
      {!!w.cost && ` (${w.cost} pts)`}
    </>
  );
  const first = (w: Weapon<unknown>) => (choose ? (
    <label className="pointer"><input type="checkbox" checked={props.selected?.includes(w.id)} onChange={() => choose(w.id)} /> {label(w)}</label>
  ) : label(w));
  const named = cx('kt-arm-name', choose && 'kt-arm-tick');
  const cells = (l: Omit<Line, 'name'>) => l.cells.map((c, i) => <td key={i} className="text-center text-nowrap kt-arm-figure">{c}</td>);
  return (
    <table className={cx('line-top-light w-100 kt-weapons', choose && 'kt-ticked')}>
      <thead>
        <tr>
          <th scope="col" className="kt-arm-name">
            <h6>
              Weapons
              {(folds || all) && (
                <button type="button" className="kt-plain kt-tap ms-2 text-decoration-underline" aria-expanded={all} onClick={() => setAll(!all)}>{all ? 'Show chosen' : 'Show all'}</button>
              )}
            </h6>
          </th>
          {/* Kill Team 2021: "BS/WS" is wide, so no space at the sides of its headings, or the weapon names would lose it */}
          {heads.map((h) => <th key={h} scope="col" className="text-center" style={{ width: edition === 'kt18' ? '11%' : '14%', ...(edition === 'kt21' && { paddingLeft: 0, paddingRight: 0 }) }}><h6>{h}</h6></th>)}
        </tr>
      </thead>
      {shown.map((w) => (
        <tbody key={w.id} className={open && props.folds && !taken(w) ? 'kt-nottaken' : undefined}>
          {w.profiles.length === 1 ? (() => {
            const l = line(edition, w.profiles[0], w.name, op, pack);
            return <tr className={shade()}><td className={named} style={{ maxWidth: 0 }}>{first(w)}{l.extra}{l.below}</td>{cells(l)}</tr>;
          })() : (
            <>
              <tr className={shade()}><td className={named} colSpan={heads.length + 1}>{first(w)}</td></tr>
              {w.profiles.map((profile, i) => {
                const name = (profile as { name?: string }).name ?? w.name;
                const l = line(edition, profile, `${w.name}: ${name}`, op, pack);
                return <tr key={i} className={shade()}><td className="kt-arm-name kt-setting-of" style={{ maxWidth: 0 }}>- {name}{l.extra}{l.below}</td>{cells(l)}</tr>;
              })}
            </>
          )}
        </tbody>
      ))}
    </table>
  );
}

/** What the box of a rule holds: its text, and the drawing under it if it has one. The SVG is our own (rulesets/kt21/drawings.ts), never a pack's. */
export function ruleBody(text: string, drawing?: string): ReactNode {
  return drawing ? <><RulesText text={text} /><div className="kt-drawing" dangerouslySetInnerHTML={{ __html: drawing }} /></> : text;
}

function NameGrid({ title, rules, drawing }: { title: string; rules: RuleText[]; drawing?: (id: string) => string | undefined }) {
  if (!rules.length) return null;
  return (
    <div className="line-top-light kt-names">
      <div className="row m-0 kt-names-list">
        <h6>{title}</h6>
        {rules.map((r) => {
          const name = `${r.name || 'Rule'}${r.kind === 'action' ? ` (${r.ap ?? 1} AP)` : ''}`;
          return <div key={r.id} className="kt-names-one"><PopupButton title={name} className="kt-opens" body={ruleBody(r.text, drawing?.(r.id))}>{name}</PopupButton></div>;
        })}
      </div>
    </div>
  );
}

export interface OpCardProps {
  edition: Edition;
  op: AnyOperative;
  team: AnyKillTeam;
  pack?: DataPack;
  /** Weapons and options taken; left out, the card lists all of them. */
  selectedWeapons?: string[];
  selectedOptions?: string[];
  /** Lets the weapons be picked on the card, once all of them are shown. */
  onWeapon?: (id: string) => void;
  /** What the head holds; left out, the name alone. `none`: the card stands in a box with the name in its title. */
  head?: CardHeadProps | 'none';
  /** A line under the head. */
  sub?: ReactNode;
  /** Below half its wounds: the settings may show that in its stats. */
  injured?: boolean;
  /** Replaces the wounds number, for example by one with −/+. */
  wounds?: ReactNode;
  framed?: boolean;
  /** Only the head shows. */
  collapsed?: boolean;
  /** In a running game: a lower head, larger places to tap. */
  game?: boolean;
  /** Extra rows after the portrait and stats. */
  status?: ReactNode;
  /** Extra rows at the end. */
  children?: ReactNode;
}

export function OpCard(props: OpCardProps) {
  const { edition, team, pack } = props;
  const settings = useSettings(edition);
  // Only for operatives in play: the faction pages show the datacards as they are
  const op = props.selectedWeapons ? (ruleset(edition).shownAs?.(props.op as never, settings, !!props.injured) as AnyOperative | undefined) ?? props.op : props.op;
  const chosen = op.options?.filter((o) => optionTaken(o, props.selectedOptions ?? [])) ?? [];
  const wargear = props.selectedOptions ? equipmentFor(team, pack).filter((e) => props.selectedOptions?.includes(e.id)) : [];
  const own = op.abilities.filter((a) => a.kind !== 'rule');
  const specialisms = edition === 'kt18' ? kt18Listed(op as Kt18Operative) : op.specialisms;
  const pictured = settings.portraits && !props.collapsed;
  return (
    <article className={cx('card darkcard m-0 opcard h-100', pictured && 'kt-pictured', props.game && 'kt-playing')}>
      <div className="card-body">
        {props.head === 'none'
          ? <div className="card-title m-0 kt-ch kt-ch-none"><span className="kt-ch-row" /></div> // Beside a picture it keeps the picture's room
          : <CardHead {...(props.head ?? { name: op.name })} pictured={pictured} />}
        {!props.collapsed && (
          <>
            {props.sub && <div className="kt-below">{props.sub}</div>}
            {op.notes && <p className="kt-remark"><Icon name="exclamation-triangle" /> {op.notes}</p>}
            <div className="kt-look">
              {settings.portraits && <div className="kt-portrait-col"><OpPortrait src={portraitUrl(op.portrait, team.portrait)} name={op.name} framed={props.framed} /></div>}
              <div className="kt-look-stats"><StatTable edition={edition} op={op} wounds={props.wounds} /></div>
            </div>
            {props.status}
            <div className="kt-arms"><WeaponTable edition={edition} weapons={op.weapons as Weapon<unknown>[]} selected={props.selectedWeapons} op={op} pack={pack} folds={!!props.selectedWeapons} onToggle={props.onWeapon} /></div>
            <NameGrid title="Abilities" rules={own.filter((a) => a.kind !== 'action')} drawing={edition === 'kt21' ? (id) => drawingUnder(team.id, id) : undefined} />
            <NameGrid title="Unique Actions" rules={own.filter((a) => a.kind === 'action')} />
            <NameGrid title="Faction Rules" rules={op.abilities.filter((a) => a.kind === 'rule')} />
            <NameGrid title={props.selectedOptions ? 'Chosen Options' : 'Options'} rules={props.selectedOptions ? chosen : op.options ?? []} />
            <NameGrid title={edition === 'kt18' ? 'Wargear' : 'Equipment'} rules={wargear} />
            {!props.selectedOptions && edition !== 'kt21' && !!specialisms?.length && <div className="line-top-light kt-names kt-plainly"><h6>Specialisms</h6> {specialisms.join(', ')}</div>}
            {props.children}
          </>
        )}
      </div>
      {!props.collapsed && <div className="card-footer"><em className="text-uppercase">{op.keywords.join(', ')}</em></div>}
    </article>
  );
}

/** The title of an operative's card and the line below it, as set for the edition. */
export function cardNames(settings: Settings, index: number, type: string, name?: string): { title: string; below?: string } {
  const [title, below] = name && name !== type ? (settings.typeFirst ? [type, name] : [name, type]) : [type];
  return { title: settings.numbers ? `${index + 1}. ${title}` : title, below };
}

/** The grid KTDash lays its operative cards out in. */
export function OpGrid({ children }: { children: ReactElement[] }) {
  return (
    <div className="row m-0 kt-ops">
      {children.map((c) => <div key={c.key} className="col-12 col-md-6 col-xl-4 col-xxl-3 kt-five">{c}</div>)}
    </div>
  );
}

/** KTDash's folding "Notes" at the bottom of a card. */
export function CardNotes({ children, filled }: { children: ReactNode; filled: boolean }) {
  const { open, shown, moves, body, turn } = useUnfold(filled);
  return (
    <div className="line-top-light kt-cardnotes">
      <h6 className="m-0"><button type="button" className="kt-plain" aria-expanded={open} onClick={turn}><Icon name="chevron-right" /> Notes</button></h6>
      {shown && <div ref={body} className="kt-unfold" data-moves={moves}>{children}</div>}
    </div>
  );
}
