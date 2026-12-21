import { describe, expect, it } from 'vitest';
import { findPrs, type HistorySet } from './analysis';
import { recomputeRelativeWeights } from './prescription';
import { formatSetCompact, summarizeSets } from './setFormat';
import { formatSetNumber, numberSets, setsForSide, sidesFor } from './sides';
import type { SetSide } from './types';

const L = { side: 'left' as const };
const R = { side: 'right' as const };

describe('unilaterala set', () => {
  it('delar upp i vänster och höger bara för unilaterala övningar', () => {
    expect(sidesFor(true)).toEqual(['left', 'right']);
    expect(sidesFor(undefined)).toEqual([undefined]);
  });

  it('numrerar per sida', () => {
    expect(numberSets([L, R, L, R])).toEqual([1, 1, 2, 2]);
    expect(numberSets([{}, {}])).toEqual([1, 2]);
    expect(formatSetNumber(2, 'right')).toBe('2H');
    expect(formatSetNumber(2, undefined)).toBe('2');
  });

  it('hämtar förslag från samma sida, annars från det som finns', () => {
    const l = { ...L, w: 20 };
    const r = { ...R, w: 18 };
    const plain = { side: undefined, w: 40 };
    expect(setsForSide([l, r], 'right')).toEqual([r]);
    expect(setsForSide([plain], 'left')).toEqual([plain]);
    expect(setsForSide([l, r], undefined)).toEqual([l]);
    expect(setsForSide([], 'left')).toEqual([]);
  });

  it('sammanfattar lika sidor kort och olika sidor var för sig', () => {
    const set = (side: SetSide, reps: number) => ({ side, weightKg: 20, reps });
    expect(formatSetCompact(set('left', 10))).toBe('20 × 10 V');
    expect(summarizeSets([set('left', 10), set('right', 10), set('left', 10), set('right', 10)])).toBe('2 × 20 × 10 per sida');
    expect(summarizeSets([set('left', 10), set('right', 8)])).toBe('V: 20 × 10 · H: 20 × 8');
  });

  it('räknar backoff-vikter från samma sida', () => {
    const sets = [
      { ...L, id: 'l1', position: 0, weightKg: 100, planned: { group: 0 } },
      { ...R, id: 'r1', position: 1, weightKg: 80, planned: { group: 0 } },
      { ...L, id: 'l2', position: 2, planned: { group: 1, relativePercent: -10 } },
      { ...R, id: 'r2', position: 3, planned: { group: 1, relativePercent: -10 } },
    ];
    expect(recomputeRelativeWeights(sets, 0, 2.5)).toEqual([
      { id: 'l2', weightKg: 90 },
      { id: 'r2', weightKg: 72.5 },
    ]);
  });

  it('jämför rekord mot samma sida', () => {
    const h = (id: string, startedAt: number, side: SetSide, weightKg: number): HistorySet => ({
      workoutId: String(startedAt),
      startedAt,
      set: { id, workoutExerciseId: 'we', position: 0, weightKg, reps: 10, side, countsInVolume: true, completedAt: 1 },
    });
    const previous = [h('a', 1, 'left', 30), h('b', 1, 'right', 20)];
    const prs = findPrs(previous, [h('c', 2, 'left', 25), h('d', 2, 'right', 25)]);
    expect([...prs.keys()]).toEqual(['d']);
  });
});
