/**
 * Planering fram till en tävling: hur långt det är kvar och när varje block
 * ska börja.
 *
 * Blocken räknas baklänges från tävlingen i hela kalenderveckor (mån–sön).
 * Tävlingsveckan är alltid sista veckan i sista blocket, så varje block börjar
 * på en måndag och passar ihop med programmens startdatum.
 */
import { addDays, daysBetween, nextMonday, weekdayIndex } from './schedule';
import type { TrainingBlock } from './types';

export const MAX_BLOCKS = 20;
export const MAX_BLOCK_WEEKS = 26;

const mondayOf = (iso: string) => addDays(iso, -weekdayIndex(iso));

/** Tid kvar som hela veckor och dagar. null om tävlingen har varit. */
export function timeUntil(date: string, today: string): { weeks: number; days: number } | null {
  const total = daysBetween(today, date);
  return total < 0 ? null : { weeks: Math.floor(total / 7), days: total % 7 };
}

/** "11 veckor och 3 dagar", "1 vecka", "i dag". */
export function formatTimeUntil({ weeks, days }: { weeks: number; days: number }): string {
  const parts = [];
  if (weeks > 0) parts.push(formatWeeks(weeks));
  if (days > 0) parts.push(`${days} ${days === 1 ? 'dag' : 'dagar'}`);
  return parts.join(' och ') || 'i dag';
}

export function formatWeeks(n: number): string {
  return `${n} ${n === 1 ? 'vecka' : 'veckor'}`;
}

/** Träningsveckor som går att planera: från närmaste måndag till och med tävlingsveckan. */
export function availableWeeks(date: string, today: string): number {
  return Math.max(0, daysBetween(nextMonday(today), mondayOf(date)) / 7 + 1);
}

export function totalWeeks(blocks: readonly Pick<TrainingBlock, 'weeks'>[]): number {
  return blocks.reduce((sum, b) => sum + b.weeks, 0);
}

export interface ScheduledBlock extends TrainingBlock {
  /** Måndagen då blocket börjar. */
  start: string;
  /** Söndagen då blocket slutar, eller tävlingsdagen för sista blocket. */
  end: string;
}

/** Ger varje block datum, räknat baklänges från tävlingen. */
export function scheduleBlocks(date: string, blocks: readonly TrainingBlock[]): ScheduledBlock[] {
  let start = addDays(mondayOf(date), 7 - totalWeeks(blocks) * 7);
  return blocks.map((block, i) => {
    const next = addDays(start, block.weeks * 7);
    const scheduled = { ...block, start, end: i === blocks.length - 1 ? date : addDays(next, -1) };
    start = next;
    return scheduled;
  });
}

/** Blocket som pågår i dag, och vilken vecka i det. */
export function currentBlock(
  blocks: readonly ScheduledBlock[],
  today: string,
): { block: ScheduledBlock; week: number } | undefined {
  const block = blocks.find((b) => b.start <= today && today <= b.end);
  return block && { block, week: Math.floor(daysBetween(block.start, today) / 7) + 1 };
}
