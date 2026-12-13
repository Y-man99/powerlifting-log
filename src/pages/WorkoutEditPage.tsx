/**
 * Redigera ett avslutat pass: tider, kroppsvikt, anteckningar, övningar och set.
 * Allt sparas direkt.
 */
import { useLiveQuery } from 'dexie-react-hooks';
import { Navigate, useParams } from 'react-router';
import { PageHeader } from '../components/PageHeader';
import { WorkoutDetailsForm } from '../components/WorkoutDetailsForm';
import { WorkoutEditor } from '../components/WorkoutEditor';
import { loadWorkoutDetail } from '../db/repositories/workouts';
import { useBack } from '../hooks/useBack';

export function WorkoutEditPage() {
  const { id = '' } = useParams();
  const detail = useLiveQuery(() => loadWorkoutDetail(id), [id]);
  const done = useBack(`/historik/${id}`);

  if (detail === undefined) return null;
  if (detail === null) return <Navigate to="/historik" replace />;

  return (
    <>
      <PageHeader
        title="Redigera pass"
        backTo={`/historik/${id}`}
        right={
          <button type="button" className="btn small primary" onClick={done}>
            Klar
          </button>
        }
      />
      <p className="muted small" style={{ margin: '0 4px 12px' }}>
        Ändringar sparas direkt.
      </p>
      <div className="card" style={{ marginBottom: 16 }}>
        <WorkoutDetailsForm key={detail.workout.id} workout={detail.workout} showTimes />
      </div>
      <WorkoutEditor detail={detail} />
    </>
  );
}
