import { useLiveQuery } from 'dexie-react-hooks';
import { Link, useNavigate } from 'react-router';
import { CompetitionCountdown } from '../components/CompetitionCountdown';
import { PageHeader } from '../components/PageHeader';
import { TodayProgramCard } from '../components/TodayProgramCard';
import { getActiveWorkout, listWorkoutSummaries, startFreeWorkout } from '../db/repositories/workouts';
import { formatDate, formatDuration, formatTime, formatVolume } from '../domain/format';
import { useNow } from '../hooks/useNow';

export function TrainPage() {
  const navigate = useNavigate();
  // null = inget pågående pass, undefined = laddar fortfarande
  const active = useLiveQuery(async () => (await getActiveWorkout()) ?? null);
  const latest = useLiveQuery(async () => (await listWorkoutSummaries())[0] ?? null);
  const now = useNow();

  const start = async () => {
    const id = await startFreeWorkout();
    void navigate(`/pass/${id}`);
  };

  return (
    <>
      <PageHeader title="Träna" large />
      <div className="stack">
        {active === undefined ? null : active ? (
          <Link to={`/pass/${active.id}`} className="card accent" style={{ textDecoration: 'none' }}>
            <div className="small muted">Pågående pass</div>
            <div style={{ fontSize: '1.3rem', fontWeight: 700, margin: '4px 0 12px' }}>
              Startat {formatTime(active.startedAt)} · {formatDuration(now - active.startedAt)}
            </div>
            <span className="btn primary block big">Fortsätt passet</span>
          </Link>
        ) : (
          <>
            <TodayProgramCard />
            <button type="button" className="btn big block" onClick={() => void start()}>
              Starta fritt pass
            </button>
          </>
        )}

        <CompetitionCountdown />

        {latest && (
          <>
            <div className="section-title">Senaste passet</div>
            <Link to={`/historik/${latest.workout.id}`} className="list" style={{ textDecoration: 'none' }}>
              <div className="list-item">
                <div className="list-item-main">
                  <span className="list-item-title">{formatDate(latest.workout.startedAt)}</span>
                  <span className="list-item-sub">{latest.exerciseNames.join(', ') || 'Inga övningar'}</span>
                  <span className="list-item-sub">
                    {latest.completedSets} set · {formatVolume(latest.volumeKg)}
                  </span>
                </div>
                <span className="chevron">›</span>
              </div>
            </Link>
          </>
        )}
      </div>
    </>
  );
}
