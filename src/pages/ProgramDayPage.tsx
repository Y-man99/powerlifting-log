/**
 * En dag i ett program: planerade övningar med set, och knappen som startar
 * passet. En dag utan övningar är en vilodag.
 */
import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router';
import { AllWeeksButton } from '../components/AllWeeksButton';
import { Dialog, Sheet } from '../components/Overlays';
import { PageHeader } from '../components/PageHeader';
import { ReorderSheet } from '../components/ReorderSheet';
import { SetGroupSheet } from '../components/SetGroupSheet';
import {
  addSetGroup,
  copyDayContent,
  deleteDays,
  loadProgramDetail,
  movePlannedExercise,
  removePlannedExercise,
  updateDay,
  updatePlannedExerciseNotes,
  type PlannedExerciseDetail,
  type ProgramDayDetail,
  type ProgramDetail,
} from '../db/repositories/programs';
import { startPlannedWorkout } from '../db/repositories/workouts';
import { formatDate } from '../domain/format';
import { formatSetGroup } from '../domain/prescription';
import { slotOf } from '../domain/programWeeks';
import { dateForDay, formatShortDate } from '../domain/schedule';
import { formatGroupSuggestions } from '../domain/weightSuggestion';
import { useOneRms } from '../hooks/useOneRms';
import { useSettings } from '../hooks/useSettings';

export function ProgramDayPage() {
  const { id = '', dayId = '' } = useParams();
  const program = useLiveQuery(() => loadProgramDetail(id), [id]);
  if (program === undefined) return null;
  const day = program?.days.find((d) => d.day.id === dayId);
  if (!program || !day) return <Navigate to={`/program/${id}`} replace />;
  return <DayView key={dayId} program={program} day={day} />;
}

interface ViewProps {
  program: ProgramDetail;
  day: ProgramDayDetail;
}

type Panel = 'copy' | 'delete' | 'busy' | 'reorder' | null;

function DayView({ program: detail, day }: ViewProps) {
  const { doneWorkouts } = day;
  const navigate = useNavigate();
  const { program } = detail;
  const [name, setName] = useState(day.day.name ?? '');
  const [notes, setNotes] = useState(day.day.notes ?? '');
  const [editingGroupId, setEditingGroupId] = useState<string | null>(null);
  const [panel, setPanel] = useState<Panel>(null);
  const [activeWorkoutId, setActiveWorkoutId] = useState<string | null>(null);
  const { weightStepKg } = useSettings();
  const oneRms = useOneRms(day.exercises.map((ex) => ex.plannedExercise.exerciseId));
  const backTo = `/program/${program.id}`;

  let editing: { group: PlannedExerciseDetail['groups'][number]; isFirst: boolean; count: number; perSide: boolean } | undefined;
  for (const ex of day.exercises) {
    const i = ex.groups.findIndex((g) => g.id === editingGroupId);
    const group = ex.groups[i];
    if (group) editing = { group, isFirst: i === 0, count: ex.groups.length, perSide: ex.exercise?.unilateral ?? false };
  }

  const start = async () => {
    const result = await startPlannedWorkout(program.id, day.day.dayNumber);
    if ('workoutId' in result) void navigate(`/pass/${result.workoutId}`);
    else {
      setActiveWorkoutId(result.activeId);
      setPanel('busy');
    }
  };

  const otherDays = detail.days.filter((d) => d.day.id !== day.day.id && !d.isRest);

  return (
    <>
      <PageHeader title={`Dag ${day.day.dayNumber}`} backTo={backTo} backLabel={program.name} />

      <div className="stack">
        {program.startDate && (
          <div className="program-label">
            {formatShortDate(dateForDay(program.startDate, day.day.dayNumber))}
            {day.isRest && ' · vilodag'}
          </div>
        )}

        <input
          className="input"
          placeholder="Namn på dagen (valfritt), t.ex. Tung böj"
          value={name}
          onChange={(e) => {
            setName(e.target.value);
            void updateDay(day.day.id, { name: e.target.value });
          }}
        />

        {!day.isRest && (
          <button type="button" className="btn primary big block" onClick={() => void start()}>
            Starta passet
          </button>
        )}
        {doneWorkouts.length > 0 && (
          <div className="card small">
            Gjord:{' '}
            {doneWorkouts.map((w, i) => (
              <span key={w.id}>
                {i > 0 && ', '}
                <Link to={`/historik/${w.id}`}>{formatDate(w.startedAt)}</Link>
              </span>
            ))}
          </div>
        )}

        {day.isRest && <div className="card empty">Vilodag. Lägg till en övning för att göra dagen till ett pass.</div>}

        {day.exercises.map((ex, i) => (
          <PlannedExerciseCard
            suggestions={formatGroupSuggestions(
              ex.groups,
              oneRms.get(ex.plannedExercise.exerciseId),
              ex.exercise?.unilateral,
              weightStepKg,
            )}
            key={ex.plannedExercise.id}
            programId={program.id}
            detail={ex}
            isFirst={i === 0}
            isLast={i === day.exercises.length - 1}
            onOpenGroup={setEditingGroupId}
          />
        ))}

        <button
          type="button"
          className="btn big block"
          onClick={() => void navigate(`/program/${program.id}/dag/${day.day.id}/ovning`)}
        >
          + Lägg till övning
        </button>

        <AllWeeksButton
          programId={program.id}
          slot={slotOf(day.day.dayNumber)}
          enabled={detail.days.length > 7}
          label="Ändra dagen i alla veckor"
        />

        <div className="section-title">Om dagen</div>
        <textarea
          className="input"
          placeholder="Anteckning för dagen (valfri)"
          value={notes}
          onChange={(e) => {
            setNotes(e.target.value);
            void updateDay(day.day.id, { notes: e.target.value });
          }}
        />
        {otherDays.length > 0 && (
          <button type="button" className="btn block" onClick={() => setPanel('copy')}>
            Kopiera från en annan dag …
          </button>
        )}
        <button type="button" className="btn block danger ghost" onClick={() => setPanel('delete')}>
          Ta bort dagen
        </button>
      </div>

      <ReorderSheet
        open={panel === 'reorder'}
        items={day.exercises.map((ex) => ({ id: ex.plannedExercise.id, name: ex.exercise?.name ?? 'Okänd övning' }))}
        onMove={(id, dir) => void movePlannedExercise(id, dir)}
        onClose={() => setPanel(null)}
      />
      <SetGroupSheet
        group={editing?.group}
        isFirst={editing?.isFirst ?? true}
        perSide={editing?.perSide ?? false}
        canDelete={(editing?.count ?? 0) > 1}
        onClose={() => setEditingGroupId(null)}
      />

      <Sheet open={panel === 'copy'} title="Kopiera från dag" onClose={() => setPanel(null)}>
        <p className="small muted" style={{ marginTop: 0 }}>
          Dagens övningar ersätts med en kopia av den dag du väljer.
        </p>
        <div className="list">
          {otherDays.map((d) => (
            <button
              key={d.day.id}
              type="button"
              className="list-item"
              onClick={() => {
                setPanel(null);
                void copyDayContent(d.day.id, day.day.id);
              }}
            >
              <div className="list-item-main">
                <span className="list-item-title">
                  Dag {d.day.dayNumber}
                  {d.day.name && ` – ${d.day.name}`}
                </span>
                <span className="list-item-sub">{d.exercises.map((e) => e.exercise?.name).join(', ')}</span>
              </div>
            </button>
          ))}
        </div>
      </Sheet>

      <Dialog
        open={panel === 'delete'}
        title={`Ta bort dag ${day.day.dayNumber}?`}
        message="Dagen och dess planering tas bort och efterföljande dagar flyttas upp en dag. Gjorda pass finns kvar i historiken."
        actions={[
          {
            label: 'Ta bort dagen',
            variant: 'danger',
            onClick: () => {
              setPanel(null);
              void deleteDays(program.id, [day.day.dayNumber]).then(() => navigate(backTo, { replace: true }));
            },
          },
        ]}
        onClose={() => setPanel(null)}
      />
      <Dialog
        open={panel === 'busy'}
        title="Ett pass pågår redan"
        message="Avsluta det pågående passet innan du startar ett nytt."
        actions={[
          { label: 'Gå till passet', variant: 'primary', onClick: () => void navigate(`/pass/${activeWorkoutId}`) },
        ]}
        onClose={() => setPanel(null)}
      />
    </>
  );
}

interface CardProps {
  programId: string;
  detail: PlannedExerciseDetail;
  /** Föreslagen vikt per rad, utifrån RPE och e1RM. */
  suggestions: (string | undefined)[];
  isFirst: boolean;
  isLast: boolean;
  onOpenGroup: (groupId: string) => void;
}

function PlannedExerciseCard({ programId, detail, suggestions, isFirst, isLast, onOpenGroup }: CardProps) {
  const { plannedExercise: pe, exercise, groups } = detail;
  const [toolsOpen, setToolsOpen] = useState(false);
  const [notesOpen, setNotesOpen] = useState(Boolean(pe.notes));
  const [notes, setNotes] = useState(pe.notes ?? '');

  return (
    <section className="card exercise-card">
      <div className="exercise-card-header">
        <h2 style={{ flex: 1 }}>{exercise?.name ?? 'Okänd övning'}</h2>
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

      {toolsOpen && (
        <div className="exercise-tools">
          <button type="button" className="btn small" disabled={isFirst} onClick={() => void movePlannedExercise(pe.id, -1)}>
            ↑ Upp
          </button>
          <button type="button" className="btn small" disabled={isLast} onClick={() => void movePlannedExercise(pe.id, 1)}>
            ↓ Ned
          </button>
          <button type="button" className="btn small" onClick={() => setNotesOpen((o) => !o)}>
            Anteckning
          </button>
          <Link className="btn small" to={`/program/${programId}/ovning/${pe.exerciseId}`}>
            Över blocket
          </Link>
          <button type="button" className="btn small danger" onClick={() => void removePlannedExercise(pe.id)}>
            Ta bort
          </button>
        </div>
      )}

      {notesOpen && (
        <textarea
          className="input"
          style={{ minHeight: 60, marginBottom: 8 }}
          placeholder="Anteckning, t.ex. 2 s paus"
          value={notes}
          onChange={(e) => {
            setNotes(e.target.value);
            void updatePlannedExerciseNotes(pe.id, e.target.value);
          }}
        />
      )}

      <div className="set-list">
        {groups.map((g, i) => (
          <button key={g.id} type="button" className="group-row" onClick={() => onOpenGroup(g.id)}>
            <span>
              {formatSetGroup(g, exercise?.unilateral)}
              {suggestions[i] && <span className="suggested"> {suggestions[i]}</span>}
            </span>
            <span className="chevron">›</span>
          </button>
        ))}
      </div>
      <button type="button" className="btn block add-set-btn" onClick={() => void addSetGroup(pe.id).then(onOpenGroup)}>
        + Rad (t.ex. backoff-set)
      </button>
    </section>
  );
}
