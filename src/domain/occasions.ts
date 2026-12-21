/**
 * Tillfällen: en övning i ett avslutat pass, med seten som blev gjorda.
 * Här väljs tillfällen per veckodag, och två tillfällen jämförs set för set.
 */
import { setOneRm } from './e1rm';
import { toIsoDate } from './format';
import { weekdayIndex } from './schedule';
import { formatSetNumber, numberSets, SIDES } from './sides';
import type { WorkoutSet } from './types';
import { totalVolume } from './volume';

/** Veckodagen (lokal tid) för en tidpunkt: 0 = måndag … 6 = söndag. */
export function weekdayOf(ms: number): number {
  return weekdayIndex(toIsoDate(ms));
}

/** Veckodagarna som förekommer, i ordning måndag till söndag. */
export function weekdaysIn(occasions: readonly { startedAt: number }[]): number[] {
  return [...new Set(occasions.map((o) => weekdayOf(o.startedAt)))].sort((a, b) => a - b);
}

/** Det senaste tillfället på en viss veckodag. */
export function latestOnWeekday<T extends { startedAt: number }>(occasions: readonly T[], weekday: number): T | undefined {
  return occasions
    .filter((o) => weekdayOf(o.startedAt) === weekday)
    .reduce<T | undefined>((best, o) => (best && best.startedAt >= o.startedAt ? best : o), undefined);
}

export interface OccasionTotals {
  bestE1rm: number | undefined;
  heaviestKg: number | undefined;
  volumeKg: number;
  reps: number;
}

export function occasionTotals(sets: readonly WorkoutSet[]): OccasionTotals {
  const max = (values: (number | undefined)[]) => {
    const known = values.filter((v) => v !== undefined);
    return known.length > 0 ? Math.max(...known) : undefined;
  };
  return {
    bestE1rm: max(sets.map((s) => setOneRm(s))),
    heaviestKg: max(sets.map((s) => s.weightKg)),
    volumeKg: totalVolume(sets),
    reps: sets.reduce((sum, s) => sum + (s.reps ?? 0), 0),
  };
}

export interface ComparedSet {
  /** "1", "1V" eller "1H". */
  label: string;
  a?: WorkoutSet;
  b?: WorkoutSet;
}

/** Parar ihop set 1 med set 1, 2 med 2 osv. Unilaterala set paras per sida. */
export function compareSets(a: readonly WorkoutSet[], b: readonly WorkoutSet[]): ComparedSet[] {
  const rows = new Map<string, ComparedSet & { n: number; side: number }>();
  const add = (sets: readonly WorkoutSet[], key: 'a' | 'b') => {
    const numbers = numberSets(sets);
    sets.forEach((set, i) => {
      const n = numbers[i]!;
      const label = formatSetNumber(n, set.side);
      const row = rows.get(label) ?? { label, n, side: set.side ? SIDES.indexOf(set.side) : -1 };
      rows.set(label, { ...row, [key]: set });
    });
  };
  add(a, 'a');
  add(b, 'b');
  return [...rows.values()]
    .sort((x, y) => x.n - y.n || x.side - y.side)
    .map((r) => ({ label: r.label, a: r.a, b: r.b }));
}
