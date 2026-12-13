/**
 * Export, import och automatiska säkerhetskopior av all data.
 */
import { createExportFile, serializeExportFile, type ExportData, type ExportFile } from '../../domain/exportFormat';
import { newId } from '../../domain/ids';
import { db, dataTables, type BackupRow } from '../db';

const MAX_BACKUPS = 5;

/** Läser alla tabeller i en och samma transaktion (en konsekvent ögonblicksbild). */
export async function readAllData(): Promise<ExportData> {
  const t = dataTables();
  return db.transaction('r', Object.values(t), async () => ({
    exercises: await t.exercises.toArray(),
    workouts: await t.workouts.toArray(),
    workoutExercises: await t.workoutExercises.toArray(),
    sets: await t.sets.toArray(),
    programs: await t.programs.toArray(),
    programDays: await t.programDays.toArray(),
    plannedExercises: await t.plannedExercises.toArray(),
    plannedSetGroups: await t.plannedSetGroups.toArray(),
    settings: await t.settings.toArray(),
  }));
}

export async function exportAllAsJson(): Promise<string> {
  return serializeExportFile(createExportFile(await readAllData()));
}

/**
 * Ersätter ALL data med innehållet i en (redan validerad) exportfil.
 * Allt sker i en transaktion: antingen lyckas hela importen eller så
 * ändras ingenting.
 */
async function replaceAllData(data: ExportData): Promise<void> {
  const t = dataTables();
  await db.transaction('rw', Object.values(t), async () => {
    for (const table of Object.values(t)) await table.clear();
    await t.exercises.bulkAdd(data.exercises);
    await t.workouts.bulkAdd(data.workouts);
    await t.workoutExercises.bulkAdd(data.workoutExercises);
    await t.sets.bulkAdd(data.sets);
    await t.programs.bulkAdd(data.programs);
    await t.programDays.bulkAdd(data.programDays);
    await t.plannedExercises.bulkAdd(data.plannedExercises);
    await t.plannedSetGroups.bulkAdd(data.plannedSetGroups);
    await t.settings.bulkAdd(data.settings);
  });
}

/** Sparar en säkerhetskopia av nuvarande data inne i appen. Behåller de 5 senaste. */
export async function createBackup(reason: string): Promise<void> {
  const json = await exportAllAsJson();
  await db.transaction('rw', db.backups, async () => {
    await db.backups.add({ id: newId(), createdAt: Date.now(), reason, json });
    const all = await db.backups.orderBy('createdAt').reverse().toArray();
    await db.backups.bulkDelete(all.slice(MAX_BACKUPS).map((b) => b.id));
  });
}

export async function listBackups(): Promise<Omit<BackupRow, 'json'>[]> {
  const all = await db.backups.orderBy('createdAt').reverse().toArray();
  return all.map(({ id, createdAt, reason }) => ({ id, createdAt, reason }));
}

export async function getBackupJson(id: string): Promise<string | undefined> {
  return (await db.backups.get(id))?.json;
}

/** Importerar en validerad fil. Tar först en säkerhetskopia av nuvarande data. */
export async function importExportFile(file: ExportFile, backupReason = 'Före import'): Promise<void> {
  await createBackup(backupReason);
  await replaceAllData(file.data);
}
