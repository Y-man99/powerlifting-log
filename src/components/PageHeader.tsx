import type { ReactNode } from 'react';
import { useBack } from '../hooks/useBack';

interface Props {
  title: string;
  /** Visa en tillbaka-knapp. Värdet är sidan vi går till om det inte finns någon historik. */
  backTo?: string;
  backLabel?: string;
  right?: ReactNode;
  /** Stor rubrik till vänster (används på flikarnas startsidor). */
  large?: boolean;
}

export function PageHeader({ title, backTo, backLabel = 'Tillbaka', right, large }: Props) {
  if (large) {
    return (
      <header className="page-header large">
        <h1>{title}</h1>
        <div className="page-header-side right">{right}</div>
      </header>
    );
  }
  return (
    <header className="page-header">
      <div className="page-header-side">{backTo !== undefined && <BackButton to={backTo} label={backLabel} />}</div>
      <h1>{title}</h1>
      <div className="page-header-side right">{right}</div>
    </header>
  );
}

function BackButton({ to, label }: { to: string; label: string }) {
  const goBack = useBack(to);
  return (
    <button type="button" className="back-btn" onClick={goBack}>
      <span className="chevron" aria-hidden>
        ‹
      </span>
      {label}
    </button>
  );
}
