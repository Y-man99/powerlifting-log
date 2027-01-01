/**
 * Planen vecka för vecka. Delas av "Alla veckor" (en dag) och
 * "Övning över blocket" (en övning).
 */
import {
  addSetGroups,
  adjustSetGroup,
  copyMissingSetGroups,
  copyPlannedExerciseToDay,
  stepSetGroupIntensity,
  type PlannedExerciseDetail,
} from '../db/repositories/programs';
import { formatNumber } from '../domain/format';
import { formatLoad, formatRange, formatSetGroup } from '../domain/prescription';
import { mixedFields, type GroupField, type SlotExercise, type SlotWeek } from '../domain/programWeeks';
import type { PlannedSetGroup } from '../domain/types';
import { formatGroupSuggestions } from '../domain/weightSuggestion';
import { useOneRms } from '../hooks/useOneRms';
import { useSettings } from '../hooks/useSettings';
import { SetGroupSheet } from './SetGroupSheet';

const FIELDS: { key: GroupField; label: string }[] = [
  { key: 'intensity', label: 'RPE/RIR' },
  { key: 'reps', label: 'Reps' },
  { key: 'sets', label: 'Set' },
  { key: 'load', label: 'Vikt' },
];

/** Väljer vilket fält −/+ ändrar. */
export function FieldPicker({ field, onChange }: { field: GroupField; onChange: (field: GroupField) => void }) {
  return (
    <div className="field">
      <span>Ändra med −/+ per vecka</span>
      <div className="segmented">
        {FIELDS.map((f) => (
          <button key={f.key} type="button" aria-pressed={field === f.key} onClick={() => onChange(f.key)}>
            {f.label}
          </button>
        ))}
      </div>
      {field === 'load' && <div className="muted small">Saknas vikt? Tryck på raden och välj kg eller % först.</div>}
    </div>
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

/** Ett kort med en rad per vecka, för en övning på en dag i veckan. */
export function ExerciseWeeks({ name, exercise, weeks, targets, field, onOpen, onRemove }: ExerciseWeeksProps) {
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
                <PlanRow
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
          className="btn block add-set-btn"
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

interface PlanRowProps {
  week: SlotWeek;
  /** Visa "V2" först på raden. */
  showWeek?: boolean;
  group: PlannedSetGroup;
  perSide: boolean;
  suggestion: string | undefined;
  field: GroupField;
  onOpen: () => void;
}

/** En rad i planen: tryck för att ändra allt, −/+ för det valda fältet. */
export function PlanRow({ week, showWeek = true, group, perSide, suggestion, field, onOpen }: PlanRowProps) {
  // Utan vikt finns inget att öka. Välj kg eller % genom att trycka på raden.
  const disabled = field === 'load' && group.load.kind === 'none';
  const label = `vecka ${week.week}`;
  return (
    <div className="week-row">
      <button type="button" className="week-row-main" aria-label={`Ändra ${label}`} onClick={onOpen}>
        {showWeek && <span className="set-num">V{week.week}</span>}
        <span>
          {formatSetGroup(group, perSide)}
          {suggestion && <span className="suggested"> {suggestion}</span>}
          {showWeek && week.isDone && (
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

/** Vilken rad som är öppen: en vecka, eller alla veckor. */
export type EditingRow = { row: number; week: number | 'all' };

interface EditSheetProps {
  editing: EditingRow | null;
  exercise: SlotExercise<PlannedExerciseDetail> | undefined;
  weeks: SlotWeek[];
  onClose: () => void;
}

/** Samma redigering som på en enskild dag, men för en vecka eller alla veckor. */
export function WeeksEditSheet({ editing, exercise, weeks, onClose }: EditSheetProps) {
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
