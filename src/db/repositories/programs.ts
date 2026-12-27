/**
 * Träningsprogram: dagar, planerade övningar och planerade set.
 *
 * Invariant: ett programs dagar har alltid nummer 1, 2, 3 … utan luckor.
 * Pass som gjorts från ett program pekar på (programId, programDayNumber),
 * så när dagar tas bort numreras även de passen om.
 */
import { compact } from '../../domain/compact';
import { newId } from '../../domain/ids';
import { stepIntensity } from '../../domain/intensity';
import { adjustRange, formatSetGroup, shiftRange, toggleRange, type Range } from '../../domain/prescription';
import { copyDayTrees, type DayTree } from '../../domain/programCopy';
import { copyField, type GroupField } from '../../domain/programWeeks';
import type {
  Exercise,
  IntensityKind,
  PlannedExercise,
  PlannedLoad,
  PlannedSetGroup,
  Program,
  ProgramDay,
} from '../../domain/types';
import { db } from '../db';
import { getSettings } from './settings';

const byPosition = (a: { position: number }, b: { position: number }) => a.position - b.position;
const byDay = (a: ProgramDay, b: ProgramDay) => a.dayNumber - b.dayNumber;

const programTables = () => [db.programs, db.programDays, db.plannedExercises, db.plannedSetGroups];

// ---------------------------------------------------------------------------
// Läsning
// ---------------------------------------------------------------------------

export interface PlannedExerciseDetail {
  plannedExercise: PlannedExercise;
  exercise: Exercise | undefined;
  groups: PlannedSetGroup[];
}

export interface ProgramDayDetail {
  day: ProgramDay;
  exercises: PlannedExerciseDetail[];
  isRest: boolean;
  /** Avslutade pass som gjorts för den här dagen, äldst först. */
  doneWorkouts: { id: string; startedAt: number }[];
}

export interface ProgramDetail {
  program: Program;
  days: ProgramDayDetail[];
}

export async function listPrograms(): Promise<Program[]> {
  const all = await db.programs.toArray();
  return all.sort((a, b) => Number(b.isActive) - Number(a.isActive) || b.createdAt - a.createdAt);
}

export async function getActiveProgram(): Promise<Program | undefined> {
  return db.programs.filter((p) => p.isActive).first();
}

async function loadDayTrees(days: ProgramDay[]): Promise<DayTree[]> {
  const pes = await db.plannedExercises
    .where('programDayId')
    .anyOf(days.map((d) => d.id))
    .toArray();
  const groups = await db.plannedSetGroups
    .where('plannedExerciseId')
    .anyOf(pes.map((p) => p.id))
    .toArray();
  return days.map((day) => ({
    day,
    exercises: pes
      .filter((p) => p.programDayId === day.id)
      .sort(byPosition)
      .map((plannedExercise) => ({
        plannedExercise,
        groups: groups.filter((g) => g.plannedExerciseId === plannedExercise.id).sort(byPosition),
      })),
  }));
}

export async function loadProgramDetail(programId: string): Promise<ProgramDetail | null> {
  const program = await db.programs.get(programId);
  if (!program) return null;
  const days = (await db.programDays.where('programId').equals(programId).toArray()).sort(byDay);
  const trees = await loadDayTrees(days);
  const exerciseMap = new Map((await db.exercises.toArray()).map((e) => [e.id, e]));
  const workouts = (await db.workouts.where('programId').equals(programId).toArray()).filter(
    (w) => w.endedAt !== undefined,
  );

  return {
    program,
    days: trees.map(({ day, exercises }) => ({
      day,
      isRest: exercises.length === 0,
      exercises: exercises.map((e) => ({ ...e, exercise: exerciseMap.get(e.plannedExercise.exerciseId) })),
      doneWorkouts: workouts
        .filter((w) => w.programDayNumber === day.dayNumber)
        .sort((a, b) => a.startedAt - b.startedAt)
        .map((w) => ({ id: w.id, startedAt: w.startedAt })),
    })),
  };
}

export async function loadProgramDay(dayId: string): Promise<{ program: Program; day: ProgramDayDetail } | null> {
  const day = await db.programDays.get(dayId);
  if (!day) return null;
  const detail = await loadProgramDetail(day.programId);
  const found = detail?.days.find((d) => d.day.id === dayId);
  return detail && found ? { program: detail.program, day: found } : null;
}

/** "Block 1 · Dag 3 – Tung böj" för ett pass som startats från ett program. */
export async function getProgramDayLabel(programId: string, dayNumber: number): Promise<string | null> {
  const program = await db.programs.get(programId);
  if (!program) return null;
  const day = (await db.programDays.where('programId').equals(programId).toArray()).find(
    (d) => d.dayNumber === dayNumber,
  );
  return `${program.name} · Dag ${dayNumber}${day?.name ? ` – ${day.name}` : ''}`;
}

// ---------------------------------------------------------------------------
// Program
// ---------------------------------------------------------------------------

function emptyDays(programId: string, from: number, count: number): ProgramDay[] {
  return Array.from({ length: count }, (_, i) => ({ id: newId(), programId, dayNumber: from + i }));
}

/** Skapar ett program med en tom vecka (dag 1–7). */
export async function createProgram(name: string): Promise<string> {
  const clean = name.trim() || 'Nytt program';
  return db.transaction('rw', programTables(), async () => {
    const now = Date.now();
    const program: Program = { id: newId(), name: clean, isActive: false, createdAt: now, updatedAt: now };
    await db.programs.add(program);
    await db.programDays.bulkAdd(emptyDays(program.id, 1, 7));
    return program.id;
  });
}

export async function updateProgram(
  programId: string,
  patch: Partial<Pick<Program, 'name' | 'notes' | 'startDate'>>,
): Promise<void> {
  await db.transaction('rw', db.programs, async () => {
    const program = await db.programs.get(programId);
    if (!program) return;
    await db.programs.put(compact({ ...program, ...patch, updatedAt: Date.now() }));
  });
}

/** Gör programmet aktivt med ett startdatum. Bara ett program kan vara aktivt. */
export async function activateProgram(programId: string, startDate: string): Promise<void> {
  await db.transaction('rw', db.programs, async () => {
    const all = await db.programs.toArray();
    const now = Date.now();
    await db.programs.bulkPut(
      all.map((p) =>
        p.id === programId
          ? { ...p, isActive: true, startDate, updatedAt: now }
          : p.isActive
            ? { ...p, isActive: false, updatedAt: now }
            : p,
      ),
    );
  });
}

export async function deactivateProgram(programId: string): Promise<void> {
  await db.transaction('rw', db.programs, async () => {
    const p = await db.programs.get(programId);
    if (p) await db.programs.put({ ...p, isActive: false, updatedAt: Date.now() });
  });
}

/** Kopierar hela programmet till ett nytt, inaktivt program utan startdatum. */
export async function copyProgram(programId: string, name: string): Promise<string> {
  return db.transaction('rw', programTables(), async () => {
    const source = await db.programs.get(programId);
    if (!source) throw new Error('Programmet finns inte.');
    const days = (await db.programDays.where('programId').equals(programId).toArray()).sort(byDay);
    const now = Date.now();
    const copy: Program = compact({
      id: newId(),
      name: name.trim() || `${source.name} (kopia)`,
      notes: source.notes,
      isActive: false,
      createdAt: now,
      updatedAt: now,
    });
    const rows = copyDayTrees(await loadDayTrees(days), copy.id, 1, newId);
    await db.programs.add(copy);
    await db.programDays.bulkAdd(rows.days);
    await db.plannedExercises.bulkAdd(rows.plannedExercises);
    await db.plannedSetGroups.bulkAdd(rows.plannedSetGroups);
    return copy.id;
  });
}

/**
 * Tar bort programmet. Gjorda pass finns kvar i historiken men kopplas loss
 * från programmet.
 */
export async function deleteProgram(programId: string): Promise<void> {
  await db.transaction('rw', [...programTables(), db.workouts, db.workoutExercises], async () => {
    const days = await db.programDays.where('programId').equals(programId).toArray();
    await deleteDayTrees(days.map((d) => d.id));
    const workouts = await db.workouts.where('programId').equals(programId).toArray();
    await db.workouts.bulkPut(workouts.map((w) => compact({ ...w, programId: undefined, programDayNumber: undefined })));
    await db.programs.delete(programId);
  });
}

// ---------------------------------------------------------------------------
// Dagar
// ---------------------------------------------------------------------------

/** Lägger till tomma dagar (vilodagar) sist i programmet. */
export async function appendDays(programId: string, count: number): Promise<void> {
  await db.transaction('rw', db.programDays, async () => {
    const n = await db.programDays.where('programId').equals(programId).count();
    await db.programDays.bulkAdd(emptyDays(programId, n + 1, count));
  });
}

/**
 * Kopierar en vecka (dag 7·(v−1)+1 … 7·v) och lägger kopiorna sist i
 * programmet, `times` gånger. Ex: bygg vecka 1 och duplicera den 3 gånger
 * → ett 4-veckorsblock.
 */
export async function duplicateWeek(programId: string, week: number, times: number): Promise<void> {
  await db.transaction('rw', programTables(), async () => {
    const days = (await db.programDays.where('programId').equals(programId).toArray()).sort(byDay);
    const source = days.filter((d) => d.dayNumber > (week - 1) * 7 && d.dayNumber <= week * 7);
    if (source.length === 0) return;
    const trees = await loadDayTrees(source);
    let next = days.length + 1;
    for (let i = 0; i < times; i++) {
      const rows = copyDayTrees(trees, programId, next, newId);
      await db.programDays.bulkAdd(rows.days);
      await db.plannedExercises.bulkAdd(rows.plannedExercises);
      await db.plannedSetGroups.bulkAdd(rows.plannedSetGroups);
      next += rows.days.length;
    }
  });
}

async function deleteDayTrees(dayIds: string[]): Promise<void> {
  const pes = await db.plannedExercises.where('programDayId').anyOf(dayIds).toArray();
  await db.plannedSetGroups
    .where('plannedExerciseId')
    .anyOf(pes.map((p) => p.id))
    .delete();
  await db.plannedExercises.bulkDelete(pes.map((p) => p.id));
  await db.programDays.bulkDelete(dayIds);
}

/**
 * Tar bort dagar och flyttar upp efterföljande dagar så att numreringen blir
 * hel igen. Pass gjorda för borttagna dagar kopplas loss; övriga pass följer
 * med sin dag.
 */
export async function deleteDays(programId: string, dayNumbers: number[]): Promise<void> {
  const remove = new Set(dayNumbers);
  await db.transaction('rw', [...programTables(), db.workouts], async () => {
    const days = (await db.programDays.where('programId').equals(programId).toArray()).sort(byDay);
    await deleteDayTrees(days.filter((d) => remove.has(d.dayNumber)).map((d) => d.id));

    const renumber = new Map<number, number>();
    let n = 1;
    for (const d of days) if (!remove.has(d.dayNumber)) renumber.set(d.dayNumber, n++);
    await db.programDays.bulkPut(
      days.filter((d) => !remove.has(d.dayNumber)).map((d) => ({ ...d, dayNumber: renumber.get(d.dayNumber)! })),
    );

    const workouts = await db.workouts.where('programId').equals(programId).toArray();
    await db.workouts.bulkPut(
      workouts.map((w) => {
        if (w.programDayNumber === undefined) return w;
        const mapped = renumber.get(w.programDayNumber);
        return compact({ ...w, programId: mapped ? w.programId : undefined, programDayNumber: mapped });
      }),
    );
  });
}

export async function updateDay(dayId: string, patch: Partial<Pick<ProgramDay, 'name' | 'notes'>>): Promise<void> {
  await db.transaction('rw', db.programDays, async () => {
    const day = await db.programDays.get(dayId);
    if (!day) return;
    const clean = Object.fromEntries(
      Object.entries(patch).map(([k, v]) => [k, typeof v === 'string' && v.trim() === '' ? undefined : v]),
    );
    await db.programDays.put(compact({ ...day, ...clean }));
  });
}

/** Ersätter en dags innehåll med en kopia av en annan dag (t.ex. "samma som dag 1"). */
export async function copyDayContent(fromDayId: string, toDayId: string): Promise<void> {
  await db.transaction('rw', programTables(), async () => {
    const from = await db.programDays.get(fromDayId);
    const to = await db.programDays.get(toDayId);
    if (!from || !to || from.id === to.id) return;
    const oldPes = await db.plannedExercises.where('programDayId').equals(to.id).toArray();
    await db.plannedSetGroups
      .where('plannedExerciseId')
      .anyOf(oldPes.map((p) => p.id))
      .delete();
    await db.plannedExercises.bulkDelete(oldPes.map((p) => p.id));
    const [tree] = await loadDayTrees([from]);
    if (!tree) return;
    const rows = copyDayTrees([tree], to.programId, to.dayNumber, newId);
    // Behåll mål-dagens id och egna namn – bara innehållet byts ut.
    const tempDayId = rows.days[0]?.id;
    await db.plannedExercises.bulkAdd(
      rows.plannedExercises.map((p) => (p.programDayId === tempDayId ? { ...p, programDayId: to.id } : p)),
    );
    await db.plannedSetGroups.bulkAdd(rows.plannedSetGroups);
    await db.programDays.put(compact({ ...to, name: to.name ?? from.name }));
  });
}

// ---------------------------------------------------------------------------
// Planerade övningar och set
// ---------------------------------------------------------------------------

export async function addPlannedExercise(dayId: string, exerciseId: string): Promise<string> {
  const settings = await getSettings();
  return db.transaction('rw', db.plannedExercises, db.plannedSetGroups, async () => {
    const count = await db.plannedExercises.where('programDayId').equals(dayId).count();
    const pe: PlannedExercise = { id: newId(), programDayId: dayId, exerciseId, position: count };
    await db.plannedExercises.add(pe);
    await db.plannedSetGroups.add({
      id: newId(),
      plannedExerciseId: pe.id,
      position: 0,
      setCount: 3,
      reps: 5,
      intensityKind: settings.defaultIntensityKind,
      intensityValue: settings.defaultIntensityKind === 'rpe' ? 8 : 2,
      load: { kind: 'none' },
    });
    return pe.id;
  });
}

export async function removePlannedExercise(plannedExerciseId: string): Promise<void> {
  await db.transaction('rw', db.plannedExercises, db.plannedSetGroups, async () => {
    const pe = await db.plannedExercises.get(plannedExerciseId);
    if (!pe) return;
    await db.plannedSetGroups.where('plannedExerciseId').equals(pe.id).delete();
    await db.plannedExercises.delete(pe.id);
    const rest = (await db.plannedExercises.where('programDayId').equals(pe.programDayId).toArray()).sort(byPosition);
    await db.plannedExercises.bulkPut(rest.map((r, i) => ({ ...r, position: i })));
  });
}

export async function movePlannedExercise(plannedExerciseId: string, direction: -1 | 1): Promise<void> {
  await db.transaction('rw', db.plannedExercises, async () => {
    const pe = await db.plannedExercises.get(plannedExerciseId);
    if (!pe) return;
    const list = (await db.plannedExercises.where('programDayId').equals(pe.programDayId).toArray()).sort(byPosition);
    const i = list.findIndex((x) => x.id === pe.id);
    const other = list[i + direction];
    if (!other) return;
    list[i + direction] = pe;
    list[i] = other;
    await db.plannedExercises.bulkPut(list.map((r, idx) => ({ ...r, position: idx })));
  });
}

export async function updatePlannedExerciseNotes(plannedExerciseId: string, notes: string): Promise<void> {
  await db.transaction('rw', db.plannedExercises, async () => {
    const pe = await db.plannedExercises.get(plannedExerciseId);
    if (pe) await db.plannedExercises.put(compact({ ...pe, notes: notes.trim() ? notes : undefined }));
  });
}

/** Lägger till en ny grupp (rad) som kopierar den sista. */
export async function addSetGroup(plannedExerciseId: string): Promise<string> {
  return db.transaction('rw', db.plannedSetGroups, async () => {
    const groups = (await db.plannedSetGroups.where('plannedExerciseId').equals(plannedExerciseId).toArray()).sort(
      byPosition,
    );
    const last = groups.at(-1);
    const group: PlannedSetGroup = last
      ? { ...last, id: newId(), position: groups.length }
      : { id: newId(), plannedExerciseId, position: 0, setCount: 3, reps: 5, load: { kind: 'none' } };
    await db.plannedSetGroups.add(group);
    return group.id;
  });
}

/**
 * Ändrar ett fält på en rad i planen, utifrån värdet i databasen just nu.
 *
 * `followIds` är samma rad i andra veckor. De får samma värde i just det
 * fältet, medan allt annat (t.ex. RPE per vecka) lämnas orört.
 */
async function changeSetGroup(
  groupId: string,
  field: GroupField,
  change: (g: PlannedSetGroup) => PlannedSetGroup,
  followIds: readonly string[] = [],
): Promise<void> {
  await db.transaction('rw', db.plannedSetGroups, async () => {
    const g = await db.plannedSetGroups.get(groupId);
    if (!g) return;
    const next = compact(change(g));
    const others = (await db.plannedSetGroups.bulkGet([...followIds])).filter((o) => o !== undefined);
    await db.plannedSetGroups.bulkPut([next, ...others.map((o) => copyField(next, o, field))]);
  });
}

/** Ger raderna i `followIds` samma värde som `groupId` i ett fält. */
export async function copySetGroupField(groupId: string, field: GroupField, followIds: readonly string[]): Promise<void> {
  await changeSetGroup(groupId, field, (g) => g, followIds);
}

export async function setSetGroupIntensity(
  groupId: string,
  intensityKind: IntensityKind,
  intensityValue: number | undefined,
  followIds?: readonly string[],
): Promise<void> {
  await changeSetGroup(groupId, 'intensity', (g) => ({ ...g, intensityKind, intensityValue }), followIds);
}

/** RPE/RIR ett steg upp eller ned. */
export async function stepSetGroupIntensity(groupId: string, direction: -1 | 1): Promise<void> {
  const { defaultIntensityKind } = await getSettings();
  await changeSetGroup(groupId, 'intensity', (g) => {
    const intensityKind = g.intensityKind ?? defaultIntensityKind;
    return { ...g, intensityKind, intensityValue: stepIntensity(intensityKind, g.intensityValue, direction) };
  });
}

export async function setSetGroupLoad(groupId: string, load: PlannedLoad, followIds?: readonly string[]): Promise<void> {
  await changeSetGroup(groupId, 'load', (g) => ({ ...g, load }), followIds);
}

/** Antal set eller reps – båda kan vara ett intervall (3–4 set, 8–10 reps). */
export type RangeField = 'sets' | 'reps';

function getRange(g: PlannedSetGroup, field: RangeField): Range {
  return field === 'sets' ? { min: g.setCount, max: g.setCountMax } : { min: g.reps, max: g.repsMax };
}

function withRange(g: PlannedSetGroup, field: RangeField, r: Range): PlannedSetGroup {
  return field === 'sets' ? { ...g, setCount: r.min, setCountMax: r.max } : { ...g, reps: r.min, repsMax: r.max };
}

/**
 * Ökar/minskar ett tal relativt värdet i databasen, så att snabba tryck på
 * −/+ aldrig tappas (samma princip som adjustSetNumber för pass).
 * `end: 'both'` flyttar hela intervallet.
 */
export async function adjustSetGroup(
  groupId: string,
  target: { range: RangeField; end: 'min' | 'max' | 'both' } | 'load',
  delta: number,
  followIds?: readonly string[],
): Promise<void> {
  if (target === 'load') {
    await changeSetGroup(
      groupId,
      'load',
      (g) => {
        if (g.load.kind === 'none') return g;
        const min = g.load.kind === 'relative' ? -100 : 0;
        const value = Math.max(min, Math.round((g.load.value + delta) * 1000) / 1000);
        return { ...g, load: { ...g.load, value } };
      },
      followIds,
    );
    return;
  }
  const { range, end } = target;
  await changeSetGroup(
    groupId,
    range,
    (g) => {
      const r = getRange(g, range);
      return withRange(g, range, end === 'both' ? shiftRange(r, delta) : adjustRange(r, end, delta));
    },
    followIds,
  );
}

/** Sätter ena änden av ett intervall till ett inskrivet värde. */
export async function setSetGroupRangeEnd(
  groupId: string,
  field: RangeField,
  end: 'min' | 'max',
  value: number,
  followIds?: readonly string[],
): Promise<void> {
  await changeSetGroup(
    groupId,
    field,
    (g) => {
      const r = getRange(g, field);
      const current = end === 'min' ? r.min : (r.max ?? r.min);
      return withRange(g, field, adjustRange(r, end, Math.round(value) - current));
    },
    followIds,
  );
}

/** Slår på/av intervall för antal set eller reps. */
export async function toggleSetGroupRange(
  groupId: string,
  field: RangeField,
  followIds?: readonly string[],
): Promise<void> {
  await changeSetGroup(
    groupId,
    field,
    (g) => withRange(g, field, toggleRange(getRange(g, field), field === 'reps' ? 2 : 1)),
    followIds,
  );
}

export async function deleteSetGroups(groupIds: readonly string[]): Promise<void> {
  await db.transaction('rw', db.plannedSetGroups, async () => {
    for (const groupId of groupIds) {
      const g = await db.plannedSetGroups.get(groupId);
      if (!g) continue;
      await db.plannedSetGroups.delete(groupId);
      const rest = (await db.plannedSetGroups.where('plannedExerciseId').equals(g.plannedExerciseId).toArray()).sort(
        byPosition,
      );
      await db.plannedSetGroups.bulkPut(rest.map((r, i) => ({ ...r, position: i })));
    }
  });
}

// ---------------------------------------------------------------------------
// Samma dag i flera veckor
// ---------------------------------------------------------------------------

/** Lägger till övningen sist på flera dagar. */
export async function addPlannedExerciseToDays(dayIds: readonly string[], exerciseId: string): Promise<void> {
  await db.transaction('rw', db.plannedExercises, db.plannedSetGroups, db.settings, async () => {
    for (const dayId of dayIds) await addPlannedExercise(dayId, exerciseId);
  });
}

/** Lägger till en ny rad sist på flera övningar, t.ex. samma övning i alla veckor. */
export async function addSetGroups(plannedExerciseIds: readonly string[]): Promise<void> {
  await db.transaction('rw', db.plannedSetGroups, async () => {
    for (const id of plannedExerciseIds) await addSetGroup(id);
  });
}

/** Tar bort flera planerade övningar, t.ex. samma övning i alla veckor. */
export async function removePlannedExercises(ids: readonly string[]): Promise<void> {
  await db.transaction('rw', db.plannedExercises, db.plannedSetGroups, async () => {
    for (const id of ids) await removePlannedExercise(id);
  });
}

/** Kopierar en planerad övning med alla rader till en annan dag. */
export async function copyPlannedExerciseToDay(plannedExerciseId: string, dayId: string): Promise<void> {
  await db.transaction('rw', db.plannedExercises, db.plannedSetGroups, async () => {
    const source = await db.plannedExercises.get(plannedExerciseId);
    if (!source) return;
    const position = await db.plannedExercises.where('programDayId').equals(dayId).count();
    const copy: PlannedExercise = { ...source, id: newId(), programDayId: dayId, position };
    await db.plannedExercises.add(copy);
    await copyMissingSetGroups(source.id, copy.id);
  });
}

/** Lägger till raderna som finns i `fromId` men saknas sist i `toId`. */
export async function copyMissingSetGroups(fromId: string, toId: string): Promise<void> {
  await db.transaction('rw', db.plannedSetGroups, async () => {
    const from = (await db.plannedSetGroups.where('plannedExerciseId').equals(fromId).toArray()).sort(byPosition);
    const count = await db.plannedSetGroups.where('plannedExerciseId').equals(toId).count();
    await db.plannedSetGroups.bulkAdd(from.slice(count).map((g) => ({ ...g, id: newId(), plannedExerciseId: toId })));
  });
}

/** Sätter ordningen på övningarna. Listan får innehålla övningar från flera dagar. */
export async function setPlannedExerciseOrder(ids: readonly string[]): Promise<void> {
  await db.transaction('rw', db.plannedExercises, async () => {
    const next = new Map<string, number>();
    const rows = (await db.plannedExercises.bulkGet([...ids])).filter((r) => r !== undefined);
    await db.plannedExercises.bulkPut(
      rows.map((r) => {
        const position = next.get(r.programDayId) ?? 0;
        next.set(r.programDayId, position + 1);
        return { ...r, position };
      }),
    );
  });
}

/** Planen för en planerad övning som text: "1 × 1 @ RPE 8, 3–4 × 8–10 · −10 %". */
export async function getPlanSummary(plannedExerciseId: string): Promise<string | null> {
  const groups = (await db.plannedSetGroups.where('plannedExerciseId').equals(plannedExerciseId).toArray()).sort(
    byPosition,
  );
  if (groups.length === 0) return null;
  const pe = await db.plannedExercises.get(plannedExerciseId);
  const exercise = pe && (await db.exercises.get(pe.exerciseId));
  return groups.map((g) => formatSetGroup(g, exercise?.unilateral)).join(', ');
}
