import { MAX_REQUEST_LENGTH, WARNING_REQUEST_LENGTH } from '../engine/utils.js';
import { triggerButtonRipple } from '../hooks/ripple.js';
import EmptyState from './EmptyState.jsx';
import { CrossIcon } from './icons.jsx';

function renderHighlightedReply(replyText, evidence) {
  if (!evidence || typeof evidence.start !== 'number' || typeof evidence.end !== 'number') {
    return replyText;
  }
  const before = replyText.slice(0, evidence.start);
  const match = replyText.slice(evidence.start, evidence.end);
  const after = replyText.slice(evidence.end);
  return (
    <>
      {before}
      <mark className="highlight-mark highlight-confirmed">{match}</mark>
      {after}
    </>
  );
}

export default function ReplyPanel({
  hasAnalysis,
  replyText,
  replyReceivedOn,
  replyError,
  replyException = false,
  mergedReplies = [],
  highlightedItem,
  busy = false,
  onReplyTextChange,
  onReplyDateChange,
  onPreviewMerge,
  onClearReply,
  onReset,
}) {
  const length = replyText.length;
  const isWarning = length >= WARNING_REQUEST_LENGTH && length < MAX_REQUEST_LENGTH;
  const isAtOrOverLimit = length >= MAX_REQUEST_LENGTH;
  const isOverLimit = length > MAX_REQUEST_LENGTH;

  let counterClass = 'char-counter';
  if (isAtOrOverLimit) counterClass += ' char-counter-over';
  else if (isWarning) counterClass += ' char-counter-warn';

  return (
    <section className="editable-section reply-panel" aria-labelledby="reply-panel-heading">
      <div className="editable-header">
        <h3 id="reply-panel-heading">Client reply</h3>
        {hasAnalysis && (
          <span className={counterClass} aria-live="polite">
            {length.toLocaleString()} / {MAX_REQUEST_LENGTH.toLocaleString()} characters
          </span>
        )}
      </div>

      {!hasAnalysis ? (
        <EmptyState message="Analyse a request first, then paste the client's reply here." />
      ) : (
        <>
          <label htmlFor="reply-textarea" className="visually-hidden">
            Client reply
          </label>
          <textarea
            id="reply-textarea"
            className={`editable-textarea fx-scrollbars ${isOverLimit ? 'input-error-border' : ''}`}
            rows={5}
            value={replyText}
            onChange={(e) => onReplyTextChange(e.target.value)}
            placeholder="Paste the client's reply here to merge answers into the brief..."
            aria-describedby={replyError ? 'reply-error-message' : undefined}
            aria-invalid={Boolean(replyError)}
          />

          {replyError && (
            <div id="reply-error-message" className="error-message" role="alert">
              <CrossIcon size={15} className="notice-inline-icon" />
              <span>{replyError}</span>
              {replyException && onReset && (
                <button
                  type="button"
                  className="btn btn-secondary btn-small"
                  onClick={onReset}
                >
                  Reset
                </button>
              )}
            </div>
          )}

          <div className="form-footer-row">
            <div className="button-row">
              <button
                id="preview-merge-btn"
                type="button"
                className="btn btn-primary btn-small fx-ripple"
                disabled={busy}
                aria-busy={busy}
                onClick={(e) => {
                  triggerButtonRipple(e);
                  onPreviewMerge();
                }}
              >
                Preview merge
              </button>
              <button
                type="button"
                className="btn btn-secondary btn-small fx-ripple"
                disabled={busy || (length === 0 && !replyError)}
                onClick={(e) => {
                  triggerButtonRipple(e);
                  onClearReply();
                }}
              >
                Clear
              </button>
            </div>

            <div className="reference-date-field">
              <label htmlFor="reply-date-input" className="reference-date-label">
                Reply received on
              </label>
              <input
                id="reply-date-input"
                type="date"
                className="reference-date-input"
                value={replyReceivedOn}
                onChange={(e) => onReplyDateChange(e.target.value)}
              />
            </div>
          </div>

          <div className="merged-replies-section">
            <h4 className="merged-replies-heading">Replies merged ({mergedReplies.length})</h4>
            {mergedReplies.length === 0 ? (
              <EmptyState message="No client replies merged yet." />
            ) : (
              <ul className="merged-replies-list">
                {mergedReplies.map((reply, idx) => {
                  const activeEvidence =
                    highlightedItem && Array.isArray(highlightedItem.evidence)
                      ? highlightedItem.evidence.find((ev) => ev.replyId === reply.id) || null
                      : null;
                  return (
                    <li key={`${reply.id}-${idx}`} className="merged-reply-card">
                      <p className="merged-reply-meta">
                        Reply #{idx + 1} · Received {reply.receivedOn || 'unknown date'}
                      </p>
                      <p className="merged-reply-text">
                        {renderHighlightedReply(reply.text, activeEvidence)}
                      </p>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </>
      )}
    </section>
  );
}
