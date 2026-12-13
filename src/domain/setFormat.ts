import { formatNumber } from './format';
import { formatIntensityShort } from './intensity';
import type { WorkoutSet } from './types';

type SetLike = Pick<WorkoutSet, 'weightKg' | 'reps' | 'intensityKind' | 'intensityValue'>;

/** "140 × 5 @8" – kompakt form för t.ex. "Förra gången". */
export function formatSetCompact(set: SetLike): string {
  const weight = set.weightKg !== undefined ? formatNumber(set.weightKg) : '–';
  const reps = set.reps !== undefined ? String(set.reps) : '–';
  const intensity =
    set.intensityKind !== undefined && set.intensityValue !== undefined
      ? ` ${formatIntensityShort(set.intensityKind, set.intensityValue)}`
      : '';
  return `${weight} × ${reps}${intensity}`;
}

/**
 * Slår ihop likadana set i följd: [140×5, 140×5, 140×5] → "3 × 140 × 5".
 * Gör sammanfattningar korta och läsbara.
 */
export function summarizeSets(sets: readonly SetLike[]): string {
  const groups: { text: string; count: number }[] = [];
  for (const s of sets) {
    const text = formatSetCompact(s);
    const last = groups[groups.length - 1];
    if (last && last.text === text) last.count++;
    else groups.push({ text, count: 1 });
  }
  return groups.map((g) => (g.count > 1 ? `${g.count} × ${g.text}` : g.text)).join(', ');
}
