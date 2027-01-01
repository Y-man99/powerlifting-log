/**
 * Samma dag i alla veckor: dag 1, 8, 15 … visas ihop, så att en övning kan
 * planeras över hela blocket (t.ex. 1 × 3 varje vecka men med olika RPE).
 */
import { compact } from './compact';
import { formatRange } from './prescription';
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

// ---------------------------------------------------------------------------
// En övning över hela blocket
// ---------------------------------------------------------------------------

/** En övning på en viss dag i veckan, t.ex. bänkpress dag 3 i vecka 1–4. */
export interface ExerciseSlot<E> {
  slot: number;
  /** 1 = första gången övningen körs den dagen, 2 = andra gången … */
  occurrence: number;
  weeks: SlotWeek[];
  exercise: SlotExercise<E>;
}

/** Alla dagar i veckan där övningen finns, med alla veckor för varje dag. */
export function buildExerciseSlots<E extends ExerciseInput>(days: readonly DayInput<E>[], exerciseId: string): ExerciseSlot<E>[] {
  return [1, 2, 3, 4, 5, 6, 7].flatMap((slot) => {
    const { weeks, exercises } = buildSlot(days, slot);
    return exercises
      .filter((e) => e.cells.some((c) => c?.plannedExercise.exerciseId === exerciseId))
      .map((exercise, i) => ({ slot, occurrence: i + 1, weeks, exercise }));
  });
}

/** Övningarna i programmet och vilka dagar i veckan de körs, i den ordning de först dyker upp. */
export function listProgramExercises<E extends ExerciseInput>(
  days: readonly DayInput<E>[],
): { exerciseId: string; slots: number[] }[] {
  const byId = new Map<string, Set<number>>();
  for (const d of [...days].sort((a, b) => a.day.dayNumber - b.day.dayNumber)) {
    for (const { plannedExercise } of d.exercises) {
      const slots = byId.get(plannedExercise.exerciseId) ?? new Set<number>();
      byId.set(plannedExercise.exerciseId, slots.add(slotOf(d.day.dayNumber)));
    }
  }
  return [...byId].map(([exerciseId, slots]) => ({ exerciseId, slots: [...slots].sort((a, b) => a - b) }));
}

/** Planerat antal set och reps. Intervall (3–4 × 8–10) ger ett lägsta och ett högsta värde. */
export function plannedVolume(groups: readonly PlannedSetGroup[]) {
  const total = { sets: 0, setsMax: 0, reps: 0, repsMax: 0 };
  for (const g of groups) {
    const setsMax = g.setCountMax ?? g.setCount;
    total.sets += g.setCount;
    total.setsMax += setsMax;
    total.reps += g.setCount * g.reps;
    total.repsMax += setsMax * (g.repsMax ?? g.reps);
  }
  return total;
}

/** "8 set · 51 reps" eller "3–4 set · 24–40 reps". */
export function formatPlannedVolume(groups: readonly PlannedSetGroup[], perSide = false): string {
  const v = plannedVolume(groups);
  return `${formatRange(v.sets, v.setsMax)} set · ${formatRange(v.reps, v.repsMax)} reps${perSide ? ' per sida' : ''}`;
}
