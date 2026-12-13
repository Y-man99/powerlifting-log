/**
 * Val av intensitet: växla mellan RPE och RIR och tryck på ett värde.
 * Tryck på det valda värdet igen för att ta bort det.
 * Byter man skala räknas ett befintligt värde om (RPE 8 → RIR 2).
 */
import { RIR_CHOICES, RIR_MAX, RPE_CHOICES, convertIntensity, formatEquivalent } from '../domain/intensity';
import { formatNumber } from '../domain/format';
import type { IntensityKind } from '../domain/types';

interface Props {
  kind: IntensityKind;
  value: number | undefined;
  onChange: (kind: IntensityKind, value: number | undefined) => void;
}

export function IntensityPicker({ kind, value, onChange }: Props) {
  const switchKind = (next: IntensityKind) => {
    if (next === kind) return;
    onChange(next, value === undefined ? undefined : convertIntensity(kind, value, next));
  };

  const choices: readonly number[] = kind === 'rpe' ? RPE_CHOICES : RIR_CHOICES;

  return (
    <div className="stack" style={{ gap: 8 }}>
      <div className="row">
        <div className="segmented" style={{ width: 160 }}>
          <button type="button" aria-pressed={kind === 'rpe'} onClick={() => switchKind('rpe')}>
            RPE
          </button>
          <button type="button" aria-pressed={kind === 'rir'} onClick={() => switchKind('rir')}>
            RIR
          </button>
        </div>
        <span className="spacer" />
        <span className="muted small">{value !== undefined ? formatEquivalent(kind, value) : 'Inget värde'}</span>
      </div>
      <div className={`chips ${kind === 'rir' ? 'six' : ''}`}>
        {choices.map((c) => (
          <button
            key={c}
            type="button"
            className="chip"
            aria-pressed={value === c}
            onClick={() => onChange(kind, value === c ? undefined : c)}
          >
            {kind === 'rir' && c === RIR_MAX ? `${c}+` : formatNumber(c)}
          </button>
        ))}
      </div>
    </div>
  );
}
