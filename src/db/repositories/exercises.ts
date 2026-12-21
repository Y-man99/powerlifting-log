import { compact } from '../../domain/compact';
import { normalizeName, sortExercises } from '../../domain/exercises';
import { newId } from '../../domain/ids';
import type { Exercise } from '../../domain/types';
import { db } from '../db';

export interface ExerciseInput {
  name: string;
  note?: string;
  /** En sida i taget: set loggas separat för vänster och höger. */
  unilateral?: boolean;
}

export async function listExercises(): Promise<Exercise[]> {
  return sortExercises(await db.exercises.toArray());
}

export async function getExercise(id: string): Promise<Exercise | undefined> {
  return db.exercises.get(id);
}

function cleanInput(input: ExerciseInput): ExerciseInput {
  const name = input.name.trim().replace(/\s+/g, ' ');
  if (!name) throw new Error('Övningen måste ha ett namn.');
  const note = input.note?.trim();
  return { name, note: note ? note : undefined, unilateral: input.unilateral ? true : undefined };
}

async function assertUniqueName(name: string, exceptId?: string) {
  const wanted = normalizeName(name);
  const clash = await db.exercises.filter((e) => e.id !== exceptId && normalizeName(e.name) === wanted).first();
  if (clash) throw new Error(`Det finns redan en övning som heter "${clash.name}".`);
}

export async function createExercise(input: ExerciseInput): Promise<string> {
  const clean = cleanInput(input);
  return db.transaction('rw', db.exercises, async () => {
    await assertUniqueName(clean.name);
    const now = Date.now();
    const exercise: Exercise = compact({ id: newId(), ...clean, createdAt: now, updatedAt: now });
    await db.exercises.add(exercise);
    return exercise.id;
  });
}

export async function updateExercise(id: string, input: ExerciseInput): Promise<void> {
  const clean = cleanInput(input);
  await db.transaction('rw', db.exercises, async () => {
    const existing = await db.exercises.get(id);
    if (!existing) throw new Error('Övningen finns inte.');
    await assertUniqueName(clean.name, id);
    await db.exercises.put(compact({ ...existing, ...clean, updatedAt: Date.now() }));
  });
}

/** Antal pass där övningen har använts. */
export async function countExerciseUsage(id: string): Promise<number> {
  const rows = await db.workoutExercises.where('exerciseId').equals(id).toArray();
  return new Set(rows.map((r) => r.workoutId)).size;
}
