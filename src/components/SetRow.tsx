import { formatNumber } from '../domain/format';
import { formatIntensity } from '../domain/intensity';
import { formatPlannedSnapshot } from '../domain/prescription';
import type { WorkoutSet } from '../domain/types';

interface Props {
  index: number;
  set: WorkoutSet;
  /** Setet slog ett personligt rekord. */
  pr?: boolean;
  onOpen: () => void;
  onToggle: () => void;
}

/** En rad i passet. Tryck på raden för att ändra, på bocken för att bocka av. */
export function SetRow({ index, set, pr, onOpen, onToggle }: Props) {
  const done = set.completedAt !== undefined;
  return (
    <div className={`set-row ${done ? 'done' : ''}`}>
      <button type="button" className="set-row-main" onClick={onOpen} aria-label={`Ändra set ${index + 1}`}>
        <span className="set-num">{index + 1}</span>
        <span className="set-values">
          {set.weightKg !== undefined ? formatNumber(set.weightKg) : '–'}
          <span className="x">kg ×</span>
          {set.reps ?? '–'}
        </span>
        {set.intensityKind !== undefined && set.intensityValue !== undefined && (
          <span className="set-intensity">{formatIntensity(set.intensityKind, set.intensityValue)}</span>
        )}
        {pr && <span className="badge pr">PR</span>}
        {!set.countsInVolume && <span className="badge">Ej volym</span>}
        {set.planned && <span className="set-plan">Plan: {formatPlannedSnapshot(set.planned)}</span>}
      </button>
      <button
        type="button"
        className="check-btn"
        aria-pressed={done}
        aria-label={done ? `Ångra set ${index + 1}` : `Bocka av set ${index + 1}`}
        onClick={onToggle}
      >
        ✓
      </button>
    </div>
  );
}
