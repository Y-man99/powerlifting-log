/**
 * Ändra ett avslutat pass start, slut eller längd. Sparas direkt.
 *
 * Ändrar du längden flyttas slutet. Ändrar du start eller slut räknas längden om.
 */
import { useState } from 'react';
import { updateWorkout } from '../db/repositories/workouts';
import { formatTime, fromDateTimeLocal, toDateTimeLocal } from '../domain/format';
import type { WorkoutSet } from '../domain/types';
import { parseDuration, splitDuration, suggestEnd } from '../domain/workoutTime';

interface Props {
  workoutId: string;
  startedAt: number;
  endedAt: number;
  /** Passets set, för att kunna föreslå sluttid från när sista setet bockades av. */
  sets: readonly WorkoutSet[];
}

/** Längden som text i de två fälten. */
const lengthText = (ms: number) => {
  const { hours, minutes } = splitDuration(ms);
  return { hours: String(hours), minutes: String(minutes) };
};

export function WorkoutTimesForm({ workoutId, startedAt, endedAt, sets }: Props) {
  // Egna kopior av fälten, så att det går att skriva något halvfärdigt eller
  // tillfälligt ogiltigt (t.ex. flytta starten före slutet) utan att det sparas.
  const [start, setStart] = useState(() => toDateTimeLocal(startedAt));
  const [end, setEnd] = useState(() => toDateTimeLocal(endedAt));
  const [length, setLength] = useState(() => lengthText(endedAt - startedAt));
  const [error, setError] = useState<string | null>(null);

  const save = (from: number | undefined, to: number | undefined) => {
    if (from === undefined || to === undefined) {
      setError('Fyll i en giltig tid.');
    } else if (to < from) {
      setError('Sluttiden är före starttiden. Ändringen är inte sparad.');
    } else {
      setError(null);
      void updateWorkout(workoutId, { startedAt: from, endedAt: to });
    }
  };

  const changeTimes = (nextStart: string, nextEnd: string) => {
    setStart(nextStart);
    setEnd(nextEnd);
    const [from, to] = [fromDateTimeLocal(nextStart), fromDateTimeLocal(nextEnd)];
    if (from !== undefined && to !== undefined && to >= from) setLength(lengthText(to - from));
    save(from, to);
  };

  const changeLength = (next: { hours: string; minutes: string }) => {
    setLength(next);
    const from = fromDateTimeLocal(start);
    const ms = parseDuration(next.hours, next.minutes);
    const to = from !== undefined && ms !== undefined ? from + ms : undefined;
    if (to !== undefined) setEnd(toDateTimeLocal(to));
    save(from, to);
  };

  const suggestion = suggestEnd(sets, startedAt, endedAt);

  return (
    <div className="stack">
      {suggestion && (
        <div className="stack suggest-end">
          <span>
            Sista setet bockades av <strong>{formatTime(suggestion.lastSetAt)}</strong>.
          </span>
          <button
            type="button"
            className="btn primary block"
            onClick={() => changeTimes(start, toDateTimeLocal(suggestion.endedAt))}
          >
            Använd som sluttid
          </button>
        </div>
      )}
      <label className="field">
        <span>Start</span>
        <input
          className="input"
          type="datetime-local"
          value={start}
          onChange={(e) => changeTimes(e.target.value, end)}
        />
      </label>
      <label className="field">
        <span>Slut</span>
        <input className="input" type="datetime-local" value={end} onChange={(e) => changeTimes(start, e.target.value)} />
      </label>
      <div className="field" role="group" aria-label="Längd">
        <span>Längd (flyttar slutet)</span>
        <div className="grid-2-cols">
          {(['hours', 'minutes'] as const).map((key) => (
            <label key={key} className="row">
              <input
                className="input"
                type="text"
                inputMode="numeric"
                value={length[key]}
                onFocus={(e) => e.target.select()}
                onChange={(e) => changeLength({ ...length, [key]: e.target.value })}
              />
              <span className="muted">{key === 'hours' ? 'h' : 'min'}</span>
            </label>
          ))}
        </div>
      </div>
      {error && <div className="error-box">{error}</div>}
    </div>
  );
}
