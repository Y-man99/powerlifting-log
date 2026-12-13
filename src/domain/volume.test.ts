import { describe, expect, it } from 'vitest';
import type { WorkoutSet } from './types';
import { completedSetCount, setVolume, totalVolume } from './volume';

const done = { completedAt: 1, countsInVolume: true };

describe('volym', () => {
  it('är vikt × reps för ett utfört set', () => {
    expect(setVolume({ ...done, weightKg: 100, reps: 5 })).toBe(500);
    expect(setVolume({ ...done, weightKg: 102.5, reps: 3 })).toBe(307.5);
  });

  it('räknar inte set som inte är avbockade', () => {
    expect(setVolume({ weightKg: 100, reps: 5, countsInVolume: true })).toBe(0);
  });

  it('räknar inte set som är urkryssade från volymen (uppvärmning)', () => {
    expect(setVolume({ ...done, countsInVolume: false, weightKg: 60, reps: 5 })).toBe(0);
  });

  it('räknar inte set utan vikt eller reps', () => {
    expect(setVolume({ ...done, reps: 10 })).toBe(0);
    expect(setVolume({ ...done, weightKg: 100 })).toBe(0);
    expect(setVolume({ ...done, weightKg: 100, reps: 0 })).toBe(0);
  });

  it('summerar set × reps × vikt', () => {
    const sets: Pick<WorkoutSet, 'weightKg' | 'reps' | 'countsInVolume' | 'completedAt'>[] = [
      { ...done, weightKg: 60, reps: 5, countsInVolume: false }, // uppvärmning
      { ...done, weightKg: 150, reps: 3 },
      { ...done, weightKg: 140, reps: 5 },
      { ...done, weightKg: 140, reps: 5 },
      { weightKg: 140, reps: 5, countsInVolume: true }, // ej utfört
    ];
    expect(totalVolume(sets)).toBe(150 * 3 + 140 * 5 * 2);
    expect(completedSetCount(sets)).toBe(4);
  });

  it('ger 0 för en tom lista', () => {
    expect(totalVolume([])).toBe(0);
  });
});
