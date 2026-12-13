import { describe, expect, it } from 'vitest';
import {
  addDays,
  currentWeek,
  dateForDay,
  dayNumberOnDate,
  dayStatus,
  daysInWeek,
  formatShortDate,
  missedDays,
  nextMonday,
  weekCount,
  weekdayIndex,
} from './schedule';

describe('programkalender', () => {
  const start = '2026-12-14'; // en måndag

  it('lägger dag 1 på startdatumet och resten i följd', () => {
    expect(dateForDay(start, 1)).toBe('2026-12-14');
    expect(dateForDay(start, 2)).toBe('2026-12-15');
    expect(dateForDay(start, 7)).toBe('2026-12-20');
    expect(dateForDay(start, 8)).toBe('2026-12-21');
  });

  it('klarar månads- och årsskiften samt sommartid', () => {
    expect(dateForDay(start, 19)).toBe('2027-01-01');
    expect(addDays('2027-03-27', 2)).toBe('2027-03-29'); // sommartid börjar 28 mars
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29'); // skottår
  });

  it('räknar ut vilken programdag ett datum är', () => {
    expect(dayNumberOnDate(start, '2026-12-14')).toBe(1);
    expect(dayNumberOnDate(start, '2026-12-17')).toBe(4);
    expect(dayNumberOnDate(start, '2026-12-13')).toBe(0);
  });

  it('känner igen veckodagar', () => {
    expect(weekdayIndex('2026-12-14')).toBe(0); // måndag
    expect(weekdayIndex('2026-12-20')).toBe(6); // söndag
    expect(formatShortDate('2026-12-15')).toBe('tis 15/12');
  });

  it('föreslår nästa måndag som startdatum', () => {
    expect(nextMonday('2026-12-12')).toBe('2026-12-14'); // lördag → måndag
    expect(nextMonday('2026-12-14')).toBe('2026-12-14'); // måndag → samma dag
  });

  it('delar in dagarna i veckor', () => {
    expect(weekCount(28)).toBe(4);
    expect(weekCount(30)).toBe(5);
    expect(daysInWeek(2, 28)).toEqual([8, 9, 10, 11, 12, 13, 14]);
    expect(daysInWeek(5, 30)).toEqual([29, 30]);
  });

  it('ger varje dag rätt status', () => {
    const today = '2026-12-16'; // dag 3
    const day = (dayNumber: number, isRest = false, isDone = false) => ({ dayNumber, isRest, isDone });
    expect(dayStatus(day(1, false, true), start, today)).toBe('done');
    expect(dayStatus(day(2), start, today)).toBe('missed');
    expect(dayStatus(day(3), start, today)).toBe('today');
    expect(dayStatus(day(4), start, today)).toBe('upcoming');
    expect(dayStatus(day(5, true), start, today)).toBe('rest');
    expect(dayStatus(day(4), undefined, today)).toBe('unscheduled');
  });

  it('listar missade pass men inte vilodagar eller gjorda pass', () => {
    const days = [
      { dayNumber: 1, isRest: false, isDone: true },
      { dayNumber: 2, isRest: false, isDone: false },
      { dayNumber: 3, isRest: true, isDone: false },
      { dayNumber: 4, isRest: false, isDone: false },
      { dayNumber: 5, isRest: false, isDone: false },
    ];
    expect(missedDays(days, start, '2026-12-18')).toEqual([2, 4]);
  });

  it('visar veckan som innehåller idag', () => {
    expect(currentWeek(start, 28, '2026-12-22')).toBe(2);
    expect(currentWeek(start, 28, '2026-12-01')).toBe(1); // före start
    expect(currentWeek(start, 28, '2027-03-01')).toBe(4); // efter slut
    expect(currentWeek(undefined, 28, '2026-12-22')).toBe(1);
  });
});
