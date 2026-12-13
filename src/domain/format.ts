/**
 * Formatering och tolkning av tal, datum och tider på svenska.
 */

const numberFormatters = new Map<number, Intl.NumberFormat>();

/** 102.5 → "102,5", 1250 → "1 250" (med hårt mellanslag). */
export function formatNumber(value: number, maxDecimals = 2): string {
  let f = numberFormatters.get(maxDecimals);
  if (!f) {
    f = new Intl.NumberFormat('sv-SE', { maximumFractionDigits: maxDecimals });
    numberFormatters.set(maxDecimals, f);
  }
  return f.format(value);
}

export function formatKg(value: number): string {
  return `${formatNumber(value)} kg`;
}

/** Volym avrundas till hela kg: "12 345 kg". */
export function formatVolume(kg: number): string {
  return `${formatNumber(Math.round(kg), 0)} kg`;
}

/**
 * Tolkar ett decimaltal som användaren skrivit. Både "102,5" och "102.5"
 * fungerar. Returnerar undefined för tom eller ogiltig text.
 */
export function parseDecimal(text: string): number | undefined {
  const cleaned = text.trim().replace(/\s/g, '').replace(',', '.');
  if (cleaned === '') return undefined;
  if (!/^-?\d*\.?\d+$|^-?\d+\.$/.test(cleaned)) return undefined;
  const value = Number(cleaned);
  return Number.isFinite(value) ? value : undefined;
}

/** "42 min", "1 h 05 min". */
export function formatDuration(ms: number): string {
  const totalMinutes = Math.max(0, Math.floor(ms / 60_000));
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (hours === 0) return `${minutes} min`;
  return `${hours} h ${String(minutes).padStart(2, '0')} min`;
}

const dateFormatter = new Intl.DateTimeFormat('sv-SE', {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
  year: 'numeric',
});
const timeFormatter = new Intl.DateTimeFormat('sv-SE', { hour: '2-digit', minute: '2-digit' });
const monthFormatter = new Intl.DateTimeFormat('sv-SE', { month: 'long', year: 'numeric' });

/** "fre 12 dec. 2026" */
export function formatDate(ms: number): string {
  return dateFormatter.format(ms);
}

/** "18:42" */
export function formatTime(ms: number): string {
  return timeFormatter.format(ms);
}

/** "December 2026" */
export function formatMonth(ms: number): string {
  const s = monthFormatter.format(ms);
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/** Lokalt datum som 'YYYY-MM-DD', t.ex. för filnamn. */
export function toIsoDate(ms: number): string {
  const d = new Date(ms);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/** Tidpunkt → värde för <input type="datetime-local"> (lokal tid). */
export function toDateTimeLocal(ms: number): string {
  const d = new Date(ms);
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${toIsoDate(ms)}T${hh}:${mm}`;
}

/** Värde från <input type="datetime-local"> → tidpunkt. undefined om ogiltigt. */
export function fromDateTimeLocal(value: string): number | undefined {
  if (!value) return undefined;
  const ms = new Date(value).getTime();
  return Number.isFinite(ms) ? ms : undefined;
}
