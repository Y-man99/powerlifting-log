/**
 * Volym = vikt × reps, summerat över set.
 *
 * Ett set räknas bara om det är avbockat (utfört), har vikt och reps,
 * och inte är urkryssat från volymen (t.ex. uppvärmning).
 */
import type { WorkoutSet } from './types';

type VolumeSet = Pick<WorkoutSet, 'weightKg' | 'reps' | 'countsInVolume' | 'completedAt'>;

export function setVolume(set: VolumeSet): number {
  if (set.completedAt === undefined || !set.countsInVolume) return 0;
  const weight = set.weightKg ?? 0;
  const reps = set.reps ?? 0;
  if (weight <= 0 || reps <= 0) return 0;
  return weight * reps;
}

export function totalVolume(sets: readonly VolumeSet[]): number {
  return sets.reduce((sum, s) => sum + setVolume(s), 0);
}

export function completedSetCount(sets: readonly Pick<WorkoutSet, 'completedAt'>[]): number {
  return sets.filter((s) => s.completedAt !== undefined).length;
}
