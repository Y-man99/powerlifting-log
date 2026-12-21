/**
 * Skapa eller redigera en övning. Övningar kan inte tas bort (de kan finnas i
 * historiken), men namn och anteckning kan ändras när som helst –
 * ändringen syns då även i gamla pass.
 */
import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { useParams } from 'react-router';
import { PageHeader } from '../components/PageHeader';
import { countExerciseUsage, createExercise, getExercise, updateExercise } from '../db/repositories/exercises';
import type { Exercise } from '../domain/types';
import { useBack } from '../hooks/useBack';

export function ExerciseFormPage() {
  const { id } = useParams();
  const existing = useLiveQuery(async () => (id ? ((await getExercise(id)) ?? null) : null), [id]);

  if (id && existing === undefined) return null; // laddar
  if (id && existing === null) {
    return (
      <>
        <PageHeader title="Övning" backTo="/ovningar" />
        <div className="card empty">Övningen finns inte.</div>
      </>
    );
  }
  // key gör att formuläret fylls i på nytt om man byter övning.
  return <ExerciseForm key={id ?? 'ny'} existing={existing ?? undefined} />;
}

function ExerciseForm({ existing }: { existing: Exercise | undefined }) {
  const goBack = useBack('/ovningar');
  const [name, setName] = useState(existing?.name ?? '');
  const [note, setNote] = useState(existing?.note ?? '');
  const [unilateral, setUnilateral] = useState(existing?.unilateral ?? false);
  const [error, setError] = useState<string | null>(null);
  const usage = useLiveQuery(async () => (existing ? countExerciseUsage(existing.id) : 0), [existing?.id]);

  const save = async () => {
    try {
      setError(null);
      const input = { name, note, unilateral };
      if (existing) await updateExercise(existing.id, input);
      else await createExercise(input);
      goBack();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  };

  return (
    <>
      <PageHeader title={existing ? 'Redigera övning' : 'Ny övning'} backTo="/ovningar" backLabel={existing ? 'Tillbaka' : 'Övningar'} />
      <form
        className="stack"
        onSubmit={(e) => {
          e.preventDefault();
          void save();
        }}
      >
        <label className="field">
          <span>Namn</span>
          <input
            className="input"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="t.ex. Pausknäböj 2 s"
            autoFocus={!existing}
            enterKeyHint="done"
          />
        </label>
        <label className="checkbox-row">
          <input type="checkbox" checked={unilateral} onChange={(e) => setUnilateral(e.target.checked)} />
          <span>Unilateral</span>
        </label>
        <label className="field">
          <span>Anteckning (valfri)</span>
          <textarea
            className="input"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="t.ex. utförande, stånghöjd, tempo"
          />
        </label>
        {error && <div className="error-box">{error}</div>}
        <button type="submit" className="btn primary big block" disabled={!name.trim()}>
          Spara
        </button>
        {existing && usage !== undefined && (
          <p className="muted small">
            Används i {usage} pass. Ändrat namn syns även i gamla pass. Valet "Unilateral" gäller bara nya set.
          </p>
        )}
      </form>
    </>
  );
}
