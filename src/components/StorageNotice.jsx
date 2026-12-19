import { STORAGE_MESSAGES } from '../storage/storage.js';
import { CrossIcon, QuestionIcon } from './icons.jsx';

export default function StorageNotice({ status, draftRestored, onDismissStatus, onDismissDraft }) {
  const statusMessage = STORAGE_MESSAGES[status] || '';

  if (!statusMessage && !draftRestored) {
    return null;
  }

  return (
    <div className="notices-stack">
      {statusMessage && (
        <div
          className={`storage-notice storage-notice-${status}`}
          role="status"
          aria-live="polite"
        >
          <QuestionIcon className="notice-icon" />
          <span className="storage-notice-text">{statusMessage}</span>
          <button
            type="button"
            className="btn btn-secondary btn-small"
            onClick={onDismissStatus}
            aria-label="Dismiss storage notice"
          >
            <CrossIcon />
            <span>Dismiss</span>
          </button>
        </div>
      )}

      {draftRestored && (
        <div className="storage-notice storage-notice-info" role="status" aria-live="polite">
          <QuestionIcon className="notice-icon" />
          <span className="storage-notice-text">Your draft was restored.</span>
          <button
            type="button"
            className="btn btn-secondary btn-small"
            onClick={onDismissDraft}
            aria-label="Dismiss restored draft notice"
          >
            <CrossIcon />
            <span>Dismiss</span>
          </button>
        </div>
      )}
    </div>
  );
}
