/**
 * Vilket tidigare pass som är "förra gången" för en övning.
 *
 * Gör man samma övning flera dagar i veckan (t.ex. tung måndag, lätt onsdag)
 * är det förra onsdagen som är intressant på en onsdag, inte gårdagens pass.
 */
import { toIsoDate } from './format';
import { daysBetween } from './schedule';

/** Så långt tillbaka letar vi efter samma veckodag. */
const MAX_WEEKS_BACK = 4;

/**
 * Väljer ett pass bland `candidates` som startade före `before`.
 *
 * Med `sameWeekday` väljs det senaste passet på samma veckodag, om det är högst
 * fyra veckor gammalt. Annars väljs det senaste passet oavsett dag. Gränsen
 * gör att ett passbyte till en ovanlig dag inte ger flera månader gamla vikter.
 */
export function pickLastPerformance<T extends { startedAt: number }>(
  candidates: readonly T[],
  before: number,
  sameWeekday: boolean,
): T | undefined {
  const earlier = candidates.filter((c) => c.startedAt < before).sort((a, b) => b.startedAt - a.startedAt);
  if (sameWeekday) {
    const today = toIsoDate(before);
    const match = earlier.find((c) => {
      const days = daysBetween(toIsoDate(c.startedAt), today);
      return days > 0 && days % 7 === 0 && days <= MAX_WEEKS_BACK * 7;
    });
    if (match) return match;
  }
  return earlier[0];
}
