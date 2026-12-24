import { describe, expect, it } from 'vitest';
import { availableWeeks, currentBlock, formatTimeUntil, scheduleBlocks, timeUntil } from './competition';

// 2027-03-20 är en lördag. Måndagen den veckan är 2027-03-15.
const COMP = '2027-03-20';
const block = (name: string, weeks: number) => ({ id: name, name, weeks });

describe('tid till tävling', () => {
  it('räknar hela veckor och dagar', () => {
    expect(timeUntil(COMP, '2026-12-24')).toEqual({ weeks: 12, days: 2 });
    expect(timeUntil(COMP, COMP)).toEqual({ weeks: 0, days: 0 });
    expect(timeUntil(COMP, '2027-03-21')).toBeNull();
  });

  it('skriver ut tiden', () => {
    expect(formatTimeUntil({ weeks: 12, days: 2 })).toBe('12 veckor och 2 dagar');
    expect(formatTimeUntil({ weeks: 1, days: 0 })).toBe('1 vecka');
    expect(formatTimeUntil({ weeks: 0, days: 1 })).toBe('1 dag');
    expect(formatTimeUntil({ weeks: 0, days: 0 })).toBe('i dag');
  });

  it('räknar träningsveckor från närmaste måndag till och med tävlingsveckan', () => {
    expect(availableWeeks(COMP, '2026-12-24')).toBe(12); // från mån 28/12
    expect(availableWeeks(COMP, '2027-03-15')).toBe(1);
    expect(availableWeeks(COMP, '2027-03-16')).toBe(0);
  });
});

describe('block', () => {
  const blocks = scheduleBlocks(COMP, [block('Volym', 4), block('Styrka', 4), block('Toppning', 3)]);

  it('läggs baklänges från tävlingen och börjar på måndagar', () => {
    expect(blocks.map((b) => [b.name, b.start, b.end])).toEqual([
      ['Volym', '2027-01-04', '2027-01-31'],
      ['Styrka', '2027-02-01', '2027-02-28'],
      ['Toppning', '2027-03-01', '2027-03-20'],
    ]);
  });

  it('fungerar när tävlingen är på en söndag eller måndag', () => {
    expect(scheduleBlocks('2027-03-21', [block('A', 1)])[0]).toMatchObject({ start: '2027-03-15', end: '2027-03-21' });
    expect(scheduleBlocks('2027-03-15', [block('A', 1)])[0]).toMatchObject({ start: '2027-03-15', end: '2027-03-15' });
    expect(scheduleBlocks(COMP, [])).toEqual([]);
  });

  it('hittar pågående block och vecka', () => {
    expect(currentBlock(blocks, '2027-01-03')).toBeUndefined();
    expect(currentBlock(blocks, '2027-01-04')).toMatchObject({ block: { name: 'Volym' }, week: 1 });
    expect(currentBlock(blocks, '2027-02-28')).toMatchObject({ block: { name: 'Styrka' }, week: 4 });
    expect(currentBlock(blocks, COMP)).toMatchObject({ block: { name: 'Toppning' }, week: 3 });
    expect(currentBlock(blocks, '2027-03-21')).toBeUndefined();
  });
});
