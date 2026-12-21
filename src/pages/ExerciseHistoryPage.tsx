/**
 * En övnings alla tillfällen, nyast först. Går att filtrera på veckodag, och
 * två tillfällen kan väljas för att jämföras sida vid sida.
 */
import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { CompareSheet } from '../components/CompareSheet';
import { PageHeader } from '../components/PageHeader';
import { ProgramDayLabel } from '../components/ProgramDayLabel';
import { getExercise } from '../db/repositories/exercises';
import { loadOccasions, type Occasion } from '../db/repositories/workouts';
import { roundOneRm } from '../domain/e1rm';
import { formatDate, formatKg, formatVolume } from '../domain/format';
import { occasionTotals, weekdayOf, weekdaysIn } from '../domain/occasions';
import { WEEKDAYS_SHORT } from '../domain/schedule';
import { summarizeSets } from '../domain/setFormat';

/** Så många tillfällen visas åt gången. */
const PAGE_SIZE = 30;

export function ExerciseHistoryPage() {
  const { id = '' } = useParams();
  const exercise = useLiveQuery(async () => (await getExercise(id)) ?? null, [id]);
  const occasions = useLiveQuery(() => loadOccasions(id), [id]);
  const [weekday, setWeekday] = useState<number | null>(null);
  const [selected, setSelected] = useState<string[]>([]);
  const [limit, setLimit] = useState(PAGE_SIZE);

  if (exercise === undefined || occasions === undefined) return null; // laddar
  if (exercise === null) {
    return (
      <>
        <PageHeader title="Övning" backTo="/ovningar" />
        <div className="card empty">Övningen finns inte.</div>
      </>
    );
  }

  const weekdays = weekdaysIn(occasions);
  const shown = weekday === null ? occasions : occasions.filter((o) => weekdayOf(o.startedAt) === weekday);
  const [first, second] = selected.flatMap((key) => occasions.find((o) => o.workoutExercise.id === key) ?? []);
  const toggle = (key: string) =>
    setSelected((s) => (s.includes(key) ? s.filter((k) => k !== key) : [...s, key].slice(-2)));

  return (
    <>
      <PageHeader
        title={exercise.name}
        backTo="/ovningar"
        right={
          <Link to={`/ovningar/${id}/redigera`} className="btn small">
            Redigera
          </Link>
        }
      />
      <div className="stack">
        {exercise.note && <div className="muted small">{exercise.note}</div>}

        {weekdays.length > 1 && (
          <div className="week-tabs" role="group" aria-label="Visa veckodag">
            <button type="button" aria-pressed={weekday === null} onClick={() => setWeekday(null)}>
              Alla
            </button>
            {weekdays.map((d) => (
              <button key={d} type="button" aria-pressed={weekday === d} onClick={() => setWeekday(d)}>
                {WEEKDAYS_SHORT[d]}
              </button>
            ))}
          </div>
        )}

        {occasions.length === 0 && (
          <div className="card empty">Här visas alla tillfällen när du har gjort övningen i ett avslutat pass.</div>
        )}
        {occasions.length > 1 && (
          <div className="muted small" role="status">
            {first ? 'Välj ett tillfälle till att jämföra med.' : 'Tryck på Jämför på två tillfällen för att se dem sida vid sida.'}
          </div>
        )}

        {shown.slice(0, limit).map((o) => (
          <OccasionCard
            key={o.workoutExercise.id}
            occasion={o}
            selected={selected.includes(o.workoutExercise.id)}
            onToggle={occasions.length > 1 ? () => toggle(o.workoutExercise.id) : undefined}
          />
        ))}
        {shown.length > limit && (
          <button type="button" className="btn block" onClick={() => setLimit((n) => n + PAGE_SIZE)}>
            Visa fler ({shown.length - limit} till)
          </button>
        )}
      </div>

      <CompareSheet pair={first && second ? [first, second] : null} onClose={() => setSelected([])} />
    </>
  );
}

interface CardProps {
  occasion: Occasion;
  selected: boolean;
  onToggle: (() => void) | undefined;
}

function OccasionCard({ occasion, selected, onToggle }: CardProps) {
  const { workout, workoutExercise, sets, startedAt } = occasion;
  const totals = occasionTotals(sets);
  return (
    <section className={`card ${selected ? 'accent' : ''}`}>
      <div className="row">
        <Link to={`/historik/${workout.id}`} className="occasion-date">
          {formatDate(startedAt)} <span className="muted">›</span>
        </Link>
        <span className="spacer" />
        {onToggle && (
          <button
            type="button"
            className={`btn small ${selected ? 'primary' : ''}`}
            aria-pressed={selected}
            aria-label={`Jämför ${formatDate(startedAt)}`}
            onClick={onToggle}
          >
            {selected ? 'Vald' : 'Jämför'}
          </button>
        )}
      </div>
      <ProgramDayLabel workout={workout} />
      <div className="occasion-sets">{summarizeSets(sets)}</div>
      <div className="stats">
        {totals.bestE1rm !== undefined && (
          <span>
            e1RM <strong>{formatKg(roundOneRm(totals.bestE1rm))}</strong>
          </span>
        )}
        <span>
          Volym <strong>{formatVolume(totals.volumeKg)}</strong>
        </span>
      </div>
      {workoutExercise.notes && (
        <div className="muted small" style={{ marginTop: 6, whiteSpace: 'pre-wrap' }}>
          {workoutExercise.notes}
        </div>
      )}
    </section>
  );
}
