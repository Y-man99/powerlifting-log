import { describe, expect, it } from 'vitest';
import {
  applyRelative,
  expandSetGroups,
  formatLoad,
  adjustRange,
  formatPlannedSnapshot,
  formatRange,
  toggleRange,
  formatSetGroup,
  recomputeRelativeWeights,
  roundToStep,
} from './prescription';
import type { PlannedSetGroup } from './types';

const group = (over: Partial<PlannedSetGroup>): PlannedSetGroup => ({
  id: 'g',
  plannedExerciseId: 'pe',
  position: 0,
  setCount: 3,
  reps: 5,
  load: { kind: 'none' },
  ...over,
});

describe('planerade set', () => {
  it('formaterar grupper', () => {
    expect(formatSetGroup(group({ intensityKind: 'rpe', intensityValue: 8 }))).toBe('3 × 5 @ RPE 8');
    expect(formatSetGroup(group({ setCount: 4, reps: 4, load: { kind: 'relative', value: -10 } }))).toBe(
      '4 × 4 · −10 %',
    );
    expect(formatSetGroup(group({ load: { kind: 'kg', value: 102.5 } }))).toBe('3 × 5 · 102,5 kg');
    expect(formatLoad({ kind: 'percent', value: 80 })).toBe('80 %');
    expect(formatLoad({ kind: 'relative', value: 5 })).toBe('+5 %');
  });

  it('avrundar till närmaste viktsteg', () => {
    expect(roundToStep(161.9, 2.5)).toBe(162.5);
    expect(roundToStep(101.2, 1.25)).toBe(101.25);
    expect(applyRelative(180, -10)).toBe(162.5);
    expect(applyRelative(200, -10)).toBe(180);
  });

  it('gör om "1 @ RPE 8, sedan 4 × 4 @ −10 %" till fem set', () => {
    const sets = expandSetGroups([
      group({ id: 'b', position: 1, setCount: 4, reps: 4, load: { kind: 'relative', value: -10 } }),
      group({ id: 'a', position: 0, setCount: 1, reps: 1, intensityKind: 'rpe', intensityValue: 8 }),
    ]);
    expect(sets).toHaveLength(5);
    expect(sets[0]).toEqual({
      reps: 1,
      intensityKind: 'rpe',
      intensityValue: 8,
      planned: { group: 0, reps: 1, intensityKind: 'rpe', intensityValue: 8 },
    });
    expect(sets[4]).toEqual({ reps: 4, planned: { group: 1, reps: 4, relativePercent: -10 } });
    expect(formatPlannedSnapshot(sets[0]!.planned)).toBe('1 @ RPE 8');
  });

  it('fyller i fast vikt som förslag', () => {
    const [set] = expandSetGroups([group({ setCount: 1, load: { kind: 'kg', value: 140 } })]);
    expect(set?.weightKg).toBe(140);
    expect(set?.planned.weightKg).toBe(140);
  });
});

describe('backoff-set (relativ vikt)', () => {
  const sets = [
    { id: 'top', position: 0, weightKg: 180, completedAt: 1, planned: { group: 0 } },
    { id: 'b1', position: 1, weightKg: undefined, planned: { group: 1, relativePercent: -10 } },
    { id: 'b2', position: 2, weightKg: undefined, planned: { group: 1, relativePercent: -10 } },
    { id: 'b3', position: 3, weightKg: 150, completedAt: 2, planned: { group: 1, relativePercent: -10 } },
  ];

  it('räknar ut backoff-vikten från toppsetet', () => {
    expect(recomputeRelativeWeights(sets, 0, 2.5)).toEqual([
      { id: 'b1', weightKg: 162.5 },
      { id: 'b2', weightKg: 162.5 },
    ]);
  });

  it('rör inte avbockade set', () => {
    const changes = recomputeRelativeWeights(sets, 0, 2.5);
    expect(changes.find((c) => c.id === 'b3')).toBeUndefined();
  });

  it('skriver inte över när du själv ändrar ett backoff-set', () => {
    expect(recomputeRelativeWeights(sets, 1, 2.5)).toEqual([]);
  });

  it('kedjar flera relativa grupper', () => {
    const chain = [
      { id: 'a', position: 0, weightKg: 200, planned: { group: 0 } },
      { id: 'b', position: 1, weightKg: undefined, planned: { group: 1, relativePercent: -10 } },
      { id: 'c', position: 2, weightKg: undefined, planned: { group: 2, relativePercent: -10 } },
    ];
    expect(recomputeRelativeWeights(chain, 0, 2.5)).toEqual([
      { id: 'b', weightKg: 180 },
      { id: 'c', weightKg: 162.5 },
    ]);
  });

  it('ignorerar set från fria pass', () => {
    expect(recomputeRelativeWeights([{ id: 'x', position: 0, weightKg: 100 }], 0, 2.5)).toEqual([]);
  });
});

describe('intervall (8–10 reps, 3–4 set)', () => {
  it('formaterar intervall', () => {
    expect(formatSetGroup(group({ setCount: 3, setCountMax: 4, reps: 8, repsMax: 10, intensityKind: 'rpe', intensityValue: 8 }))).toBe(
      '3–4 × 8–10 @ RPE 8',
    );
    expect(formatRange(5, undefined)).toBe('5');
  });

  it('skapar det lägre antalet set och föreslår det lägre antalet reps', () => {
    const sets = expandSetGroups([group({ setCount: 3, setCountMax: 4, reps: 8, repsMax: 10 })]);
    expect(sets).toHaveLength(3);
    expect(sets[0]?.reps).toBe(8);
    expect(formatPlannedSnapshot(sets[0]!.planned)).toBe('8–10');
  });

  it('håller intervallet giltigt när ändarna ändras', () => {
    expect(adjustRange({ min: 8, max: 10 }, 'min', 1)).toEqual({ min: 9, max: 10 });
    expect(adjustRange({ min: 9, max: 10 }, 'min', 1)).toEqual({ min: 10, max: 11 });
    expect(adjustRange({ min: 8, max: 9 }, 'max', -1)).toEqual({ min: 8, max: 9 });
    expect(adjustRange({ min: 1, max: 3 }, 'min', -1)).toEqual({ min: 1, max: 3 });
    expect(adjustRange({ min: 5 }, 'min', 2)).toEqual({ min: 7 });
  });

  it('slår på och av intervall', () => {
    expect(toggleRange({ min: 8 }, 2)).toEqual({ min: 8, max: 10 });
    expect(toggleRange({ min: 8, max: 10 }, 2)).toEqual({ min: 8 });
  });
});
