/** Välj en övning att lägga till i ett pass. */
import { useParams } from 'react-router';
import { ExerciseChooser } from '../components/ExerciseChooser';
import { PageHeader } from '../components/PageHeader';
import { addExerciseToWorkout } from '../db/repositories/workouts';
import { useBack } from '../hooks/useBack';

export function ExercisePickerPage() {
  const { id: workoutId = '' } = useParams();
  const goBack = useBack(`/pass/${workoutId}`);

  return (
    <>
      <PageHeader title="Lägg till övning" backTo={`/pass/${workoutId}`} />
      <ExerciseChooser
        onPick={async (exerciseId) => {
          await addExerciseToWorkout(workoutId, exerciseId);
          goBack();
        }}
      />
    </>
  );
}
