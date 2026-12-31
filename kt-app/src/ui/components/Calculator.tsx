// Shooting/fight odds for each edition, using the pure dice engines.
import { useMemo, useState, type ReactNode } from 'react';
import { resolveShooting, simulateFight } from '../../core/dice.ts';
import type { Edition, Kt18Stats, Kt18WeaponProfile, Kt21Stats, Kt21WeaponProfile, Kt24Stats, Kt24WeaponProfile } from '../../core/types.ts';
import { invStep, invulnerableSave, kt18Attack, kt18Attacker, pOutOfActionFor, saveBonus } from '../../rulesets/kt18/combat.ts';
import { glyphify } from '../../rulesets/kt21/gauges.ts';
import { kt21Fighter, kt21ShotSpecs, parseKt21Rules, splitRules } from '../../rulesets/kt21/weapons.ts';
import { kt24Fighter, kt24ShotSpecs, parseKt24Rules } from '../../rulesets/kt24/weapons.ts';
import { condensed } from '../../rulesets/kt24/shown.ts';
import { useSettings } from '../../store/settings.ts';
import { useDiceTeams } from '../hooks.ts';
import { EQUIPMENT, UnitPicker, WeaponSelect, isTarget, useUnit, weaponLines, type Unit, type WeaponLine } from './UnitPicker.tsx';
import { Badge, Halves, Icon, Pulse, Stepper, TextInput, cx } from './ui.tsx';

/** One number to set: KTDash's −/+ with its name in front. */
function Num(props: { label: string; value: number; min: number; max: number; onChange: (v: number) => void }) {
  return <span className="h5 cinzel m-0 me-3 text-nowrap kt-num">{props.label} <Stepper {...props} /></span>;
}

/** Something that is so or is not: a button that stays pressed. */
function Chip(props: { on: boolean; onChange: (on: boolean) => void; children: ReactNode }) {
  return <button type="button" className="kt-chip" aria-pressed={props.on} onClick={() => props.onChange(!props.on)}>{props.children}</button>;
}

/** One bar of the graph and one line of the table under it. `out`: it takes the target out. A number as its label is an amount of damage. */
export interface Odds { label: number | string; chance: number; out: boolean }

/** The one list both the graph and the table draw: every amount with a chance over 0.1%. `left`: an amount with a smaller chance was left out. */
export function oddsOf(dist: Map<number, number>, wounds: number): { odds: Odds[]; left: boolean } {
  const all = [...dist.entries()].sort((a, b) => a[0] - b[0]);
  return {
    odds: all.filter(([, p]) => p > 0.001).map(([v, p]) => ({ label: v, chance: p, out: v >= wounds })),
    left: all.some(([, p]) => p > 0 && p <= 0.001),
  };
}

const named = ({ label }: Odds) => (typeof label === 'number' ? `${label} damage` : label);
const percent = (p: number) => { const shown = (p * 100).toFixed(1); return p > 0 && shown === '0.0' ? 'under 0.1%' : `${shown}%`; };

/** The highest bar, and what is above it for the skull. */
const HIGH = 150, ABOVE = 24;

/**
 * The graph, for the eye only: the table says all of it. `line` is the place in the list of the bar that a line with a skull stands before;
 * a caller that gives none has no line.
 */
export function Bars({ odds, line, heading, note }: { odds: Odds[]; line?: number; heading?: string; note?: ReactNode }) {
  const max = Math.max(...odds.map((o) => o.chance), 0.0001);
  // Only as many amounts under the bars as have room beside each other. The one at the line is always there, and none stands too near to it
  const step = Math.ceil(odds.length / 16);
  const first = odds.findIndex((o) => o.out);
  const written = (n: number) => n === first || (n % step === 0 && (first < 0 || Math.abs(n - first) >= step));
  return (
    <>
      {heading && <h4 className="line-top-light mt-3 pt-1">{heading}</h4>}
      <div className="kt-graph d-flex align-items-end mt-2" style={{ gap: 2 }} aria-hidden="true">
        {odds.map((o, n) => (
          <div key={o.label} style={{ flex: '1 1 0', minWidth: 0, position: 'relative' }} title={`${named(o)}: ${percent(o.chance)}`}>
            {n === line && <span className="kt-line-out" style={{ height: HIGH + ABOVE }}><Icon name="skull" /></span>}
            <div style={{ height: HIGH + ABOVE }} className="d-flex align-items-end">
              <div className={cx('kt-bar w-100', o.out && 'kt-kill')} style={{ height: Math.max(3, (o.chance / max) * HIGH) }} />
            </div>
            <div className="kt-amount d-flex justify-content-center text-nowrap small greytext" style={{ height: '1.5em' }}>{written(n) && <span>{o.label}</span>}</div>
          </div>
        ))}
      </div>
      {note && <p className="small greytext mt-1">{note}</p>}
    </>
  );
}

/**
 * Every chance in figures, in two halves beside each other where there is room. `out` is what a screen reader hears at a line that takes the
 * target out; `left` says that smaller chances are not in the list.
 */
export function OddsTable({ odds, left, heading, out }: { odds: Odds[]; left?: boolean; heading: string; out: string }) {
  const half = Math.ceil(odds.length / 2);
  const first = odds.findIndex((o) => o.out);
  const halves = odds.length > 1 ? [odds.slice(0, half), odds.slice(half)] : [odds];
  return (
    <>
      <h4 className="line-top-light mt-3 pt-1">{heading}</h4>
      <div className="kt-odds d-flex flex-wrap gap-4">
        {halves.map((part, h) => (
          <div key={h} style={{ flex: '1 1 10.5rem' }}>
            <table className="w-100" aria-label={halves.length > 1 ? `${heading}, ${h ? 'second' : 'first'} half` : heading}>
              <tbody>
                {part.map((o, n) => (
                  <tr key={o.label} className={cx(o.out && 'kt-out', h * half + n === first && 'kt-first-out') || undefined}>
                    <th scope="row">{o.out && <><Icon name="skull" /> </>}{named(o)}{o.out && <span className="visually-hidden">{out}</span>}</th>
                    <td className="text-end">{percent(o.chance)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ))}
      </div>
      {left && <p className="small greytext mt-1">Chances below about 0.1% are left out.</p>}
    </>
  );
}

/** The results on one band like a datacard's stats. It stays at the foot of the window until its own place comes into view. */
function Results({ rows }: { rows: [string, number][] }) {
  return (
    <div className="kt-results">
      {/* The roles by hand: drawn as a grid, a table loses its own in some browsers */}
      <table role="table" className={cx('text-center w-100 h3 cinzel mt-2 mb-0', `kt-results-${rows.length}`)} style={{ tableLayout: 'fixed' }}>
        <tbody role="rowgroup">
          <tr role="row" className="orange h6">{rows.map(([l]) => <th key={l} role="columnheader" scope="col" className="fw-normal p-1 text-center">{l}</th>)}</tr>
          <tr role="row">{rows.map(([l, v]) => <td key={l} role="cell" className="p-1"><Pulse value={v} /></td>)}</tr>
        </tbody>
      </table>
    </div>
  );
}

interface CalcProps {
  /** Kill teams to begin with, as `teamKey`s: attacker, target. */
  start?: [string | undefined, string | undefined];
}

/** Instead of odds that would belong to the operative chosen before. */
function Unarmed({ op, melee }: { op: string; melee?: boolean }) {
  return <p className="h5 m-0 mt-3"><Icon name="info-circle" /> {op} has no {melee === undefined ? '' : melee ? 'melee ' : 'ranged '}weapon.</p>;
}

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

/** KT21 and KT24 weapons in the words this calculator uses. */
function attackOf(edition: 'kt21' | 'kt24', profile: Kt21WeaponProfile | Kt24WeaponProfile, closeQuarters: boolean) {
  if (edition === 'kt21') {
    const p = profile as Kt21WeaponProfile;
    return { atk: p.A, hit: p.hit, nd: p.D, cd: p.DC, rules: [...p.SR, ...(p.crit ?? [])].join(', ') };
  }
  const p = profile as Kt24WeaponProfile;
  return { atk: p.atk, hit: p.hit, nd: p.dmg, cd: p.crit, rules: (closeQuarters ? condensed(p.wr) : p.wr).join(', ') };
}

function AttackDiceCalc({ edition, start }: CalcProps & { edition: 'kt21' | 'kt24' }) {
  type Profile = Kt21WeaponProfile | Kt24WeaponProfile;
  const teams = useDiceTeams(edition);
  const attacker = useUnit(teams, start?.[0]);
  const target = useUnit(teams, start?.[1]);
  const [weapon, setWeapon] = useState('');
  const [reply, setReply] = useState('');
  const [atk, setAtk] = useState(4);
  const [hit, setHit] = useState(3);
  const [nd, setNd] = useState(3);
  const [cd, setCd] = useState(4);
  const [rules, setRules] = useState(edition === 'kt21' ? 'AP1' : 'Piercing 1');
  const [save, setSave] = useState(3);
  const [df, setDf] = useState(3);
  const [wounds, setWounds] = useState(12);
  const [cover, setCover] = useState(false);
  const [obscured, setObscured] = useState(false);
  const [injured, setInjured] = useState(false);
  const { closeQuarters } = useSettings(edition);
  const [melee, setMelee] = useState(false);
  const [defAtk, setDefAtk] = useState(4);
  const [defHit, setDefHit] = useState(3);
  const [defNd, setDefNd] = useState(4);
  const [defCd, setDefCd] = useState(5);
  const [defRules, setDefRules] = useState('');
  const [attW, setAttW] = useState(12);

  const weapons = weaponLines<Profile>(edition, attacker);
  const replies = weaponLines<Profile>(edition, target).filter((l) => l.melee);
  const chooseWeapon = (l: WeaponLine<Profile> | undefined) => {
    setWeapon(l?.id ?? '');
    if (!l) return;
    const a = attackOf(edition, l.profile, closeQuarters);
    setAtk(clamp(a.atk, 1, 12)); setHit(clamp(a.hit, 2, 6)); setNd(a.nd); setCd(a.cd); setRules(a.rules);
    setMelee(l.melee);
  };
  const chooseReply = (l: WeaponLine<Profile> | undefined) => {
    setReply(l?.id ?? '');
    if (!l) return;
    const a = attackOf(edition, l.profile, closeQuarters);
    setDefAtk(clamp(a.atk, 1, 12)); setDefHit(clamp(a.hit, 2, 6)); setDefNd(a.nd); setDefCd(a.cd); setDefRules(a.rules);
  };
  const chooseAttacker = (key: string, opId?: string) => {
    const unit = attacker.pick(key, opId);
    if (!unit.op) return setWeapon('');
    setAttW((unit.op.stats as Partial<Kt21Stats & Kt24Stats>).W ?? (unit.op.stats as Kt24Stats).wounds);
    const lines = weaponLines<Profile>(edition, unit);
    chooseWeapon(lines.find((l) => l.melee === melee) ?? lines[0]);
  };
  const chooseTarget = (key: string, opId?: string) => {
    const unit = target.pick(key, opId);
    if (!unit.op) return setReply('');
    if (edition === 'kt21') {
      const s = unit.op.stats as Kt21Stats;
      setSave(clamp(s.SV, 2, 6)); setDf(s.DF); setWounds(s.W);
    } else {
      const s = unit.op.stats as Kt24Stats;
      setSave(clamp(s.save, 2, 6)); setWounds(s.wounds);
    }
    // Not everyone may take every piece of equipment, so that is yours to choose
    const own = weaponLines<Profile>(edition, unit).find((l) => l.melee && l.group !== EQUIPMENT);
    chooseReply(own);
    if (!own) { setDefAtk(0); setDefRules(''); }
  };
  const chooseMode = (fight: boolean) => {
    if (fight === melee) return;
    const current = weapons.find((l) => l.id === weapon);
    const other = weapons.find((l) => l.melee === fight);
    if (current && current.melee !== fight && other) chooseWeapon(other);
    setMelee(fight); // also when the operative has no such weapon
  };
  const unarmed = !!attacker.op && !weapons.some((l) => l.melee === melee);

  const wr = splitRules(rules);
  const defWr = splitRules(defRules);
  const res = useMemo(() => {
    if (edition === 'kt21') {
      const { att, def } = kt21ShotSpecs({ profile: { A: atk, hit, D: nd, DC: cd, SR: wr }, target: { DF: df, SV: save }, inCover: cover, attackerInjured: injured });
      return resolveShooting(att, def);
    }
    const { att, def } = kt24ShotSpecs({ profile: { atk, hit, dmg: nd, crit: cd, wr }, target: { save }, inCover: cover, obscured, attackerInjured: injured });
    return resolveShooting(att, def);
  }, [edition, atk, hit, nd, cd, rules, save, df, cover, obscured, injured]); // eslint-disable-line react-hooks/exhaustive-deps
  const { odds, left } = oddsOf(res.dist, wounds);
  const fight = useMemo(
    () => {
      if (!melee) return null;
      return edition === 'kt21'
        ? simulateFight(kt21Fighter({ A: atk, hit, D: nd, DC: cd, SR: wr }, attW, injured), kt21Fighter({ A: defAtk, hit: defHit, D: defNd, DC: defCd, SR: defWr }, wounds))
        : simulateFight(kt24Fighter({ atk, hit, dmg: nd, crit: cd, wr }, attW, injured), kt24Fighter({ atk: defAtk, hit: defHit, dmg: defNd, crit: defCd, wr: defWr }, wounds));
    },
    [edition, melee, atk, hit, nd, cd, rules, attW, injured, defAtk, defHit, defNd, defCd, defRules, wounds], // eslint-disable-line react-hooks/exhaustive-deps
  );
  const parse = edition === 'kt21' ? parseKt21Rules : parseKt24Rules;
  const inFight = (r: string) => (edition === 'kt21' ? /^Stun$/i : /^Shock$/i).test(r); // known, but the fight estimate leaves it out
  const ignored = [...new Set([...parse(wr).other, ...(melee ? [...wr.filter(inFight), ...parse(defWr).other, ...defWr.filter(inFight)] : [])])]
    .filter((r) => !/^(Rng|Range)\b/i.test(r));
  const attack = edition === 'kt21' ? ['A', 'BS/WS'] : ['ATK', 'HIT'];
  const defence = edition === 'kt21' ? ['A', 'WS'] : ['ATK', 'HIT'];
  const rulesLabel = edition === 'kt21' ? 'Special Rules' : 'Weapon Rules';
  return (
    <div className="p-1 kt-calc">
      <Halves
        label="What to work out" value={melee ? 'fight' : 'shooting'} onChange={(v) => chooseMode(v === 'fight')}
        options={[{ value: 'shooting', label: 'Shooting' }, { value: 'fight', label: 'Fight (estimate)' }]}
      />
      <h4 className="line-top-light mt-3 pt-1">Attacker</h4>
      <UnitPicker who="Attacker" teams={teams} unit={attacker} onPick={chooseAttacker} />
      <WeaponSelect label="Weapon" lines={weapons} value={weapon} onChange={chooseWeapon} />
      <div className="d-flex flex-wrap gap-2 mb-2 kt-nums">
        <Num label={attack[0]} value={atk} min={1} max={12} onChange={setAtk} />
        <Num label={attack[1]} value={hit} min={2} max={6} onChange={setHit} />
        <Num label="Dmg" value={nd} min={0} max={12} onChange={setNd} />
        <Num label="Crit" value={cd} min={0} max={12} onChange={setCd} />
        {melee && <Num label="Wounds" value={attW} min={1} max={99} onChange={setAttW} />}
      </div>
      <TextInput label={rulesLabel} value={rules} onChange={setRules} />
      <div className="small greytext">
        Separate with commas: {edition === 'kt21'
          ? 'AP1, P1, Lethal 5+, Rending, MW2, Balanced, Ceaseless, Relentless, No Cover'
          : 'Accurate 1, Balanced, Ceaseless, Relentless, Lethal 5+, Piercing 1, Piercing Crits 1, Devastating 2, Rending, Severe, Punishing, Saturate, Brutal'}
      </div>
      <h4 className="line-top-light mt-3 pt-1">Target</h4>
      <UnitPicker who="Target" choices={isTarget} teams={teams} unit={target} onPick={chooseTarget} />
      {melee && <WeaponSelect label="Target Fights Back With" lines={replies} value={reply} onChange={chooseReply} />}
      {melee && target.op && defAtk === 0 && <p className="small m-0 mb-2"><Icon name="info-circle" /> {target.op.name} has no melee weapon on its datacard, so it doesn't fight back.</p>}
      <div className="d-flex flex-wrap gap-2 mb-2 kt-nums">
        {!melee && <Num label="Save" value={save} min={2} max={6} onChange={setSave} />}
        {edition === 'kt21' && !melee && <Num label="DF" value={df} min={1} max={5} onChange={setDf} />}
        <Num label="Wounds" value={wounds} min={1} max={99} onChange={setWounds} />
        {melee && (
          <>
            <Num label={defence[0]} value={defAtk} min={0} max={12} onChange={setDefAtk} />
            <Num label={defence[1]} value={defHit} min={2} max={6} onChange={setDefHit} />
            <Num label="Dmg" value={defNd} min={0} max={12} onChange={setDefNd} />
            <Num label="Crit" value={defCd} min={0} max={12} onChange={setDefCd} />
          </>
        )}
      </div>
      {melee && <TextInput className="mb-2" label={`Target's ${rulesLabel}`} value={defRules} onChange={setDefRules} />}
      <div className="kt-chips gap-2">
        {!melee && <Chip on={cover} onChange={setCover}>In cover</Chip>}
        {!melee && edition === 'kt24' && <Chip on={obscured} onChange={setObscured}>Obscured</Chip>}
        <Chip on={injured} onChange={setInjured}>Attacker injured</Chip>
      </div>
      {unarmed && attacker.op && <Unarmed op={attacker.op.name} melee={weapons.length ? melee : undefined} />}
      {!unarmed && ignored.length > 0 && <p className="small m-0 mt-2"><Icon name="info-circle" /> Not included in the odds: {ignored.map(glyphify).join(', ')}.</p>}
      {!melee && !unarmed && (
        <>
          <Results
            rows={[
              ['Avg Damage', Number(res.expected.toFixed(2))],
              ['Kill Chance %', Number((res.pAtLeast(wounds) * 100).toFixed(1))],
              ['Any Damage %', Number((res.pAtLeast(1) * 100).toFixed(1))],
            ]}
          />
          <Bars
            odds={odds} line={odds.findIndex((o) => o.out)}
            note={<>These odds are exact. They assume the defender uses the saves in the best way. <span className="kt-red">A red bar</span> means the target is incapacitated.</>}
          />
          <OddsTable odds={odds} left={left} heading="Exact odds" out=", incapacitates the target" />
        </>
      )}
      {melee && !unarmed && fight && (
        <>
          <Results
            rows={[
              ['Dmg Dealt', Number(fight.attackerExpectedDamage.toFixed(2))],
              ['Dmg Taken', Number(fight.defenderExpectedDamage.toFixed(2))],
              ['Kill %', Number((fight.pDefenderIncapacitated * 100).toFixed(1))],
              ['Die %', Number((fight.pAttackerIncapacitated * 100).toFixed(1))],
            ]}
          />
          <p className="small greytext mt-1">Simulated with a simple strike/block strategy (4,000 fights). Real choices can do better.</p>
        </>
      )}
    </div>
  );
}

function Kt18Calc({ start }: CalcProps) {
  const teams = useDiceTeams('kt18');
  const attacker = useUnit(teams, start?.[0]);
  const target = useUnit(teams, start?.[1]);
  const [weapon, setWeapon] = useState('');
  const [halfRange, setHalfRange] = useState(false);
  const [attacks, setAttacks] = useState('2');
  const [skill, setSkill] = useState(3);
  const [S, setS] = useState(4);
  const [AP, setAP] = useState(0);
  const [D, setD] = useState('1');
  const [T, setT] = useState(4);
  const [Sv, setSv] = useState(3);
  const [inv, setInv] = useState(0);
  const [invFightOnly, setInvFightOnly] = useState(false);
  const [invOnce, setInvOnce] = useState(false);
  const [svPlus, setSvPlus] = useState(0);
  const [fw, setFw] = useState(0);
  const [longRange, setLongRange] = useState(false);
  const [obscured, setObscured] = useState(false);

  const weapons = weaponLines<Kt18WeaponProfile>('kt18', attacker);
  const line = weapons.find((l) => l.id === weapon);
  const roll = line && attacker.op ? kt18Attacker(attacker.op.stats as Kt18Stats, line.profile) : undefined;
  const byHand = roll ? [!roll.attacks && 'attacks', roll.S === undefined && 'strength', roll.rolledAP && 'AP', !roll.D && 'damage'].filter((x) => x !== false) : [];
  const chooseWeapon = (l: WeaponLine<Kt18WeaponProfile> | undefined, unit: Unit = attacker) => {
    setWeapon(l?.id ?? '');
    setHalfRange(false);
    if (!l || !unit.op) return;
    const a = kt18Attacker(unit.op.stats as Kt18Stats, l.profile);
    setSkill(clamp(a.skill, 2, 6)); setAP(-a.AP);
    if (a.attacks) setAttacks(a.attacks);
    if (a.S !== undefined) setS(a.S);
    if (a.D) setD(a.D);
    if (l.melee) { setLongRange(false); setObscured(false); }
  };
  const chooseAttacker = (key: string, opId?: string) => {
    const unit = attacker.pick(key, opId);
    chooseWeapon(weaponLines<Kt18WeaponProfile>('kt18', unit)[0], unit);
  };
  const chooseTarget = (key: string, opId?: string) => {
    const { op } = target.pick(key, opId);
    if (!op) return;
    const s = op.stats as Kt18Stats;
    const texts = op.abilities.map((a) => a.text);
    const save = invulnerableSave(texts);
    setSvPlus(saveBonus(texts));
    setInvFightOnly(!!save?.fightOnly);
    setInvOnce(!!save?.once);
    setT(s.T); setSv(clamp(s.Sv, 2, 7)); setInv(s.inv ?? 0); setFw(0);
  };
  const chooseHalfRange = (on: boolean) => {
    setHalfRange(on);
    if (on) setLongRange(false);
    if (roll?.attacks) setAttacks(on ? String(Number(roll.attacks) * 2) : roll.attacks);
  };
  const chooseLongRange = (on: boolean) => {
    if (on && halfRange) chooseHalfRange(false);
    setLongRange(on);
  };
  const unarmed = !!attacker.op && !weapons.length;
  const invCounts = !invFightOnly || !!line?.melee;
  const r = kt18Attack({ attacks, skill, S, AP: -AP, D, T, Sv, inv: (invCounts && inv) || undefined, saveBonus: svPlus, mods: { longRange, obscured } });
  const ooa = pOutOfActionFor(D, { fleshWounds: fw, obscuredShot: obscured });
  return (
    <div className="p-1 kt-calc kt-calc-kt18">
      <h4>Attacker</h4>
      <UnitPicker who="Attacker" teams={teams} unit={attacker} onPick={chooseAttacker} />
      <WeaponSelect label="Weapon" lines={weapons} value={weapon} onChange={chooseWeapon} />
      <div className="d-flex flex-wrap gap-2 mb-2 kt-nums">
        <Num label="BS/WS" value={skill} min={2} max={6} onChange={setSkill} />
        <Num label="S" value={S} min={1} max={16} onChange={setS} />
        <Num label="AP -" value={AP} min={0} max={6} onChange={setAP} />
      </div>
      <div className="row">
        <TextInput className="col-6" label="Attacks (2, D6)" value={attacks} onChange={setAttacks} />
        <TextInput className="col-6" label="Damage (1, D3)" value={D} onChange={setD} />
      </div>
      {roll?.rapidFire && <div className="kt-chips gap-2 mt-2"><Chip on={halfRange} onChange={chooseHalfRange}>Within half range (Rapid Fire: twice the shots)</Chip></div>}
      {line?.profile.abilities && <p className="small m-0 mt-2"><Icon name="info-circle" /> Not included in the odds: {line.profile.abilities}</p>}
      {byHand.length > 0 && <p className="small m-0 mt-2"><Icon name="exclamation-triangle" /> This weapon has a special rule for its {byHand.join(' and ')}: set that by hand.</p>}
      <h4 className="line-top-light mt-3 pt-1">Target</h4>
      <UnitPicker who="Target" choices={isTarget} teams={teams} unit={target} onPick={chooseTarget} />
      <div className="d-flex flex-wrap gap-2 mb-2 kt-nums">
        <Num label="T" value={T} min={1} max={10} onChange={setT} />
        <Num label="Sv" value={Sv} min={2} max={7} onChange={(v) => { setSv(v); setSvPlus(0); }} />
        <Num label="Inv (0: none)" value={inv} min={0} max={6} onChange={(v) => { setInv(invStep(inv, v)); setInvFightOnly(false); setInvOnce(false); }} />
        <Num label="Flesh Wounds" value={fw} min={0} max={3} onChange={setFw} />
      </div>
      {svPlus > 0 && <p className="small m-0 mb-2"><Icon name="info-circle" /> Its shield adds {svPlus} to its normal saves, not to the invulnerable save. The odds count it.</p>}
      {!invCounts && <p className="small m-0 mb-2"><Icon name="info-circle" /> Its {inv}+ invulnerable save only counts in the Fight phase, so it is left out of the odds.</p>}
      {invOnce && <p className="small m-0 mb-2"><Icon name="info-circle" /> Its {inv}+ invulnerable save is lost for the battle the first time it is failed. The odds use it for every wound: once it is lost, set Inv to 0.</p>}
      {!line?.melee && (
        <div className="kt-chips gap-2">
          <Chip on={longRange} onChange={chooseLongRange}>Long range</Chip>
          <Chip on={obscured} onChange={setObscured}>Obscured</Chip>
        </div>
      )}
      {unarmed && attacker.op ? <Unarmed op={attacker.op.name} /> : (
        <>
          <div className="mt-2">
            <Badge>Hit {Math.min(6, r.hitOn)}+</Badge><Badge>Wound {r.woundOn}+</Badge><Badge>Save {r.saveOn >= 7 ? 'none' : `${r.saveOn}+`}</Badge>
          </div>
          <Results
            rows={[
              ['Hits', Number(r.expectedHits.toFixed(2))],
              ['Wounds', Number(r.expectedWounds.toFixed(2))],
              ['Unsaved', Number(r.expectedUnsaved.toFixed(2))],
              ['Damage', Number(r.expectedDamage.toFixed(2))],
              ['Out on Injury %', Number((ooa * 100).toFixed(1))],
            ]}
          />
        </>
      )}
    </div>
  );
}

export function Calculator({ edition, start }: CalcProps & { edition: Edition }) {
  // The key gives each edition its own inputs, so KT21 rules text never carries over into KT24.
  return edition === 'kt18' ? <Kt18Calc start={start} /> : <AttackDiceCalc key={edition} edition={edition} start={start} />;
}
