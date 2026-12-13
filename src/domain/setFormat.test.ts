import { describe, expect, it } from 'vitest';
import { formatSetCompact, summarizeSets } from './setFormat';

describe('setformatering', () => {
  it('visar vikt, reps och intensitet', () => {
    expect(formatSetCompact({ weightKg: 142.5, reps: 3, intensityKind: 'rpe', intensityValue: 8.5 })).toBe('142,5 × 3 @8,5');
    expect(formatSetCompact({ weightKg: 100, reps: 5, intensityKind: 'rir', intensityValue: 2 })).toBe('100 × 5 2 RIR');
    expect(formatSetCompact({ reps: 10 })).toBe('– × 10');
  });

  it('slår ihop likadana set i följd', () => {
    const top = { weightKg: 180, reps: 1, intensityKind: 'rpe' as const, intensityValue: 8 };
    const backoff = { weightKg: 160, reps: 4, intensityKind: 'rpe' as const, intensityValue: 7 };
    expect(summarizeSets([top, backoff, backoff, backoff])).toBe('180 × 1 @8, 3 × 160 × 4 @7');
  });
});
