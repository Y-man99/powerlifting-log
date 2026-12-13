/**
 * Den lokala databasen (IndexedDB via Dexie).
 *
 * All data lagras i webbläsaren på telefonen. Databasen är "source of truth":
 * varje ändring skrivs direkt hit, så inget går förlorat om appen stängs.
 *
 * ── Migreringar ─────────────────────────────────────────────────────────────
 * Schemat är versionerat. Ändra ALDRIG en befintlig version(...) när appen väl
 * används – lägg i stället till en ny version under den gamla, t.ex.:
 *
 *   this.version(2)
 *     .stores({ workouts: 'id, startedAt, programId, location' })   // nytt index
 *     .upgrade(async (tx) => {
 *       await tx.table('workouts').toCollection().modify((w) => { w.location = 'Hemmagym'; });
 *     });
 *
 * Dexie kör automatiskt de uppgraderingar som behövs när appen öppnas, så din
 * data följer med till nya versioner av appen.
 *
 * Strängen i stores() listar primärnyckeln först och sedan fält som behöver
 * index (sådant vi söker/sorterar på). Övriga fält behöver inte listas.
 * Obs! Booleska värden kan inte indexeras i IndexedDB.
 */
import Dexie, { type EntityTable } from 'dexie';
import { SEED_EXERCISES } from '../domain/exercises';
import { newId } from '../domain/ids';
import type {
  Exercise,
  PlannedExercise,
  PlannedSetGroup,
  Program,
  ProgramDay,
  SettingRow,
  Workout,
  WorkoutExercise,
  WorkoutSet,
} from '../domain/types';
import { compact } from '../domain/compact';

/** Automatiska säkerhetskopior (t.ex. före import). Ingår inte i exporten. */
export interface BackupRow {
  id: string;
  createdAt: number;
  reason: string;
  /** En komplett exportfil som JSON-text. */
  json: string;
}

export class AppDatabase extends Dexie {
  exercises!: EntityTable<Exercise, 'id'>;
  workouts!: EntityTable<Workout, 'id'>;
  workoutExercises!: EntityTable<WorkoutExercise, 'id'>;
  sets!: EntityTable<WorkoutSet, 'id'>;
  programs!: EntityTable<Program, 'id'>;
  programDays!: EntityTable<ProgramDay, 'id'>;
  plannedExercises!: EntityTable<PlannedExercise, 'id'>;
  plannedSetGroups!: EntityTable<PlannedSetGroup, 'id'>;
  settings!: EntityTable<SettingRow, 'key'>;
  backups!: EntityTable<BackupRow, 'id'>;

  constructor(name = 'powerlifting-logg') {
    super(name);

    // ── Version 1 ──
    this.version(1).stores({
      exercises: 'id, name, category',
      workouts: 'id, startedAt, programId',
      workoutExercises: 'id, workoutId, exerciseId',
      sets: 'id, workoutExerciseId',
      programs: 'id',
      programDays: 'id, programId',
      plannedExercises: 'id, programDayId, exerciseId',
      plannedSetGroups: 'id, plannedExerciseId',
      settings: 'key',
      backups: 'id, createdAt',
    });

    // Körs en enda gång, när databasen skapas första gången.
    this.on('populate', (tx) => {
      const now = Date.now();
      void tx.table('exercises').bulkAdd(
        SEED_EXERCISES.map((e) => compact({ id: newId(), ...e, createdAt: now, updatedAt: now })),
      );
    });
  }
}

export const db = new AppDatabase();

/** Tabellerna som ingår i export/import, i den ordning de exporteras. */
export function dataTables(database: AppDatabase = db) {
  return {
    exercises: database.exercises,
    workouts: database.workouts,
    workoutExercises: database.workoutExercises,
    sets: database.sets,
    programs: database.programs,
    programDays: database.programDays,
    plannedExercises: database.plannedExercises,
    plannedSetGroups: database.plannedSetGroups,
    settings: database.settings,
  };
}

/**
 * Ber webbläsaren att inte rensa vår data automatiskt vid platsbrist.
 * Appar som lagts till på hemskärmen får i regel det direkt.
 */
export async function requestPersistentStorage(): Promise<boolean> {
  try {
    if (!navigator.storage?.persist) return false;
    if (await navigator.storage.persisted()) return true;
    return await navigator.storage.persist();
  } catch {
    return false;
  }
}
