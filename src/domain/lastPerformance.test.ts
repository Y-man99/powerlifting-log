import { describe, expect, it } from 'vitest';
import { pickLastPerformance } from './lastPerformance';

/** Lokal tid, precis som i appen. December 2026: den 7:e, 14:e och 21:a är måndagar. */
const at = (day: number, hour = 18, month = 12) => ({ startedAt: new Date(2026, month - 1, day, hour).getTime() });
const wednesday = at(23).startedAt;

describe('förra gången', () => {
  const [mon, tue, lastWed, lastMon] = [at(21), at(22), at(16), at(14)];

  it('väljer förra onsdagen på en onsdag, inte gårdagen', () => {
    expect(pickLastPerformance([mon, tue, lastWed, lastMon], wednesday, true)).toBe(lastWed);
  });

  it('väljer det senaste passet när inställningen är av', () => {
    expect(pickLastPerformance([mon, tue, lastWed], wednesday, false)).toBe(tue);
  });

  it('väljer det senaste passet om veckodagen saknas', () => {
    expect(pickLastPerformance([mon, tue], wednesday, true)).toBe(tue);
    expect(pickLastPerformance([], wednesday, true)).toBeUndefined();
  });

  it('klarar en missad vecka men går högst fyra veckor bakåt', () => {
    const fourWeeks = at(25, 18, 11);
    const fiveWeeks = at(18, 18, 11);
    expect(pickLastPerformance([tue, fourWeeks], wednesday, true)).toBe(fourWeeks);
    expect(pickLastPerformance([tue, fiveWeeks], wednesday, true)).toBe(tue);
  });

  it('bryr sig om datum och inte klockslag', () => {
    const lateLastWed = at(16, 23);
    const earlierToday = at(23, 7);
    expect(pickLastPerformance([earlierToday, tue, lateLastWed], at(23, 9).startedAt, true)).toBe(lateLastWed);
  });

  it('tar aldrig med senare pass, t.ex. när ett gammalt pass redigeras', () => {
    expect(pickLastPerformance([tue, lastWed, lastMon], lastWed.startedAt, true)).toBe(lastMon);
  });

  it('klarar övergången till vintertid', () => {
    const before = at(21, 18, 10);
    expect(pickLastPerformance([at(27, 18, 10), before], at(28, 18, 10).startedAt, true)).toBe(before);
  });
});
