import { useEffect, useRef } from 'react';
import type { HistoryItem } from '../lib/storage';
import { formatDate } from '../lib/format';

interface Props {
  open: boolean;
  items: HistoryItem[];
  onClose: () => void;
  onSelect: (item: HistoryItem) => void;
  onClear: () => void;
}

export default function HistoryDrawer({ open, items, onClose, onSelect, onClear }: Props) {
  const firstRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    firstRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="drawer-overlay" onClick={onClose}>
      <aside
        className="drawer"
        role="dialog"
        aria-modal="true"
        aria-label="Recent questions"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="drawer-head">
          <h2>Recent questions</h2>
          <button type="button" className="btn btn-secondary btn-small" onClick={onClose}>Close</button>
        </div>
        {items.length === 0 ? (
          <p className="empty-note">Nothing here yet. Questions you ask are kept in this browser only (last 25).</p>
        ) : (
          <>
            <ul className="history-list">
              {items.map((item, i) => (
                <li key={`${item.ts}-${i}`}>
                  <button
                    type="button"
                    className="history-item"
                    ref={i === 0 ? firstRef : undefined}
                    onClick={() => onSelect(item)}
                  >
                    <span className="history-q">{item.question}</span>
                    <span className="history-date">{formatDate(new Date(item.ts))}</span>
                  </button>
                </li>
              ))}
            </ul>
            <button type="button" className="btn btn-secondary" onClick={onClear}>Clear all</button>
          </>
        )}
      </aside>
    </div>
  );
}
