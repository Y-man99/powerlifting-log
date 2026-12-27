/**
 * En dag i programmet över alla veckor: varje övning har en rad per vecka.
 * Ändra en vecka för sig, eller alla veckor på en gång. Veckor där passet
 * redan är gjort ändras bara om man trycker på just den veckan.
 */
import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router';
import { Dialog } from '../components/Overlays';
import { PageHeader } from '../components/PageHeader';
import { ReorderSheet } from '../components/ReorderSheet';
import { SetGroupSheet } from '../components/SetGroupSheet';
import {
  addSetGroups,
  adjustSetGroup,
  copyMissingSetGroups,
  copyPlannedExerciseToDay,
  loadProgramDetail,
  removePlannedExercises,
  setPlannedExerciseOrder,
  stepSetGroupIntensity,
  type PlannedExerciseDetail,
  type ProgramDetail,
} from '../db/repositories/programs';
import { formatNumber } from '../domain/format';
import { formatLoad, formatRange, formatSetGroup } from '../domain/prescription';
import { buildSlot, mixedFields, slotOf, type GroupField, type SlotExercise, type SlotWeek } from '../domain/programWeeks';
import type { PlannedSetGroup } from '../domain/types';
import { formatGroupSuggestions } from '../domain/weightSuggestion';
import { useOneRms } from '../hooks/useOneRms';
import { useSettings } from '../hooks/useSettings';

const FIELDS: { key: GroupField; label: string }[] = [
  { key: 'intensity', label: 'RPE/RIR' },
  { key: 'reps', label: 'Reps' },
  { key: 'sets', label: 'Set' },
  { key: 'load', label: 'Vikt' },
];

/** Vilken rad som är öppen: en vecka, eller alla veckor. */
type Editing = { exerciseKey: string; row: number; week: number | 'all' };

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
          <div className="field">
            <span>Ändra med −/+ per vecka</span>
            <div className="segmented">
              {FIELDS.map((f) => (
                <button key={f.key} type="button" aria-pressed={field === f.key} onClick={() => setField(f.key)}>
                  {f.label}
                </button>
              ))}
            </div>
            {field === 'load' && (
              <div className="muted small">Saknas vikt? Tryck på raden och välj kg eller % först.</div>
            )}
          </div>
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

      <EditSheet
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

interface ExerciseWeeksProps {
  name: string;
  exercise: SlotExercise<PlannedExerciseDetail>;
  weeks: SlotWeek[];
  targets: PlannedExerciseDetail[];
  field: GroupField;
  onOpen: (row: number, week: number | 'all') => void;
  onRemove: () => void;
}

function ExerciseWeeks({ name, exercise, weeks, targets, field, onOpen, onRemove }: ExerciseWeeksProps) {
  const { cells } = exercise;
  const { weightStepKg } = useSettings();
  const exerciseId = cells.find((c) => c)?.plannedExercise.exerciseId ?? '';
  const oneRms = useOneRms(exerciseId ? [exerciseId] : []).get(exerciseId);
  const suggestions = cells.map((c) =>
    formatGroupSuggestions(c?.groups ?? [], oneRms, c?.exercise?.unilateral, weightStepKg),
  );
  const rowCount = Math.max(...cells.map((c) => c?.groups.length ?? 0));
  // Förlaga för veckor där övningen eller en rad saknas.
  const fullest = cells.find((c) => c?.groups.length === rowCount);

  return (
    <section className="card exercise-card">
      <div className="exercise-card-header">
        <h2 style={{ flex: 1 }}>{name}</h2>
        {targets.length > 0 && (
          <button type="button" className="icon-btn" aria-label={`Ta bort ${name} i alla veckor`} onClick={onRemove}>
            ✕
          </button>
        )}
      </div>

      {Array.from({ length: rowCount }, (_, row) => (
        <div key={row} className="weeks-block">
          {rowCount > 1 && <div className="muted small">Rad {row + 1}</div>}
          {targets.some((t) => t.groups[row]) && (
            <button type="button" className="btn block" onClick={() => onOpen(row, 'all')}>
              Ändra i alla veckor
            </button>
          )}
          {weeks.map((w, i) => {
            const cell = cells[i];
            const group = cell?.groups[row];
            if (group) {
              return (
                <WeekRow
                  key={w.day.id}
                  week={w}
                  group={group}
                  perSide={cell.exercise?.unilateral ?? false}
                  suggestion={w.isDone ? undefined : suggestions[i]?.[row]}
                  field={field}
                  onOpen={() => onOpen(row, w.week)}
                />
              );
            }
            // Saknas flera rader kopieras alla på en gång, så knappen visas bara på den första.
            const isFirstMissing = row === (cell?.groups.length ?? 0);
            return (
              <div key={w.day.id} className="week-row muted">
                <span className="set-num">V{w.week}</span>
                <span className="spacer">Finns inte</span>
                {isFirstMissing && fullest && (
                  <button
                    type="button"
                    className="btn small"
                    aria-label={`Lägg till i vecka ${w.week}`}
                    onClick={() =>
                      void (cell
                        ? copyMissingSetGroups(fullest.plannedExercise.id, cell.plannedExercise.id)
                        : copyPlannedExerciseToDay(fullest.plannedExercise.id, w.day.id))
                    }
                  >
                    Lägg till
                  </button>
                )}
              </div>
            );
          })}
        </div>
      ))}

      {targets.length > 0 && (
        <button
          type="button"
          className="add-set-btn"
          onClick={() => void addSetGroups(targets.map((t) => t.plannedExercise.id))}
        >
          + Rad i alla veckor (t.ex. backoff-set)
        </button>
      )}
    </section>
  );
}

/** Värdet som −/+ ändrar, kort. */
function fieldValue(g: PlannedSetGroup, field: GroupField): string {
  switch (field) {
    case 'sets':
      return formatRange(g.setCount, g.setCountMax);
    case 'reps':
      return formatRange(g.reps, g.repsMax);
    case 'intensity':
      return g.intensityValue === undefined ? '–' : formatNumber(g.intensityValue);
    case 'load':
      return formatLoad(g.load) || '–';
  }
}

function step(g: PlannedSetGroup, field: GroupField, direction: -1 | 1): void {
  if (field === 'intensity') void stepSetGroupIntensity(g.id, direction);
  else if (field === 'load') void adjustSetGroup(g.id, 'load', direction * 2.5);
  else void adjustSetGroup(g.id, { range: field, end: 'both' }, direction);
}

interface WeekRowProps {
  week: SlotWeek;
  group: PlannedSetGroup;
  perSide: boolean;
  suggestion: string | undefined;
  field: GroupField;
  onOpen: () => void;
}

function WeekRow({ week, group, perSide, suggestion, field, onOpen }: WeekRowProps) {
  // Utan vikt finns inget att öka. Välj kg eller % genom att trycka på raden.
  const disabled = field === 'load' && group.load.kind === 'none';
  const label = `vecka ${week.week}`;
  return (
    <div className="week-row">
      <button type="button" className="week-row-main" aria-label={`Ändra ${label}`} onClick={onOpen}>
        <span className="set-num">V{week.week}</span>
        <span>
          {formatSetGroup(group, perSide)}
          {suggestion && <span className="suggested"> {suggestion}</span>}
          {week.isDone && (
            <>
              {' '}
              <span className="badge success">Gjord</span>
            </>
          )}
        </span>
      </button>
      <button type="button" className="step" aria-label={`Minska ${label}`} disabled={disabled} onClick={() => step(group, field, -1)}>
        −
      </button>
      <strong className="counter-value">{fieldValue(group, field)}</strong>
      <button type="button" className="step" aria-label={`Öka ${label}`} disabled={disabled} onClick={() => step(group, field, 1)}>
        +
      </button>
    </div>
  );
}

interface EditSheetProps {
  editing: Editing | null;
  exercise: SlotExercise<PlannedExerciseDetail> | undefined;
  weeks: SlotWeek[];
  onClose: () => void;
}

/** Samma redigering som på en enskild dag, men för en vecka eller alla veckor. */
function EditSheet({ editing, exercise, weeks, onClose }: EditSheetProps) {
  if (!editing || !exercise) return null;
  const { row, week } = editing;
  const chosen = weeks.flatMap((w, i) => {
    const cell = exercise.cells[i];
    const group = cell?.groups[row];
    return cell && group && (week === 'all' ? !w.isDone : w.week === week) ? [{ week: w.week, cell, group }] : [];
  });
  const [lead, ...rest] = chosen;
  if (!lead) return null;

  return (
    <SetGroupSheet
      group={lead.group}
      isFirst={row === 0}
      perSide={lead.cell.exercise?.unilateral ?? false}
      canDelete={chosen.every((c) => c.cell.groups.length > 1)}
      label={week === 'all' ? 'Alla veckor' : `Vecka ${week}: ${formatSetGroup(lead.group)}`}
      follow={
        week === 'all'
          ? { ids: rest.map((c) => c.group.id), week: lead.week, mixed: mixedFields(chosen.map((c) => c.group)) }
          : undefined
      }
      onClose={onClose}
    />
  );
}
