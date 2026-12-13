/**
 * Uppskattat 1RM (e1RM) från vikt, reps och RPE/RIR.
 *
 * Metod: RPE-tabellen (Mike Tuchscherer / RTS). Den anger hur många procent
 * av 1RM man klarar för ett visst antal reps "till failure" (RPE 10).
 * Set med reserv räknas om till effektiva reps:
 *
 *   effektiva reps = reps + RIR       (RIR = 10 − RPE)
 *
 * 3 reps @ RPE 8 räknas alltså som 5 reps @ RPE 10 → 86,3 % av 1RM.
 * Halva RPE-steg (8,5) interpoleras linjärt i tabellen.
 *
 * Set utan RPE/RIR räknas som RPE 10 (inga reps i reserv). Det ger den
 * lägsta, alltså försiktigaste, uppskattningen.
 *
 * Tabellen gäller 1–12 effektiva reps. Över 12 förlängs den med Epleys
 * formel, anpassad så att kurvan går ihop vid 12. Uppskattningar från
 * många reps är mindre säkra än från få.
 */
import type { WorkoutSet } from './types';

/** Procent av 1RM vid 1–12 reps till failure (RPE 10). Index 0 = 1 rep. */
const RPE10_PERCENT = [100, 95.5, 92.2, 89.2, 86.3, 83.7, 81.1, 78.6, 76.2, 73.9, 70.7, 68.0] as const;

const TABLE_MAX = RPE10_PERCENT.length;
const LAST = 68.0; // = RPE10_PERCENT[11]

/** Epley: andel av 1RM vid n reps = 1 / (1 + n/30). */
const epley = (reps: number) => 1 / (1 + reps / 30);

/**
 * Procent av 1RM som man klarar för `effectiveReps` reps till failure.
 * Tar decimaler (5,5 effektiva reps vid RPE 9,5).
 */
export function percentOfOneRm(effectiveReps: number): number {
  if (effectiveReps <= 1) return 100;
  if (effectiveReps >= TABLE_MAX) return (LAST * epley(effectiveReps)) / epley(TABLE_MAX);
  const lower = Math.floor(effectiveReps);
  const frac = effectiveReps - lower;
  const a = RPE10_PERCENT[lower - 1] ?? 100;
  const b: number = RPE10_PERCENT[lower] ?? LAST;
  return a + (b - a) * frac;
}

/**
 * e1RM för ett set. `rpe` saknas = RPE 10. Returnerar undefined om setet
 * saknar vikt eller reps.
 */
export function estimateOneRm(weightKg: number | undefined, reps: number | undefined, rpe?: number): number | undefined {
  if (weightKg === undefined || reps === undefined || weightKg <= 0 || reps <= 0) return undefined;
  const rir = rpe === undefined ? 0 : Math.max(0, 10 - rpe);
  return (weightKg * 100) / percentOfOneRm(reps + rir);
}

/** e1RM för ett sparat set (använder det normaliserade `rpe`-fältet). */
export function setOneRm(set: Pick<WorkoutSet, 'weightKg' | 'reps' | 'rpe'>): number | undefined {
  return estimateOneRm(set.weightKg, set.reps, set.rpe);
}

/** Avrundar till en decimal för visning och lagring i CSV. */
export function roundOneRm(value: number): number {
  return Math.round(value * 10) / 10;
}
