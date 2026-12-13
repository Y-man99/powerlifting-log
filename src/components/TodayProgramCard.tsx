/**
 * "Dagens pass" från det aktiva programmet, plus pass som inte blev gjorda.
 * Vilken dag som helst kan ändå startas från programmet.
 */
import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { getActiveProgram, loadProgramDetail, type ProgramDayDetail } from '../db/repositories/programs';
import { startPlannedWorkout } from '../db/repositories/workouts';
import { dateForDay, dayNumberOnDate, formatShortDate, missedDays } from '../domain/schedule';
import { useToday } from '../hooks/useToday';

/** Visas bara när inget pass pågår. */
export function TodayProgramCard() {
  const navigate = useNavigate();
  const today = useToday();
  const [error, setError] = useState<string | null>(null);
  const detail = useLiveQuery(async () => {
    const program = await getActiveProgram();
    return program ? loadProgramDetail(program.id) : null;
  });
  if (!detail) return null;

  const { program, days } = detail;
  const start = program.startDate;
  if (!start) return null;

  const startDay = async (dayNumber: number) => {
    try {
      const result = await startPlannedWorkout(program.id, dayNumber);
      void navigate(`/pass/${'workoutId' in result ? result.workoutId : result.activeId}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  };

  const n = dayNumberOnDate(start, today);
  const todayDay = days[n - 1];
  const info = (d: ProgramDayDetail) => ({ dayNumber: d.day.dayNumber, isRest: d.isRest, isDone: d.doneWorkouts.length > 0 });
  const missed = missedDays(days.map(info), start, today);
  const dayTitle = (d: ProgramDayDetail) => `Dag ${d.day.dayNumber}${d.day.name ? ` – ${d.day.name}` : ''}`;

  let body;
  if (n < 1) {
    body = <div className="muted">Programmet startar {formatShortDate(start)}.</div>;
  } else if (!todayDay) {
    body = <div className="muted">Programmet är slut. Kopiera det till ett nytt block under Program.</div>;
  } else if (todayDay.isRest) {
    body = <div style={{ fontWeight: 700 }}>Idag: vila ({dayTitle(todayDay)})</div>;
  } else {
    const done = todayDay.doneWorkouts.length > 0;
    body = (
      <>
        <div style={{ fontWeight: 700, fontSize: '1.15rem' }}>
          {dayTitle(todayDay)} {done && <span className="badge success">Gjord</span>}
        </div>
        <div className="small muted" style={{ margin: '4px 0 12px' }}>
          {todayDay.exercises.map((e) => e.exercise?.name ?? 'Okänd övning').join(', ')}
        </div>
        {!done && (
          <button type="button" className="btn primary big block" onClick={() => void startDay(todayDay.day.dayNumber)}>
            Starta dagens pass
          </button>
        )}
      </>
    );
  }

  return (
    <>
      <div className="card">
        <div className="small muted" style={{ marginBottom: 4 }}>{program.name}</div>
        {body}
        {error && <div className="error-box">{error}</div>}
        {missed.length > 0 && (
          <div className="missed">
            <div className="small muted">Ej gjorda pass</div>
            {missed.slice(-3).map((num) => {
              const d = days[num - 1];
              if (!d) return null;
              return (
                <Link key={d.day.id} to={`/program/${program.id}/dag/${d.day.id}`} className="missed-row">
                  {dayTitle(d)} <span className="muted">· {formatShortDate(dateForDay(start, num))}</span>
                  <span className="chevron">›</span>
                </Link>
              );
            })}
          </div>
        )}
        <Link to={`/program/${program.id}`} className="link-btn" style={{ display: 'inline-block', marginTop: 10 }}>
          Visa programmet / välj en annan dag
        </Link>
      </div>
    </>
  );
}
