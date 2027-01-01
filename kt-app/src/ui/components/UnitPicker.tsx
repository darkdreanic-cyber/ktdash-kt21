// Kill team and operative for one side of the dice calculator, and the weapons they can use.
import { useState } from 'react';
import type { AnyKillTeam, AnyOperative, DataPack, Edition, EquipmentItem, Kt18Stats, Kt18WeaponProfile, Kt21WeaponProfile, Kt24Stats, Kt24WeaponProfile, Weapon } from '../../core/types.ts';
import { uniqueIds } from '../../core/ids.ts';
import type { TeamRef } from '../../data/packs.ts';
import { figureWords } from '../../rulesets/words.ts';
import { equipmentFor } from '../hooks.ts';
import { Select, portraitUrl } from './ui.tsx';

export interface Teams {
  teams: TeamRef[];
  packs: DataPack[];
  loading: boolean;
}

export const teamKey = (packId: string, teamId: string) => `${packId}|${teamId}`;

export interface Unit {
  key: string;
  team?: AnyKillTeam;
  pack?: DataPack;
  op?: AnyOperative;
}

export interface WeaponLine<P> {
  id: string;
  label: string;
  group: string;
  melee: boolean;
  profile: P;
}

/** Datacards list shields, upgrades, markerlights and headings such as "Combi-weapon" among the weapons: nothing to work out. */
function hasDice(edition: Edition, profile: unknown): boolean {
  if (edition === 'kt18') return /\d/.test((profile as Kt18WeaponProfile).D);
  const p = profile as Partial<Kt21WeaponProfile & Kt24WeaponProfile>;
  return (p.A ?? p.atk ?? 0) > 0 && (p.hit ?? 0) > 0;
}

export const EQUIPMENT = 'Equipment';

/** Every way to attack with this operative: its weapons by profile, then the weapons it could get as equipment. */
export function weaponLines<P>(edition: Edition, { team, pack, op }: Unit): WeaponLine<P>[] {
  if (!team || !op) return [];
  const lines = (w: Weapon<P>, group?: string): WeaponLine<P>[] => w.profiles.map((profile, i) => {
    const melee = edition === 'kt18' ? (profile as unknown as Kt18WeaponProfile).range === null : w.type === 'melee';
    const own = (profile as { name?: string }).name;
    return {
      id: `${w.id}/${i}`, melee, profile, group: group ?? (melee ? 'Melee' : 'Ranged'),
      label: w.profiles.length > 1 && own && own !== w.name ? `${w.name} - ${own}` : w.name,
    };
  });
  // Off-board strikes carry no equipment. The Rare Equipment of a KT21 campaign can be a weapon too
  const equipment = !isTarget(op) ? [] : [...equipmentFor(team, pack), ...(team.campaign ?? [])].filter((e): e is EquipmentItem & { weapon: Weapon<P> } => !!e.weapon && (!op.equipmentIds || op.equipmentIds.includes(e.id)));
  // KTDash gives some equipment the id of a weapon on the datacard
  return uniqueIds([...(op.weapons as unknown as Weapon<P>[]).flatMap((w) => lines(w)), ...equipment.flatMap((e) => lines(e.weapon, EQUIPMENT))])
    .filter((l) => hasDice(edition, l.profile));
}

/** `start` is the kill team to begin with, e.g. the one on the dashboard. */
export function useUnit({ teams, packs }: Teams, start?: string): Unit & { pick: (key: string, opId?: string) => Unit } {
  const [picked, setPicked] = useState<{ key: string; opId?: string }>({ key: start ?? '' });
  const find = ({ key, opId }: { key: string; opId?: string }): Unit => {
    const ref = teams.find((t) => teamKey(t.packId, t.team.id) === key);
    const ops = (ref?.team.operatives ?? []) as AnyOperative[];
    return { key: ref ? key : '', team: ref?.team, pack: packs.find((p) => p.id === ref?.packId), op: ops.find((o) => o.id === opId) };
  };
  return {
    ...find(picked),
    pick: (key, opId) => {
      setPicked({ key, opId });
      return find({ key, opId });
    },
  };
}

/** Off-board strikes have a datacard without wounds: they attack, but nothing attacks them. */
export function isTarget(op: AnyOperative): boolean {
  const s = op.stats as Partial<Kt18Stats & Kt24Stats>;
  return (s.W ?? s.wounds ?? 0) > 0;
}

export function UnitPicker(props: { teams: Teams; unit: Unit; who: string; choices?: (op: AnyOperative) => boolean; onPick: (key: string, opId?: string) => void }) {
  const { teams, unit, who } = props;
  const options = teams.teams.map(({ packId, team }) => ({
    value: teamKey(packId, team.id), label: team.name,
    group: teams.packs.find((p) => p.id === packId)?.factions.find((f) => f.id === team.factionId)?.name ?? 'Other',
  }));
  const none = teams.loading ? 'Loading…' : options.length ? 'Type the numbers myself' : 'No kill teams loaded';
  return (
    <div className="d-flex gap-2 mb-2">
      {unit.team && (
        <img
          className="kt-unit-picture" src={portraitUrl(unit.op?.portrait, unit.team.portrait)} alt="" width="100" height="126"
          style={{ objectFit: 'cover', objectPosition: '50% 0%', border: '1px solid #EEE' }}
        />
      )}
      <div className="flex-grow-1" style={{ minWidth: 0 }}>
        <Select label={`${who}'s Kill Team`} value={unit.key} onChange={(key) => props.onPick(key)} options={[{ value: '', label: none }, ...options]} />
        <Select
          label={who} value={unit.op?.id ?? ''} onChange={(id) => props.onPick(unit.key, id || undefined)}
          options={[
            { value: '', label: unit.team ? `(choose ${figureWords(unit.team.edition).anOp})` : '(choose a kill team first)' },
            ...((unit.team?.operatives ?? []) as AnyOperative[]).filter(props.choices ?? (() => true)).map((o) => ({ value: o.id, label: o.name })),
          ]}
        />
      </div>
    </div>
  );
}

export function WeaponSelect<P>(props: { lines: WeaponLine<P>[]; value: string; label: string; onChange: (l: WeaponLine<P> | undefined) => void }) {
  if (!props.lines.length) return null;
  return (
    <Select
      className="mb-2" label={props.label} value={props.value}
      onChange={(id) => props.onChange(props.lines.find((l) => l.id === id))}
      options={[{ value: '', label: '(choose a weapon)' }, ...props.lines.map((l) => ({ value: l.id, label: l.label, group: l.group }))]}
    />
  );
}
