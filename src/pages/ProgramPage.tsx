/**
 * Ett program: veckovy med dagarna, aktivering med startdatum, duplicering
 * av veckor och kopiering till ett nytt block.
 */
import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router';
import { AllWeeksButton } from '../components/AllWeeksButton';
import { Button } from '../components/Button';
import { NumberStepper } from '../components/NumberStepper';
import { Dialog, Sheet } from '../components/Overlays';
import { PageHeader } from '../components/PageHeader';
import { ProgramDayRow } from '../components/ProgramDayRow';
import {
  activateProgram,
  appendDays,
  copyProgram,
  deactivateProgram,
  deleteDays,
  deleteProgram,
  duplicateWeek,
  loadProgramDetail,
  updateProgram,
  type ProgramDetail,
} from '../db/repositories/programs';
import { listProgramExercises } from '../domain/programWeeks';
import { currentWeek, daysInWeek, formatShortDate, nextMonday, weekCount } from '../domain/schedule';
import { useToday } from '../hooks/useToday';

type Panel = 'activate' | 'duplicate' | 'copy' | 'deleteWeek' | 'deleteProgram' | 'details' | 'exercise' | 'more' | null;

export function ProgramPage() {
  const { id = '' } = useParams();
  const detail = useLiveQuery(() => loadProgramDetail(id), [id]);
  if (detail === undefined) return null;
  if (detail === null) return <Navigate to="/program" replace />;
  return <ProgramView key={id} detail={detail} />;
}

function ProgramView({ detail }: { detail: ProgramDetail }) {
  const navigate = useNavigate();
  const today = useToday();
  const { program, days } = detail;
  const weeks = weekCount(days.length);
  const [chosenWeek, setChosenWeek] = useState<number | null>(null);
  const week = Math.min(chosenWeek ?? currentWeek(program.startDate, days.length, today), Math.max(weeks, 1));
  const [panel, setPanel] = useState<Panel>(null);
  const close = () => setPanel(null);

  /** Lägger till dagar sist och visar veckan de hamnade i. */
  const addDays = async (count: number) => {
    await appendDays(program.id, count);
    setChosenWeek(weekCount(days.length + count));
    close();
  };

  const weekDays = daysInWeek(week, days.length);
  const visible = days.filter((d) => weekDays.includes(d.day.dayNumber));

  return (
    <>
      <PageHeader
        title={program.name}
        backTo="/program"
        backLabel="Program"
        right={
          <Button size="small" onClick={() => setPanel('details')}>
            Ändra
          </Button>
        }
      />

      <div className="stack">
        {program.isActive && program.startDate ? (
          <div className="card accent">
            <div className="small muted">Aktivt program</div>
            <div style={{ fontWeight: 700, margin: '4px 0 10px' }}>
              Dag 1 = {formatShortDate(program.startDate)} · {days.length} dagar
            </div>
            <div className="row">
              <Button size="small" onClick={() => setPanel('activate')}>
                Ändra startdatum
              </Button>
              <Button size="small" onClick={() => void deactivateProgram(program.id)}>
                Avaktivera
              </Button>
            </div>
          </div>
        ) : (
          <Button variant="primary" block size="big" onClick={() => setPanel('activate')}>
            Aktivera programmet
          </Button>
        )}
        {program.notes && <div className="card small">{program.notes}</div>}

        {weeks > 1 && (
          <div className="week-tabs" role="tablist">
            {Array.from({ length: weeks }, (_, i) => i + 1).map((w) => (
              <button key={w} type="button" role="tab" aria-pressed={w === week} onClick={() => setChosenWeek(w)}>
                V{w}
              </button>
            ))}
          </div>
        )}

        <div className="section-title">Vecka {week}</div>
        {visible.length === 0 ? (
          <div className="card empty">Programmet har inga dagar. Lägg till under Fler val.</div>
        ) : (
          <div className="list">
            {visible.map((d) => (
              <ProgramDayRow key={d.day.id} programId={program.id} detail={d} startDate={program.startDate} today={today} />
            ))}
          </div>
        )}

        <div className="stack" style={{ gap: 8 }}>
          {weeks > 0 && (
            <AllWeeksButton programId={program.id} slot={1} enabled={weeks > 1} label="Ändra en dag i alla veckor" />
          )}
          {weeks > 0 && (
            <Button block onClick={() => setPanel('exercise')}>
              Ändra en övning över blocket
            </Button>
          )}
          <Button block ghost onClick={() => setPanel('more')}>
            ⋯ Fler val
          </Button>
        </div>
      </div>

      {panel === 'activate' && (
        <ActivateSheet
          initial={program.startDate ?? nextMonday(today)}
          onSave={(date) => void activateProgram(program.id, date).then(close)}
          onClose={close}
        />
      )}
      {panel === 'more' && (
        <Sheet open title="Fler val" onClose={close}>
          <div className="stack">
            {weekDays.length > 0 && (
              <Button block onClick={() => setPanel('duplicate')}>
                Duplicera vecka {week} …
              </Button>
            )}
            <Button block onClick={() => void addDays(7)}>
              Lägg till en tom vecka
            </Button>
            <Button block onClick={() => void addDays(1)}>
              Lägg till en dag
            </Button>
            <Button block onClick={() => setPanel('copy')}>
              Kopiera till nytt block …
            </Button>
            {weekDays.length > 0 && (
              <Button block variant="danger" onClick={() => setPanel('deleteWeek')}>
                Ta bort vecka {week}
              </Button>
            )}
          </div>
        </Sheet>
      )}
      {panel === 'exercise' && <ExerciseSheet detail={detail} onClose={close} />}
      {panel === 'duplicate' && (
        <DuplicateSheet week={week} onSave={(times) => void duplicateWeek(program.id, week, times).then(close)} onClose={close} />
      )}
      {panel === 'copy' && (
        <CopySheet
          sourceName={program.name}
          onSave={(name) =>
            void copyProgram(program.id, name).then((newId) => {
              close();
              void navigate(`/program/${newId}`);
            })
          }
          onClose={close}
        />
      )}
      {panel === 'details' && (
        <DetailsSheet
          name={program.name}
          notes={program.notes ?? ''}
          onSave={(name, notes) => void updateProgram(program.id, { name: name.trim() || program.name, notes: notes.trim() || undefined }).then(close)}
          onDelete={() => setPanel('deleteProgram')}
          onClose={close}
        />
      )}
      <Dialog
        open={panel === 'deleteWeek'}
        title={`Ta bort vecka ${week}?`}
        message="Dagarna och deras planering tas bort och efterföljande dagar flyttas upp. Gjorda pass finns kvar i historiken."
        actions={[
          {
            label: 'Ta bort veckan',
            variant: 'danger',
            onClick: () => {
              close();
              setChosenWeek(null);
              void deleteDays(program.id, weekDays);
            },
          },
        ]}
        onClose={close}
      />
      <Dialog
        open={panel === 'deleteProgram'}
        title="Ta bort programmet?"
        message="Programmet och all planering raderas permanent. Gjorda pass finns kvar i historiken."
        actions={[
          {
            label: 'Ta bort permanent',
            variant: 'danger',
            onClick: () => {
              close();
              void deleteProgram(program.id).then(() => navigate('/program', { replace: true }));
            },
          },
        ]}
        onClose={close}
      />
    </>
  );
}

function ActivateSheet({ initial, onSave, onClose }: { initial: string; onSave: (date: string) => void; onClose: () => void }) {
  const [date, setDate] = useState(initial);
  return (
    <Sheet open title="Startdatum" onClose={onClose}>
      <div className="stack">
        <label className="field">
          <span>Dag 1 infaller</span>
          <input className="input" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        </label>
        <p className="small muted">
          Dag 2 blir dagen efter, och så vidare. Bara ett program kan vara aktivt – ett annat aktivt program avaktiveras.
        </p>
        <Button variant="primary" size="big" block disabled={!date} onClick={() => onSave(date)}>
          Spara
        </Button>
      </div>
    </Sheet>
  );
}

/** Välj vilken av programmets övningar som ska visas över hela blocket. */
function ExerciseSheet({ detail, onClose }: { detail: ProgramDetail; onClose: () => void }) {
  const exercises = listProgramExercises(detail.days);
  const names = new Map(
    detail.days.flatMap((d) => d.exercises.map((e) => [e.plannedExercise.exerciseId, e.exercise?.name] as const)),
  );
  return (
    <Sheet open title="Välj övning" onClose={onClose}>
      {exercises.length === 0 ? (
        <p className="muted">Programmet har inga övningar än. Öppna en dag och lägg till en övning först.</p>
      ) : (
        <div className="list">
          {exercises.map(({ exerciseId, slots }) => (
            <Link key={exerciseId} to={`/program/${detail.program.id}/ovning/${exerciseId}`} className="list-item">
              <div className="list-item-main">
                <span className="list-item-title">{names.get(exerciseId) ?? 'Okänd övning'}</span>
                <span className="list-item-sub">Dag {slots.join(', ')}</span>
              </div>
              <span className="chevron">›</span>
            </Link>
          ))}
        </div>
      )}
    </Sheet>
  );
}

function DuplicateSheet({ week, onSave, onClose }: { week: number; onSave: (times: number) => void; onClose: () => void }) {
  const [times, setTimes] = useState(3);
  return (
    <Sheet open title={`Duplicera vecka ${week}`} onClose={onClose}>
      <div className="stack">
        <NumberStepper
          label="Antal kopior"
          value={times}
          step={1}
          min={1}
          decimals={false}
          onChange={(v) => setTimes(Math.min(Math.max(v ?? 1, 1), 20))}
        />
        <p className="small muted">
          Kopiorna läggs sist i programmet. Ändra sedan det som skiljer sig, t.ex. RPE, med Ändra en dag i alla veckor.
        </p>
        <Button variant="primary" size="big" block onClick={() => onSave(times)}>
          Lägg till {times} {times === 1 ? 'vecka' : 'veckor'}
        </Button>
      </div>
    </Sheet>
  );
}

function CopySheet({ sourceName, onSave, onClose }: { sourceName: string; onSave: (name: string) => void; onClose: () => void }) {
  const [name, setName] = useState(`${sourceName} (kopia)`);
  return (
    <Sheet open title="Kopiera till nytt block" onClose={onClose}>
      <div className="stack">
        <label className="field">
          <span>Namn på kopian</span>
          <input className="input" value={name} onChange={(e) => setName(e.target.value)} />
        </label>
        <p className="small muted">Hela programmet kopieras. Kopian är inte aktiv och saknar startdatum.</p>
        <Button variant="primary" size="big" block onClick={() => onSave(name)}>
          Kopiera
        </Button>
      </div>
    </Sheet>
  );
}

interface DetailsProps {
  name: string;
  notes: string;
  onSave: (name: string, notes: string) => void;
  onDelete: () => void;
  onClose: () => void;
}

function DetailsSheet({ name: initialName, notes: initialNotes, onSave, onDelete, onClose }: DetailsProps) {
  const [name, setName] = useState(initialName);
  const [notes, setNotes] = useState(initialNotes);
  return (
    <Sheet open title="Programmet" onClose={onClose}>
      <div className="stack">
        <label className="field">
          <span>Namn</span>
          <input className="input" value={name} onChange={(e) => setName(e.target.value)} />
        </label>
        <label className="field">
          <span>Anteckning (valfri)</span>
          <textarea className="input" value={notes} onChange={(e) => setNotes(e.target.value)} />
        </label>
        <Button variant="primary" size="big" block onClick={() => onSave(name, notes)}>
          Spara
        </Button>
        <Button variant="danger" block onClick={onDelete}>
          Ta bort programmet
        </Button>
      </div>
    </Sheet>
  );
}
