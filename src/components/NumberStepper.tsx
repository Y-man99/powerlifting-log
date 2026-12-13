/**
 * Stort sifferfält med −/+ knappar på båda sidor, gjort för att användas med
 * en hand under passet. Tryck på siffran för att skriva in ett värde direkt.
 */
import { useState } from 'react';
import { formatNumber, parseDecimal } from '../domain/format';

interface Props {
  label: string;
  value: number | undefined;
  onChange: (value: number | undefined) => void;
  /**
   * Valfritt: anropas av −/+ med förändringen i stället för onChange. Använd
   * när värdet sparas asynkront, så att snabba tryck i följd inte tappas.
   */
  onAdjust?: (delta: number) => void;
  /** Steg för knapparna närmast siffran. */
  step: number;
  /** Valfritt större steg för de yttre knapparna (t.ex. 10 kg). */
  bigStep?: number;
  min?: number;
  /** Tillåt decimaler när man skriver in värdet (vikt: ja, reps: nej). */
  decimals?: boolean;
  hint?: string;
}

/** Undviker flyttalsfel som 102.49999999 efter många steg. */
const round = (v: number) => Math.round(v * 1000) / 1000;

export function NumberStepper({ label, value, onChange, onAdjust, step, bigStep, min = 0, decimals = true, hint }: Props) {
  const [draft, setDraft] = useState<string | null>(null);

  const change = (delta: number) =>
    onAdjust ? onAdjust(delta) : onChange(Math.max(min, round((value ?? 0) + delta)));

  const commit = () => {
    if (draft === null) return;
    const parsed = parseDecimal(draft);
    if (draft.trim() === '') onChange(undefined);
    else if (parsed !== undefined) onChange(Math.max(min, decimals ? round(parsed) : Math.round(parsed)));
    setDraft(null);
  };

  const stepLabel = (n: number) => formatNumber(n);

  return (
    <div>
      <div className="stepper-label">
        <span>{label}</span>
        {hint && <span>{hint}</span>}
      </div>
      <div className="stepper">
        {bigStep !== undefined && (
          <button type="button" className="step minor" onClick={() => change(-bigStep)} aria-label={`Minska ${stepLabel(bigStep)}`}>
            −{stepLabel(bigStep)}
          </button>
        )}
        <button type="button" className="step" onClick={() => change(-step)} aria-label={`Minska ${stepLabel(step)}`}>
          −{stepLabel(step)}
        </button>
        {draft === null ? (
          <button type="button" className="value" onClick={() => setDraft(value === undefined ? '' : formatNumber(value, 3).replace(/\s/g, ''))}>
            {value === undefined ? '–' : formatNumber(value)}
          </button>
        ) : (
          <input
            autoFocus
            type="text"
            inputMode={decimals ? 'decimal' : 'numeric'}
            enterKeyHint="done"
            aria-label={label}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onBlur={commit}
            onKeyDown={(e) => {
              if (e.key === 'Enter') commit();
              if (e.key === 'Escape') setDraft(null);
            }}
          />
        )}
        <button type="button" className="step" onClick={() => change(step)} aria-label={`Öka ${stepLabel(step)}`}>
          +{stepLabel(step)}
        </button>
        {bigStep !== undefined && (
          <button type="button" className="step minor" onClick={() => change(bigStep)} aria-label={`Öka ${stepLabel(bigStep)}`}>
            +{stepLabel(bigStep)}
          </button>
        )}
      </div>
    </div>
  );
}
