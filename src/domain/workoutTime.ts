/**
 * Passets tider när de ändras i efterhand: start, slut och längd.
 * Start och slut sparas. Längden är alltid skillnaden mellan dem.
 */
import type { WorkoutSet } from './types';

const MINUTE = 60_000;

/** 95 minuter → { hours: 1, minutes: 35 }. */
export function splitDuration(ms: number): { hours: number; minutes: number } {
  const total = Math.max(0, Math.floor(ms / MINUTE));
  return { hours: Math.floor(total / 60), minutes: total % 60 };
}

/** Tolkar timmar och minuter som text. Ett tomt fält räknas som 0. undefined om något är ogiltigt eller båda är tomma. */
export function parseDuration(hours: string, minutes: string): number | undefined {
  if (!hours.trim() && !minutes.trim()) return undefined;
  const parts = [hours, minutes].map((t) => (/^\d*$/.test(t.trim()) ? Number(t.trim()) : NaN));
  const [h = NaN, m = NaN] = parts;
  const ms = (h * 60 + m) * MINUTE;
  return Number.isFinite(ms) ? ms : undefined;
}

/** Hur långt efter sista setet passet får sluta innan vi föreslår en annan sluttid. */
const SUGGEST_AFTER = 5 * MINUTE;

/**
 * Förslag på sluttid när man har glömt att avsluta passet: minuten efter att
 * sista setet bockades av. undefined om sluttiden redan stämmer.
 *
 * Set som bockades av vid eller efter sluttiden räknas inte. De markerades när
 * passet avslutades ("Markera alla som utförda") eller vid en senare ändring.
 */
export function suggestEnd(
  sets: readonly Pick<WorkoutSet, 'completedAt'>[],
  startedAt: number,
  endedAt: number,
): { lastSetAt: number; endedAt: number } | undefined {
  const during = sets.flatMap(({ completedAt: t }) => (t !== undefined && t > startedAt && t < endedAt ? [t] : []));
  if (during.length === 0) return undefined;
  const lastSetAt = Math.max(...during);
  if (endedAt - lastSetAt < SUGGEST_AFTER) return undefined;
  return { lastSetAt, endedAt: (Math.floor(lastSetAt / MINUTE) + 1) * MINUTE };
}
