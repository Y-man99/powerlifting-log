/**
 * Välj en övning att lägga till i ett pass. Går också att skapa en ny
 * övning direkt härifrån.
 */
import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { useParams } from 'react-router';
import { PageHeader } from '../components/PageHeader';
import { createExercise, listExercises } from '../db/repositories/exercises';
import { addExerciseToWorkout } from '../db/repositories/workouts';
import { CATEGORY_LABELS, CATEGORY_ORDER, groupByCategory, normalizeName } from '../domain/exercises';
import type { ExerciseCategory } from '../domain/types';
import { useBack } from '../hooks/useBack';

export function ExercisePickerPage() {
  const { id: workoutId = '' } = useParams();
  const goBack = useBack(`/pass/${workoutId}`);
  const exercises = useLiveQuery(listExercises) ?? [];
  const [query, setQuery] = useState('');
  const [newCategory, setNewCategory] = useState<ExerciseCategory | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const q = normalizeName(query);
  const filtered = q ? exercises.filter((e) => normalizeName(e.name).includes(q)) : exercises;
  const exactMatch = exercises.some((e) => normalizeName(e.name) === q);

  const pick = async (exerciseId: string) => {
    if (busy) return;
    setBusy(true);
    await addExerciseToWorkout(workoutId, exerciseId);
    goBack();
  };

  const createAndPick = async (category: ExerciseCategory) => {
    try {
      setError(null);
      const exerciseId = await createExercise({ name: query, category });
      await pick(exerciseId);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  };

  return (
    <>
      <PageHeader title="Lägg till övning" backTo={`/pass/${workoutId}`} />
      <div className="stack">
        <input
          className="input"
          type="search"
          placeholder="Sök eller skriv namn på ny övning"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setNewCategory(null);
          }}
        />

        {query.trim() && !exactMatch && (
          <div className="card stack">
            <div>
              Skapa ny övning <strong>"{query.trim()}"</strong>
            </div>
            <div className="muted small">Välj kategori:</div>
            <div className="segmented grid-2">
              {CATEGORY_ORDER.map((c) => (
                <button key={c} type="button" aria-pressed={newCategory === c} onClick={() => setNewCategory(c)}>
                  {CATEGORY_LABELS[c]}
                </button>
              ))}
            </div>
            <button
              type="button"
              className="btn primary"
              disabled={!newCategory || busy}
              onClick={() => newCategory && void createAndPick(newCategory)}
            >
              Skapa och lägg till
            </button>
            {error && <div className="error-box">{error}</div>}
          </div>
        )}

        {groupByCategory(filtered).map((group) => (
          <div key={group.category}>
            <div className="section-title">{group.label}</div>
            <div className="list">
              {group.items.map((e) => (
                <button key={e.id} type="button" className="list-item" disabled={busy} onClick={() => void pick(e.id)}>
                  <div className="list-item-main">
                    <span className="list-item-title">{e.name}</span>
                    {e.note && <span className="list-item-sub">{e.note}</span>}
                  </div>
                  <span className="chevron">+</span>
                </button>
              ))}
            </div>
          </div>
        ))}
        {filtered.length === 0 && !query.trim() && <div className="empty">Inga övningar.</div>}
      </div>
    </>
  );
}
