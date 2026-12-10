import { CheckIcon, CrossIcon, QuestionIcon } from './icons.jsx';

function StatusIcon({ status }) {
  if (status === 'confirmed') {
    return <CheckIcon className="status-icon" />;
  }
  if (status === 'unclear') {
    return <QuestionIcon className="status-icon" />;
  }
  return <CrossIcon className="status-icon" />;
}

export default function StatusBadge({ status, isHighlighted = false, interactive = false, onToggle }) {
  const labels = {
    confirmed: 'Confirmed',
    unclear: 'Unclear',
    missing: 'Missing',
  };

  const label = labels[status] || status;

  if (interactive && onToggle) {
    return (
      <button
        type="button"
        className={`status-badge status-${status} status-interactive ${isHighlighted ? 'status-active' : ''}`}
        aria-pressed={isHighlighted}
        title={isHighlighted ? 'Remove highlight from original text' : 'Highlight quote in original text'}
        onClick={onToggle}
      >
        <StatusIcon status={status} />
        <span>{label}</span>
      </button>
    );
  }

  return (
    <span className={`status-badge status-${status}`}>
      <StatusIcon status={status} />
      <span>{label}</span>
    </span>
  );
}
