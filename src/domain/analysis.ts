/**
 * Analys av historiken för en övning: e1RM över tid, volym per vecka och
 * personliga rekord. Rena funktioner – databasen hämtar setet, det här räknar.
 *
 * Bara avbockade set med vikt och reps räknas.
 */
import { setOneRm } from './e1rm';
import { addDays, weekdayIndex } from './schedule';
import { toIsoDate } from './format';
import { setVolume } from './volume';
import type { SetSide, WorkoutSet } from './types';

/** Ett set med tidpunkten för passet det gjordes i. */
export interface HistorySet {
  set: WorkoutSet;
  workoutId: string;
  /** Passets starttid (ms). */
  startedAt: number;
}

function isUsable(s: WorkoutSet): s is WorkoutSet & { weightKg: number; reps: number } {
  return s.completedAt !== undefined && (s.weightKg ?? 0) > 0 && (s.reps ?? 0) > 0;
}

/** Kronologisk ordning: passets start, sedan setets position. */
function chronological(a: HistorySet, b: HistorySet): number {
  return a.startedAt - b.startedAt || a.set.position - b.set.position;
}

// ---------------------------------------------------------------------------
// Över tid
// ---------------------------------------------------------------------------

export interface E1rmPoint {
  workoutId: string;
  startedAt: number;
  /** Bästa e1RM i passet. */
  e1rm: number;
  /** Setet som gav det bästa e1RM:et. */
  set: WorkoutSet;
}

/** Bästa e1RM per pass, äldst först. */
export function e1rmSeries(history: readonly HistorySet[]): E1rmPoint[] {
  const byWorkout = new Map<string, E1rmPoint>();
  for (const h of history) {
    if (!isUsable(h.set)) continue;
    const e1rm = setOneRm(h.set);
    if (e1rm === undefined) continue;
    const best = byWorkout.get(h.workoutId);
    if (!best || e1rm > best.e1rm) byWorkout.set(h.workoutId, { workoutId: h.workoutId, startedAt: h.startedAt, e1rm, set: h.set });
  }
  return [...byWorkout.values()].sort((a, b) => a.startedAt - b.startedAt);
}

/** Måndagen i veckan som innehåller tidpunkten, som 'YYYY-MM-DD' (lokal tid). */
export function weekStart(ms: number): string {
  const day = toIsoDate(ms);
  return addDays(day, -weekdayIndex(day));
}

export interface WeekVolume {
  /** Veckans måndag, 'YYYY-MM-DD'. */
  week: string;
  volumeKg: number;
  sets: number;
}

/**
 * Volym (vikt × reps, bara set som räknas i volym) per vecka, äldst först.
 * Veckor utan träning mellan första och sista veckan tas med som 0.
 */
export function weeklyVolume(history: readonly HistorySet[]): WeekVolume[] {
  const byWeek = new Map<string, WeekVolume>();
  for (const h of history) {
    const volume = setVolume(h.set);
    if (volume <= 0) continue;
    const week = weekStart(h.startedAt);
    const entry = byWeek.get(week) ?? { week, volumeKg: 0, sets: 0 };
    entry.volumeKg += volume;
    entry.sets += 1;
    byWeek.set(week, entry);
  }
  const weeks = [...byWeek.keys()].sort();
  const first = weeks[0];
  const last = weeks.at(-1);
  if (!first || !last) return [];
  const out: WeekVolume[] = [];
  for (let w = first; w <= last; w = addDays(w, 7)) out.push(byWeek.get(w) ?? { week: w, volumeKg: 0, sets: 0 });
  return out;
}

// ---------------------------------------------------------------------------
// Personliga rekord
// ---------------------------------------------------------------------------

export interface RepRecord {
  reps: number;
  weightKg: number;
  /** Antal reps som faktiskt gjordes (kan vara fler än `reps`). */
  actualReps: number;
  workoutId: string;
  startedAt: number;
  /** Vilken sida, för unilaterala övningar. */
  side?: SetSide;
}

/**
 * Tyngsta vikt för minst n reps, för n = 1 … maxReps. Ett set med 150 × 5
 * räknas alltså även som 150 för 1–4 reps, om inget tyngre finns där.
 * Vid lika vikt gäller det första tillfället.
 */
export function repRecords(history: readonly HistorySet[], maxReps = 10): RepRecord[] {
  const sorted = [...history].sort(chronological);
  const out: RepRecord[] = [];
  for (let n = 1; n <= maxReps; n++) {
    let best: RepRecord | undefined;
    for (const h of sorted) {
      if (!isUsable(h.set) || h.set.reps < n) continue;
      if (!best || h.set.weightKg > best.weightKg) {
        best = { reps: n, weightKg: h.set.weightKg, actualReps: h.set.reps, workoutId: h.workoutId, startedAt: h.startedAt, side: h.set.side };
      }
    }
    if (best) out.push(best);
  }
  return out;
}

export type PrKind = 'e1rm' | 'reps';

/**
 * Vilka set i `current` som slår rekord jämfört med `previous` (tidigare
 * historik) och tidigare set i samma pass.
 *
 * - 'reps': tyngre än allt tidigare för minst lika många reps.
 * - 'e1rm': högre e1RM än någonsin tidigare.
 *
 * Utan tidigare historik markeras inget – första gången är inte ett rekord.
 * Unilaterala set jämförs med samma sida (och med äldre set utan sida).
 */
export function findPrs(previous: readonly HistorySet[], current: readonly HistorySet[]): Map<string, PrKind[]> {
  const result = new Map<string, PrKind[]>();
  for (const side of new Set(current.map((h) => h.set.side))) {
    const comparable = previous.filter((h) => !side || !h.set.side || h.set.side === side);
    const sameSide = current.filter((h) => h.set.side === side);
    for (const [id, kinds] of findPrsOneSide(comparable, sameSide)) result.set(id, kinds);
  }
  return result;
}

function findPrsOneSide(previous: readonly HistorySet[], current: readonly HistorySet[]): Map<string, PrKind[]> {
  const result = new Map<string, PrKind[]>();
  const base = previous.filter((h) => isUsable(h.set));
  if (base.length === 0) return result;

  let bestE1rm = Math.max(...base.map((h) => setOneRm(h.set) ?? 0));
  // Tyngsta vikt för exakt r reps; "minst n reps" räknas fram vid jämförelsen.
  const heaviestAtReps = new Map<number, number>();
  const remember = (reps: number, weight: number) =>
    heaviestAtReps.set(reps, Math.max(weight, heaviestAtReps.get(reps) ?? 0));
  for (const h of base) remember(h.set.reps!, h.set.weightKg!);
  const bestForAtLeast = (n: number) => {
    let best = 0;
    for (const [reps, w] of heaviestAtReps) if (reps >= n && w > best) best = w;
    return best;
  };

  for (const h of [...current].sort(chronological)) {
    const s = h.set;
    if (!isUsable(s)) continue;
    const kinds: PrKind[] = [];
    const e1rm = setOneRm(s) ?? 0;
    if (e1rm > bestE1rm + 1e-9) {
      kinds.push('e1rm');
      bestE1rm = e1rm;
    }
    if (s.weightKg > bestForAtLeast(s.reps)) kinds.push('reps');
    remember(s.reps, s.weightKg);
    if (kinds.length > 0) result.set(s.id, kinds);
  }
  return result;
}
