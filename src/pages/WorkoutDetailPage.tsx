import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router';
import { Dialog, Sheet } from '../components/Overlays';
import { PageHeader } from '../components/PageHeader';
import { ProgramDayLabel } from '../components/ProgramDayLabel';
import { WorkoutTimesForm } from '../components/WorkoutTimesForm';
import { loadWorkoutPrs } from '../db/repositories/analysis';
import { deleteWorkout, loadWorkoutDetail } from '../db/repositories/workouts';
import { roundOneRm, setOneRm } from '../domain/e1rm';
import { formatSetNumber, numberSets } from '../domain/sides';
import { formatDate, formatDuration, formatKg, formatNumber, formatTime, formatVolume } from '../domain/format';
import { formatEquivalent, formatIntensity } from '../domain/intensity';
import type { WorkoutSet } from '../domain/types';
import { completedSetCount, totalVolume } from '../domain/volume';

export function WorkoutDetailPage() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const detail = useLiveQuery(() => loadWorkoutDetail(id), [id]);
  const prs = useLiveQuery(() => loadWorkoutPrs(id), [id]);
  const [editingTime, setEditingTime] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  if (detail === undefined) return null;
  if (detail === null) return <Navigate to="/historik" replace />;
  const { workout, exercises } = detail;
  if (workout.endedAt === undefined) return <Navigate to={`/pass/${id}`} replace />;

  const allSets = exercises.flatMap((e) => e.sets);

  return (
    <>
      <PageHeader
        title={formatDate(workout.startedAt)}
        backTo="/historik"
        backLabel="Historik"
        right={
          <Link to={`/historik/${id}/redigera`} className="btn small">
            Redigera
          </Link>
        }
      />

      <ProgramDayLabel workout={detail.workout} />
      <div className="stats" style={{ margin: '0 4px 10px' }}>
        <span>
          {formatTime(workout.startedAt)}–{formatTime(workout.endedAt)}
        </span>
        <span>
          Tid <strong>{formatDuration(workout.endedAt - workout.startedAt)}</strong>
        </span>
        <span>
          Set <strong>{completedSetCount(allSets)}</strong>
        </span>
        <span>
          Volym <strong>{formatVolume(totalVolume(allSets))}</strong>
        </span>
        {workout.bodyweightKg !== undefined && (
          <span>
            Kroppsvikt <strong>{formatKg(workout.bodyweightKg)}</strong>
          </span>
        )}
      </div>
      <button type="button" className="btn small time-btn" onClick={() => setEditingTime(true)}>
        Ändra tid
      </button>
      <Sheet open={editingTime} title="Passets tid" onClose={() => setEditingTime(false)}>
        <WorkoutTimesForm
          workoutId={workout.id}
          startedAt={workout.startedAt}
          endedAt={workout.endedAt}
          sets={allSets}
        />
        <button type="button" className="btn block" style={{ marginTop: 16 }} onClick={() => setEditingTime(false)}>
          Klar
        </button>
      </Sheet>

      {workout.notes && (
        <div className="card" style={{ marginBottom: 12, whiteSpace: 'pre-wrap' }}>
          {workout.notes}
        </div>
      )}

      <div className="stack">
        {exercises.length === 0 && <div className="card empty">Passet har inga övningar.</div>}
        {exercises.map(({ workoutExercise, exercise, sets }) => (
          <section key={workoutExercise.id} className="card">
            <div className="row" style={{ marginBottom: 8 }}>
              <h2 style={{ fontSize: '1.05rem' }}>{exercise?.name ?? 'Okänd övning'}</h2>
              <span className="spacer" />
              <span className="muted small">{formatVolume(totalVolume(sets))}</span>
            </div>
            {workoutExercise.notes && (
              <div className="muted small" style={{ marginBottom: 8, whiteSpace: 'pre-wrap' }}>
                {workoutExercise.notes}
              </div>
            )}
            <div className="set-summary">
              {sets.map((s, i) => (
                <SetLine key={s.id} n={formatSetNumber(numberSets(sets)[i] ?? i + 1, s.side)} set={s} pr={prs?.has(s.id) ?? false} />
              ))}
            </div>
          </section>
        ))}
      </div>

      <button type="button" className="btn danger block" style={{ marginTop: 24 }} onClick={() => setConfirmDelete(true)}>
        Ta bort passet
      </button>

      <Dialog
        open={confirmDelete}
        title="Ta bort passet?"
        message="Passet och alla set raderas permanent. Det går inte att ångra."
        onClose={() => setConfirmDelete(false)}
        actions={[
          {
            label: 'Ta bort permanent',
            variant: 'danger',
            onClick: () => {
              setConfirmDelete(false);
              void deleteWorkout(id).then(() => navigate('/historik', { replace: true }));
            },
          },
        ]}
      />
    </>
  );
}

function SetLine({ n, set, pr }: { n: string; set: WorkoutSet; pr: boolean }) {
  const { intensityKind, intensityValue } = set;
  const e1rm = set.completedAt !== undefined ? setOneRm(set) : undefined;
  return (
    <>
      <span className="n">{n}</span>
      <span>
        <strong>
          {set.weightKg !== undefined ? formatNumber(set.weightKg) : '–'} kg × {set.reps ?? '–'}
        </strong>
        {intensityKind !== undefined && intensityValue !== undefined && (
          <span className="muted">
            {' '}
            {formatIntensity(intensityKind, intensityValue)}{' '}
            <span className="small">({formatEquivalent(intensityKind, intensityValue)})</span>
          </span>
        )}
      </span>
      <span className="small muted nowrap">
        {pr && <span className="badge pr">PR</span>} {e1rm !== undefined && `e1RM ${formatNumber(roundOneRm(e1rm), 1)}`}
        {!set.countsInVolume && ' · ej volym'}
        {set.completedAt === undefined && 'Ej utfört'}
      </span>
    </>
  );
}
