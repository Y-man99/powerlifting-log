/**
 * Passets egna uppgifter: anteckningar, kroppsvikt och (vid redigering) tider.
 * Fälten sparas direkt medan du skriver.
 */
import { useState } from 'react';
import { updateWorkout } from '../db/repositories/workouts';
import { formatNumber, fromDateTimeLocal, parseDecimal, toDateTimeLocal } from '../domain/format';
import type { Workout } from '../domain/types';

interface Props {
  workout: Workout;
  /** Visa fält för start- och sluttid (vid redigering av gamla pass). */
  showTimes?: boolean;
}

export function WorkoutDetailsForm({ workout, showTimes }: Props) {
  const [notes, setNotes] = useState(workout.notes ?? '');
  const [bodyweight, setBodyweight] = useState(
    workout.bodyweightKg !== undefined ? formatNumber(workout.bodyweightKg).replace(/\s/g, '') : '',
  );
  const [timeError, setTimeError] = useState<string | null>(null);

  const saveTimes = (startedAt: number | undefined, endedAt: number | undefined) => {
    if (startedAt === undefined || endedAt === undefined) return;
    if (endedAt < startedAt) {
      setTimeError('Sluttiden kan inte vara före starttiden.');
      return;
    }
    setTimeError(null);
    void updateWorkout(workout.id, { startedAt, endedAt });
  };

  return (
    <div className="stack">
      {showTimes && workout.endedAt !== undefined && (
        <>
          <label className="field">
            <span>Start</span>
            <input
              className="input"
              type="datetime-local"
              defaultValue={toDateTimeLocal(workout.startedAt)}
              onChange={(e) => saveTimes(fromDateTimeLocal(e.target.value), workout.endedAt)}
            />
          </label>
          <label className="field">
            <span>Slut</span>
            <input
              className="input"
              type="datetime-local"
              defaultValue={toDateTimeLocal(workout.endedAt)}
              onChange={(e) => saveTimes(workout.startedAt, fromDateTimeLocal(e.target.value))}
            />
          </label>
          {timeError && <div className="error-box">{timeError}</div>}
        </>
      )}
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
