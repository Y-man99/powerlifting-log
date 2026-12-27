import { useEffect, useState } from 'react';
import { PageHeader } from '../components/PageHeader';
import { requestPersistentStorage } from '../db/db';
import { updateSettings } from '../db/repositories/settings';
import { formatNumber } from '../domain/format';
import { useSettings } from '../hooks/useSettings';

const WEIGHT_STEPS = [1.25, 2.5, 5];

export function SettingsPage() {
  const settings = useSettings();
  const [persisted, setPersisted] = useState<boolean | null>(null);

  useEffect(() => {
    let cancelled = false;
    void (navigator.storage?.persisted?.() ?? Promise.resolve(false)).then((p) => {
      if (!cancelled) setPersisted(p);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <>
      <PageHeader title="Inställningar" backTo="/mer" backLabel="Mer" />
      <div className="stack">
        <div className="card stack">
          <div className="field">
            <span>Standard för nya set</span>
            <div className="segmented">
              <button
                type="button"
                aria-pressed={settings.defaultIntensityKind === 'rpe'}
                onClick={() => void updateSettings({ defaultIntensityKind: 'rpe' })}
              >
                RPE
              </button>
              <button
                type="button"
                aria-pressed={settings.defaultIntensityKind === 'rir'}
                onClick={() => void updateSettings({ defaultIntensityKind: 'rir' })}
              >
                RIR
              </button>
            </div>
            <p className="muted small" style={{ margin: 0 }}>
              Du kan alltid byta för ett enskilt set. Motsvarigheten (RIR ≈ 10 − RPE) visas och sparas så att
              historiken går att jämföra.
            </p>
          </div>

          <div className="field">
            <span>Viktsteg för −/+</span>
            <div className="segmented">
              {WEIGHT_STEPS.map((s) => (
                <button
                  key={s}
                  type="button"
                  aria-pressed={settings.weightStepKg === s}
                  onClick={() => void updateSettings({ weightStepKg: s })}
                >
                  {formatNumber(s)} kg
                </button>
              ))}
            </div>
          </div>

          <label className="checkbox-row">
            <input
              type="checkbox"
              checked={settings.lastFromSameWeekday}
              onChange={(e) => void updateSettings({ lastFromSameWeekday: e.target.checked })}
            />
            <span>Jämför med samma veckodag</span>
          </label>
          <p className="muted small" style={{ margin: 0 }}>
            På en onsdag visas och föreslås det du gjorde förra onsdagen. Finns ingen sådan dag de senaste fyra
            veckorna används det senaste passet.
          </p>

          <label className="checkbox-row">
            <input
              type="checkbox"
              checked={settings.suggestWeightFromRpe}
              onChange={(e) => void updateSettings({ suggestWeightFromRpe: e.target.checked })}
            />
            <span>Föreslå vikt från RPE</span>
          </label>
          <p className="muted small" style={{ margin: 0 }}>
            När planen anger reps och RPE men ingen vikt räknas vikten ut från ditt bästa e1RM de senaste fyra veckorna.
            Annars föreslås vikten från förra gången.
          </p>
        </div>

        <div className="section-title">Lagring</div>
        <div className="card stack">
          <div>
            {persisted === null
              ? 'Kontrollerar…'
              : persisted
                ? 'Beständig lagring är aktiverad. Webbläsaren rensar inte din data automatiskt.'
                : 'Beständig lagring är inte bekräftad. Lägg till appen på hemskärmen och exportera regelbundet.'}
          </div>
          {persisted === false && (
            <button
              type="button"
              className="btn"
              onClick={() => void requestPersistentStorage().then((p) => setPersisted(p))}
            >
              Be om beständig lagring
            </button>
          )}
        </div>
      </div>
    </>
  );
}
