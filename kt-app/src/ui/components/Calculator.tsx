// Shooting/fight odds for each edition, using the pure dice engines.
import { useMemo, useState } from 'react';
import { resolveShooting, simulateFight } from '../../core/dice.ts';
import type { Edition } from '../../core/types.ts';
import { kt18Attack, pOutOfActionFor } from '../../rulesets/kt18/combat.ts';
import { kt21Fighter, kt21ShotSpecs, splitRules } from '../../rulesets/kt21/weapons.ts';
import { kt24Fighter, kt24ShotSpecs } from '../../rulesets/kt24/weapons.ts';
import { Chip, Stepper, TextInput, cx } from './ui.tsx';

function Toggle({ label, value, onChange }: { label: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <button type="button" onClick={() => onChange(!value)} className={cx('min-h-10 rounded-lg px-3 text-sm', value ? 'bg-accent text-black' : 'bg-zinc-800 text-zinc-300')}>
      {label}
    </button>
  );
}

function Bars({ dist, wounds }: { dist: Map<number, number>; wounds: number }) {
  const entries = [...dist.entries()].sort((a, b) => a[0] - b[0]).filter(([, p]) => p > 0.001);
  const max = Math.max(...entries.map(([, p]) => p), 0.0001);
  return (
    <div className="mt-2 flex h-24 items-end gap-0.5">
      {entries.map(([v, p]) => (
        <div key={v} className="flex flex-1 flex-col items-center" title={`${v} dmg: ${(p * 100).toFixed(1)}%`}>
          <div className={cx('w-full rounded-t', v >= wounds ? 'bg-red-500' : 'bg-accent')} style={{ height: `${(p / max) * 80}px` }} />
          <span className="text-[9px] text-zinc-500">{v}</span>
        </div>
      ))}
    </div>
  );
}

function Pct({ label, p }: { label: string; p: number }) {
  return (
    <div className="rounded-lg bg-zinc-950 px-3 py-2 text-center">
      <div className="text-[10px] uppercase text-zinc-500">{label}</div>
      <div className="tabular font-display text-2xl">{p}</div>
    </div>
  );
}

function AttackDiceCalc({ edition }: { edition: 'kt21' | 'kt24' }) {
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
  const [melee, setMelee] = useState(false);
  const [defAtk, setDefAtk] = useState(4);
  const [defHit, setDefHit] = useState(3);
  const [defNd, setDefNd] = useState(4);
  const [defCd, setDefCd] = useState(5);
  const [attW, setAttW] = useState(12);
  const wr = splitRules(rules);
  const res = useMemo(() => {
    if (edition === 'kt21') {
      const { att, def } = kt21ShotSpecs({ profile: { A: atk, hit, D: nd, DC: cd, SR: wr }, target: { DF: df, SV: save }, inCover: cover, attackerInjured: injured });
      return resolveShooting(att, def);
    }
    const { att, def } = kt24ShotSpecs({ profile: { atk, hit, dmg: nd, crit: cd, wr }, target: { save }, inCover: cover, obscured, attackerInjured: injured });
    return resolveShooting(att, def);
  }, [edition, atk, hit, nd, cd, rules, save, df, cover, obscured, injured]); // eslint-disable-line react-hooks/exhaustive-deps
  const fight = useMemo(
    () => {
      if (!melee) return null;
      return edition === 'kt21'
        ? simulateFight(kt21Fighter({ A: atk, hit, D: nd, DC: cd, SR: wr }, attW, injured), kt21Fighter({ A: defAtk, hit: defHit, D: defNd, DC: defCd, SR: [] }, wounds))
        : simulateFight(kt24Fighter({ atk, hit, dmg: nd, crit: cd, wr }, attW, injured), kt24Fighter({ atk: defAtk, hit: defHit, dmg: defNd, crit: defCd, wr: [] }, wounds));
    },
    [edition, melee, atk, hit, nd, cd, rules, attW, injured, defAtk, defHit, defNd, defCd, wounds], // eslint-disable-line react-hooks/exhaustive-deps
  );
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        <Toggle label="Shooting" value={!melee} onChange={() => setMelee(false)} />
        <Toggle label="Fight (estimate)" value={melee} onChange={() => setMelee(true)} />
      </div>
      <div className="text-xs font-semibold uppercase text-zinc-400">Attacker</div>
      <div className="flex flex-wrap gap-3">
        <Stepper label={edition === 'kt21' ? 'A' : 'ATK'} value={atk} min={1} max={12} onChange={setAtk} />
        <Stepper label={edition === 'kt21' ? 'BS/WS' : 'HIT'} value={hit} min={2} max={6} onChange={setHit} />
        <Stepper label="Dmg" value={nd} min={0} max={12} onChange={setNd} />
        <Stepper label="Crit" value={cd} min={0} max={12} onChange={setCd} />
        {melee && <Stepper label="Wounds" value={attW} min={1} max={40} onChange={setAttW} />}
      </div>
      <TextInput label={edition === 'kt21' ? 'Special rules (comma separated: AP1, P1, Lethal 5+, Rending, MW2, Balanced, Ceaseless, Relentless, No Cover)' : 'Weapon rules (Accurate 1, Balanced, Ceaseless, Relentless, Lethal 5+, Piercing 1, Piercing Crits 1, Devastating 2, Rending, Severe, Punishing, Saturate, Brutal)'} value={rules} onChange={setRules} />
      <div className="text-xs font-semibold uppercase text-zinc-400">Target</div>
      <div className="flex flex-wrap gap-3">
        {!melee && <Stepper label="Save" value={save} min={2} max={6} onChange={setSave} />}
        {edition === 'kt21' && !melee && <Stepper label="DF" value={df} min={1} max={5} onChange={setDf} />}
        <Stepper label="Wounds" value={wounds} min={1} max={40} onChange={setWounds} />
        {melee && (
          <>
            <Stepper label={edition === 'kt21' ? 'A' : 'ATK'} value={defAtk} min={1} max={12} onChange={setDefAtk} />
            <Stepper label={edition === 'kt21' ? 'WS' : 'HIT'} value={defHit} min={2} max={6} onChange={setDefHit} />
            <Stepper label="Dmg" value={defNd} min={0} max={12} onChange={setDefNd} />
            <Stepper label="Crit" value={defCd} min={0} max={12} onChange={setDefCd} />
          </>
        )}
      </div>
      <div className="flex flex-wrap gap-2">
        {!melee && <Toggle label="In cover" value={cover} onChange={setCover} />}
        {!melee && edition === 'kt24' && <Toggle label="Obscured" value={obscured} onChange={setObscured} />}
        <Toggle label="Attacker injured" value={injured} onChange={setInjured} />
      </div>
      {!melee && (
        <div>
          <div className="flex flex-wrap gap-2">
            <Pct label="Avg damage" p={Number(res.expected.toFixed(2))} />
            <Pct label="Kill chance %" p={Number((res.pAtLeast(wounds) * 100).toFixed(1))} />
            <Pct label="Any damage %" p={Number((res.pAtLeast(1) * 100).toFixed(1))} />
          </div>
          <Bars dist={res.dist} wounds={wounds} />
          <p className="mt-1 text-xs text-zinc-500">Exact odds; the defender allocates saves to minimise damage. Red bars incapacitate the target.</p>
        </div>
      )}
      {melee && fight && (
        <div>
          <div className="flex flex-wrap gap-2">
            <Pct label="Dmg dealt" p={Number(fight.attackerExpectedDamage.toFixed(2))} />
            <Pct label="Dmg taken" p={Number(fight.defenderExpectedDamage.toFixed(2))} />
            <Pct label="Kill %" p={Number((fight.pDefenderIncapacitated * 100).toFixed(1))} />
            <Pct label="Die %" p={Number((fight.pAttackerIncapacitated * 100).toFixed(1))} />
          </div>
          <p className="mt-1 text-xs text-zinc-500">Simulated with a simple strike/block strategy (4,000 fights). Real choices can do better.</p>
        </div>
      )}
    </div>
  );
}

function Kt18Calc() {
  const [attacks, setAttacks] = useState('2');
  const [skill, setSkill] = useState(3);
  const [S, setS] = useState(4);
  const [AP, setAP] = useState(0);
  const [D, setD] = useState('1');
  const [T, setT] = useState(4);
  const [Sv, setSv] = useState(3);
  const [inv, setInv] = useState(0);
  const [fw, setFw] = useState(0);
  const [longRange, setLongRange] = useState(false);
  const [obscured, setObscured] = useState(false);
  const r = kt18Attack({ attacks, skill, S, AP: -AP, D, T, Sv, inv: inv || undefined, mods: { longRange, obscured } });
  const ooa = pOutOfActionFor(D, { fleshWounds: fw, obscuredShot: obscured });
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-3">
        <TextInput label="Attacks (e.g. 2, D6)" value={attacks} onChange={setAttacks} className="w-32" />
        <Stepper label="BS/WS" value={skill} min={2} max={6} onChange={setSkill} />
        <Stepper label="S" value={S} min={1} max={16} onChange={setS} />
        <Stepper label="AP -" value={AP} min={0} max={6} onChange={setAP} />
        <TextInput label="D (e.g. 1, D3)" value={D} onChange={setD} className="w-28" />
      </div>
      <div className="flex flex-wrap gap-3">
        <Stepper label="T" value={T} min={1} max={10} onChange={setT} />
        <Stepper label="Sv" value={Sv} min={2} max={7} onChange={setSv} />
        <Stepper label="Inv (0=none)" value={inv} min={0} max={6} onChange={setInv} />
        <Stepper label="Target flesh wounds" value={fw} min={0} max={3} onChange={setFw} />
      </div>
      <div className="flex flex-wrap gap-2">
        <Toggle label="Long range" value={longRange} onChange={setLongRange} />
        <Toggle label="Obscured" value={obscured} onChange={setObscured} />
      </div>
      <div className="flex flex-wrap gap-2">
        <Chip>Hit {Math.min(6, r.hitOn)}+</Chip><Chip>Wound {r.woundOn}+</Chip><Chip>Save {r.saveOn >= 7 ? 'none' : `${r.saveOn}+`}</Chip>
      </div>
      <div className="flex flex-wrap gap-2">
        <Pct label="Hits" p={Number(r.expectedHits.toFixed(2))} />
        <Pct label="Wounds" p={Number(r.expectedWounds.toFixed(2))} />
        <Pct label="Unsaved" p={Number(r.expectedUnsaved.toFixed(2))} />
        <Pct label="Damage" p={Number(r.expectedDamage.toFixed(2))} />
        <Pct label="OOA on injury %" p={Number((ooa * 100).toFixed(1))} />
      </div>
    </div>
  );
}

export function Calculator({ edition }: { edition: Edition }) {
  // The key gives each edition its own inputs, so KT21 rules text never carries over into KT24.
  return edition === 'kt18' ? <Kt18Calc /> : <AttackDiceCalc key={edition} edition={edition} />;
}
