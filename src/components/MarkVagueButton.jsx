import { triggerButtonRipple } from '../hooks/ripple.js';

export default function MarkVagueButton({ selectedText, feedback, onMark }) {
  if (!selectedText && !feedback) {
    return null;
  }

  return (
    <div className="mark-vague-bar">
      {selectedText && (
        <button
          type="button"
          className="btn btn-secondary btn-small fx-ripple"
          onClick={(e) => {
            triggerButtonRipple(e);
            onMark(selectedText);
          }}
        >
          Mark &ldquo;{selectedText.slice(0, 30)}
          {selectedText.length > 30 ? '...' : ''}&rdquo; as vague
        </button>
      )}
      {feedback && (
        <span className="mark-vague-feedback" role="status" aria-live="polite">
          {feedback}
        </span>
      )}
    </div>
  );
}
