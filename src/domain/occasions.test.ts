import { describe, expect, it } from 'vitest';
import { compareSets, latestOnWeekday, occasionTotals, weekdaysIn } from './occasions';
import type { WorkoutSet } from './types';

/** December 2026: den 14:e och 21:a är måndagar. */
const on = (day: number) => ({ startedAt: new Date(2026, 11, day, 18).getTime() });
const set = (id: string, weightKg: number, reps: number, extra: Partial<WorkoutSet> = {}): WorkoutSet => ({
  id,
  workoutExerciseId: 'we',
  position: 0,
  weightKg,
  reps,
  countsInVolume: true,
  completedAt: 1,
  ...extra,
});

describe('tillfällen', () => {
  it('hittar veckodagarna och det senaste tillfället per dag', () => {
    const [lastMon, lastWed, mon, tue] = [on(14), on(16), on(21), on(22)];
    const all = [tue, lastWed, lastMon, mon];
    expect(weekdaysIn(all)).toEqual([0, 1, 2]);
    expect(latestOnWeekday(all, 0)).toBe(mon);
    expect(latestOnWeekday(all, 2)).toBe(lastWed);
    expect(latestOnWeekday(all, 4)).toBeUndefined();
  });

  it('summerar ett tillfälle', () => {
    const t = occasionTotals([set('1', 100, 5), set('2', 60, 10, { countsInVolume: false })]);
    expect(t).toMatchObject({ heaviestKg: 100, volumeKg: 500, reps: 15 });
    expect(occasionTotals([])).toEqual({ bestE1rm: undefined, heaviestKg: undefined, volumeKg: 0, reps: 0 });
  });

  it('parar ihop set även när antalet skiljer sig', () => {
    const rows = compareSets([set('a1', 100, 5)], [set('b1', 105, 5), set('b2', 95, 5)]);
    expect(rows.map((r) => [r.label, r.a?.id, r.b?.id])).toEqual([
      ['1', 'a1', 'b1'],
      ['2', undefined, 'b2'],
    ]);
  });

  it('parar ihop unilaterala set per sida', () => {
    const left = { side: 'left' as const };
    const right = { side: 'right' as const };
    const rows = compareSets(
      [set('l1', 20, 10, left), set('l2', 20, 10, left)],
      [set('L1', 22, 10, left), set('R1', 20, 10, right)],
    );
    expect(rows.map((r) => [r.label, r.a?.id, r.b?.id])).toEqual([
      ['1V', 'l1', 'L1'],
      ['1H', undefined, 'R1'],
      ['2V', 'l2', undefined],
    ]);
  });
});
