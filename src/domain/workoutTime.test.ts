import { describe, expect, it } from 'vitest';
import { parseDuration, splitDuration, suggestEnd } from './workoutTime';

const at = (h: number, m: number, s = 0) => new Date(2026, 11, 21, h, m, s).getTime();
const done = (...times: number[]) => times.map((completedAt) => ({ completedAt }));

describe('passets längd', () => {
  it('delar upp i timmar och minuter', () => {
    expect(splitDuration(95 * 60_000)).toEqual({ hours: 1, minutes: 35 });
    expect(splitDuration(-1)).toEqual({ hours: 0, minutes: 0 });
  });

  it('tolkar timmar och minuter', () => {
    expect(parseDuration('1', '35')).toBe(95 * 60_000);
    expect(parseDuration('', '90')).toBe(90 * 60_000);
    expect(parseDuration('', ' ')).toBeUndefined();
    expect(parseDuration('1,5', '0')).toBeUndefined();
    expect(parseDuration('-1', '0')).toBeUndefined();
  });
});

describe('förslag på sluttid', () => {
  const start = at(17, 0);

  it('föreslår minuten efter sista setet när passet avslutades för sent', () => {
    expect(suggestEnd(done(at(17, 10), at(18, 42, 30)), start, at(23, 10))).toEqual({
      lastSetAt: at(18, 42, 30),
      endedAt: at(18, 43),
    });
  });

  it('föreslår inget när förslaget redan har använts', () => {
    expect(suggestEnd(done(at(18, 30), at(18, 42)), start, at(18, 43))).toBeUndefined();
  });

  it('räknar inte set som markerades när passet avslutades', () => {
    const end = at(23, 10);
    expect(suggestEnd(done(at(18, 42), end), start, end)?.lastSetAt).toBe(at(18, 42));
    expect(suggestEnd(done(end), start, end)).toBeUndefined();
  });

  it('föreslår inget om passet har flyttats till en annan dag', () => {
    expect(suggestEnd(done(at(18, 42)), start + 86_400_000, at(20, 0) + 86_400_000)).toBeUndefined();
    expect(suggestEnd([{}], start, at(20, 0))).toBeUndefined();
  });
});
