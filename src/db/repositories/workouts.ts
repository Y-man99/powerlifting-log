/**
 * Allt som rör pass, övningar i pass och set.
 *
 * Varje funktion skriver direkt till databasen. Skärmarna läser sedan via
 * useLiveQuery och uppdateras automatiskt – det finns ingen separat kopia av
 * passet i minnet som kan gå förlorad om appen stängs eller kraschar.
 */
import { compact } from '../../domain/compact';
import { newId } from '../../domain/ids';
import { toRpe } from '../../domain/intensity';
import { completedSetCount, totalVolume } from '../../domain/volume';
import type { Exercise, IntensityKind, Workout, WorkoutExercise, WorkoutSet } from '../../domain/types';
import { db } from '../db';
import { getSettings } from './settings';

// ---------------------------------------------------------------------------
// Läsning
// ---------------------------------------------------------------------------

export interface WorkoutExerciseDetail {
  workoutExercise: WorkoutExercise;
  exercise: Exercise | undefined;
  sets: WorkoutSet[];
}

export interface WorkoutDetail {
  workout: Workout;
  exercises: WorkoutExerciseDetail[];
}

const byPosition = (a: { position: number }, b: { position: number }) => a.position - b.position;

/** Det pågående passet, om det finns något. */
export async function getActiveWorkout(): Promise<Workout | undefined> {
  return db.workouts.filter((w) => w.endedAt === undefined).first();
}

/** Hela passet med övningar och set. null om passet inte finns. */
export async function loadWorkoutDetail(workoutId: string): Promise<WorkoutDetail | null> {
  const workout = await db.workouts.get(workoutId);
  if (!workout) return null;
  const wes = (await db.workoutExercises.where('workoutId').equals(workoutId).toArray()).sort(byPosition);
  const sets = await db.sets
    .where('workoutExerciseId')
    .anyOf(wes.map((we) => we.id))
    .toArray();
  const exercises = await db.exercises.bulkGet(wes.map((we) => we.exerciseId));
  return {
    workout,
    exercises: wes.map((we, i) => ({
      workoutExercise: we,
      exercise: exercises[i],
      sets: sets.filter((s) => s.workoutExerciseId === we.id).sort(byPosition),
    })),
  };
}

export interface WorkoutSummary {
  workout: Workout;
  exerciseNames: string[];
  completedSets: number;
  volumeKg: number;
}

/** Alla avslutade pass, nyast först, med en kort sammanfattning. */
export async function listWorkoutSummaries(): Promise<WorkoutSummary[]> {
  const workouts = (await db.workouts.orderBy('startedAt').reverse().toArray()).filter(
    (w) => w.endedAt !== undefined,
  );
  const ids = workouts.map((w) => w.id);
  const wes = await db.workoutExercises.where('workoutId').anyOf(ids).toArray();
  const sets = await db.sets
    .where('workoutExerciseId')
    .anyOf(wes.map((we) => we.id))
    .toArray();
  const exerciseNames = new Map((await db.exercises.toArray()).map((e) => [e.id, e.name]));

  const setsByWe = new Map<string, WorkoutSet[]>();
  for (const s of sets) setsByWe.set(s.workoutExerciseId, [...(setsByWe.get(s.workoutExerciseId) ?? []), s]);

  return workouts.map((workout) => {
    const own = wes.filter((we) => we.workoutId === workout.id).sort(byPosition);
    const ownSets = own.flatMap((we) => setsByWe.get(we.id) ?? []);
    return {
      workout,
      exerciseNames: own.map((we) => exerciseNames.get(we.exerciseId) ?? 'Okänd övning'),
      completedSets: completedSetCount(ownSets),
      volumeKg: totalVolume(ownSets),
    };
  });
}

/**
 * Seten från senaste gången övningen gjordes (i ett annat pass än `excludeWorkoutId`).
 * Används för att visa "Förra gången" och för att fylla i första setet.
 */
export async function getLastPerformance(
  exerciseId: string,
  excludeWorkoutId?: string,
): Promise<{ workout: Workout; sets: WorkoutSet[] } | null> {
  const wes = await db.workoutExercises.where('exerciseId').equals(exerciseId).toArray();
  const candidates = wes.filter((we) => we.workoutId !== excludeWorkoutId);
  if (candidates.length === 0) return null;

  const workouts = await db.workouts.bulkGet(candidates.map((we) => we.workoutId));
  let best: { workout: Workout; we: WorkoutExercise } | null = null;
  for (const [i, we] of candidates.entries()) {
    const w = workouts[i];
    if (w && w.endedAt !== undefined && (!best || w.startedAt > best.workout.startedAt)) best = { workout: w, we };
  }
  if (!best) return null;
  const { workout, we } = best;

  const sets = (await db.sets.where('workoutExerciseId').equals(we.id).toArray())
    .filter((s) => s.completedAt !== undefined)
    .sort(byPosition);
  return sets.length > 0 ? { workout, sets } : null;
}

// ---------------------------------------------------------------------------
// Pass
// ---------------------------------------------------------------------------

/** Startar ett fritt pass. Om ett pass redan pågår returneras det i stället. */
export async function startFreeWorkout(): Promise<string> {
  return db.transaction('rw', db.workouts, async () => {
    const active = await getActiveWorkout();
    if (active) return active.id;
    const workout: Workout = { id: newId(), startedAt: Date.now() };
    await db.workouts.add(workout);
    return workout.id;
  });
}

export type WorkoutPatch = Partial<Pick<Workout, 'startedAt' | 'endedAt' | 'notes' | 'bodyweightKg'>>;

/** Uppdaterar passets egna fält. Sätt ett fält till undefined för att ta bort det. */
export async function updateWorkout(workoutId: string, patch: WorkoutPatch): Promise<void> {
  await db.transaction('rw', db.workouts, async () => {
    const workout = await db.workouts.get(workoutId);
    if (!workout) return;
    await db.workouts.put(compact({ ...workout, ...patch }));
  });
}

/**
 * Avslutar passet.
 * `unfinished` styr vad som händer med set som inte är avbockade:
 *  - 'delete':   de tas bort (t.ex. planerade set du inte gjorde)
 *  - 'complete': de markeras som utförda
 */
export async function finishWorkout(workoutId: string, unfinished: 'delete' | 'complete'): Promise<void> {
  await db.transaction('rw', db.workouts, db.workoutExercises, db.sets, async () => {
    const workout = await db.workouts.get(workoutId);
    if (!workout) return;
    const now = Date.now();
    const weIds = (await db.workoutExercises.where('workoutId').equals(workoutId).toArray()).map((we) => we.id);
    const open = (await db.sets.where('workoutExerciseId').anyOf(weIds).toArray()).filter(
      (s) => s.completedAt === undefined,
    );
    if (unfinished === 'delete') {
      await db.sets.bulkDelete(open.map((s) => s.id));
      for (const weId of new Set(open.map((s) => s.workoutExerciseId))) await renumberSets(weId);
    } else {
      await db.sets.bulkPut(open.map((s) => ({ ...s, completedAt: now })));
    }
    await db.workouts.put({ ...workout, endedAt: now });
  });
}

/** Antal set i passet som inte är avbockade. */
export async function countUnfinishedSets(workoutId: string): Promise<number> {
  const weIds = (await db.workoutExercises.where('workoutId').equals(workoutId).toArray()).map((we) => we.id);
  return (await db.sets.where('workoutExerciseId').anyOf(weIds).toArray()).filter((s) => s.completedAt === undefined)
    .length;
}

/** Tar bort passet med alla övningar och set. Kan inte ångras. */
export async function deleteWorkout(workoutId: string): Promise<void> {
  await db.transaction('rw', db.workouts, db.workoutExercises, db.sets, async () => {
    const weIds = (await db.workoutExercises.where('workoutId').equals(workoutId).toArray()).map((we) => we.id);
    await db.sets.where('workoutExerciseId').anyOf(weIds).delete();
    await db.workoutExercises.bulkDelete(weIds);
    await db.workouts.delete(workoutId);
  });
}

// ---------------------------------------------------------------------------
// Övningar i ett pass
// ---------------------------------------------------------------------------

/**
 * Lägger till en övning sist i passet, med ett första set ifyllt från förra
 * gången övningen gjordes (eller tomt om den aldrig gjorts).
 */
export async function addExerciseToWorkout(workoutId: string, exerciseId: string): Promise<string> {
  const settings = await getSettings();
  const last = await getLastPerformance(exerciseId, workoutId);
  const template = last?.sets[0];

  return db.transaction('rw', db.workoutExercises, db.sets, async () => {
    const count = await db.workoutExercises.where('workoutId').equals(workoutId).count();
    const we: WorkoutExercise = { id: newId(), workoutId, exerciseId, position: count };
    await db.workoutExercises.add(we);
    await db.sets.add(
      buildSet(we.id, 0, {
        weightKg: template?.weightKg,
        reps: template?.reps,
        intensityKind: template?.intensityKind ?? settings.defaultIntensityKind,
        intensityValue: template?.intensityValue,
        countsInVolume: template?.countsInVolume ?? true,
      }),
    );
    return we.id;
  });
}

export async function removeWorkoutExercise(workoutExerciseId: string): Promise<void> {
  await db.transaction('rw', db.workoutExercises, db.sets, async () => {
    const we = await db.workoutExercises.get(workoutExerciseId);
    if (!we) return;
    await db.sets.where('workoutExerciseId').equals(workoutExerciseId).delete();
    await db.workoutExercises.delete(workoutExerciseId);
    const rest = (await db.workoutExercises.where('workoutId').equals(we.workoutId).toArray()).sort(byPosition);
    await db.workoutExercises.bulkPut(rest.map((r, i) => ({ ...r, position: i })));
  });
}

/** Flyttar en övning ett steg upp (−1) eller ned (+1) i passet. */
export async function moveWorkoutExercise(workoutExerciseId: string, direction: -1 | 1): Promise<void> {
  await db.transaction('rw', db.workoutExercises, async () => {
    const we = await db.workoutExercises.get(workoutExerciseId);
    if (!we) return;
    const list = (await db.workoutExercises.where('workoutId').equals(we.workoutId).toArray()).sort(byPosition);
    const index = list.findIndex((x) => x.id === we.id);
    const target = index + direction;
    const other = list[target];
    if (!other) return;
    list[target] = we;
    list[index] = other;
    await db.workoutExercises.bulkPut(list.map((r, i) => ({ ...r, position: i })));
  });
}

export async function updateWorkoutExerciseNotes(workoutExerciseId: string, notes: string): Promise<void> {
  await db.transaction('rw', db.workoutExercises, async () => {
    const we = await db.workoutExercises.get(workoutExerciseId);
    if (!we) return;
    await db.workoutExercises.put(compact({ ...we, notes: notes.trim() ? notes : undefined }));
  });
}

// ---------------------------------------------------------------------------
// Set
// ---------------------------------------------------------------------------

type SetValues = Pick<WorkoutSet, 'weightKg' | 'reps' | 'intensityKind' | 'intensityValue' | 'countsInVolume'>;

/** Bygger ett set-objekt och räknar ut det normaliserade RPE-värdet. */
function buildSet(workoutExerciseId: string, position: number, values: SetValues): WorkoutSet {
  return withRpe({ id: newId(), workoutExerciseId, position, ...values });
}

/** Sätter `rpe` utifrån intensityKind/intensityValue (eller tar bort den). */
function withRpe(set: WorkoutSet): WorkoutSet {
  const { intensityKind, intensityValue } = set;
  const rpe = intensityKind !== undefined && intensityValue !== undefined ? toRpe(intensityKind, intensityValue) : undefined;
  return compact({ ...set, rpe });
}

/** Lägger till ett set som kopierar föregående sets värden (inte avbockat). */
export async function addSet(workoutExerciseId: string): Promise<string> {
  const settings = await getSettings();
  return db.transaction('rw', db.sets, async () => {
    const sets = (await db.sets.where('workoutExerciseId').equals(workoutExerciseId).toArray()).sort(byPosition);
    const prev = sets[sets.length - 1];
    const set = buildSet(workoutExerciseId, sets.length, {
      weightKg: prev?.weightKg,
      reps: prev?.reps,
      intensityKind: prev?.intensityKind ?? settings.defaultIntensityKind,
      intensityValue: prev?.intensityValue,
      countsInVolume: prev?.countsInVolume ?? true,
    });
    await db.sets.add(set);
    return set.id;
  });
}

export type SetPatch = Partial<SetValues> & { intensityKind?: IntensityKind };

/**
 * Uppdaterar ett set. Fält som sätts till undefined tas bort
 * (t.ex. intensityValue: undefined = ingen RPE/RIR angiven).
 */
export async function updateSet(setId: string, patch: SetPatch): Promise<void> {
  await db.transaction('rw', db.sets, async () => {
    const set = await db.sets.get(setId);
    if (!set) return;
    await db.sets.put(withRpe({ ...set, ...patch }));
  });
}

/**
 * Ökar/minskar vikt eller reps relativt det värde som just nu ligger i
 * databasen. Det gör att snabba tryck i följd aldrig tappar steg (skärmen
 * hinner inte alltid ritas om mellan två tryck).
 */
export async function adjustSetNumber(setId: string, field: 'weightKg' | 'reps', delta: number): Promise<void> {
  await db.transaction('rw', db.sets, async () => {
    const set = await db.sets.get(setId);
    if (!set) return;
    const next = Math.max(0, Math.round(((set[field] ?? 0) + delta) * 1000) / 1000);
    await db.sets.put({ ...set, [field]: next });
  });
}

/** Bockar av ett set, eller tar bort bocken om det redan är avbockat. */
export async function toggleSetCompleted(setId: string, completed?: boolean): Promise<void> {
  await db.transaction('rw', db.sets, async () => {
    const set = await db.sets.get(setId);
    if (!set) return;
    const shouldComplete = completed ?? set.completedAt === undefined;
    if (shouldComplete === (set.completedAt !== undefined)) return;
    await db.sets.put(compact({ ...set, completedAt: shouldComplete ? Date.now() : undefined }));
  });
}

export async function deleteSet(setId: string): Promise<void> {
  await db.transaction('rw', db.sets, async () => {
    const set = await db.sets.get(setId);
    if (!set) return;
    await db.sets.delete(setId);
    await renumberSets(set.workoutExerciseId);
  });
}

/** Ser till att setens positioner är 0, 1, 2 … utan luckor. */
async function renumberSets(workoutExerciseId: string): Promise<void> {
  const sets = (await db.sets.where('workoutExerciseId').equals(workoutExerciseId).toArray()).sort(byPosition);
  await db.sets.bulkPut(sets.map((s, i) => ({ ...s, position: i })));
}
