/** Välj en övning att lägga till på en programdag. */
import { useParams } from 'react-router';
import { ExerciseChooser } from '../components/ExerciseChooser';
import { PageHeader } from '../components/PageHeader';
import { addPlannedExercise } from '../db/repositories/programs';
import { useBack } from '../hooks/useBack';

export function PlannedExercisePickerPage() {
  const { id = '', dayId = '' } = useParams();
  const back = `/program/${id}/dag/${dayId}`;
  const goBack = useBack(back);

  return (
    <>
      <PageHeader title="Lägg till övning" backTo={back} />
      <ExerciseChooser
        onPick={async (exerciseId) => {
          await addPlannedExercise(dayId, exerciseId);
          goBack();
        }}
      />
    </>
  );
}
