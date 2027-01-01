/**
 * En dag i programmet över alla veckor: varje övning har en rad per vecka.
 * Ändra en vecka för sig, eller alla veckor på en gång. Veckor där passet
 * redan är gjort ändras bara om man trycker på just den veckan.
 */
import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router';
import { ExerciseWeeks, FieldPicker, WeeksEditSheet, type EditingRow } from '../components/ExerciseWeeks';
import { Dialog } from '../components/Overlays';
import { PageHeader } from '../components/PageHeader';
import { ReorderSheet } from '../components/ReorderSheet';
import {
  loadProgramDetail,
  removePlannedExercises,
  setPlannedExerciseOrder,
  type PlannedExerciseDetail,
  type ProgramDetail,
} from '../db/repositories/programs';
import { buildSlot, slotOf, type GroupField, type SlotExercise } from '../domain/programWeeks';

type Editing = EditingRow & { exerciseKey: string };

export function ProgramWeeksPage() {
  const { id = '', slot = '1' } = useParams();
  const detail = useLiveQuery(() => loadProgramDetail(id), [id]);
  if (detail === undefined) return null; // laddar
  if (detail === null) return <Navigate to="/program" replace />;
  return <WeeksView detail={detail} slot={Number(slot)} />;
}

function WeeksView({ detail, slot }: { detail: ProgramDetail; slot: number }) {
  const navigate = useNavigate();
  const { program, days } = detail;
  const base = `/program/${program.id}/alla-veckor`;
  const [field, setField] = useState<GroupField>('intensity');
  const [editing, setEditing] = useState<Editing | null>(null);
  const [removing, setRemoving] = useState<SlotExercise<PlannedExerciseDetail> | null>(null);
  const [reordering, setReordering] = useState(false);

  const slots = [...new Set(days.map((d) => slotOf(d.day.dayNumber)))];
  const { weeks, exercises } = buildSlot(days, slot);
  if (weeks.length === 0) return <Navigate to={`/program/${program.id}`} replace />;

  /** Övningen i de veckor som ändras när man ändrar alla. */
  const targets = (ex: SlotExercise<PlannedExerciseDetail>) => ex.cells.flatMap((c, i) => (c && !weeks[i]!.isDone ? [c] : []));
  const nameOf = (ex: SlotExercise<PlannedExerciseDetail>) => ex.cells.find((c) => c)?.exercise?.name ?? 'Okänd övning';
  const openWeeks = weeks.filter((w) => !w.isDone);
  const dayName = weeks.find((w) => w.day.name)?.day.name;

  const move = (key: string, direction: -1 | 1) => {
    const list = [...exercises];
    const i = list.findIndex((e) => e.key === key);
    const [a, b] = [list[i], list[i + direction]];
    if (!a || !b) return;
    list[i] = b;
    list[i + direction] = a;
    void setPlannedExerciseOrder(list.flatMap((e) => targets(e).map((c) => c.plannedExercise.id)));
  };

  return (
    <>
      <PageHeader title="Alla veckor" backTo={`/program/${program.id}`} />
      <div className="stack">
        <div className="week-tabs" role="group" aria-label="Välj dag">
          {slots.map((s) => (
            <button
              key={s}
              type="button"
              aria-pressed={s === slot}
              onClick={() => void navigate(`${base}/${s}`, { replace: true })}
            >
              Dag {s}
            </button>
          ))}
        </div>
        {dayName && <div className="program-label" style={{ marginBottom: 0 }}>{dayName}</div>}

        {exercises.length > 0 ? (
          <FieldPicker field={field} onChange={setField} />
        ) : (
          <div className="card empty">Vilodag i alla veckor. Lägg till en övning för att göra dagen till ett pass.</div>
        )}

        {exercises.map((ex) => (
          <ExerciseWeeks
            key={ex.key}
            name={nameOf(ex)}
            exercise={ex}
            weeks={weeks}
            targets={targets(ex)}
            field={field}
            onOpen={(row, week) => setEditing({ exerciseKey: ex.key, row, week })}
            onRemove={() => setRemoving(ex)}
          />
        ))}

        {exercises.length > 1 && openWeeks.length > 0 && (
          <button type="button" className="btn block" onClick={() => setReordering(true)}>
            ↕ Ändra ordning
          </button>
        )}
        {openWeeks.length > 0 && (
          <button type="button" className="btn big block" onClick={() => void navigate(`${base}/${slot}/ovning`)}>
            + Lägg till övning i alla veckor
          </button>
        )}
        {openWeeks.length < weeks.length && (
          <p className="muted small" style={{ margin: '0 4px' }}>
            Veckor där passet är gjort ändras inte när du ändrar alla veckor.
          </p>
        )}
      </div>

      <WeeksEditSheet
        editing={editing}
        exercise={exercises.find((e) => e.key === editing?.exerciseKey)}
        weeks={weeks}
        onClose={() => setEditing(null)}
      />
      <ReorderSheet
        open={reordering}
        items={exercises.map((e) => ({ id: e.key, name: nameOf(e) }))}
        onMove={move}
        onClose={() => setReordering(false)}
      />
      <Dialog
        open={removing !== null}
        title={removing ? `Ta bort ${nameOf(removing)}?` : ''}
        message="Övningen tas bort från den här dagen i alla veckor som inte är gjorda."
        actions={[
          {
            label: 'Ta bort i alla veckor',
            variant: 'danger',
            onClick: () => {
              if (removing) void removePlannedExercises(targets(removing).map((c) => c.plannedExercise.id));
              setRemoving(null);
            },
          },
        ]}
        onClose={() => setRemoving(null)}
      />
    </>
  );
}
