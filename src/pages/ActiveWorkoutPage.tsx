/**
 * Det pågående passet – appens viktigaste skärm.
 */
import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router';
import { Button } from '../components/Button';
import { Dialog, type DialogAction } from '../components/Overlays';
import { PageHeader } from '../components/PageHeader';
import { ProgramDayLabel } from '../components/ProgramDayLabel';
import { WorkoutDetailsForm } from '../components/WorkoutDetailsForm';
import { WorkoutEditor } from '../components/WorkoutEditor';
import { countUnfinishedSets, deleteWorkout, finishWorkout, loadWorkoutDetail } from '../db/repositories/workouts';
import { formatDuration, formatTime, formatVolume } from '../domain/format';
import { completedSetCount, totalVolume } from '../domain/volume';
import { useNow } from '../hooks/useNow';

type DialogState = { kind: 'finish'; unfinished: number } | { kind: 'delete' } | null;

export function ActiveWorkoutPage() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const detail = useLiveQuery(() => loadWorkoutDetail(id), [id]);
  const now = useNow();
  const [dialog, setDialog] = useState<DialogState>(null);

  if (detail === undefined) return null; // laddar
  if (detail === null) return <Navigate to="/" replace />;
  if (detail.workout.endedAt !== undefined) return <Navigate to={`/historik/${id}`} replace />;

  const allSets = detail.exercises.flatMap((e) => e.sets);

  const askFinish = async () => setDialog({ kind: 'finish', unfinished: await countUnfinishedSets(id) });

  const finish = async (unfinished: 'delete' | 'complete') => {
    setDialog(null);
    await finishWorkout(id, unfinished);
    void navigate(`/historik/${id}`, { replace: true });
  };

  const finishActions: DialogAction[] =
    dialog?.kind === 'finish' && dialog.unfinished > 0
      ? [
          { label: 'Ta bort set som inte är avbockade', variant: 'primary', onClick: () => void finish('delete') },
          { label: 'Markera alla som utförda', onClick: () => void finish('complete') },
        ]
      : [{ label: 'Avsluta passet', variant: 'primary', onClick: () => void finish('delete') }];

  return (
    <>
      <PageHeader
        title="Pågående pass"
        backTo="/"
        backLabel="Träna"
        right={
          <Button size="small" variant="primary" onClick={() => void askFinish()}>
            Avsluta
          </Button>
        }
      />

      <ProgramDayLabel workout={detail.workout} />
      <div className="stats" style={{ margin: '0 4px 16px' }}>
        <span>
          Start <strong>{formatTime(detail.workout.startedAt)}</strong>
        </span>
        <span>
          Tid <strong>{formatDuration(now - detail.workout.startedAt)}</strong>
        </span>
        <span>
          Set <strong>{completedSetCount(allSets)}</strong>
        </span>
        <span>
          Volym <strong>{formatVolume(totalVolume(allSets))}</strong>
        </span>
      </div>

      <WorkoutEditor detail={detail} />

      <div className="section-title">Om passet</div>
      <div className="card">
        <WorkoutDetailsForm key={detail.workout.id} workout={detail.workout} />
      </div>

      <div className="stack" style={{ marginTop: 24 }}>
        <Button variant="success" size="big" block onClick={() => void askFinish()}>
          Avsluta passet
        </Button>
        <Button variant="danger" block onClick={() => setDialog({ kind: 'delete' })}>
          Ta bort passet
        </Button>
      </div>

      <Dialog
        open={dialog?.kind === 'finish'}
        title="Avsluta passet?"
        message={
          dialog?.kind === 'finish' && dialog.unfinished > 0
            ? `${dialog.unfinished} set är inte avbockade. Vad ska hända med dem?`
            : 'Passet sparas i historiken. Du kan ändra det i efterhand.'
        }
        actions={finishActions}
        onClose={() => setDialog(null)}
      />
      <Dialog
        open={dialog?.kind === 'delete'}
        title="Ta bort passet?"
        message="Passet och alla set raderas permanent. Det går inte att ångra."
        actions={[
          {
            label: 'Ta bort permanent',
            variant: 'danger',
            onClick: () => {
              setDialog(null);
              void deleteWorkout(id).then(() => navigate('/', { replace: true }));
            },
          },
        ]}
        onClose={() => setDialog(null)}
      />
    </>
  );
}
