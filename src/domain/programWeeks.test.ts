import { describe, expect, it } from 'vitest';
import { shiftRange } from './prescription';
import { buildSlot, copyField, mixedFields, slotOf } from './programWeeks';
import type { PlannedSetGroup } from './types';

const group = (id: string, extra: Partial<PlannedSetGroup> = {}): PlannedSetGroup => ({
  id,
  plannedExerciseId: 'pe',
  position: 0,
  setCount: 1,
  reps: 3,
  load: { kind: 'none' },
  ...extra,
});

const day = (dayNumber: number, exerciseIds: string[], done = false) => ({
  day: { id: `d${dayNumber}`, programId: 'p', dayNumber },
  doneWorkouts: done ? [{}] : [],
  exercises: exerciseIds.map((exerciseId, position) => ({
    plannedExercise: { id: `${dayNumber}-${position}`, programDayId: `d${dayNumber}`, exerciseId, position },
    groups: [group(`g${dayNumber}-${position}`)],
  })),
});

const ids = (slot: ReturnType<typeof buildSlot<ReturnType<typeof day>['exercises'][number]>>) =>
  slot.exercises.map((e) => [e.key, e.cells.map((c) => c?.plannedExercise.id)]);

describe('samma dag i alla veckor', () => {
  it('hittar dagens plats i veckan', () => {
    expect([1, 7, 8, 15, 21].map(slotOf)).toEqual([1, 7, 1, 1, 7]);
  });

  it('ställer upp veckorna och parar ihop övningarna', () => {
    const slot = buildSlot([day(1, ['bench', 'row']), day(2, ['squat']), day(8, ['row', 'bench']), day(15, ['bench'])], 1);
    expect(slot.weeks.map((w) => [w.week, w.day.id])).toEqual([[1, 'd1'], [2, 'd8'], [3, 'd15']]);
    expect(ids(slot)).toEqual([
      ['bench#0', ['1-0', '8-1', '15-0']],
      ['row#0', ['1-1', '8-0', undefined]],
    ]);
  });

  it('håller isär samma övning två gånger samma dag', () => {
    expect(ids(buildSlot([day(1, ['bench', 'bench']), day(8, ['bench'])], 1))).toEqual([
      ['bench#0', ['1-0', '8-0']],
      ['bench#1', ['1-1', undefined]],
    ]);
  });

  it('följer ordningen i den första veckan som inte är gjord', () => {
    const slot = buildSlot([day(1, ['bench', 'row'], true), day(8, ['row', 'bench'])], 1);
    expect(slot.exercises.map((e) => e.key)).toEqual(['row#0', 'bench#0']);
    expect(slot.weeks.map((w) => w.isDone)).toEqual([true, false]);
  });
});

describe('ändra ett fält i alla veckor', () => {
  const w1 = group('1', { intensityKind: 'rpe', intensityValue: 7 });
  const w2 = group('2', { reps: 5, repsMax: 8, intensityKind: 'rpe', intensityValue: 8 });

  it('kopierar bara fältet och lämnar RPE i fred', () => {
    expect(copyField(w1, w2, 'reps')).toEqual(group('2', { intensityKind: 'rpe', intensityValue: 8 }));
  });

  it('hittar fälten som skiljer sig', () => {
    expect(mixedFields([w1, w2])).toEqual(['reps', 'intensity']);
    expect(mixedFields([w1])).toEqual([]);
  });

  it('flyttar ett helt intervall', () => {
    expect(shiftRange({ min: 8, max: 10 }, 1)).toEqual({ min: 9, max: 11 });
    expect(shiftRange({ min: 1, max: 3 }, -1)).toEqual({ min: 1, max: 3 });
    expect(shiftRange({ min: 3 }, -1)).toEqual({ min: 2 });
  });
});
