/**
 * Bottenarket där ett set ändras. Varje tryck sparas direkt i databasen.
 */
import { adjustSetNumber, deleteSet, toggleSetCompleted, updateSet } from '../db/repositories/workouts';
import { useSettings } from '../hooks/useSettings';
import { roundOneRm, setOneRm } from '../domain/e1rm';
import { formatDate, formatNumber } from '../domain/format';
import { formatIntensity } from '../domain/intensity';
import { formatSetCompact } from '../domain/setFormat';
import { SIDE_LABEL } from '../domain/sides';
import type { WorkoutSet } from '../domain/types';
import { suggestWeight, type OneRmSource } from '../domain/weightSuggestion';
import { useOneRms } from '../hooks/useOneRms';
import { IntensityPicker } from './IntensityPicker';
import { NumberStepper } from './NumberStepper';
import { Sheet } from './Overlays';

interface Props {
  set: WorkoutSet | undefined;
  setNumber: number;
  exerciseName: string;
  exerciseId: string;
  workoutId: string;
  onClose: () => void;
}

export function SetEditorSheet({ set, setNumber, exerciseName, exerciseId, workoutId, onClose }: Props) {
  const settings = useSettings();
  const oneRms = useOneRms(exerciseId ? [exerciseId] : [], workoutId).get(exerciseId);
  if (!set) return null;

  const done = set.completedAt !== undefined;

  return (
    <Sheet open title={`${exerciseName} – set ${setNumber}${set.side ? ` ${SIDE_LABEL[set.side]}` : ''}`} onClose={onClose}>
      <div className="stack" style={{ gap: 18 }}>
        <NumberStepper
          label="Vikt (kg)"
          value={set.weightKg}
          step={settings.weightStepKg}
          bigStep={10}
          onChange={(weightKg) => void updateSet(set.id, { weightKg })}
          onAdjust={(delta) => void adjustSetNumber(set.id, 'weightKg', delta)}
        />
        {!done && <SuggestionLine set={set} oneRm={oneRms?.[set.side ?? 'both']} step={settings.weightStepKg} />}
        <NumberStepper
          label="Reps"
          value={set.reps}
          step={1}
          decimals={false}
          onChange={(reps) => void updateSet(set.id, { reps })}
          onAdjust={(delta) => void adjustSetNumber(set.id, 'reps', delta)}
        />
        <E1rmLine set={set} />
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

/** "3 reps @ RPE 8 ≈ 142,5 kg" med en knapp som använder vikten. */
function SuggestionLine({ set, oneRm, step }: { set: WorkoutSet; oneRm: OneRmSource | undefined; step: number }) {
  // Har planen en egen vikt eller en procentsats är det den som gäller.
  const p = set.planned;
  const hasPlannedLoad = p?.weightKg !== undefined || p?.percent !== undefined || p?.relativePercent !== undefined;
  if (!oneRm || hasPlannedLoad || !set.reps || set.rpe === undefined || !set.intensityKind) return null;
  const weightKg = suggestWeight(oneRm.e1rm, set.reps, set.rpe, step);
  return (
    <div className="row" style={{ marginTop: -8 }}>
      <div className="small muted" style={{ flex: 1 }}>
        {set.reps} reps @ {formatIntensity(set.intensityKind, set.intensityValue ?? set.rpe)} ≈{' '}
        <strong>{formatNumber(weightKg)} kg</strong>
        <br />
        Från {formatSetCompact({ ...oneRm.set, side: undefined })}, {formatDate(oneRm.startedAt)}
      </div>
      {weightKg !== set.weightKg && (
        <button type="button" className="btn small" onClick={() => void updateSet(set.id, { weightKg })}>
          Använd
        </button>
      )}
    </div>
  );
}

/** "e1RM ≈ 195,5 kg" – uppdateras direkt när vikt, reps eller RPE ändras. */
function E1rmLine({ set }: { set: WorkoutSet }) {
  const e1rm = setOneRm(set);
  if (e1rm === undefined) return null;
  return (
    <div className="small muted" style={{ marginTop: -8 }}>
      e1RM ≈ <strong>{formatNumber(roundOneRm(e1rm), 1)} kg</strong>
      {set.rpe === undefined && ' (utan RPE räknas setet som RPE 10)'}
    </div>
  );
}
