/**
 * Sökbar lista med övningar. Skriv ett namn som inte finns för att skapa en
 * ny övning direkt. Används både i pass och i programmets dagar.
 */
import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { createExercise, listExercises } from '../db/repositories/exercises';
import { normalizeName } from '../domain/exercises';

interface Props {
  onPick: (exerciseId: string) => Promise<void> | void;
}

export function ExerciseChooser({ onPick }: Props) {
  const exercises = useLiveQuery(listExercises) ?? [];
  const [query, setQuery] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const q = normalizeName(query);
  const filtered = q ? exercises.filter((e) => normalizeName(e.name).includes(q)) : exercises;
  const exactMatch = exercises.some((e) => normalizeName(e.name) === q);

  const pick = async (exerciseId: string) => {
    if (busy) return;
    setBusy(true);
    try {
      await onPick(exerciseId);
    } finally {
      setBusy(false);
    }
  };

  const createAndPick = async () => {
    try {
      setError(null);
      await pick(await createExercise({ name: query }));
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  };

  return (
    <div className="stack">
      <input
        className="input"
        type="search"
        placeholder="Sök eller skriv namn på ny övning"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />

      {query.trim() && !exactMatch && (
        <button type="button" className="btn primary block" disabled={busy} onClick={() => void createAndPick()}>
          + Skapa "{query.trim()}"
        </button>
      )}
      {error && <div className="error-box">{error}</div>}

      {filtered.length > 0 && (
        <div className="list">
          {filtered.map((e) => (
            <button key={e.id} type="button" className="list-item" disabled={busy} onClick={() => void pick(e.id)}>
              <div className="list-item-main">
                <span className="list-item-title">{e.name}</span>
                {e.note && <span className="list-item-sub">{e.note}</span>}
              </div>
              <span className="chevron">+</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
