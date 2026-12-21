import { formatNumber } from './format';
import { formatIntensityShort } from './intensity';
import { SIDE_SHORT } from './sides';
import type { WorkoutSet } from './types';

type SetLike = Pick<WorkoutSet, 'weightKg' | 'reps' | 'intensityKind' | 'intensityValue' | 'side'>;

/** "140 × 5 @8" – kompakt form för t.ex. "Förra gången". Unilateralt: "20 × 10 @8 V". */
export function formatSetCompact(set: SetLike): string {
  const weight = set.weightKg !== undefined ? formatNumber(set.weightKg) : '–';
  const reps = set.reps !== undefined ? String(set.reps) : '–';
  const intensity =
    set.intensityKind !== undefined && set.intensityValue !== undefined
      ? ` ${formatIntensityShort(set.intensityKind, set.intensityValue)}`
      : '';
  return `${weight} × ${reps}${intensity}${set.side ? ` ${SIDE_SHORT[set.side]}` : ''}`;
}

/**
 * Slår ihop likadana set i följd: [140×5, 140×5, 140×5] → "3 × 140 × 5".
 * Gör sammanfattningar korta och läsbara.
 *
 * Unilaterala set: "3 × 20 × 10 per sida" om sidorna är lika, annars
 * "V: 20 × 10 · H: 20 × 8".
 */
export function summarizeSets(sets: readonly SetLike[]): string {
  if (!sets.some((s) => s.side)) return summarizeRuns(sets);
  const only = (side: SetLike['side']) =>
    summarizeRuns(sets.filter((s) => s.side === side).map((s) => ({ ...s, side: undefined })));
  const [both, left, right] = [only(undefined), only('left'), only('right')];
  const sided = left === right ? [`${left} per sida`] : [left && `V: ${left}`, right && `H: ${right}`];
  return [both, ...sided].filter(Boolean).join(' · ');
}

function summarizeRuns(sets: readonly SetLike[]): string {
  const groups: { text: string; count: number }[] = [];
  for (const s of sets) {
    const text = formatSetCompact(s);
    const last = groups[groups.length - 1];
    if (last && last.text === text) last.count++;
    else groups.push({ text, count: 1 });
  }
  return groups.map((g) => (g.count > 1 ? `${g.count} × ${g.text}` : g.text)).join(', ');
}
