/**
 * Samma dag i alla veckor: dag 1, 8, 15 … visas ihop, så att en övning kan
 * planeras över hela blocket (t.ex. 1 × 3 varje vecka men med olika RPE).
 */
import { compact } from './compact';
import type { PlannedExercise, PlannedSetGroup, ProgramDay } from './types';

/** Det som går att ändra på en rad i planen. Intervall hör ihop med sitt fält. */
export type GroupField = 'sets' | 'reps' | 'intensity' | 'load';
export const GROUP_FIELDS: readonly GroupField[] = ['sets', 'reps', 'intensity', 'load'];

function pick(g: PlannedSetGroup, field: GroupField) {
  switch (field) {
    case 'sets':
      return { setCount: g.setCount, setCountMax: g.setCountMax };
    case 'reps':
      return { reps: g.reps, repsMax: g.repsMax };
    case 'intensity':
      return { intensityKind: g.intensityKind, intensityValue: g.intensityValue };
    case 'load':
      return { load: g.load };
  }
}

/** `to` med ett enda fält hämtat från `from`. Allt annat är oförändrat. */
export function copyField(from: PlannedSetGroup, to: PlannedSetGroup, field: GroupField): PlannedSetGroup {
  return compact({ ...to, ...pick(from, field) });
}

/** Fälten som inte är lika i alla rader. */
export function mixedFields(groups: readonly PlannedSetGroup[]): GroupField[] {
  return GROUP_FIELDS.filter((f) => new Set(groups.map((g) => JSON.stringify(pick(g, f)))).size > 1);
}

/** Dagens plats i veckan: dag 1, 8, 15 … → 1. */
export function slotOf(dayNumber: number): number {
  return ((dayNumber - 1) % 7) + 1;
}

interface DayInput<E> {
  day: ProgramDay;
  exercises: E[];
  doneWorkouts: readonly unknown[];
}

interface ExerciseInput {
  plannedExercise: PlannedExercise;
  groups: PlannedSetGroup[];
}

export interface SlotWeek {
  week: number;
  day: ProgramDay;
  /** Passet är gjort. Då ändras planen inte när alla veckor ändras. */
  isDone: boolean;
}

export interface SlotExercise<E> {
  key: string;
  /** Övningen i varje vecka, i samma ordning som `weeks`. undefined = finns inte den veckan. */
  cells: (E | undefined)[];
}

/**
 * Ställer upp en dag i veckan över alla veckor. Övningar paras ihop på
 * övning, och på ordning om samma övning finns flera gånger samma dag.
 * Ordningen följer den första veckan som inte är gjord.
 */
export function buildSlot<E extends ExerciseInput>(
  days: readonly DayInput<E>[],
  slot: number,
): { weeks: SlotWeek[]; exercises: SlotExercise<E>[] } {
  const own = days.filter((d) => slotOf(d.day.dayNumber) === slot).sort((a, b) => a.day.dayNumber - b.day.dayNumber);
  const weeks = own.map((d) => ({
    week: Math.ceil(d.day.dayNumber / 7),
    day: d.day,
    isDone: d.doneWorkouts.length > 0,
  }));

  const rows = new Map<string, SlotExercise<E>>();
  const order = own.map((_, i) => i).sort((a, b) => Number(weeks[a]!.isDone) - Number(weeks[b]!.isDone) || a - b);
  for (const w of order) {
    const seen = new Map<string, number>();
    for (const e of own[w]!.exercises) {
      const id = e.plannedExercise.exerciseId;
      const n = seen.get(id) ?? 0;
      seen.set(id, n + 1);
      const key = `${id}#${n}`;
      const row = rows.get(key) ?? { key, cells: own.map(() => undefined) };
      row.cells[w] = e;
      rows.set(key, row);
    }
  }
  return { weeks, exercises: [...rows.values()] };
}
