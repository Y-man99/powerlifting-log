import { useLiveQuery } from 'dexie-react-hooks';
import { Link } from 'react-router';
import { PageHeader } from '../components/PageHeader';
import { listWorkoutSummaries, type WorkoutSummary } from '../db/repositories/workouts';
import { formatDate, formatDuration, formatMonth, formatVolume } from '../domain/format';

export function HistoryPage() {
  const summaries = useLiveQuery(listWorkoutSummaries);

  // Gruppera per månad: "December 2026", "November 2026" …
  const months: { label: string; items: WorkoutSummary[] }[] = [];
  for (const s of summaries ?? []) {
    const label = formatMonth(s.workout.startedAt);
    const last = months[months.length - 1];
    if (last && last.label === label) last.items.push(s);
    else months.push({ label, items: [s] });
  }

  return (
    <>
      <PageHeader title="Historik" large />
      {summaries && summaries.length === 0 && (
        <div className="card empty">Inga avslutade pass än. Starta ett pass under Träna.</div>
      )}
      {months.map((m) => (
        <div key={m.label}>
          <div className="section-title">{m.label}</div>
          <div className="list">
            {m.items.map(({ workout, exerciseNames, completedSets, volumeKg }) => (
              <Link key={workout.id} to={`/historik/${workout.id}`} className="list-item">
                <div className="list-item-main">
                  <span className="list-item-title">{formatDate(workout.startedAt)}</span>
                  <span className="list-item-sub">{exerciseNames.join(', ') || 'Inga övningar'}</span>
                  <span className="list-item-sub">
                    {workout.endedAt !== undefined && `${formatDuration(workout.endedAt - workout.startedAt)} · `}
                    {completedSets} set · {formatVolume(volumeKg)}
                  </span>
                </div>
                <span className="chevron">›</span>
              </Link>
            ))}
          </div>
        </div>
      ))}
    </>
  );
}
