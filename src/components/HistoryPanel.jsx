import { useEffect, useRef, useState } from 'react';
import { HISTORY_MAX_ENTRIES } from '../engine/history.js';
import ConfirmDialog from './ConfirmDialog.jsx';
import HistoryEntryRow from './HistoryEntryRow.jsx';
import { CrossIcon } from './icons.jsx';

export default function HistoryPanel({
  isOpen,
  onClose,
  entries,
  activeEntryId,
  busy = false,
  onOpenEntry,
  onRenameEntry,
  onDuplicateEntry,
  onDeleteEntry,
  onClearAll,
}) {
  const dialogRef = useRef(null);
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (isOpen && !dialog.open) {
      if (typeof dialog.showModal === 'function') {
        dialog.showModal();
      } else {
        dialog.setAttribute('open', '');
      }
    } else if (!isOpen && dialog.open) {
      dialog.close();
    }
  }, [isOpen]);

  return (
    <>
      <dialog
        ref={dialogRef}
        className="modal-dialog history-dialog"
        aria-labelledby="history-dialog-title"
        onCancel={(e) => {
          e.preventDefault();
          onClose();
        }}
        onClose={onClose}
      >
        <div className="dialog-surface">
          <div className="dialog-header">
            <div className="dialog-title-group">
              <h2 id="history-dialog-title">History</h2>
              <span className="count-chip">
                {entries.length} of {HISTORY_MAX_ENTRIES} saved
              </span>
            </div>
            <div className="button-row">
              {entries.length > 0 && (
                <button
                  type="button"
                  className="btn btn-secondary btn-small fx-ripple"
                  disabled={busy}
                  onClick={() => setConfirmClearOpen(true)}
                >
                  Clear all
                </button>
              )}
              <button
                type="button"
                className="btn btn-secondary btn-small fx-ripple"
                onClick={onClose}
                aria-label="Close history dialog"
              >
                <CrossIcon />
                <span>Close</span>
              </button>
            </div>
          </div>

          <div className="dialog-body fx-scrollbars">
            {entries.length === 0 ? (
              <p className="empty-state-message">
                No saved requests yet. Each request you analyse is saved here automatically.
              </p>
            ) : (
              <ul className="history-list">
                {entries.map((entry) => (
                  <HistoryEntryRow
                    key={entry.id}
                    entry={entry}
                    isActive={entry.id === activeEntryId}
                    busy={busy}
                    onOpen={onOpenEntry}
                    onRename={onRenameEntry}
                    onDuplicate={onDuplicateEntry}
                    onDelete={onDeleteEntry}
                  />
                ))}
              </ul>
            )}
          </div>
        </div>
      </dialog>

      <ConfirmDialog
        isOpen={confirmClearOpen}
        title="Clear all history?"
        message={`This will permanently remove all ${entries.length} saved history ${
          entries.length === 1 ? 'entry' : 'entries'
        }. Your personal dictionary will be kept.`}
        confirmLabel="Clear all"
        cancelLabel="Cancel"
        confirmDanger
        onConfirm={() => {
          setConfirmClearOpen(false);
          onClearAll();
        }}
        onCancel={() => setConfirmClearOpen(false)}
      />
    </>
  );
}
