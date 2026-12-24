/**
 * Passets egna uppgifter: anteckningar och kroppsvikt.
 * Fälten sparas direkt medan du skriver.
 */
import { useState } from 'react';
import { updateWorkout } from '../db/repositories/workouts';
import { formatNumber, parseDecimal } from '../domain/format';
import type { Workout } from '../domain/types';

interface Props {
  workout: Workout;
}

export function WorkoutDetailsForm({ workout }: Props) {
  const [notes, setNotes] = useState(workout.notes ?? '');
  const [bodyweight, setBodyweight] = useState(
    workout.bodyweightKg !== undefined ? formatNumber(workout.bodyweightKg).replace(/\s/g, '') : '',
  );

  return (
    <div className="stack">
      <label className="field">
        <span>Kroppsvikt (kg, valfritt)</span>
        <input
          className="input"
          type="text"
          inputMode="decimal"
          placeholder="t.ex. 82,5"
          value={bodyweight}
          onChange={(e) => {
            setBodyweight(e.target.value);
            const parsed = parseDecimal(e.target.value);
            if (e.target.value.trim() === '') void updateWorkout(workout.id, { bodyweightKg: undefined });
            else if (parsed !== undefined && parsed > 0) void updateWorkout(workout.id, { bodyweightKg: parsed });
          }}
        />
      </label>
      <label className="field">
        <span>Anteckningar</span>
        <textarea
          className="input"
          placeholder="Hur kändes passet?"
          value={notes}
          onChange={(e) => {
            setNotes(e.target.value);
            void updateWorkout(workout.id, { notes: e.target.value.trim() ? e.target.value : undefined });
          }}
        />
      </label>
    </div>
  );
}
