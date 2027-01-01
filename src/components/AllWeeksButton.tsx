import { useState } from 'react';
import { useNavigate } from 'react-router';
import { Button } from './Button';

interface Props {
  programId: string;
  /** Dagens plats i veckan, 1–7. */
  slot: number;
  /** Programmet har mer än en vecka. */
  enabled: boolean;
  label: string;
}

/**
 * Öppnar vyn där en dag ändras i alla veckor. Med bara en vecka är knappen
 * grå, men den går att trycka på för att få veta vad som krävs. Därför
 * aria-disabled: en knapp med `disabled` reagerar inte alls på tryck.
 */
export function AllWeeksButton({ programId, slot, enabled, label }: Props) {
  const navigate = useNavigate();
  const [showHelp, setShowHelp] = useState(false);

  return (
    <div>
      <Button
        block
        aria-disabled={!enabled}
        onClick={() => (enabled ? void navigate(`/program/${programId}/alla-veckor/${slot}`) : setShowHelp((s) => !s))}
      >
        {label}
      </Button>
      <div role="status">
        {!enabled && showHelp && (
          <p className="muted small" style={{ margin: '6px 4px 4px' }}>
            Programmet har bara en vecka. Duplicera den under Fler val på programmets sida, så kan du ändra alla veckor samtidigt här.
          </p>
        )}
      </div>
    </div>
  );
}
