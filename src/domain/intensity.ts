/**
 * RPE och RIR.
 *
 * RPE (Rate of Perceived Exertion) 10 = maxansträngning, inga reps kvar.
 * RIR (Reps In Reserve) = hur många reps du hade kvar.
 * Sambandet som används: RPE = 10 − RIR (och tvärtom).
 *
 * RIR anges i hela steg 0–5, där 5 betyder "5 eller fler".
 * RPE anges i halvsteg. Snabbvalen i appen är 6–10, men lägre värden
 * (ner till 1) godtas så att omräknad RIR 5+ (= RPE 5) går att lagra.
 */
import type { IntensityKind } from './types';
import { formatNumber } from './format';

export const RPE_CHOICES = [6, 6.5, 7, 7.5, 8, 8.5, 9, 9.5, 10] as const;
export const RIR_CHOICES = [0, 1, 2, 3, 4, 5] as const;
export const RIR_MAX = 5;

export function isValidIntensity(kind: IntensityKind, value: number): boolean {
  if (!Number.isFinite(value)) return false;
  if (kind === 'rpe') return value >= 1 && value <= 10 && Number.isInteger(value * 2);
  return value >= 0 && value <= RIR_MAX && Number.isInteger(value);
}

/** Ett steg upp eller ned i skalans snabbval. Saknas värde börjar vi på RPE 8 / RIR 2. */
export function stepIntensity(kind: IntensityKind, value: number | undefined, direction: -1 | 1): number {
  if (value === undefined) return kind === 'rpe' ? 8 : 2;
  const [min, max, step] = kind === 'rpe' ? [6, 10, 0.5] : [0, RIR_MAX, 1];
  return Math.min(max, Math.max(min, value + direction * step));
}

/** Omvandlar ett värde i valfri skala till RPE. */
export function toRpe(kind: IntensityKind, value: number): number {
  return kind === 'rpe' ? value : 10 - value;
}

/** Omvandlar ett RPE-värde till RIR (kan bli ett halvt värde, t.ex. RPE 7,5 → 2,5). */
export function rpeToRir(rpe: number): number {
  return 10 - rpe;
}

/**
 * Konverterar ett värde från en skala till en annan och anpassar det till
 * mottagarskalans tillåtna steg (RIR avrundas till heltal, max 5).
 */
export function convertIntensity(from: IntensityKind, value: number, to: IntensityKind): number {
  if (from === to) return value;
  if (to === 'rpe') return toRpe('rir', value);
  // RPE → RIR: avrunda halvsteg nedåt i reps (RPE 7,5 → RIR 2) – det försiktiga valet.
  const rir = Math.floor(rpeToRir(value));
  return Math.min(Math.max(rir, 0), RIR_MAX);
}

/** "RPE 7,5", "RIR 2", "RIR 5+" */
export function formatIntensity(kind: IntensityKind, value: number): string {
  if (kind === 'rir') return value >= RIR_MAX ? `RIR ${RIR_MAX}+` : `RIR ${formatNumber(value)}`;
  return `RPE ${formatNumber(value)}`;
}

/** Kort form utan prefix för listor: "@8", "@7,5" respektive "2 RIR". */
export function formatIntensityShort(kind: IntensityKind, value: number): string {
  if (kind === 'rir') return value >= RIR_MAX ? `${RIR_MAX}+ RIR` : `${formatNumber(value)} RIR`;
  return `@${formatNumber(value)}`;
}

/** Motsvarigheten i den andra skalan: "≈ RIR 2,5" eller "≈ RPE 8". */
export function formatEquivalent(kind: IntensityKind, value: number): string {
  if (kind === 'rpe') {
    return `≈ RIR ${formatNumber(rpeToRir(value))}`;
  }
  return value >= RIR_MAX ? `≈ RPE ${formatNumber(toRpe('rir', value))} eller lägre` : `≈ RPE ${formatNumber(toRpe('rir', value))}`;
}
