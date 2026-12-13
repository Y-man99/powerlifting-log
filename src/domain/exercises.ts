import type { Exercise } from './types';

/** Tävlingslyften, i den ordning de visas överst i listor. */
export const COMPETITION_LIFTS = ['Knäböj', 'Bänkpress', 'Marklyft'] as const;

/** Normaliserar ett namn för jämförelse ("  Pausbänk " == "pausbänk"). */
export function normalizeName(name: string): string {
  return name.trim().replace(/\s+/g, ' ').toLocaleLowerCase('sv-SE');
}

const competitionRank = new Map(COMPETITION_LIFTS.map((name, i) => [normalizeName(name), i]));

/** Sorterar med tävlingslyften först (knäböj, bänk, mark) och resten i bokstavsordning. */
export function sortExercises<T extends Pick<Exercise, 'name'>>(list: readonly T[]): T[] {
  const rank = (e: T) => competitionRank.get(normalizeName(e.name)) ?? COMPETITION_LIFTS.length;
  return [...list].sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name, 'sv-SE'));
}

/** Förinstallerade övningar när databasen skapas. */
export const SEED_EXERCISES: readonly { name: string }[] = COMPETITION_LIFTS.map((name) => ({ name }));

/**
 * Övningar som tidigare versioner av appen förinstallerade. Används av
 * databasmigreringen för att städa bort de som aldrig har använts.
 */
export const LEGACY_SEED_NAMES: readonly string[] = [
  'Pausknäböj',
  'Tempoknäböj',
  'Highbar-knäböj',
  'Frontböj',
  'Pausbänk (lång paus)',
  'Tempobänk',
  'Smal bänkpress',
  'Larsenpress',
  'Deficitmark',
  'Pausmark',
  'Blockmark',
  'Rumänsk marklyft',
  'Militärpress',
  'Skivstångsrodd',
  'Chins',
  'Dips',
];
