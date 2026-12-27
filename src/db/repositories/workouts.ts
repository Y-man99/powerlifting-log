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
import { pickLastPerformance } from '../../domain/lastPerformance';
import { expandSetGroups, recomputeRelativeWeights } from '../../domain/prescription';
import { setsForSide, sidesFor } from '../../domain/sides';
import { currentOneRm, suggestWeight, type OneRms } from '../../domain/weightSuggestion';
import { completedSetCount, totalVolume } from '../../domain/volume';
import type { Exercise, IntensityKind, SetSide, Workout, WorkoutExercise, WorkoutSet } from '../../domain/types';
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

/** En övning i ett avslutat pass, med seten som blev gjorda. */
export interface Occasion {
  startedAt: number;
  workout: Workout;
  workoutExercise: WorkoutExercise;
  sets: WorkoutSet[];
}

/** Alla tillfällen då övningen gjordes (minst ett avbockat set), nyast först. */
export async function loadOccasions(exerciseId: string): Promise<Occasion[]> {
  const wes = await db.workoutExercises.where('exerciseId').equals(exerciseId).toArray();
  const workouts = await db.workouts.bulkGet(wes.map((we) => we.workoutId));
  const setsByWe = new Map<string, WorkoutSet[]>();
  for (const s of await db.sets.where('workoutExerciseId').anyOf(wes.map((we) => we.id)).toArray()) {
    if (s.completedAt !== undefined) setsByWe.set(s.workoutExerciseId, [...(setsByWe.get(s.workoutExerciseId) ?? []), s]);
  }
  return wes
    .flatMap((workoutExercise, i) => {
      const workout = workouts[i];
      const sets = setsByWe.get(workoutExercise.id)?.sort(byPosition);
      return workout?.endedAt !== undefined && sets
        ? [{ startedAt: workout.startedAt, workout, workoutExercise, sets }]
        : [];
    })
    .sort((a, b) => b.startedAt - a.startedAt);
}

/**
 * Tillfällen före passet `workoutId` (eller före just nu, om passet inte är
 * skapat än), och vilket av dem som är "förra gången". Det beror på
 * inställningen `lastFromSameWeekday`, se pickLastPerformance.
 */
export async function loadPreviousOccasions(
  exerciseId: string,
  workoutId?: string,
): Promise<{ last: Occasion | undefined; previous: Occasion[]; before: number }> {
  const { lastFromSameWeekday } = await getSettings();
  const current = workoutId ? await db.workouts.get(workoutId) : undefined;
  const before = current?.startedAt ?? Date.now();
  const previous = (await loadOccasions(exerciseId)).filter(
    (o) => o.workout.id !== workoutId && o.startedAt < before,
  );
  return { last: pickLastPerformance(previous, before, lastFromSameWeekday), previous, before };
}

/** Förra gången övningen gjordes. Används för att fylla i förslag på nya set. */
export async function getLastPerformance(exerciseId: string, workoutId?: string): Promise<Occasion | undefined> {
  return (await loadPreviousOccasions(exerciseId, workoutId)).last;
}

/**
 * Aktuellt e1RM per övning, för viktförslag. Övningar utan historik saknas,
 * och allt är tomt om inställningen `suggestWeightFromRpe` är av.
 */
export async function loadOneRms(exerciseIds: readonly string[], workoutId?: string): Promise<Map<string, OneRms>> {
  if (!(await getSettings()).suggestWeightFromRpe) return new Map();
  const entries = await Promise.all(
    [...new Set(exerciseIds)].map(async (id) => {
      const { previous, before } = await loadPreviousOccasions(id, workoutId);
      const oneRms: OneRms = {
        both: currentOneRm(previous, before),
        left: currentOneRm(previous, before, 'left'),
        right: currentOneRm(previous, before, 'right'),
      };
      return [id, oneRms] as const;
    }),
  );
  return new Map(entries.filter(([, r]) => r.both ?? r.left ?? r.right));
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

/**
 * Startar ett planerat pass från ett program. Planen fylls i som förslag:
 * varje set får en kopia av planen (`planned`) och föreslagna värden.
 * Där planen inte anger vikt räknas den ut från reps, RPE och ditt e1RM. Går
 * inte det föreslås vikten från förra gången övningen gjordes.
 *
 * Returnerar { activeId } i stället om ett annat pass redan pågår.
 */
export async function startPlannedWorkout(
  programId: string,
  dayNumber: number,
): Promise<{ workoutId: string } | { activeId: string }> {
  const active = await getActiveWorkout();
  if (active) return { activeId: active.id };

  const day = (await db.programDays.where('programId').equals(programId).toArray()).find(
    (d) => d.dayNumber === dayNumber,
  );
  if (!day) throw new Error('Dagen finns inte i programmet.');
  const pes = (await db.plannedExercises.where('programDayId').equals(day.id).toArray()).sort(byPosition);
  const groups = await db.plannedSetGroups
    .where('plannedExerciseId')
    .anyOf(pes.map((p) => p.id))
    .toArray();
  const settings = await getSettings();
  const lastByExercise = new Map(
    await Promise.all(pes.map(async (pe) => [pe.exerciseId, await getLastPerformance(pe.exerciseId)] as const)),
  );
  const oneRms = await loadOneRms(pes.map((pe) => pe.exerciseId));
  const exercises = new Map((await db.exercises.bulkGet(pes.map((pe) => pe.exerciseId))).map((e) => [e?.id, e]));

  const workout: Workout = { id: newId(), startedAt: Date.now(), programId, programDayNumber: dayNumber };
  const wes: WorkoutExercise[] = [];
  const sets: WorkoutSet[] = [];

  pes.forEach((pe, i) => {
    const we: WorkoutExercise = { id: newId(), workoutId: workout.id, exerciseId: pe.exerciseId, position: i, plannedExerciseId: pe.id };
    wes.push(we);
    const last = lastByExercise.get(pe.exerciseId)?.sets ?? [];
    const expanded = expandSetGroups(groups.filter((g) => g.plannedExerciseId === pe.id));
    // Unilateral övning: varje planerat set blir ett set per sida (V, H, V, H …).
    const sides = sidesFor(exercises.get(pe.exerciseId)?.unilateral).map((side) => ({ side, last: setsForSide(last, side) }));
    const built = expanded
      .flatMap((e, n) =>
        sides.map(({ side, last: prev }) => {
          if (e.weightKg !== undefined || e.planned.relativePercent !== undefined) return { e, side, weightKg: e.weightKg };
          const e1rm = oneRms.get(pe.exerciseId)?.[side ?? 'both']?.e1rm;
          const canCalculate =
            e1rm !== undefined && e.reps !== undefined && e.intensityKind && e.intensityValue !== undefined && e.planned.percent === undefined;
          const weightKg = canCalculate
            ? suggestWeight(e1rm, e.reps!, toRpe(e.intensityKind!, e.intensityValue!), settings.weightStepKg)
            : (prev[n] ?? prev.at(-1))?.weightKg;
          return { e, side, weightKg };
        }),
      )
      .map(({ e, side, weightKg }, position) => ({
        ...buildSet(we.id, position, {
          side,
          weightKg,
          reps: e.reps,
          intensityKind: e.intensityKind ?? settings.defaultIntensityKind,
          intensityValue: e.intensityValue,
          countsInVolume: true,
        }),
        planned: e.planned,
      }));
    // Räkna ut backoff-vikter utifrån de föreslagna vikterna.
    for (const { id, weightKg } of recomputeRelativeWeights(built, -1, settings.weightStepKg)) {
      const s = built.find((b) => b.id === id);
      if (s) s.weightKg = weightKg;
    }
    sets.push(...built);
  });

  await db.transaction('rw', db.workouts, db.workoutExercises, db.sets, async () => {
    if (await getActiveWorkout()) throw new Error('Ett pass pågår redan.');
    await db.workouts.add(workout);
    await db.workoutExercises.bulkAdd(wes);
    await db.sets.bulkAdd(sets);
  });
  return { workoutId: workout.id };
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
 * gången övningen gjordes (eller tomt om den aldrig gjorts). Unilaterala
 * övningar får ett set för vänster och ett för höger.
 */
export async function addExerciseToWorkout(workoutId: string, exerciseId: string): Promise<string> {
  const settings = await getSettings();
  const last = await getLastPerformance(exerciseId, workoutId);
  const exercise = await db.exercises.get(exerciseId);

  return db.transaction('rw', db.workoutExercises, db.sets, async () => {
    const count = await db.workoutExercises.where('workoutId').equals(workoutId).count();
    const we: WorkoutExercise = { id: newId(), workoutId, exerciseId, position: count };
    await db.workoutExercises.add(we);
    await db.sets.bulkAdd(
      sidesFor(exercise?.unilateral).map((side, i) =>
        buildSet(we.id, i, copyValues(setsForSide(last?.sets ?? [], side)[0], side, settings.defaultIntensityKind)),
      ),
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

/** Väljer vilken veckodag "Förra"-raden ska visa för övningen i det här passet. */
export async function setCompareWeekday(workoutExerciseId: string, weekday: number): Promise<void> {
  await db.workoutExercises.update(workoutExerciseId, { compareWeekday: weekday });
}

// ---------------------------------------------------------------------------
// Set
// ---------------------------------------------------------------------------

type SetValues = Pick<
  WorkoutSet,
  'side' | 'weightKg' | 'reps' | 'intensityKind' | 'intensityValue' | 'countsInVolume'
>;

/** Värden till ett nytt set, kopierade från ett tidigare (om det finns). */
function copyValues(from: WorkoutSet | undefined, side: SetSide | undefined, defaultKind: IntensityKind): SetValues {
  return {
    side,
    weightKg: from?.weightKg,
    reps: from?.reps,
    intensityKind: from?.intensityKind ?? defaultKind,
    intensityValue: from?.intensityValue,
    countsInVolume: from?.countsInVolume ?? true,
  };
}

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

/**
 * Lägger till ett set som kopierar föregående sets värden (inte avbockat).
 * Unilaterala övningar får ett set per sida, kopierat från samma sida.
 */
export async function addSet(workoutExerciseId: string): Promise<void> {
  const settings = await getSettings();
  await db.transaction('rw', db.sets, db.workoutExercises, db.exercises, async () => {
    const we = await db.workoutExercises.get(workoutExerciseId);
    if (!we) return;
    const exercise = await db.exercises.get(we.exerciseId);
    const sets = (await db.sets.where('workoutExerciseId').equals(workoutExerciseId).toArray()).sort(byPosition);
    await db.sets.bulkAdd(
      sidesFor(exercise?.unilateral).map((side, i) =>
        buildSet(
          workoutExerciseId,
          sets.length + i,
          copyValues(setsForSide(sets, side).at(-1), side, settings.defaultIntensityKind),
        ),
      ),
    );
  });
}

export type SetPatch = Partial<Omit<SetValues, 'side'>> & { intensityKind?: IntensityKind };

/**
 * Uppdaterar ett set. Fält som sätts till undefined tas bort
 * (t.ex. intensityValue: undefined = ingen RPE/RIR angiven).
 */
export async function updateSet(setId: string, patch: SetPatch): Promise<void> {
  const { weightStepKg } = await getSettings();
  await db.transaction('rw', db.sets, async () => {
    const set = await db.sets.get(setId);
    if (!set) return;
    const next = withRpe({ ...set, ...patch });
    await db.sets.put(next);
    if ('weightKg' in patch) await updateRelativeSets(next, weightStepKg);
  });
}

/**
 * När vikten ändras på ett set från ett program räknas backoff-seten
 * ("−10 %") i senare grupper om. Körs inuti anroparens transaktion.
 */
async function updateRelativeSets(changed: WorkoutSet, step: number): Promise<void> {
  const group = changed.planned?.group;
  if (group === undefined) return;
  const siblings = await db.sets.where('workoutExerciseId').equals(changed.workoutExerciseId).toArray();
  const changes = recomputeRelativeWeights(siblings, group, step);
  const byId = new Map(siblings.map((s) => [s.id, s]));
  await db.sets.bulkPut(
    changes.flatMap(({ id, weightKg }) => {
      const s = byId.get(id);
      return s ? [{ ...s, weightKg }] : [];
    }),
  );
}

/**
 * Ökar/minskar vikt eller reps relativt det värde som just nu ligger i
 * databasen. Det gör att snabba tryck i följd aldrig tappar steg (skärmen
 * hinner inte alltid ritas om mellan två tryck).
 */
export async function adjustSetNumber(setId: string, field: 'weightKg' | 'reps', delta: number): Promise<void> {
  const { weightStepKg } = await getSettings();
  await db.transaction('rw', db.sets, async () => {
    const set = await db.sets.get(setId);
    if (!set) return;
    const value = Math.max(0, Math.round(((set[field] ?? 0) + delta) * 1000) / 1000);
    const next = { ...set, [field]: value };
    await db.sets.put(next);
    if (field === 'weightKg') await updateRelativeSets(next, weightStepKg);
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
