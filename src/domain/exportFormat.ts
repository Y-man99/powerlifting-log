/**
 * Exportformatet för all data (JSON).
 *
 * Filen är plattformsoberoende: samma fil kan importeras i appen på iPhone,
 * Android eller i en dator. Formatet är versionerat via `formatVersion`.
 *
 * Om formatet ändras i framtiden:
 *   1. Öka CURRENT_EXPORT_VERSION.
 *   2. Lägg till en uppgraderingsfunktion i UPGRADES som gör om en fil från
 *      föregående version till den nya. Gamla exportfiler kan då fortfarande
 *      importeras – de uppgraderas steg för steg innan valideringen.
 *
 * Tabellerna exporteras "platt", precis som de ligger i databasen. Det gör
 * att export → import alltid ger exakt samma data tillbaka.
 */
import { z } from 'zod';
import {
  appSettingsSchema,
  exerciseSchema,
  plannedExerciseSchema,
  plannedSetGroupSchema,
  programDaySchema,
  programSchema,
  settingRowSchema,
  workoutExerciseSchema,
  workoutSchema,
  workoutSetSchema,
} from './schemas';

export const EXPORT_FORMAT_ID = 'powerlifting-logg-export';
/**
 * Versionshistorik:
 *   1 – fas 1
 *   2 – fas 2: övningar har inte längre fältet `category`
 */
export const CURRENT_EXPORT_VERSION = 2;

export const exportDataSchema = z.object({
  exercises: z.array(exerciseSchema),
  workouts: z.array(workoutSchema),
  workoutExercises: z.array(workoutExerciseSchema),
  sets: z.array(workoutSetSchema),
  programs: z.array(programSchema),
  programDays: z.array(programDaySchema),
  plannedExercises: z.array(plannedExerciseSchema),
  plannedSetGroups: z.array(plannedSetGroupSchema),
  settings: z.array(settingRowSchema),
});

export const exportFileSchema = z.object({
  format: z.literal(EXPORT_FORMAT_ID),
  formatVersion: z.literal(CURRENT_EXPORT_VERSION),
  exportedAt: z.string(),
  data: exportDataSchema,
});

export type ExportData = z.infer<typeof exportDataSchema>;
export type ExportFile = z.infer<typeof exportFileSchema>;
export type ExportTableName = keyof ExportData;

export const EXPORT_TABLES: readonly ExportTableName[] = [
  'exercises',
  'workouts',
  'workoutExercises',
  'sets',
  'programs',
  'programDays',
  'plannedExercises',
  'plannedSetGroups',
  'settings',
];

/**
 * Uppgraderingar mellan formatversioner. Nyckeln är versionen man uppgraderar
 * FRÅN, och funktionen returnerar filen i nästa version.
 */
type RawFile = Record<string, unknown> & { formatVersion: number };
const UPGRADES: Record<number, (file: RawFile) => RawFile> = {
  // 1 → 2: ta bort övningarnas kategori.
  1: (file) => {
    const data = (file.data ?? {}) as Record<string, unknown>;
    const exercises = Array.isArray(data.exercises)
      ? data.exercises.map((e: unknown) => {
          if (typeof e !== 'object' || e === null) return e;
          const { category: _removed, ...rest } = e as Record<string, unknown>;
          void _removed;
          return rest;
        })
      : data.exercises;
    return { ...file, formatVersion: 2, data: { ...data, exercises } };
  },
};

export function createExportFile(data: ExportData, now: Date = new Date()): ExportFile {
  return {
    format: EXPORT_FORMAT_ID,
    formatVersion: CURRENT_EXPORT_VERSION,
    exportedAt: now.toISOString(),
    data,
  };
}

export function serializeExportFile(file: ExportFile): string {
  return JSON.stringify(file, null, 2);
}

export type ParseResult = { ok: true; file: ExportFile } | { ok: false; errors: string[] };

/**
 * Läser och validerar en exportfil. Ingenting skrivs till databasen här –
 * anroparen bestämmer vad som ska göras med ett godkänt resultat.
 */
export function parseExportFile(text: string): ParseResult {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { ok: false, errors: ['Filen är inte giltig JSON.'] };
  }

  if (typeof raw !== 'object' || raw === null || (raw as { format?: unknown }).format !== EXPORT_FORMAT_ID) {
    return { ok: false, errors: ['Filen är inte en export från Powerlifting-logg.'] };
  }

  let file = raw as RawFile;
  if (typeof file.formatVersion !== 'number' || !Number.isInteger(file.formatVersion) || file.formatVersion < 1) {
    return { ok: false, errors: ['Filen saknar giltig formatversion.'] };
  }
  if (file.formatVersion > CURRENT_EXPORT_VERSION) {
    return {
      ok: false,
      errors: [
        `Filen är skapad med en nyare version av appen (format ${file.formatVersion}). ` +
          `Uppdatera appen och försök igen.`,
      ],
    };
  }
  while (file.formatVersion < CURRENT_EXPORT_VERSION) {
    const upgrade = UPGRADES[file.formatVersion];
    if (!upgrade) return { ok: false, errors: [`Kan inte uppgradera från format ${file.formatVersion}.`] };
    file = upgrade(file);
  }

  const parsed = exportFileSchema.safeParse(file);
  if (!parsed.success) {
    const errors = parsed.error.issues.slice(0, 20).map((issue) => {
      const path = issue.path.join('.');
      return path ? `${path}: ${issue.message}` : issue.message;
    });
    if (parsed.error.issues.length > 20) errors.push(`… och ${parsed.error.issues.length - 20} fel till.`);
    return { ok: false, errors };
  }

  const integrityErrors = checkIntegrity(parsed.data.data);
  if (integrityErrors.length > 0) return { ok: false, errors: integrityErrors };

  return { ok: true, file: parsed.data };
}

/**
 * Kontrollerar sådant som Zod inte ser per rad: unika id:n och att alla
 * referenser mellan tabellerna pekar på något som finns.
 */
export function checkIntegrity(data: ExportData): string[] {
  const errors: string[] = [];

  const idSet = (table: ExportTableName, rows: readonly { id: string }[]) => {
    const ids = new Set<string>();
    for (const row of rows) {
      if (ids.has(row.id)) errors.push(`${table}: id ${row.id} förekommer flera gånger.`);
      ids.add(row.id);
    }
    return ids;
  };

  const exerciseIds = idSet('exercises', data.exercises);
  const workoutIds = idSet('workouts', data.workouts);
  const workoutExerciseIds = idSet('workoutExercises', data.workoutExercises);
  idSet('sets', data.sets);
  const programIds = idSet('programs', data.programs);
  const programDayIds = idSet('programDays', data.programDays);
  const plannedExerciseIds = idSet('plannedExercises', data.plannedExercises);
  idSet('plannedSetGroups', data.plannedSetGroups);

  const ref = (table: string, rowId: string, field: string, value: string | undefined, target: Set<string>) => {
    if (value !== undefined && !target.has(value)) {
      errors.push(`${table} ${rowId}: ${field} pekar på något som inte finns (${value}).`);
    }
  };

  for (const w of data.workouts) ref('workouts', w.id, 'programId', w.programId, programIds);
  for (const we of data.workoutExercises) {
    ref('workoutExercises', we.id, 'workoutId', we.workoutId, workoutIds);
    ref('workoutExercises', we.id, 'exerciseId', we.exerciseId, exerciseIds);
    ref('workoutExercises', we.id, 'plannedExerciseId', we.plannedExerciseId, plannedExerciseIds);
  }
  for (const s of data.sets) ref('sets', s.id, 'workoutExerciseId', s.workoutExerciseId, workoutExerciseIds);
  for (const d of data.programDays) ref('programDays', d.id, 'programId', d.programId, programIds);
  for (const pe of data.plannedExercises) {
    ref('plannedExercises', pe.id, 'programDayId', pe.programDayId, programDayIds);
    ref('plannedExercises', pe.id, 'exerciseId', pe.exerciseId, exerciseIds);
  }
  for (const g of data.plannedSetGroups) {
    ref('plannedSetGroups', g.id, 'plannedExerciseId', g.plannedExerciseId, plannedExerciseIds);
  }

  if (data.programs.filter((p) => p.isActive).length > 1) {
    errors.push('Mer än ett program är markerat som aktivt.');
  }

  const keys = new Set<string>();
  for (const row of data.settings) {
    if (keys.has(row.key)) errors.push(`settings: nyckeln ${row.key} förekommer flera gånger.`);
    keys.add(row.key);
    if (row.key === 'app' && !appSettingsSchema.safeParse(row.value).success) {
      errors.push('settings: appinställningarna har ogiltigt format.');
    }
  }

  return errors;
}

/** Antal rader per tabell, för att visa vad en fil innehåller. */
export function summarizeExport(data: ExportData) {
  return {
    exercises: data.exercises.length,
    workouts: data.workouts.length,
    sets: data.sets.length,
    programs: data.programs.length,
  };
}
