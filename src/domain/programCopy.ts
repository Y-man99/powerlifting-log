/**
 * Kopiering av programdagar – används för att duplicera veckor och hela program.
 * Ren funktion utan databas, så att den går att testa.
 */
import type { PlannedExercise, PlannedSetGroup, ProgramDay } from './types';

export interface DayTree {
  day: ProgramDay;
  exercises: { plannedExercise: PlannedExercise; groups: PlannedSetGroup[] }[];
}

export interface CopiedRows {
  days: ProgramDay[];
  plannedExercises: PlannedExercise[];
  plannedSetGroups: PlannedSetGroup[];
}

/**
 * Kopierar dagar (med övningar och planerade set) till `programId`. Kopiorna
 * numreras i följd från `firstDayNumber` och får helt nya id:n.
 */
export function copyDayTrees(
  trees: readonly DayTree[],
  programId: string,
  firstDayNumber: number,
  newId: () => string,
): CopiedRows {
  const out: CopiedRows = { days: [], plannedExercises: [], plannedSetGroups: [] };
  const sorted = [...trees].sort((a, b) => a.day.dayNumber - b.day.dayNumber);
  sorted.forEach((tree, i) => {
    const dayId = newId();
    out.days.push({ ...tree.day, id: dayId, programId, dayNumber: firstDayNumber + i });
    for (const { plannedExercise, groups } of tree.exercises) {
      const peId = newId();
      out.plannedExercises.push({ ...plannedExercise, id: peId, programDayId: dayId });
      for (const g of groups) out.plannedSetGroups.push({ ...g, id: newId(), plannedExerciseId: peId });
    }
  });
  return out;
}
