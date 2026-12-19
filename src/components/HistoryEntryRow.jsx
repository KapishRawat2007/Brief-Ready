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
  const [isSavingRename, setIsSavingRename] = useState(false);
  const [justRenamed, setJustRenamed] = useState(false);
  const [renamedAnnouncement, setRenamedAnnouncement] = useState('');
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [isLeaving, setIsLeaving] = useState(false);
  const leaveTimerRef = useRef(null);
  const renamedTimerRef = useRef(null);
  const savingRenameRef = useRef(false);
  const renameFormRef = useRef(null);
  const renameButtonRef = useRef(null);

  useEffect(() => {
    return () => {
      if (leaveTimerRef.current) clearTimeout(leaveTimerRef.current);
      if (renamedTimerRef.current) clearTimeout(renamedTimerRef.current);
    };
  }, []);

  function restoreRenameFocus() {
    const run = () => {
      renameButtonRef.current?.focus();
    };
    if (typeof queueMicrotask === 'function') {
      queueMicrotask(run);
    } else {
      setTimeout(run, 0);
    }
  }

  function cancelRename({ restoreFocus = true } = {}) {
    setIsRenaming(false);
    setRenameError('');
    setTitleDraft(entry.title);
    savingRenameRef.current = false;
    setIsSavingRename(false);
    if (restoreFocus) {
      restoreRenameFocus();
    }
  }

  useEffect(() => {
    if (!isRenaming) return undefined;
    function handlePointerDownOutside(event) {
      if (renameFormRef.current && !renameFormRef.current.contains(event.target)) {
        setIsRenaming(false);
        setRenameError('');
        setTitleDraft(entry.title);
        savingRenameRef.current = false;
        setIsSavingRename(false);
      }
    }
    document.addEventListener('pointerdown', handlePointerDownOutside);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDownOutside);
    };
  }, [isRenaming, entry.title]);

  const counts = entry.counts || { confirmed: 0, unclear: 0, missing: 0 };
  const replyCount = Array.isArray(entry.replies) ? entry.replies.length : 0;

  function startRename() {
    setTitleDraft(entry.title);
    setRenameError('');
    setRenamedAnnouncement('');
    setConfirmingDelete(false);
    savingRenameRef.current = false;
    setIsSavingRename(false);
    setIsRenaming(true);
  }

  function submitRename() {
    if (savingRenameRef.current || busy || isLeaving) return;
    const trimmed = titleDraft.trim();
    if (!trimmed) {
      setRenameError('Title cannot be empty.');
      return;
    }
    if (trimmed === entry.title) {
      cancelRename({ restoreFocus: true });
      return;
    }

    savingRenameRef.current = true;
    setIsSavingRename(true);
    let res;
    try {
      res = onRename(entry.id, trimmed);
    } finally {
      savingRenameRef.current = false;
      setIsSavingRename(false);
    }

    if (!res || !res.ok) {
      setRenameError(res?.error || 'Could not rename this request.');
      return;
    }

    setRenameError('');
    setIsRenaming(false);
    setRenamedAnnouncement('Renamed');
    setJustRenamed(true);
    if (renamedTimerRef.current) clearTimeout(renamedTimerRef.current);
    renamedTimerRef.current = setTimeout(() => {
      setJustRenamed(false);
    }, 1500);
    restoreRenameFocus();
  }

  function handleRenameKeyDown(event) {
    if (event.key === 'Enter') {
      event.preventDefault();
      submitRename();
    } else if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      cancelRename({ restoreFocus: true });
    }
  }

  return (
    <li
      className={`history-row list-row-enter ${isActive ? 'history-row-active' : ''} ${justRenamed ? 'history-row-renamed' : ''} ${isLeaving ? 'list-row-leaving' : ''}`}
    >
      <div className="history-row-main">
        {isRenaming ? (
          <div ref={renameFormRef} className="history-rename-form">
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
                disabled={busy || isLeaving || isSavingRename}
                aria-busy={isSavingRename}
                onClick={submitRename}
              >
                Save
              </button>
              <button
                type="button"
                className="btn btn-secondary btn-small"
                disabled={isLeaving || isSavingRename}
                onClick={() => cancelRename({ restoreFocus: true })}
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
              {justRenamed && (
                <span className="history-renamed-pill" aria-hidden="true">
                  Renamed
                </span>
              )}
            </div>
            <span className="visually-hidden" aria-live="polite">
              {renamedAnnouncement}
            </span>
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
                ref={renameButtonRef}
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
