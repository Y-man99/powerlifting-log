import { useLiveQuery } from 'dexie-react-hooks';
import { loadOneRms } from '../db/repositories/workouts';
import type { OneRms } from '../domain/weightSuggestion';

/** Aktuellt e1RM för flera övningar. Tomt om viktförslagen är avstängda. */
export function useOneRms(exerciseIds: readonly string[], workoutId?: string): Map<string, OneRms> {
  const key = [...new Set(exerciseIds)].sort().join(',');
  return useLiveQuery(() => loadOneRms(key ? key.split(',') : [], workoutId), [key, workoutId]) ?? new Map();
}
