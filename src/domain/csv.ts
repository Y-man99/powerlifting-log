/**
 * CSV-export av alla set – för Excel, Google Kalkylark m.m.
 *
 * Formatet är anpassat för svenska Excel: semikolon mellan fälten och
 * decimalkomma (142,5). Filen sparas som UTF-8 med BOM så att å, ä och ö
 * visas rätt när den öppnas i Excel.
 */
import { roundOneRm, setOneRm } from './e1rm';
import { toIsoDate } from './format';
import { formatPlannedSnapshot } from './prescription';
import { SIDE_LABEL } from './sides';
import type { WorkoutSet } from './types';

export interface CsvSetRow {
  startedAt: number;
  /** "Block 1 · Dag 3", eller tom för fria pass. */
  programLabel?: string;
  exerciseName: string;
  setNumber: number;
  set: WorkoutSet;
}

export const CSV_COLUMNS = [
  'Datum',
  'Tid',
  'Program',
  'Övning',
  'Set',
  'Vikt (kg)',
  'Reps',
  'RPE',
  'RIR',
  'e1RM (kg)',
  'Räknas i volym',
  'Utfört',
  'Plan',
  'Sida',
] as const;

/** Decimalkomma, inga tusentalsavgränsare: 142.5 → "142,5". */
function num(value: number | undefined): string {
  return value === undefined ? '' : String(value).replace('.', ',');
}

/** Citerar fält som innehåller semikolon, citattecken eller radbrytningar. */
export function csvField(value: string): string {
  return /[;"\r\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
}

function time(ms: number): string {
  const d = new Date(ms);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

export function buildSetsCsv(rows: readonly CsvSetRow[]): string {
  const lines = [CSV_COLUMNS.join(';')];
  const sorted = [...rows].sort((a, b) => a.startedAt - b.startedAt);
  for (const r of sorted) {
    const s = r.set;
    const e1rm = s.completedAt !== undefined ? setOneRm(s) : undefined;
    const cells = [
      toIsoDate(r.startedAt),
      time(r.startedAt),
      r.programLabel ?? '',
      r.exerciseName,
      String(r.setNumber),
      num(s.weightKg),
      num(s.reps),
      s.intensityKind === 'rpe' ? num(s.intensityValue) : '',
      s.intensityKind === 'rir' ? num(s.intensityValue) : '',
      num(e1rm === undefined ? undefined : roundOneRm(e1rm)),
      s.countsInVolume ? 'ja' : 'nej',
      s.completedAt !== undefined ? 'ja' : 'nej',
      s.planned ? formatPlannedSnapshot(s.planned) : '',
      s.side ? SIDE_LABEL[s.side] : '',
    ];
    lines.push(cells.map(csvField).join(';'));
  }
  return lines.join('\r\n') + '\r\n';
}
