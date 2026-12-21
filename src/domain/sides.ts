/**
 * Unilaterala övningar – en sida i taget (t.ex. enbens benpress).
 *
 * Varje sida loggas som ett eget set med egen vikt, reps, RPE och bock.
 * Seten kommer i par: 1V, 1H, 2V, 2H … (V = vänster, H = höger).
 */
import type { SetSide } from './types';

export const SIDES: readonly SetSide[] = ['left', 'right'];

export const SIDE_LABEL: Record<SetSide, string> = { left: 'vänster', right: 'höger' };
export const SIDE_SHORT: Record<SetSide, string> = { left: 'V', right: 'H' };

type Sided = { side?: SetSide };

/** Sidorna som ett set ska delas upp i. Vanliga övningar har ingen sida. */
export function sidesFor(unilateral: boolean | undefined): readonly (SetSide | undefined)[] {
  return unilateral ? SIDES : [undefined];
}

/** Setnummer räknat per sida: [V, H, V, H] → [1, 1, 2, 2]. */
export function numberSets(sets: readonly Sided[]): number[] {
  const counts = new Map<SetSide | undefined, number>();
  return sets.map(({ side }) => {
    const n = (counts.get(side) ?? 0) + 1;
    counts.set(side, n);
    return n;
  });
}

/** "1", "1V" eller "1H". */
export function formatSetNumber(n: number, side: SetSide | undefined): string {
  return side ? `${n}${SIDE_SHORT[side]}` : String(n);
}

/**
 * Tidigare set att hämta förslag från för en viss sida. Helst samma sida,
 * annars set utan sida, annars den andra sidan. Behövs när en övning har
 * bytt mellan vanlig och unilateral.
 */
export function setsForSide<T extends Sided>(sets: readonly T[], side: SetSide | undefined): T[] {
  for (const candidate of [side, undefined, ...SIDES]) {
    const match = sets.filter((s) => s.side === candidate);
    if (match.length > 0) return match;
  }
  return [];
}
