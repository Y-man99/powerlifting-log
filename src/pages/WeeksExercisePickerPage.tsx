/** Välj en övning att lägga till på samma dag i alla veckor som inte är gjorda. */
import { useParams } from 'react-router';
import { ExerciseChooser } from '../components/ExerciseChooser';
import { PageHeader } from '../components/PageHeader';
import { addPlannedExerciseToDays, loadProgramDetail } from '../db/repositories/programs';
import { buildSlot } from '../domain/programWeeks';
import { useBack } from '../hooks/useBack';

export function WeeksExercisePickerPage() {
  const { id = '', slot = '1' } = useParams();
  const back = `/program/${id}/alla-veckor/${slot}`;
  const goBack = useBack(back);

  return (
    <>
      <PageHeader title="Lägg till i alla veckor" backTo={back} />
      <ExerciseChooser
        onPick={async (exerciseId) => {
          const detail = await loadProgramDetail(id);
          const open = detail ? buildSlot(detail.days, Number(slot)).weeks.filter((w) => !w.isDone) : [];
          await addPlannedExerciseToDays(open.map((w) => w.day.id), exerciseId);
          goBack();
        }}
      />
    </>
  );
}
