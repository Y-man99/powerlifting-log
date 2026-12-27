/**
 * Redigering av ett pass: övningskort med set. Används både för det pågående
 * passet och när ett gammalt pass redigeras i historiken.
 */
import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import {
  addSet,
  loadPreviousOccasions,
  moveWorkoutExercise,
  removeWorkoutExercise,
  setCompareWeekday,
  toggleSetCompleted,
  updateWorkoutExerciseNotes,
  type WorkoutDetail,
  type WorkoutExerciseDetail,
} from '../db/repositories/workouts';
import { getPlanSummary } from '../db/repositories/programs';
import { loadWorkoutPrs } from '../db/repositories/analysis';
import { formatDate } from '../domain/format';
import { latestOnWeekday, weekdayOf, weekdaysIn } from '../domain/occasions';
import { WEEKDAYS_SHORT } from '../domain/schedule';
import { summarizeSets } from '../domain/setFormat';
import { formatSetNumber, numberSets } from '../domain/sides';
import { Dialog } from './Overlays';
import { SetEditorSheet } from './SetEditorSheet';
import { ReorderSheet } from './ReorderSheet';
import { SetRow } from './SetRow';

interface Props {
  detail: WorkoutDetail;
}

export function WorkoutEditor({ detail }: Props) {
  const navigate = useNavigate();
  const [editingSetId, setEditingSetId] = useState<string | null>(null);
  const [reordering, setReordering] = useState(false);
  // Personliga rekord i passet (räknas om automatiskt när set ändras).
  const prs = useLiveQuery(() => loadWorkoutPrs(detail.workout.id), [detail.workout.id]);

  // Leta upp setet som är öppet i bottenarket (läses färskt från databasen).
  let editing: { set: WorkoutExerciseDetail['sets'][number]; setNumber: number; name: string; exerciseId: string } | undefined;
  for (const ex of detail.exercises) {
    const index = ex.sets.findIndex((s) => s.id === editingSetId);
    const set = ex.sets[index];
    if (set) editing = { set, setNumber: numberSets(ex.sets)[index] ?? index + 1, name: ex.exercise?.name ?? 'Övning', exerciseId: ex.workoutExercise.exerciseId };
  }

  return (
    <div className="stack">
      {detail.exercises.length > 1 && (
        <button type="button" className="btn small reorder-btn" onClick={() => setReordering(true)}>
          ↕ Ändra ordning
        </button>
      )}
      {detail.exercises.length === 0 && (
        <div className="card empty">Inga övningar än. Lägg till din första övning nedan.</div>
      )}
      {detail.exercises.map((ex, i) => (
        <ExerciseCard
          key={ex.workoutExercise.id}
          detail={ex}
          workoutId={detail.workout.id}
          isFirst={i === 0}
          isLast={i === detail.exercises.length - 1}
          onOpenSet={setEditingSetId}
          prs={prs}
        />
      ))}
      <button
        type="button"
        className="btn big block primary"
        onClick={() => void navigate(`/pass/${detail.workout.id}/ovning`)}
      >
        + Lägg till övning
      </button>

      <ReorderSheet
        open={reordering}
        items={detail.exercises.map((ex) => ({ id: ex.workoutExercise.id, name: ex.exercise?.name ?? 'Okänd övning' }))}
        onMove={(id, dir) => void moveWorkoutExercise(id, dir)}
        onClose={() => setReordering(false)}
      />
      <SetEditorSheet
        set={editing?.set}
        setNumber={editing?.setNumber ?? 1}
        exerciseName={editing?.name ?? ''}
        exerciseId={editing?.exerciseId ?? ''}
        workoutId={detail.workout.id}
        onClose={() => setEditingSetId(null)}
      />
    </div>
  );
}

interface CardProps {
  detail: WorkoutExerciseDetail;
  workoutId: string;
  isFirst: boolean;
  isLast: boolean;
  onOpenSet: (setId: string) => void;
  prs: Map<string, unknown> | undefined;
}

function ExerciseCard({ detail, workoutId, isFirst, isLast, onOpenSet, prs }: CardProps) {
  const { workoutExercise: we, exercise, sets } = detail;
  const setNumbers = numberSets(sets);
  const [toolsOpen, setToolsOpen] = useState(false);
  const [notesOpen, setNotesOpen] = useState(Boolean(we.notes));
  const [notes, setNotes] = useState(we.notes ?? '');
  const [confirmRemove, setConfirmRemove] = useState(false);

  const history = useLiveQuery(() => loadPreviousOccasions(we.exerciseId, workoutId), [we.exerciseId, workoutId]);
  const previous = history?.previous ?? [];
  const weekdays = weekdaysIn(previous);
  // Dagen du själv har valt går före den som appen väljer.
  const chosen = we.compareWeekday === undefined ? undefined : latestOnWeekday(previous, we.compareWeekday);
  const last = chosen ?? history?.last;
  const plan = useLiveQuery(
    async () => (we.plannedExerciseId ? getPlanSummary(we.plannedExerciseId) : null),
    [we.plannedExerciseId],
  );

  return (
    <section className="card exercise-card">
      <div className="exercise-card-header">
        <div style={{ flex: 1, minWidth: 0 }}>
          <h2>{exercise?.name ?? 'Okänd övning'}</h2>
          {plan && <div className="last plan">Plan: {plan}</div>}
          {last && (
            <div className="last">
              Förra ({formatDate(last.workout.startedAt)}): {summarizeSets(last.sets)}
            </div>
          )}
        </div>
        <button
          type="button"
          className="icon-btn"
          aria-label="Fler val för övningen"
          aria-expanded={toolsOpen}
          onClick={() => setToolsOpen((o) => !o)}
        >
          ⋯
        </button>
      </div>

      {last && (
        <div className="compare-days" role="group" aria-label="Visa förra gången på en viss dag">
          {weekdays.length > 1 &&
            weekdays.map((d) => (
              <button
                key={d}
                type="button"
                aria-pressed={d === weekdayOf(last.startedAt)}
                onClick={() => void setCompareWeekday(we.id, d)}
              >
                {WEEKDAYS_SHORT[d]}
              </button>
            ))}
          <Link to={`/ovningar/${we.exerciseId}`}>Alla tillfällen ›</Link>
        </div>
      )}

      {toolsOpen && (
        <div className="exercise-tools">
          <button type="button" className="btn small" disabled={isFirst} onClick={() => void moveWorkoutExercise(we.id, -1)}>
            ↑ Upp
          </button>
          <button type="button" className="btn small" disabled={isLast} onClick={() => void moveWorkoutExercise(we.id, 1)}>
            ↓ Ned
          </button>
          <button type="button" className="btn small" onClick={() => setNotesOpen((o) => !o)}>
            Anteckning
          </button>
          <button type="button" className="btn small danger" onClick={() => setConfirmRemove(true)}>
            Ta bort övning
          </button>
        </div>
      )}

      {notesOpen && (
        <textarea
          className="input"
          style={{ minHeight: 60, marginBottom: 8 }}
          placeholder="Anteckning för övningen"
          value={notes}
          onChange={(e) => {
            setNotes(e.target.value);
            void updateWorkoutExerciseNotes(we.id, e.target.value);
          }}
        />
      )}

      <div className="set-list">
        {sets.map((set, index) => (
          <SetRow
            key={set.id}
            label={formatSetNumber(setNumbers[index] ?? index + 1, set.side)}
            set={set}
            pr={prs?.has(set.id)}
            onOpen={() => onOpenSet(set.id)}
            onToggle={() => void toggleSetCompleted(set.id)}
          />
        ))}
      </div>
      {/* Nya set kopierar föregående. Oftast stämmer det och det räcker att
          bocka av – tryck på raden om något ska ändras. */}
      <button type="button" className="btn block add-set-btn" onClick={() => void addSet(we.id)}>
        + Set {sets.length > 0 && <span className="muted small">{exercise?.unilateral ? '(vänster och höger)' : '(kopierar föregående)'}</span>}
      </button>

      <Dialog
        open={confirmRemove}
        title="Ta bort övningen?"
        message={`${exercise?.name ?? 'Övningen'} och dess ${sets.length} set tas bort från passet.`}
        onClose={() => setConfirmRemove(false)}
        actions={[
          {
            label: 'Ta bort',
            variant: 'danger',
            onClick: () => {
              setConfirmRemove(false);
              void removeWorkoutExercise(we.id);
            },
          },
        ]}
      />
    </section>
  );
}
