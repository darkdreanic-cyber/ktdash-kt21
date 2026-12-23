// Dice utilities and an exact attack/defence dice engine shared by KT21 and KT24.
// Everything here is pure and edition-agnostic: rulesets translate weapon rules into specs.

export type Rng = () => number;

/** Small seedable PRNG so simulations and tests are reproducible. */
export function mulberry32(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const defaultRng: Rng = Math.random;

export function d6(rng: Rng = defaultRng): number {
  return 1 + Math.floor(rng() * 6);
}

export function rollDice(n: number, rng: Rng = defaultRng): number[] {
  return Array.from({ length: Math.max(0, n) }, () => d6(rng));
}

/** Parse "D3", "2D6", "D6+1", "3" into a distribution over integer results. */
export function parseDiceExpr(expr: string): Dist {
  const s = expr.trim().toUpperCase().replace(/\s+/g, '');
  const m = s.match(/^(\d*)D(\d+)([+-]\d+)?$/);
  if (!m) {
    const n = Number.parseInt(s, 10);
    return new Map([[Number.isFinite(n) ? n : 0, 1]]);
  }
  const count = m[1] ? Number(m[1]) : 1;
  const sides = Number(m[2]);
  const mod = m[3] ? Number(m[3]) : 0;
  let dist: Dist = new Map([[0, 1]]);
  for (let i = 0; i < count; i++) {
    const next: Dist = new Map();
    for (const [v, p] of dist) for (let f = 1; f <= sides; f++) addTo(next, v + f, p / sides);
    dist = next;
  }
  if (mod) dist = new Map([...dist].map(([v, p]) => [v + mod, p]));
  return dist;
}

// ---------- distributions ----------

export type Dist = Map<number, number>;

export function addTo<K>(m: Map<K, number>, k: K, p: number): void {
  m.set(k, (m.get(k) ?? 0) + p);
}

export function expected(d: Dist): number {
  let e = 0;
  for (const [v, p] of d) e += v * p;
  return e;
}

export function probAtLeast(d: Dist, x: number): number {
  let s = 0;
  for (const [v, p] of d) if (v >= x) s += p;
  return s;
}

const FACT = [1];
for (let i = 1; i <= 40; i++) FACT[i] = FACT[i - 1] * i;

/** All ways to put n dice into k bins: yields count vectors. */
function* compositions(n: number, k: number): Generator<number[]> {
  if (k === 1) {
    yield [n];
    return;
  }
  for (let i = n; i >= 0; i--) for (const rest of compositions(n - i, k - 1)) yield [i, ...rest];
}

function multinomial(counts: number[], probs: number[]): number {
  const n = counts.reduce((a, b) => a + b, 0);
  let p = FACT[n];
  counts.forEach((c, i) => {
    p = (p / FACT[c]) * probs[i] ** c;
  });
  return p;
}

// ---------- attack dice engine (KT21 / KT24) ----------

export type RerollMode = 'none' | 'balanced' | 'ceaseless-ones' | 'ceaseless-face' | 'relentless';

export interface AttackDiceSpec {
  attacks: number;
  /** Success on this unmodified-or-better roll (2..6, worse when injured). */
  hit: number;
  /** Critical on this unmodified roll or better (6, or 5 with Lethal 5+). */
  critOn?: number;
  normalDmg: number;
  critDmg: number;
  reroll?: RerollMode;
  /** KT24 Accurate x: retain x normal successes without rolling them. */
  accurate?: number;
  /** If any crit is retained, one normal becomes a crit. */
  rending?: boolean;
  /** KT24 Severe: if no crit is retained, one normal becomes a crit. */
  severe?: boolean;
  /** KT24 Punishing: if any crit is retained, one fail becomes a normal. */
  punishing?: boolean;
  /** KT21 MW x: x mortal wounds per retained crit (unblockable). */
  mortalPerCrit?: number;
  /** KT24 Devastating x: x damage per retained crit (unblockable). */
  devastating?: number;
}

export interface DefenceDiceSpec {
  dice: number;
  save: number;
  critOn?: number;
  /** Normal saves retained without rolling (cover). They count against the dice pool. */
  coverSaves?: number;
  /** Fewer defence dice (KT21 APx, KT24 Piercing x). */
  piercing?: number;
  /** Fewer defence dice only when the attacker retained a crit (KT21 Px, KT24 Piercing Crits x). */
  piercingCrits?: number;
  /** Obscured target (KT24): the attacker discards one success and crits count as normal successes. */
  obscured?: 'discard-and-downgrade';
}

type Cls = 0 | 1 | 2; // fail, normal, crit

/** A 6 is always a critical and a 1 always fails. A lower `critOn` only turns successes into criticals, never a failed roll. */
function faceClass(face: number, hit: number, critOn: number): Cls {
  if (face === 6) return 2;
  if (face === 1 || face < hit) return 0;
  return face >= critOn ? 2 : 1;
}

function classProbs(hit: number, critOn: number): [number, number, number] {
  const p: [number, number, number] = [0, 0, 0];
  for (let f = 1; f <= 6; f++) p[faceClass(f, hit, critOn)] += 1 / 6;
  return p;
}

/** Distribution of (fail, normal, crit) counts for k independent dice. key = "f,n,c" */
function classCountDist(k: number, probs: [number, number, number]): Map<string, number> {
  const out = new Map<string, number>();
  for (const v of compositions(k, 3)) addTo(out, v.join(','), multinomial(v, probs));
  return out;
}

/** Distribution over attack results after rerolls and dice-modifying rules. key = "normal,crit,fail" */
export function attackResults(spec: AttackDiceSpec): Map<string, number> {
  const critOn = Math.min(6, Math.max(2, spec.critOn ?? 6));
  const hit = Math.min(7, Math.max(2, spec.hit));
  const accurate = Math.min(spec.accurate ?? 0, spec.attacks);
  const rolled = spec.attacks - accurate;
  const reroll = spec.reroll ?? 'none';
  const probs = classProbs(hit, critOn);
  const rerollCache = new Map<number, Map<string, number>>();
  const rerollDist = (k: number) => {
    let d = rerollCache.get(k);
    if (!d) rerollCache.set(k, (d = classCountDist(k, probs)));
    return d;
  };
  const raw = new Map<string, number>();
  for (const faces of compositions(rolled, 6)) {
    // faces[i] = number of dice showing (6 - i)
    const p = multinomial(faces, [1 / 6, 1 / 6, 1 / 6, 1 / 6, 1 / 6, 1 / 6]);
    if (p === 0) continue;
    const counts: [number, number, number] = [0, 0, 0];
    const failFaces: { face: number; n: number }[] = [];
    faces.forEach((n, i) => {
      const face = 6 - i;
      const cls = faceClass(face, hit, critOn);
      counts[cls] += n;
      if (cls === 0 && n > 0) failFaces.push({ face, n });
    });
    let k = 0;
    if (reroll === 'relentless') k = counts[0];
    else if (reroll === 'balanced') k = counts[0] > 0 ? 1 : 0;
    else if (reroll === 'ceaseless-ones') k = failFaces.find((x) => x.face === 1)?.n ?? 0;
    else if (reroll === 'ceaseless-face') k = failFaces.reduce((m, x) => Math.max(m, x.n), 0);
    if (k === 0) {
      addTo(raw, `${counts[1]},${counts[2]},${counts[0]}`, p);
      continue;
    }
    for (const [key, q] of rerollDist(k)) {
      const [f, n, c] = key.split(',').map(Number);
      addTo(raw, `${counts[1] + n},${counts[2] + c},${counts[0] - k + f}`, p * q);
    }
  }
  const out = new Map<string, number>();
  for (const [key, p] of raw) {
    let [n, c, f] = key.split(',').map(Number);
    n += accurate;
    const hadCrit = c > 0;
    if (spec.punishing && hadCrit && f > 0) {
      f -= 1;
      n += 1;
    }
    if (spec.severe && !hadCrit && n > 0) {
      n -= 1;
      c += 1;
    } else if (spec.rending && hadCrit && n > 0) {
      n -= 1;
      c += 1;
    }
    addTo(out, `${n},${c},${f}`, p);
  }
  return out;
}

/** Distribution over (normalSaves, critSaves). key = "ns,cs" */
export function defenceResults(def: DefenceDiceSpec, attackerHasCrit: boolean): Map<string, number> {
  // Two values of the same rule don't add up: the higher one counts
  const removed = Math.max(def.piercing ?? 0, attackerHasCrit ? def.piercingCrits ?? 0 : 0);
  const dice = Math.max(0, def.dice - removed);
  const cover = Math.min(def.coverSaves ?? 0, dice);
  const probs = classProbs(def.save, def.critOn ?? 6);
  const out = new Map<string, number>();
  for (const [key, p] of classCountDist(dice - cover, probs)) {
    const [, n, c] = key.split(',').map(Number);
    addTo(out, `${n + cover},${c}`, p);
  }
  return out;
}

/** Defender allocates saves to minimise damage. */
export function allocateSaves(normals: number, crits: number, ns: number, cs: number, nd: number, cd: number): number {
  let best = Infinity;
  for (let x = 0; x <= Math.min(cs, crits); x++) {
    const csLeft = cs - x;
    for (let y = 0; y <= Math.min(Math.floor(ns / 2), crits - x); y++) {
      const nsLeft = ns - 2 * y;
      const critsLeft = crits - x - y;
      const normalsLeft = Math.max(0, normals - csLeft - nsLeft);
      best = Math.min(best, critsLeft * cd + normalsLeft * nd);
    }
  }
  return best === Infinity ? normals * nd + crits * cd : best;
}

export interface ShootResult {
  dist: Dist;
  expected: number;
  /** Probability that at least `wounds` damage is dealt. */
  pAtLeast: (wounds: number) => number;
}

export function resolveShooting(att: AttackDiceSpec, def: DefenceDiceSpec): ShootResult {
  const dist: Dist = new Map();
  // KT24 obscured: crits are retained as normals and can't be changed back, so rules that need a crit do nothing.
  const downgraded = def.obscured === 'discard-and-downgrade';
  for (const [key, p] of attackResults(downgraded ? { ...att, rending: false, severe: false, punishing: false } : att)) {
    let [n, c] = key.split(',').map(Number);
    if (downgraded) {
      n = Math.max(0, n + c - 1);
      c = 0;
    }
    const unblockable = c * unblockablePerCrit(att);
    for (const [dk, q] of defenceResults(def, c > 0)) {
      const [ns, cs] = dk.split(',').map(Number);
      const dmg = allocateSaves(n, c, ns, cs, att.normalDmg, att.critDmg) + unblockable;
      addTo(dist, dmg, p * q);
    }
  }
  return { dist, expected: expected(dist), pAtLeast: (w) => probAtLeast(dist, w) };
}

// ---------- fight (KT21 / KT24) Monte Carlo ----------

/** An attack profile plus what matters in a fight. Shock (KT24) and Stun (KT21) are left out of the estimate. */
export interface FighterSpec extends AttackDiceSpec {
  wounds: number;
  /** The opponent can only block with crits. */
  brutal?: boolean;
}

export interface FightEstimate {
  attackerExpectedDamage: number;
  defenderExpectedDamage: number;
  pDefenderIncapacitated: number;
  pAttackerIncapacitated: number;
}

/** Sampler over the exact attack results, so fights use the same re-rolls and dice rules as shooting. */
function attackSampler(spec: AttackDiceSpec): (rng: Rng) => { n: number; c: number } {
  let total = 0;
  const table = [...attackResults(spec)].map(([key, p]) => {
    const [n, c] = key.split(',').map(Number);
    return { n, c, upTo: (total += p) };
  });
  return (rng) => {
    const x = rng() * total;
    const { n, c } = table.find((t) => x < t.upTo) ?? table[table.length - 1];
    return { n, c };
  };
}

/** Damage each retained crit does straight away, whatever is blocked. */
function unblockablePerCrit(spec: AttackDiceSpec): number {
  return (spec.mortalPerCrit ?? 0) + (spec.devastating ?? 0);
}

/** Greedy alternating strike/block simulation: strike if it kills or no useful block, else block the best enemy die. */
export function simulateFight(att: FighterSpec, def: FighterSpec, runs = 4000, rng: Rng = mulberry32(12345)): FightEstimate {
  let dmgA = 0, dmgD = 0, killD = 0, killA = 0;
  const rollA = attackSampler(att);
  const rollD = attackSampler(def);
  for (let r = 0; r < runs; r++) {
    const a = rollA(rng);
    const d = rollD(rng);
    let wA = att.wounds - d.c * unblockablePerCrit(def);
    let wD = def.wounds - a.c * unblockablePerCrit(att);
    let turn: 'a' | 'd' = 'a';
    while ((a.n + a.c > 0 || d.n + d.c > 0) && wA > 0 && wD > 0) {
      const me = turn === 'a' ? a : d;
      const them = turn === 'a' ? d : a;
      const meSpec = turn === 'a' ? att : def;
      const themSpec = turn === 'a' ? def : att;
      const themW = turn === 'a' ? wD : wA;
      if (me.n + me.c === 0) {
        turn = turn === 'a' ? 'd' : 'a';
        continue;
      }
      const strikeDmg = me.c > 0 ? meSpec.critDmg : meSpec.normalDmg;
      const canBlockCrit = me.c > 0 && them.c > 0;
      const canBlockNormal = them.n > 0 && me.n > 0 && !themSpec.brutal;
      const threat = them.c * themSpec.critDmg + them.n * themSpec.normalDmg;
      const myW = turn === 'a' ? wA : wD;
      let action: 'strike' | 'blockCrit' | 'blockNormal' = 'strike';
      if (strikeDmg < themW && threat >= myW) {
        if (canBlockCrit) action = 'blockCrit';
        else if (canBlockNormal) action = 'blockNormal';
      }
      if (action === 'strike') {
        if (me.c > 0) me.c--;
        else me.n--;
        if (turn === 'a') wD -= strikeDmg;
        else wA -= strikeDmg;
      } else if (action === 'blockCrit') {
        me.c--;
        them.c--;
      } else {
        me.n--;
        them.n--;
      }
      turn = turn === 'a' ? 'd' : 'a';
    }
    dmgD += def.wounds - Math.max(0, wD);
    dmgA += att.wounds - Math.max(0, wA);
    if (wD <= 0) killD++;
    if (wA <= 0) killA++;
  }
  return {
    attackerExpectedDamage: dmgD / runs,
    defenderExpectedDamage: dmgA / runs,
    pDefenderIncapacitated: killD / runs,
    pAttackerIncapacitated: killA / runs,
  };
}
