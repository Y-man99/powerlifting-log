/**
 * Bottenark (Sheet) och dialogruta (Dialog).
 * Båda renderas ovanpå sidan och stängs med ✕, Escape eller tryck utanför.
 */
import { useEffect, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

function useEscape(open: boolean, onClose: () => void) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);
}

interface SheetProps {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
}

export function Sheet({ open, title, onClose, children }: SheetProps) {
  useEscape(open, onClose);
  if (!open) return null;
  return createPortal(
    <div className="overlay bottom" onClick={onClose}>
      <div className="sheet" role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <div className="sheet-header">
          <h2>{title}</h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Stäng">
            ✕
          </button>
        </div>
        {children}
      </div>
    </div>,
    document.body,
  );
}

export interface DialogAction {
  label: string;
  onClick: () => void;
  variant?: 'primary' | 'danger' | 'success';
}

interface DialogProps {
  open: boolean;
  title: string;
  message?: ReactNode;
  actions: DialogAction[];
  onClose: () => void;
  cancelLabel?: string;
}

export function Dialog({ open, title, message, actions, onClose, cancelLabel = 'Avbryt' }: DialogProps) {
  useEscape(open, onClose);
  if (!open) return null;
  return createPortal(
    <div className="overlay center" onClick={onClose}>
      <div className="dialog" role="alertdialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <h2>{title}</h2>
        {message && <p>{message}</p>}
        <div className="stack">
          {actions.map((a) => (
            <button key={a.label} type="button" className={`btn block ${a.variant ?? ''}`} onClick={a.onClick}>
              {a.label}
            </button>
          ))}
          <button type="button" className="btn block ghost" onClick={onClose}>
            {cancelLabel}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
