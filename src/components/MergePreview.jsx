import { useRef, useState } from 'react';
import { triggerButtonRipple } from '../hooks/ripple.js';
import { useDialogModal } from '../hooks/useDialogModal.js';
import DateChip from './DateChip.jsx';
import EmptyState from './EmptyState.jsx';
import { CrossIcon } from './icons.jsx';

export default function MergePreview({
  isOpen,
  preview,
  openItems,
  busy = false,
  onAccept,
  onCancel,
}) {
  const dialogRef = useRef(null);
  const previewKey = preview ? `${preview.replyId}:${preview.replyText.length}` : 'none';
  const [selectionState, setSelectionState] = useState({
    key: previewKey,
    confirmedPossibleIds: [],
    conflictChoices: {},
    manualAssignments: {},
  });

  const activeSelections =
    selectionState.key === previewKey
      ? selectionState
      : {
          key: previewKey,
          confirmedPossibleIds: [],
          conflictChoices: {},
          manualAssignments: {},
        };
  const { confirmedPossibleIds, conflictChoices, manualAssignments } = activeSelections;

  useDialogModal(dialogRef, Boolean(isOpen && preview), '#preview-merge-btn');

  if (!preview) return null;

  const manualConfirmedCount = Object.values(manualAssignments).filter(
    (m) => m && m.action === 'assign' && m.itemId,
  ).length;
  const answeredCount = preview.summary.answered + confirmedPossibleIds.length + manualConfirmedCount;
  const progressPct =
    preview.summary.total > 0
      ? Math.min(100, Math.round((answeredCount / preview.summary.total) * 100))
      : 0;

  const hasAnyDelta =
    preview.changes.length > 0 ||
    preview.vagueNoChange.length > 0 ||
    preview.conflicts.length > 0 ||
    confirmedPossibleIds.length > 0 ||
    manualConfirmedCount > 0;

  function togglePossible(id) {
    setSelectionState((prev) => {
      const base =
        prev.key === previewKey
          ? prev
          : { key: previewKey, confirmedPossibleIds: [], conflictChoices: {}, manualAssignments: {} };
      const exists = base.confirmedPossibleIds.includes(id);
      return {
        ...base,
        confirmedPossibleIds: exists
          ? base.confirmedPossibleIds.filter((item) => item !== id)
          : [...base.confirmedPossibleIds, id],
      };
    });
  }

  function handleConflictChoice(itemId, choice) {
    setSelectionState((prev) => {
      const base =
        prev.key === previewKey
          ? prev
          : { key: previewKey, confirmedPossibleIds: [], conflictChoices: {}, manualAssignments: {} };
      return {
        ...base,
        conflictChoices: { ...base.conflictChoices, [itemId]: choice },
      };
    });
  }

  function handleManualAssign(segmentIndex, value) {
    setSelectionState((prev) => {
      const base =
        prev.key === previewKey
          ? prev
          : { key: previewKey, confirmedPossibleIds: [], conflictChoices: {}, manualAssignments: {} };
      return {
        ...base,
        manualAssignments: {
          ...base.manualAssignments,
          [segmentIndex]:
            !value || value === 'ignore'
              ? { action: 'ignore' }
              : { action: 'assign', itemId: value },
        },
      };
    });
  }

  return (
    <dialog
      ref={dialogRef}
      className="modal-dialog merge-preview-dialog"
      aria-labelledby="merge-preview-title"
      onCancel={(e) => {
        e.preventDefault();
        onCancel();
      }}
      onClose={onCancel}
    >
      <div className="dialog-surface">
        <div className="dialog-header">
          <div className="dialog-title-group">
            <h2 id="merge-preview-title">Merge preview</h2>
            <span className="count-chip" aria-live="polite">
              {answeredCount} of {preview.summary.total} questions answered
            </span>
          </div>
          <button
            type="button"
            className="btn btn-secondary btn-small fx-ripple"
            onClick={onCancel}
            aria-label="Close merge preview"
          >
            <CrossIcon />
            <span>Close</span>
          </button>
        </div>

        <div
          className="merge-progress-track"
          role="progressbar"
          aria-label="Questions answered by this reply"
          aria-valuenow={answeredCount}
          aria-valuemin={0}
          aria-valuemax={preview.summary.total}
        >
          <div className="merge-progress-fill" style={{ '--progress': progressPct }} />
        </div>

        <div className="dialog-body fx-scrollbars">
          {preview.alreadyMerged ? (
            <p className="storage-notice storage-notice-info" role="status">
              This reply was already merged. Nothing changes.
            </p>
          ) : (
            <>
              {!hasAnyDelta && (
                <EmptyState message="No answers could be matched" />
              )}

              {preview.changes.length > 0 && (
                <section className="merge-section">
                  <h3>Moving to Confirmed ({preview.changes.length})</h3>
                  <ul className="merge-list">
                    {preview.changes.map((c) => (
                      <li key={c.itemId} className="merge-item merge-item-confirmed">
                        <div className="merge-item-heading">
                          <strong>{c.label}</strong>
                          {c.matchedByNumber && (
                            <span className="merge-match-pill">
                              Matched by number (#{c.matchedByNumber})
                            </span>
                          )}
                        </div>
                        <blockquote className="item-quote">&ldquo;{c.quote}&rdquo;</blockquote>
                        {c.resolved && <DateChip resolved={c.resolved} />}
                      </li>
                    ))}
                  </ul>
                </section>
              )}

              {preview.vagueNoChange.length > 0 && (
                <section className="merge-section">
                  <h3>Vague answers — not confirmed ({preview.vagueNoChange.length})</h3>
                  <ul className="merge-list">
                    {preview.vagueNoChange.map((v) => (
                      <li key={v.itemId} className="merge-item merge-item-unclear">
                        <div className="merge-item-heading">
                          <span>
                            <strong>{v.label}</strong> (stays Unclear)
                          </span>
                          {v.matchedByNumber && (
                            <span className="merge-match-pill">
                              Matched by number (#{v.matchedByNumber})
                            </span>
                          )}
                        </div>
                        <blockquote className="item-quote">&ldquo;{v.quote}&rdquo;</blockquote>
                      </li>
                    ))}
                  </ul>
                </section>
              )}

              {preview.conflicts.length > 0 && (
                <section className="merge-section">
                  <h3>Contradictions to resolve ({preview.conflicts.length})</h3>
                  <ul className="merge-list">
                    {preview.conflicts.map((conf) => {
                      const chosen = conflictChoices[conf.itemId] || '';
                      return (
                        <li key={conf.itemId} className="merge-item merge-item-conflict">
                          <strong>{conf.label}</strong>
                          <p className="conflict-compare">
                            Earlier: &ldquo;{conf.earlier.quote}&rdquo; vs Client reply: &ldquo;{conf.proposed.quote}&rdquo;
                          </p>
                          <div className="button-row">
                            <button
                              type="button"
                              className={`btn btn-small ${chosen === 'keep_earlier' ? 'btn-primary' : 'btn-secondary'}`}
                              aria-pressed={chosen === 'keep_earlier'}
                              onClick={() => handleConflictChoice(conf.itemId, 'keep_earlier')}
                            >
                              Keep earlier
                            </button>
                            <button
                              type="button"
                              className={`btn btn-small ${chosen === 'use_reply' ? 'btn-primary' : 'btn-secondary'}`}
                              aria-pressed={chosen === 'use_reply'}
                              onClick={() => handleConflictChoice(conf.itemId, 'use_reply')}
                            >
                              Use client reply
                            </button>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                </section>
              )}

              {preview.possible.length > 0 && (
                <section className="merge-section">
                  <h3>Possible answers — tick to confirm ({preview.possible.length})</h3>
                  <ul className="merge-list">
                    {preview.possible.map((poss) => (
                      <li key={poss.itemId} className="merge-item">
                        <label className="checkbox-label">
                          <input
                            type="checkbox"
                            checked={confirmedPossibleIds.includes(poss.itemId)}
                            onChange={() => togglePossible(poss.itemId)}
                          />
                          <span>
                            <strong>{poss.label}:</strong> &ldquo;{poss.segmentQuote}&rdquo;
                            {poss.matchReason && (
                              <span className="merge-match-pill">{poss.matchReason}</span>
                            )}
                          </span>
                        </label>
                      </li>
                    ))}
                  </ul>
                </section>
              )}

              {preview.unmatched.length > 0 && (
                <section className="merge-section">
                  <h3>Unmatched segments ({preview.unmatched.length})</h3>
                  <ul className="merge-list">
                    {preview.unmatched.map((seg) => (
                      <li key={seg.segmentIndex} className="merge-item">
                        <blockquote className="item-quote">&ldquo;{seg.quote}&rdquo;</blockquote>
                        <div className="form-field">
                          <label htmlFor={`assign-seg-${seg.segmentIndex}`} className="input-label-sm">
                            Assign to open point or ignore
                          </label>
                          <select
                            id={`assign-seg-${seg.segmentIndex}`}
                            className="text-input-field"
                            value={
                              manualAssignments[seg.segmentIndex]?.action === 'assign'
                                ? manualAssignments[seg.segmentIndex].itemId
                                : 'ignore'
                            }
                            onChange={(e) => handleManualAssign(seg.segmentIndex, e.target.value)}
                          >
                            <option value="ignore">Ignore</option>
                            {openItems.map((open) => (
                              <option key={open.id} value={open.id}>
                                {open.label} ({open.status})
                              </option>
                            ))}
                          </select>
                        </div>
                      </li>
                    ))}
                  </ul>
                </section>
              )}
            </>
          )}

          <div className="button-row">
            <button
              type="button"
              className="btn btn-primary fx-ripple"
              disabled={busy || preview.alreadyMerged}
              aria-busy={busy}
              onClick={(e) => {
                triggerButtonRipple(e);
                onAccept({
                  confirmedPossibleIds,
                  conflictChoices,
                  manualAssignments,
                });
              }}
            >
              Accept
            </button>
            <button
              type="button"
              className="btn btn-secondary fx-ripple"
              onClick={onCancel}
            >
              Cancel
            </button>
          </div>
        </div>
      </div>
    </dialog>
  );
}
