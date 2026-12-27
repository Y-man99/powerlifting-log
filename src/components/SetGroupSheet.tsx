/**
 * Bottenark för en rad i planen: antal set × reps, RPE/RIR och vikt.
 * Ändringar sparas direkt.
 */
import {
  adjustSetGroup,
  copySetGroupField,
  deleteSetGroups,
  setSetGroupIntensity,
  setSetGroupLoad,
  setSetGroupRangeEnd,
  toggleSetGroupRange,
  type RangeField,
} from '../db/repositories/programs';
import { formatSetGroup } from '../domain/prescription';
import type { GroupField } from '../domain/programWeeks';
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
  /** Står före raden i rubriken, t.ex. "Vecka 2". */
  label?: string;
  /** Samma rad i andra veckor. De får samma värde i fälten som ändras. */
  follow?: { ids: readonly string[]; week: number; mixed: readonly GroupField[] };
  onClose: () => void;
}

const FIELD_LABEL: Record<GroupField, string> = { sets: 'Set', reps: 'Reps', intensity: 'RPE/RIR', load: 'Vikt' };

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

export function SetGroupSheet({ group, isFirst, perSide, canDelete, label, follow, onClose }: Props) {
  if (!group) return null;
  const followIds = follow?.ids;
  const setLoad = (next: PlannedLoad) => void setSetGroupLoad(group.id, next, followIds);
  const adjustLoad = (delta: number) => void adjustSetGroup(group.id, 'load', delta, followIds);
  const load = group.load;

  return (
    <Sheet open title={label ?? formatSetGroup(group, perSide)} onClose={onClose}>
      <div className="stack">
        {follow && (
          <div className="muted small">
            Det du ändrar får samma värde i alla veckor. Resten lämnas som det är.
            {follow.mixed.length > 0 && (
              <>
                <div style={{ margin: '8px 0 6px' }}>
                  Skiljer sig mellan veckorna. Tryck för att använda värdet från vecka {follow.week} i alla:
                </div>
                <div className="row wrap">
                  {follow.mixed.map((f) => (
                    <button
                      key={f}
                      type="button"
                      className="btn small"
                      onClick={() => void copySetGroupField(group.id, f, follow.ids)}
                    >
                      {FIELD_LABEL[f]}
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>
        )}
        <RangeEditor group={group} followIds={followIds} field="sets" label={perSide ? 'Set per sida' : 'Set'} example="3–4" />
        <RangeEditor group={group} followIds={followIds} field="reps" label="Reps" example="8–10" />

        <IntensityPicker
          kind={group.intensityKind ?? 'rpe'}
          value={group.intensityValue}
          onChange={(kind, value) => void setSetGroupIntensity(group.id, kind, value, followIds)}
        />

        <div className="field">
          <span>Vikt</span>
          <div className="segmented">
            {LOAD_KINDS.filter((k) => !(isFirst && k.kind === 'relative')).map((k) => (
              <button
                key={k.kind}
                type="button"
                aria-pressed={load.kind === k.kind}
                onClick={() => load.kind !== k.kind && setLoad(DEFAULT_LOAD[k.kind])}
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
            onAdjust={adjustLoad}
            onChange={(v) => v !== undefined && setLoad({ kind: 'kg', value: v })}
          />
        )}
        {load.kind === 'percent' && (
          <NumberStepper
            label="Procent"
            hint="du bestämmer själv vad det är procent av"
            value={load.value}
            step={2.5}
            bigStep={10}
            onAdjust={adjustLoad}
            onChange={(v) => v !== undefined && setLoad({ kind: 'percent', value: v })}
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
            onAdjust={adjustLoad}
            onChange={(v) => v !== undefined && setLoad({ kind: 'relative', value: v })}
          />
        )}

        {canDelete && (
          <button
            type="button"
            className="btn danger block"
            onClick={() => {
              void deleteSetGroups([group.id, ...(followIds ?? [])]);
              onClose();
            }}
          >
            {follow ? 'Ta bort raden i alla veckor' : 'Ta bort raden'}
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
  followIds: readonly string[] | undefined;
  field: RangeField;
  label: string;
  example: string;
}

/** Antal set eller reps: ett värde, eller ett intervall med två fält ("8 – 10"). */
function RangeEditor({ group, followIds, field, label, example }: RangeProps) {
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
      onChange={(v) => v !== undefined && void setSetGroupRangeEnd(group.id, field, end, v, followIds)}
      onAdjust={(d) => void adjustSetGroup(group.id, { range: field, end }, d, followIds)}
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
        <input type="checkbox" checked={isRange} onChange={() => void toggleSetGroupRange(group.id, field, followIds)} />
        Intervall (t.ex. {example})
      </label>
    </div>
  );
}
