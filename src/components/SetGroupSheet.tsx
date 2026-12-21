/**
 * Bottenark för en rad i planen: antal set × reps, RPE/RIR och vikt.
 * Ändringar sparas direkt.
 */
import {
  adjustSetGroup,
  deleteSetGroup,
  setSetGroupRangeEnd,
  toggleSetGroupRange,
  updateSetGroup,
  type RangeField,
} from '../db/repositories/programs';
import { formatSetGroup } from '../domain/prescription';
import type { PlannedLoad, PlannedSetGroup } from '../domain/types';
import { IntensityPicker } from './IntensityPicker';
import { NumberStepper } from './NumberStepper';
import { Sheet } from './Overlays';

interface Props {
  group: PlannedSetGroup | undefined;
  /** Första raden kan inte ha relativ vikt (det finns ingen rad före). */
  isFirst: boolean;
  /** Unilateral övning: antalet set gäller varje sida. */
  perSide: boolean;
  canDelete: boolean;
  onClose: () => void;
}

const LOAD_KINDS: { kind: PlannedLoad['kind']; label: string }[] = [
  { kind: 'none', label: 'Ingen' },
  { kind: 'kg', label: 'kg' },
  { kind: 'percent', label: '%' },
  { kind: 'relative', label: '± %' },
];

const DEFAULT_LOAD: Record<PlannedLoad['kind'], PlannedLoad> = {
  none: { kind: 'none' },
  kg: { kind: 'kg', value: 100 },
  percent: { kind: 'percent', value: 80 },
  relative: { kind: 'relative', value: -10 },
};

export function SetGroupSheet({ group, isFirst, perSide, canDelete, onClose }: Props) {
  if (!group) return null;
  const update = (patch: Parameters<typeof updateSetGroup>[1]) => void updateSetGroup(group.id, patch);
  const load = group.load;

  return (
    <Sheet open title={formatSetGroup(group, perSide)} onClose={onClose}>
      <div className="stack">
        <RangeEditor group={group} field="sets" label={perSide ? 'Set per sida' : 'Set'} example="3–4" />
        <RangeEditor group={group} field="reps" label="Reps" example="8–10" />

        <IntensityPicker
          kind={group.intensityKind ?? 'rpe'}
          value={group.intensityValue}
          onChange={(intensityKind, intensityValue) => update({ intensityKind, intensityValue })}
        />

        <div className="field">
          <span>Vikt</span>
          <div className="segmented">
            {LOAD_KINDS.filter((k) => !(isFirst && k.kind === 'relative')).map((k) => (
              <button
                key={k.kind}
                type="button"
                aria-pressed={load.kind === k.kind}
                onClick={() => load.kind !== k.kind && update({ load: DEFAULT_LOAD[k.kind] })}
              >
                {k.label}
              </button>
            ))}
          </div>
        </div>
        {load.kind === 'kg' && (
          <NumberStepper
            label="Vikt (kg)"
            value={load.value}
            step={2.5}
            bigStep={10}
            onAdjust={(d) => void adjustSetGroup(group.id, 'load', d)}
            onChange={(v) => v !== undefined && update({ load: { kind: 'kg', value: v } })}
          />
        )}
        {load.kind === 'percent' && (
          <NumberStepper
            label="Procent"
            hint="du bestämmer själv vad det är procent av"
            value={load.value}
            step={2.5}
            bigStep={10}
            onAdjust={(d) => void adjustSetGroup(group.id, 'load', d)}
            onChange={(v) => v !== undefined && update({ load: { kind: 'percent', value: v } })}
          />
        )}
        {load.kind === 'relative' && (
          <NumberStepper
            label="Procent mot raden ovanför"
            hint="−10 = 10 % lättare"
            value={load.value}
            step={2.5}
            bigStep={10}
            min={-100}
            onAdjust={(d) => void adjustSetGroup(group.id, 'load', d)}
            onChange={(v) => v !== undefined && update({ load: { kind: 'relative', value: v } })}
          />
        )}

        {canDelete && (
          <button
            type="button"
            className="btn danger block"
            onClick={() => {
              void deleteSetGroup(group.id);
              onClose();
            }}
          >
            Ta bort raden
          </button>
        )}
        <button type="button" className="btn primary block big" onClick={onClose}>
          Klar
        </button>
      </div>
    </Sheet>
  );
}

interface RangeProps {
  group: PlannedSetGroup;
  field: RangeField;
  label: string;
  example: string;
}

/** Antal set eller reps: ett värde, eller ett intervall med två fält ("8 – 10"). */
function RangeEditor({ group, field, label, example }: RangeProps) {
  const min = field === 'sets' ? group.setCount : group.reps;
  const max = field === 'sets' ? group.setCountMax : group.repsMax;
  const isRange = max !== undefined;
  const stepper = (end: 'min' | 'max', value: number, text: string) => (
    <NumberStepper
      label={text}
      value={value}
      step={1}
      min={1}
      decimals={false}
      onChange={(v) => v !== undefined && void setSetGroupRangeEnd(group.id, field, end, v)}
      onAdjust={(d) => void adjustSetGroup(group.id, { range: field, end }, d)}
    />
  );

  return (
    <div className="stack" style={{ gap: 6 }}>
      {isRange ? (
        <div className="grid-2-cols">
          {stepper('min', min, `${label} från`)}
          {stepper('max', max, 'till')}
        </div>
      ) : (
        stepper('min', min, label)
      )}
      <label className="checkbox-row small">
        <input type="checkbox" checked={isRange} onChange={() => void toggleSetGroupRange(group.id, field)} />
        Intervall (t.ex. {example})
      </label>
    </div>
  );
}
