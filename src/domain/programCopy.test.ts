import { describe, expect, it } from 'vitest';
import { copyDayTrees, type DayTree } from './programCopy';

let counter = 0;
const newId = () => `new-${++counter}`;

const tree = (dayNumber: number, exercises: DayTree['exercises'] = []): DayTree => ({
  day: { id: `d${dayNumber}`, programId: 'p1', dayNumber, name: `Dag ${dayNumber}` },
  exercises,
});

describe('kopiera programdagar', () => {
  it('kopierar en vecka till slutet med nya id:n och rätt dagnummer', () => {
    counter = 0;
    const week = [
      tree(1, [
        {
          plannedExercise: { id: 'pe1', programDayId: 'd1', exerciseId: 'squat', position: 0, notes: 'Bälte' },
          groups: [
            {
              id: 'g1',
              plannedExerciseId: 'pe1',
              position: 0,
              setCount: 3,
              reps: 5,
              intensityKind: 'rpe',
              intensityValue: 8,
              load: { kind: 'none' },
            },
          ],
        },
      ]),
      tree(2),
      tree(7),
    ];
    const copy = copyDayTrees(week, 'p1', 8, newId);

    expect(copy.days.map((d) => d.dayNumber)).toEqual([8, 9, 10]);
    expect(copy.days.map((d) => d.name)).toEqual(['Dag 1', 'Dag 2', 'Dag 7']);
    expect(copy.plannedExercises).toHaveLength(1);
    expect(copy.plannedExercises[0]).toMatchObject({ exerciseId: 'squat', notes: 'Bälte', programDayId: copy.days[0]!.id });
    expect(copy.plannedSetGroups[0]).toMatchObject({
      setCount: 3,
      reps: 5,
      intensityValue: 8,
      plannedExerciseId: copy.plannedExercises[0]!.id,
    });

    const allIds = [...copy.days, ...copy.plannedExercises, ...copy.plannedSetGroups].map((r) => r.id);
    expect(new Set(allIds).size).toBe(allIds.length);
    expect(allIds.every((id) => id.startsWith('new-'))).toBe(true);
  });

  it('kan kopiera till ett annat program', () => {
    const copy = copyDayTrees([tree(1)], 'p2', 1, newId);
    expect(copy.days[0]).toMatchObject({ programId: 'p2', dayNumber: 1 });
  });

  it('ändrar inte originalet', () => {
    const original = [tree(1)];
    copyDayTrees(original, 'p2', 5, newId);
    expect(original[0]!.day).toEqual({ id: 'd1', programId: 'p1', dayNumber: 1, name: 'Dag 1' });
  });
});
