import type { Exercise, ExerciseCategory } from './types';

export const CATEGORY_ORDER: readonly ExerciseCategory[] = ['squat', 'bench', 'deadlift', 'accessory'];

export const CATEGORY_LABELS: Record<ExerciseCategory, string> = {
  squat: 'Knäböj',
  bench: 'Bänkpress',
  deadlift: 'Marklyft',
  accessory: 'Assistans',
};

/** Normaliserar ett namn för jämförelse ("  Pausbänk " == "pausbänk"). */
export function normalizeName(name: string): string {
  return name.trim().replace(/\s+/g, ' ').toLocaleLowerCase('sv-SE');
}

/** Tävlingslyftet i en kategori heter samma sak som kategorin ("Knäböj" i "Knäböj"). */
function isCompetitionLift(e: Pick<Exercise, 'name' | 'category'>): boolean {
  return e.category !== 'accessory' && normalizeName(e.name) === normalizeName(CATEGORY_LABELS[e.category]);
}

/** Sorterar per kategori, med tävlingslyftet först och sedan i bokstavsordning. */
export function sortExercises<T extends Pick<Exercise, 'name' | 'category'>>(list: readonly T[]): T[] {
  return [...list].sort(
    (a, b) =>
      CATEGORY_ORDER.indexOf(a.category) - CATEGORY_ORDER.indexOf(b.category) ||
      Number(isCompetitionLift(b)) - Number(isCompetitionLift(a)) ||
      a.name.localeCompare(b.name, 'sv-SE'),
  );
}

export function groupByCategory<T extends Pick<Exercise, 'name' | 'category'>>(
  list: readonly T[],
): { category: ExerciseCategory; label: string; items: T[] }[] {
  const sorted = sortExercises(list);
  return CATEGORY_ORDER.map((category) => ({
    category,
    label: CATEGORY_LABELS[category],
    items: sorted.filter((e) => e.category === category),
  })).filter((g) => g.items.length > 0);
}

/** Förinstallerade övningar. De tre tävlingslyften först i varje grupp. */
export const SEED_EXERCISES: readonly { name: string; category: ExerciseCategory; note?: string }[] = [
  { name: 'Knäböj', category: 'squat', note: 'Tävlingsknäböj' },
  { name: 'Pausknäböj', category: 'squat' },
  { name: 'Tempoknäböj', category: 'squat' },
  { name: 'Highbar-knäböj', category: 'squat' },
  { name: 'Frontböj', category: 'squat' },
  { name: 'Bänkpress', category: 'bench', note: 'Tävlingsbänk' },
  { name: 'Pausbänk (lång paus)', category: 'bench' },
  { name: 'Tempobänk', category: 'bench' },
  { name: 'Smal bänkpress', category: 'bench' },
  { name: 'Larsenpress', category: 'bench' },
  { name: 'Marklyft', category: 'deadlift', note: 'Tävlingsmark' },
  { name: 'Deficitmark', category: 'deadlift' },
  { name: 'Pausmark', category: 'deadlift' },
  { name: 'Blockmark', category: 'deadlift' },
  { name: 'Rumänsk marklyft', category: 'deadlift' },
  { name: 'Militärpress', category: 'accessory' },
  { name: 'Skivstångsrodd', category: 'accessory' },
  { name: 'Chins', category: 'accessory' },
  { name: 'Dips', category: 'accessory' },
];
