import type { Occasion } from '../db/repositories/workouts';
import { roundOneRm } from '../domain/e1rm';
import { formatDate, formatNumber } from '../domain/format';
import { compareSets, occasionTotals, type OccasionTotals } from '../domain/occasions';
import { formatSetCompact } from '../domain/setFormat';
import type { WorkoutSet } from '../domain/types';
import { Sheet } from './Overlays';

interface Props {
  /** Två tillfällen. Det äldsta visas alltid till vänster. */
  pair: readonly [Occasion, Occasion] | null;
  onClose: () => void;
}

const TOTALS: { label: string; value: (t: OccasionTotals) => number | undefined }[] = [
  { label: 'e1RM (kg)', value: (t) => (t.bestE1rm === undefined ? undefined : roundOneRm(t.bestE1rm)) },
  { label: 'Tyngst (kg)', value: (t) => t.heaviestKg },
  { label: 'Volym (kg)', value: (t) => Math.round(t.volumeKg) },
  { label: 'Reps', value: (t) => t.reps },
];

const show = (v: number | undefined) => (v === undefined ? '–' : formatNumber(v));

function formatChange(from: number | undefined, to: number | undefined): string {
  if (from === undefined || to === undefined) return '–';
  const diff = Math.round((to - from) * 100) / 100;
  if (diff === 0) return '=';
  return `${diff > 0 ? '+' : '−'}${formatNumber(Math.abs(diff))}`;
}

/** Sidan står redan i radens etikett (1V/1H), så den tas bort ur värdet. */
const showSet = (s: WorkoutSet | undefined) => (s ? formatSetCompact({ ...s, side: undefined }) : '–');

/** Två tillfällen av samma övning sida vid sida. */
export function CompareSheet({ pair, onClose }: Props) {
  if (!pair) return null;
  const [older, newer] = [...pair].sort((a, b) => a.startedAt - b.startedAt) as [Occasion, Occasion];
  const [a, b] = [occasionTotals(older.sets), occasionTotals(newer.sets)];

  return (
    <Sheet open title="Jämför" onClose={onClose}>
      <table className="records compare">
        <thead>
          <tr>
            <th scope="col">Set</th>
            <th scope="col">{formatDate(older.startedAt)}</th>
            <th scope="col">{formatDate(newer.startedAt)}</th>
          </tr>
        </thead>
        <tbody>
          {compareSets(older.sets, newer.sets).map((row) => (
            <tr key={row.label}>
              <th scope="row">{row.label}</th>
              <td>{showSet(row.a)}</td>
              <td>{showSet(row.b)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <table className="records compare totals">
        <thead>
          <tr>
            <th scope="col">Totalt</th>
            <th scope="col">Äldre</th>
            <th scope="col">Nyare</th>
            <th scope="col">Skillnad</th>
          </tr>
        </thead>
        <tbody>
          {TOTALS.map(({ label, value }) => (
            <tr key={label}>
              <th scope="row">{label}</th>
              <td>{show(value(a))}</td>
              <td>{show(value(b))}</td>
              <td>
                <strong>{formatChange(value(a), value(b))}</strong>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </Sheet>
  );
}
