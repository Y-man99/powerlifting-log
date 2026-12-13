/**
 * Bottenarket där ett set ändras. Varje tryck sparas direkt i databasen.
 */
import { adjustSetNumber, deleteSet, toggleSetCompleted, updateSet } from '../db/repositories/workouts';
import { useSettings } from '../hooks/useSettings';
import type { WorkoutSet } from '../domain/types';
import { IntensityPicker } from './IntensityPicker';
import { NumberStepper } from './NumberStepper';
import { Sheet } from './Overlays';

interface Props {
  set: WorkoutSet | undefined;
  setNumber: number;
  exerciseName: string;
  onClose: () => void;
}

export function SetEditorSheet({ set, setNumber, exerciseName, onClose }: Props) {
  const settings = useSettings();
  if (!set) return null;

  const done = set.completedAt !== undefined;

  return (
    <Sheet open title={`${exerciseName} – set ${setNumber}`} onClose={onClose}>
      <div className="stack" style={{ gap: 18 }}>
        <NumberStepper
          label="Vikt (kg)"
          value={set.weightKg}
          step={settings.weightStepKg}
          bigStep={10}
          onChange={(weightKg) => void updateSet(set.id, { weightKg })}
          onAdjust={(delta) => void adjustSetNumber(set.id, 'weightKg', delta)}
        />
        <NumberStepper
          label="Reps"
          value={set.reps}
          step={1}
          decimals={false}
          onChange={(reps) => void updateSet(set.id, { reps })}
          onAdjust={(delta) => void adjustSetNumber(set.id, 'reps', delta)}
        />
        <IntensityPicker
          kind={set.intensityKind ?? settings.defaultIntensityKind}
          value={set.intensityValue}
          onChange={(intensityKind, intensityValue) => void updateSet(set.id, { intensityKind, intensityValue })}
        />
        <label className="checkbox-row">
          <input
            type="checkbox"
            checked={set.countsInVolume}
            onChange={(e) => void updateSet(set.id, { countsInVolume: e.target.checked })}
          />
          <span>
            Räknas i volym
            <br />
            <span className="muted small">Kryssa ur för t.ex. uppvärmningsset</span>
          </span>
        </label>
        <div className="row">
          <button
            type="button"
            className="btn danger"
            onClick={() => {
              void deleteSet(set.id);
              onClose();
            }}
          >
            Ta bort set
          </button>
          <span className="spacer" />
          {done ? (
            <button type="button" className="btn primary" onClick={onClose}>
              Klar
            </button>
          ) : (
            <button
              type="button"
              className="btn success"
              onClick={() => {
                void toggleSetCompleted(set.id, true);
                onClose();
              }}
            >
              ✓ Bocka av
            </button>
          )}
        </div>
      </div>
    </Sheet>
  );
}
