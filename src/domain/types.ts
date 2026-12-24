/**
 * TypeScript-typer som härleds från Zod-schemana i schemas.ts,
 * så att typer och validering aldrig kan glida isär.
 */
import type { z } from 'zod';
import type {
  appSettingsSchema,
  competitionSchema,
  exerciseSchema,
  intensityKindSchema,
  plannedExerciseSchema,
  plannedLoadSchema,
  plannedSetGroupSchema,
  plannedSnapshotSchema,
  programDaySchema,
  programSchema,
  setSideSchema,
  settingRowSchema,
  trainingBlockSchema,
  workoutExerciseSchema,
  workoutSchema,
  workoutSetSchema,
} from './schemas';

export type IntensityKind = z.infer<typeof intensityKindSchema>;

export type Exercise = z.infer<typeof exerciseSchema>;
export type Workout = z.infer<typeof workoutSchema>;
export type WorkoutExercise = z.infer<typeof workoutExerciseSchema>;
export type PlannedSnapshot = z.infer<typeof plannedSnapshotSchema>;
export type SetSide = z.infer<typeof setSideSchema>;
export type WorkoutSet = z.infer<typeof workoutSetSchema>;

export type Program = z.infer<typeof programSchema>;
export type ProgramDay = z.infer<typeof programDaySchema>;
export type PlannedExercise = z.infer<typeof plannedExerciseSchema>;
export type PlannedLoad = z.infer<typeof plannedLoadSchema>;
export type PlannedSetGroup = z.infer<typeof plannedSetGroupSchema>;

export type TrainingBlock = z.infer<typeof trainingBlockSchema>;
export type Competition = z.infer<typeof competitionSchema>;
export type AppSettings = z.infer<typeof appSettingsSchema>;
export type SettingRow = z.infer<typeof settingRowSchema>;
