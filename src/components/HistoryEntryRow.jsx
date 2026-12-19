import { useEffect, useRef, useState } from 'react';
import { triggerButtonRipple } from '../hooks/ripple.js';
import { CrossIcon } from './icons.jsx';

function formatTimestamp(iso) {
  if (!iso) return '';
  try {
    const dt = new Date(iso);
    if (Number.isNaN(dt.getTime())) return iso;
    return dt.toLocaleString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

export default function HistoryEntryRow({
  entry,
  isActive,
  busy = false,
  onOpen,
  onRename,
  onDuplicate,
  onDelete,
}) {
  const [isRenaming, setIsRenaming] = useState(false);
  const [titleDraft, setTitleDraft] = useState(entry.title);
  const [renameError, setRenameError] = useState('');
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [isLeaving, setIsLeaving] = useState(false);
  const leaveTimerRef = useRef(null);

  useEffect(() => {
    return () => {
      if (leaveTimerRef.current) clearTimeout(leaveTimerRef.current);
    };
  }, []);

  const counts = entry.counts || { confirmed: 0, unclear: 0, missing: 0 };
  const replyCount = Array.isArray(entry.replies) ? entry.replies.length : 0;

  function startRename() {
    setTitleDraft(entry.title);
    setRenameError('');
    setConfirmingDelete(false);
    setIsRenaming(true);
  }

  function submitRename() {
    const res = onRename(entry.id, titleDraft);
    if (!res.ok) {
      setRenameError(res.error);
      return;
    }
    setRenameError('');
    setIsRenaming(false);
  }

  function handleRenameKeyDown(event) {
    if (event.key === 'Enter') {
      event.preventDefault();
      submitRename();
    } else if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      setIsRenaming(false);
      setRenameError('');
    }
  }

  return (
    <li className={`history-row list-row-enter ${isActive ? 'history-row-active' : ''} ${isLeaving ? 'list-row-leaving' : ''}`}>
      <div className="history-row-main">
        {isRenaming ? (
          <div className="history-rename-form">
            <label htmlFor={`rename-${entry.id}`} className="visually-hidden">
              Rename history entry
            </label>
            <input
              id={`rename-${entry.id}`}
              type="text"
              className="text-input-field"
              value={titleDraft}
              onChange={(e) => {
                setTitleDraft(e.target.value);
                if (renameError) setRenameError('');
              }}
              onKeyDown={handleRenameKeyDown}
              maxLength={85}
              autoFocus
            />
            <div className="button-row">
              <button
                type="button"
                className="btn btn-primary btn-small"
                disabled={busy || isLeaving}
                onClick={submitRename}
              >
                Save
              </button>
              <button
                type="button"
                className="btn btn-secondary btn-small"
                disabled={isLeaving}
                onClick={() => {
                  setIsRenaming(false);
                  setRenameError('');
                }}
              >
                Cancel
              </button>
            </div>
            {renameError && (
              <p className="error-message" role="alert">
                <CrossIcon size={15} className="notice-inline-icon" />
                <span>{renameError}</span>
              </p>
            )}
          </div>
        ) : (
          <>
            <div className="history-title-line">
              <strong className="history-title">{entry.title}</strong>
              {isActive && <span className="history-active-pill">Current</span>}
            </div>
            <p className="history-meta">
              Updated {formatTimestamp(entry.updatedAt)} · Confirmed {counts.confirmed} · Unclear{' '}
              {counts.unclear} · Missing {counts.missing} · Replies merged: {replyCount}
            </p>
          </>
        )}
      </div>

      {!isRenaming && (
        <div className="history-row-actions">
          {confirmingDelete ? (
            <div className="inline-confirm" role="group" aria-label="Confirm delete entry">
              <span className="inline-confirm-label">Delete this entry?</span>
              <button
                type="button"
                className="btn btn-danger btn-small"
                disabled={busy}
                aria-busy={busy}
                onClick={() => {
                  if (isLeaving) return;
                  const reduced =
                    typeof window !== 'undefined' &&
                    window.matchMedia &&
                    window.matchMedia('(prefers-reduced-motion: reduce)').matches;
                  if (reduced) {
                    onDelete(entry.id);
                    setConfirmingDelete(false);
                    return;
                  }
                  setIsLeaving(true);
                  leaveTimerRef.current = setTimeout(() => {
                    onDelete(entry.id);
                    setConfirmingDelete(false);
                  }, 160);
                }}
              >
                Confirm delete
              </button>
              <button
                type="button"
                className="btn btn-secondary btn-small"
                disabled={isLeaving}
                onClick={() => setConfirmingDelete(false)}
              >
                Cancel
              </button>
            </div>
          ) : (
            <>
              <button
                type="button"
                className="btn btn-primary btn-small fx-ripple"
                disabled={busy || isLeaving}
                aria-busy={busy}
                onClick={(e) => {
                  triggerButtonRipple(e);
                  onOpen(entry);
                }}
              >
                Open
              </button>
              <button
                type="button"
                className="btn btn-secondary btn-small fx-ripple"
                disabled={busy || isLeaving}
                onClick={startRename}
              >
                Rename
              </button>
              <button
                type="button"
                className="btn btn-secondary btn-small fx-ripple"
                disabled={busy || isLeaving}
                aria-busy={busy}
                onClick={(e) => {
                  triggerButtonRipple(e);
                  onDuplicate(entry.id);
                }}
              >
                Duplicate
              </button>
              <button
                type="button"
                className="btn btn-secondary btn-small fx-ripple"
                disabled={busy || isLeaving}
                onClick={() => setConfirmingDelete(true)}
              >
                Delete
              </button>
            </>
          )}
        </div>
      )}
    </li>
  );
}
