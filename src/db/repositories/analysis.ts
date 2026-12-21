/**
 * Hämtar historik för analys, rekord och CSV-export. Själva beräkningarna
 * finns i domain/analysis.ts och domain/csv.ts.
 */
import { findPrs, type HistorySet, type PrKind } from '../../domain/analysis';
import { buildSetsCsv, type CsvSetRow } from '../../domain/csv';
import { sortExercises } from '../../domain/exercises';
import { numberSets } from '../../domain/sides';
import type { Exercise } from '../../domain/types';
import { db } from '../db';

const byPosition = (a: { position: number }, b: { position: number }) => a.position - b.position;

/**
 * Alla set för en övning i avslutade pass (plus `includeWorkoutId` även om
 * det pågår). Ordnade kronologiskt.
 */
export async function loadExerciseHistory(exerciseId: string, includeWorkoutId?: string): Promise<HistorySet[]> {
  const wes = await db.workoutExercises.where('exerciseId').equals(exerciseId).toArray();
  const workouts = await db.workouts.bulkGet(wes.map((we) => we.workoutId));
  const sets = await db.sets
    .where('workoutExerciseId')
    .anyOf(wes.map((we) => we.id))
    .toArray();

  const out: HistorySet[] = [];
  wes.forEach((we, i) => {
    const w = workouts[i];
    if (!w || (w.endedAt === undefined && w.id !== includeWorkoutId)) return;
    for (const set of sets.filter((s) => s.workoutExerciseId === we.id).sort(byPosition)) {
      out.push({ set, workoutId: w.id, startedAt: w.startedAt });
    }
  });
  return out.sort((a, b) => a.startedAt - b.startedAt || a.set.position - b.set.position);
}

/** Övningar som har minst ett avbockat set, tävlingslyften först. */
export async function listExercisesWithHistory(): Promise<Exercise[]> {
  const done = await db.sets.filter((s) => s.completedAt !== undefined).toArray();
  const weIds = new Set(done.map((s) => s.workoutExerciseId));
  const wes = await db.workoutExercises.bulkGet([...weIds]);
  const exerciseIds = new Set(wes.flatMap((we) => (we ? [we.exerciseId] : [])));
  const exercises = await db.exercises.bulkGet([...exerciseIds]);
  return sortExercises(exercises.flatMap((e) => (e ? [e] : [])));
}

/**
 * Rekord som slogs i ett pass: setId → vilka sorters rekord.
 * Jämförs mot alla pass som startade före det här passet.
 */
export async function loadWorkoutPrs(workoutId: string): Promise<Map<string, PrKind[]>> {
  const workout = await db.workouts.get(workoutId);
  if (!workout) return new Map();
  const wes = await db.workoutExercises.where('workoutId').equals(workoutId).toArray();
  const result = new Map<string, PrKind[]>();
  for (const exerciseId of new Set(wes.map((we) => we.exerciseId))) {
    const history = await loadExerciseHistory(exerciseId, workoutId);
    const previous = history.filter((h) => h.workoutId !== workoutId && h.startedAt < workout.startedAt);
    const current = history.filter((h) => h.workoutId === workoutId);
    for (const [setId, kinds] of findPrs(previous, current)) result.set(setId, kinds);
  }
  return result;
}

/** Alla set i alla pass som CSV (se domain/csv.ts för formatet). */
export async function exportSetsCsv(): Promise<string> {
  const [workouts, wes, sets, exercises, programs, days] = await Promise.all([
    db.workouts.toArray(),
    db.workoutExercises.toArray(),
    db.sets.toArray(),
    db.exercises.toArray(),
    db.programs.toArray(),
    db.programDays.toArray(),
  ]);
  const workoutMap = new Map(workouts.map((w) => [w.id, w]));
  const exerciseMap = new Map(exercises.map((e) => [e.id, e]));
  const programMap = new Map(programs.map((p) => [p.id, p]));
  const setsByWe = new Map<string, typeof sets>();
  for (const s of sets) setsByWe.set(s.workoutExerciseId, [...(setsByWe.get(s.workoutExerciseId) ?? []), s]);

  const rows: CsvSetRow[] = [];
  for (const we of [...wes].sort(byPosition)) {
    const w = workoutMap.get(we.workoutId);
    if (!w) continue;
    let programLabel: string | undefined;
    if (w.programId && w.programDayNumber) {
      const program = programMap.get(w.programId);
      const day = days.find((d) => d.programId === w.programId && d.dayNumber === w.programDayNumber);
      if (program) programLabel = `${program.name} · Dag ${w.programDayNumber}${day?.name ? ` – ${day.name}` : ''}`;
    }
    const weSets = (setsByWe.get(we.id) ?? []).sort(byPosition);
    const numbers = numberSets(weSets);
    weSets.forEach((set, i) =>
      rows.push({
        startedAt: w.startedAt,
        programLabel,
        exerciseName: exerciseMap.get(we.exerciseId)?.name ?? 'Okänd övning',
        setNumber: numbers[i] ?? i + 1,
        set,
      }),
    );
  }
  // Samma pass: behåll övningarnas ordning (stabil sortering på starttid).
  return buildSetsCsv(rows);
}
