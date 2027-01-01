/**
 * En övning över hela blocket: alla dagar den körs, i alla veckor. Visas
 * antingen per dag (för att se ökningen vecka för vecka) eller per vecka
 * (för att se hur tung veckan blir). Andra övningar och ordningen på dagen
 * påverkas inte.
 */
import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { Navigate, useParams } from 'react-router';
import { ExerciseWeeks, FieldPicker, PlanRow, WeeksEditSheet, type EditingRow } from '../components/ExerciseWeeks';
import { Dialog, Sheet } from '../components/Overlays';
import { PageHeader } from '../components/PageHeader';
import { getExercise } from '../db/repositories/exercises';
import {
  addPlannedExerciseToDays,
  loadProgramDetail,
  removePlannedExercises,
  type PlannedExerciseDetail,
  type ProgramDetail,
} from '../db/repositories/programs';
import { buildExerciseSlots, formatPlannedVolume, slotOf, type ExerciseSlot, type GroupField } from '../domain/programWeeks';
import type { Exercise } from '../domain/types';
import { formatGroupSuggestions } from '../domain/weightSuggestion';
import { useOneRms } from '../hooks/useOneRms';
import { useSettings } from '../hooks/useSettings';

type Slot = ExerciseSlot<PlannedExerciseDetail>;
/** Ett pass med övningen: en dag i en viss vecka. */
type Session = { slot: Slot; week: Slot['weeks'][number]; cell: PlannedExerciseDetail };

const keyOf = (s: Slot) => `${s.slot}-${s.occurrence}`;
const titleOf = (s: Slot, dayName?: string) =>
  `Dag ${s.slot}${s.occurrence > 1 ? ` (${s.occurrence})` : ''}${dayName ? ` – ${dayName}` : ''}`;

export function ProgramExercisePage() {
  const { id = '', exerciseId = '' } = useParams();
  const data = useLiveQuery(
    async () => ({ detail: await loadProgramDetail(id), exercise: await getExercise(exerciseId) }),
    [id, exerciseId],
  );
  if (!data) return null; // laddar
  if (!data.detail || !data.exercise) return <Navigate to={data.detail ? `/program/${id}` : '/program'} replace />;
  return <ExerciseView detail={data.detail} exercise={data.exercise} />;
}

function ExerciseView({ detail, exercise }: { detail: ProgramDetail; exercise: Exercise }) {
  const { program, days } = detail;
  const [view, setView] = useState<'day' | 'week'>('day');
  const [field, setField] = useState<GroupField>('intensity');
  const [editing, setEditing] = useState<(EditingRow & { slotKey: string }) | null>(null);
  const [removing, setRemoving] = useState<{ ids: string[]; where: string } | null>(null);
  const [addingTo, setAddingTo] = useState<number | 'all' | null>(null);

  const slots = buildExerciseSlots(days, exercise.id);
  const weekCount = Math.ceil(days.length / 7);
  const weeks = Array.from({ length: weekCount }, (_, i) => {
    const week = i + 1;
    const sessions: Session[] = slots.flatMap((slot) => {
      const w = slot.weeks.findIndex((x) => x.week === week);
      const cell = slot.exercise.cells[w];
      return cell ? [{ slot, week: slot.weeks[w]!, cell }] : [];
    });
    return { week, sessions, groups: sessions.flatMap((s) => s.cell.groups) };
  });
  const hasDone = weeks.some((w) => w.sessions.some((s) => s.week.isDone));
  const open = (slot: Slot, row: number, week: number | 'all') => setEditing({ slotKey: keyOf(slot), row, week });
  const editedSlot = slots.find((s) => keyOf(s) === editing?.slotKey);

  return (
    <>
      <PageHeader title={exercise.name} backTo={`/program/${program.id}`} />
      <div className="stack">
        <div className="segmented" role="group" aria-label="Gruppera">
          <button type="button" aria-pressed={view === 'day'} onClick={() => setView('day')}>
            Per dag
          </button>
          <button type="button" aria-pressed={view === 'week'} onClick={() => setView('week')}>
            Per vecka
          </button>
        </div>

        {slots.length === 0 ? (
          <div className="card empty">Övningen finns inte i programmet. Lägg till den på en dag.</div>
        ) : (
          <>
            {view === 'day' && (
              <div className="card">
                {weeks.map((w) => (
                  <div key={w.week} className="volume-row">
                    <span className="set-num">V{w.week}</span>
                    {w.groups.length > 0 ? formatPlannedVolume(w.groups, exercise.unilateral) : <span className="muted">–</span>}
                  </div>
                ))}
              </div>
            )}
            <FieldPicker field={field} onChange={setField} />
          </>
        )}

        {view === 'day' &&
          slots.map((slot) => {
            const targets = slot.exercise.cells.flatMap((c, i) => (c && !slot.weeks[i]!.isDone ? [c] : []));
            const title = titleOf(slot, slot.weeks.find((w) => w.day.name)?.day.name);
            return (
              <ExerciseWeeks
                key={keyOf(slot)}
                name={title}
                exercise={slot.exercise}
                weeks={slot.weeks}
                targets={targets}
                field={field}
                onOpen={(row, week) => open(slot, row, week)}
                onRemove={() =>
                  setRemoving({
                    ids: targets.map((t) => t.plannedExercise.id),
                    where: `dag ${slot.slot} i alla veckor som inte är gjorda`,
                  })
                }
              />
            );
          })}

        {view === 'week' &&
          slots.length > 0 &&
          weeks.map((w) => (
            <section key={w.week} className="card exercise-card">
              <h2 style={{ fontSize: '1.1rem' }}>Vecka {w.week}</h2>
              <div className="muted small" style={{ marginBottom: 6 }}>
                {w.groups.length > 0 ? formatPlannedVolume(w.groups, exercise.unilateral) : 'Övningen körs inte den här veckan'}
              </div>
              {w.sessions.map((s) => (
                <SessionRows
                  key={s.cell.plannedExercise.id}
                  session={s}
                  exercise={exercise}
                  field={field}
                  onOpen={(row) => open(s.slot, row, w.week)}
                  onRemove={() =>
                    setRemoving({ ids: [s.cell.plannedExercise.id], where: `dag ${s.slot.slot} i vecka ${w.week}` })
                  }
                />
              ))}
              <button type="button" className="btn block add-set-btn" onClick={() => setAddingTo(w.week)}>
                + Dag i vecka {w.week}
              </button>
            </section>
          ))}

        {(view === 'day' || slots.length === 0) && (
          <button type="button" className="btn big block" onClick={() => setAddingTo('all')}>
            + Lägg till på en dag i alla veckor
          </button>
        )}
        {hasDone && view === 'day' && (
          <p className="muted small" style={{ margin: '0 4px' }}>
            Veckor där passet är gjort ändras inte när du ändrar alla veckor.
          </p>
        )}
      </div>

      <WeeksEditSheet
        editing={editing}
        exercise={editedSlot?.exercise}
        weeks={editedSlot?.weeks ?? []}
        onClose={() => setEditing(null)}
      />
      {addingTo !== null && (
        <AddDaySheet detail={detail} exerciseId={exercise.id} week={addingTo} onClose={() => setAddingTo(null)} />
      )}
      <Dialog
        open={removing !== null}
        title={`Ta bort ${exercise.name}?`}
        message={`Övningen tas bort från ${removing?.where}. Dagens andra övningar är kvar.`}
        actions={[
          {
            label: 'Ta bort',
            variant: 'danger',
            onClick: () => {
              if (removing) void removePlannedExercises(removing.ids);
              setRemoving(null);
            },
          },
        ]}
        onClose={() => setRemoving(null)}
      />
    </>
  );
}

interface SessionRowsProps {
  session: Session;
  exercise: Exercise;
  field: GroupField;
  onOpen: (row: number) => void;
  onRemove: () => void;
}

/** Ett pass i veckovyn: dagens namn och en rad per set-grupp. */
function SessionRows({ session: { slot, week, cell }, exercise, field, onOpen, onRemove }: SessionRowsProps) {
  const { weightStepKg } = useSettings();
  const oneRms = useOneRms([exercise.id]).get(exercise.id);
  const suggestions = formatGroupSuggestions(cell.groups, oneRms, exercise.unilateral, weightStepKg);
  const title = titleOf(slot, week.day.name);
  return (
    <div className="weeks-block">
      <div className="session-title">
        <strong className="spacer">{title}</strong>
        {week.isDone ? (
          <span className="badge success">Gjord</span>
        ) : (
          <button type="button" className="icon-btn" aria-label={`Ta bort ${title} i vecka ${week.week}`} onClick={onRemove}>
            ✕
          </button>
        )}
      </div>
      {cell.groups.map((g, row) => (
        <PlanRow
          key={g.id}
          week={week}
          showWeek={false}
          group={g}
          perSide={exercise.unilateral ?? false}
          suggestion={week.isDone ? undefined : suggestions[row]}
          field={field}
          onOpen={() => onOpen(row)}
        />
      ))}
    </div>
  );
}

interface AddDaySheetProps {
  detail: ProgramDetail;
  exerciseId: string;
  week: number | 'all';
  onClose: () => void;
}

/** Välj en dag som saknar övningen, i en vecka eller i alla veckor som inte är gjorda. */
function AddDaySheet({ detail, exerciseId, week, onClose }: AddDaySheetProps) {
  const open = detail.days.filter(
    (d) => d.doneWorkouts.length === 0 && (week === 'all' || Math.ceil(d.day.dayNumber / 7) === week),
  );
  const options = [1, 2, 3, 4, 5, 6, 7].flatMap((slot) => {
    const days = open.filter((d) => slotOf(d.day.dayNumber) === slot);
    const taken = days.some((d) => d.exercises.some((e) => e.plannedExercise.exerciseId === exerciseId));
    return days.length > 0 && !taken ? [{ slot, days }] : [];
  });
  return (
    <Sheet open title={week === 'all' ? 'Lägg till i alla veckor' : `Lägg till i vecka ${week}`} onClose={onClose}>
      <p className="small muted" style={{ marginTop: 0 }}>
        {options.length > 0
          ? 'Övningen hamnar sist på dagen. De andra övningarna behåller sin ordning.'
          : 'Övningen finns redan på alla dagar som inte är gjorda.'}
      </p>
      <div className="list">
        {options.map(({ slot, days }) => {
          const first = days[0]!;
          return (
            <button
              key={slot}
              type="button"
              className="list-item"
              onClick={() => void addPlannedExerciseToDays(days.map((d) => d.day.id), exerciseId).then(onClose)}
            >
              <div className="list-item-main">
                <span className="list-item-title">
                  Dag {slot}
                  {first.day.name && ` – ${first.day.name}`}
                </span>
                <span className="list-item-sub">
                  {first.isRest ? 'Vila' : first.exercises.map((e) => e.exercise?.name ?? 'Okänd övning').join(', ')}
                </span>
              </div>
            </button>
          );
        })}
      </div>
    </Sheet>
  );
}
