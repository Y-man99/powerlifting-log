/**
 * Ändra ordning på övningarna: en kompakt lista med ↑/↓ per övning.
 * Används både i passet och på en programdag. Varje tryck sparas direkt.
 */
import { Sheet } from './Overlays';

export interface ReorderItem {
  id: string;
  name: string;
}

interface Props {
  open: boolean;
  items: ReorderItem[];
  onMove: (id: string, direction: -1 | 1) => void;
  onClose: () => void;
}

export function ReorderSheet({ open, items, onMove, onClose }: Props) {
  return (
    <Sheet open={open} title="Ändra ordning" onClose={onClose}>
      <div className="list">
        {items.map((item, i) => (
          <div key={item.id} className="list-item reorder-row">
            <span className="set-num">{i + 1}</span>
            <span className="list-item-title" style={{ flex: 1, minWidth: 0 }}>
              {item.name}
            </span>
            <button
              type="button"
              className="icon-btn"
              aria-label={`Flytta upp ${item.name}`}
              disabled={i === 0}
              onClick={() => onMove(item.id, -1)}
            >
              ↑
            </button>
            <button
              type="button"
              className="icon-btn"
              aria-label={`Flytta ned ${item.name}`}
              disabled={i === items.length - 1}
              onClick={() => onMove(item.id, 1)}
            >
              ↓
            </button>
          </div>
        ))}
      </div>
      <button type="button" className="btn primary big block" style={{ marginTop: 16 }} onClick={onClose}>
        Klar
      </button>
    </Sheet>
  );
}
