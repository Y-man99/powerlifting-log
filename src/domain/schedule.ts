/**
 * Programmets kalender.
 *
 * Ett program är en sekvens av dagar: Dag 1, Dag 2, Dag 3 … Med ett startdatum
 * hamnar Dag 1 på startdatumet, Dag 2 dagen efter och så vidare. Schemat ligger
 * fast – missar du en dag flyttas inte resten – men vilken dag som helst kan
 * köras när du vill (t.ex. tisdagens pass på onsdagen).
 *
 * En dag utan övningar är en vilodag. Veckor är bara ett sätt att visa dagarna:
 * vecka 1 = dag 1–7, vecka 2 = dag 8–14 osv.
 *
 * Datum hanteras som 'YYYY-MM-DD'-strängar och räknas i UTC, så att
 * sommartid/vintertid aldrig kan förskjuta en dag.
 */

const MS_PER_DAY = 86_400_000;

function parseIso(iso: string): number {
  const [y = 0, m = 1, d = 1] = iso.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
}

function formatIso(ms: number): string {
  const d = new Date(ms);
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${d.getUTCFullYear()}-${m}-${day}`;
}

export function addDays(iso: string, days: number): string {
  return formatIso(parseIso(iso) + days * MS_PER_DAY);
}

/** Antal dagar från `from` till `to` (negativt om `to` är tidigare). */
export function daysBetween(from: string, to: string): number {
  return Math.round((parseIso(to) - parseIso(from)) / MS_PER_DAY);
}

/** Datumet då en viss programdag infaller. */
export function dateForDay(startDate: string, dayNumber: number): string {
  return addDays(startDate, dayNumber - 1);
}

/** Vilken programdag ett datum motsvarar (kan vara ≤ 0 eller efter programmets slut). */
export function dayNumberOnDate(startDate: string, date: string): number {
  return daysBetween(startDate, date) + 1;
}

export const WEEKDAYS_SHORT = ['mån', 'tis', 'ons', 'tor', 'fre', 'lör', 'sön'] as const;

/** 0 = måndag … 6 = söndag. */
export function weekdayIndex(iso: string): number {
  return (new Date(parseIso(iso)).getUTCDay() + 6) % 7;
}

/** "mån 14/12" */
export function formatShortDate(iso: string): string {
  const d = new Date(parseIso(iso));
  return `${WEEKDAYS_SHORT[weekdayIndex(iso)]} ${d.getUTCDate()}/${d.getUTCMonth() + 1}`;
}

/** Nästa måndag (eller dagens datum om det är måndag) – ett bra förslag på startdatum. */
export function nextMonday(today: string): string {
  const offset = (7 - weekdayIndex(today)) % 7;
  return addDays(today, offset);
}

export function weekOfDay(dayNumber: number): number {
  return Math.ceil(dayNumber / 7);
}

export function weekCount(dayCount: number): number {
  return Math.ceil(dayCount / 7);
}

/** Dagnumren i en vecka, t.ex. vecka 2 → [8 … 14] (färre om programmet tar slut). */
export function daysInWeek(week: number, dayCount: number): number[] {
  const first = (week - 1) * 7 + 1;
  const last = Math.min(week * 7, dayCount);
  return Array.from({ length: Math.max(0, last - first + 1) }, (_, i) => first + i);
}

export type DayStatus = 'done' | 'rest' | 'today' | 'missed' | 'upcoming' | 'unscheduled';

export interface DayInfo {
  dayNumber: number;
  isRest: boolean;
  isDone: boolean;
}

export function dayStatus(day: DayInfo, startDate: string | undefined, today: string): DayStatus {
  if (day.isDone) return 'done';
  if (day.isRest) return 'rest';
  if (!startDate) return 'unscheduled';
  const date = dateForDay(startDate, day.dayNumber);
  if (date === today) return 'today';
  return date < today ? 'missed' : 'upcoming';
}

/** Passen som skulle ha gjorts före idag men inte är gjorda, äldst först. */
export function missedDays(days: readonly DayInfo[], startDate: string, today: string): number[] {
  return days.filter((d) => dayStatus(d, startDate, today) === 'missed').map((d) => d.dayNumber);
}

/** Veckan som ska visas: den som innehåller idag, annars första eller sista veckan. */
export function currentWeek(startDate: string | undefined, dayCount: number, today: string): number {
  if (!startDate || dayCount === 0) return 1;
  const day = dayNumberOnDate(startDate, today);
  return Math.min(Math.max(weekOfDay(Math.max(day, 1)), 1), weekCount(dayCount));
}
