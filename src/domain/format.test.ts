import { describe, expect, it } from 'vitest';
import { formatDuration, formatKg, fromDateTimeLocal, parseDecimal, toDateTimeLocal } from './format';

describe('parseDecimal', () => {
  it('tolkar både komma och punkt', () => {
    expect(parseDecimal('102,5')).toBe(102.5);
    expect(parseDecimal('102.5')).toBe(102.5);
    expect(parseDecimal(' 140 ')).toBe(140);
    expect(parseDecimal('1,25')).toBe(1.25);
  });

  it('returnerar undefined för tomt eller ogiltigt', () => {
    expect(parseDecimal('')).toBeUndefined();
    expect(parseDecimal('abc')).toBeUndefined();
    expect(parseDecimal('1,2,3')).toBeUndefined();
  });
});

describe('formatering', () => {
  it('formaterar kg med svensk decimal', () => {
    expect(formatKg(102.5)).toBe('102,5 kg');
    expect(formatKg(140)).toBe('140 kg');
  });

  it('formaterar längd på pass', () => {
    expect(formatDuration(42 * 60_000)).toBe('42 min');
    expect(formatDuration(65 * 60_000)).toBe('1 h 05 min');
    expect(formatDuration(-5)).toBe('0 min');
  });

  it('datetime-local fram och tillbaka ger samma minut', () => {
    const ms = new Date(2026, 11, 14, 18, 5).getTime();
    expect(toDateTimeLocal(ms)).toBe('2026-12-14T18:05');
    expect(fromDateTimeLocal(toDateTimeLocal(ms))).toBe(ms);
  });
});
