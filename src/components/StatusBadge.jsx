function StatusIcon({ status }) {
  if (status === 'confirmed') {
    return (
      <svg aria-hidden="true" className="status-icon" viewBox="0 0 16 16" fill="currentColor" width="14" height="14">
        <path d="M13.78 4.22a.75.75 0 010 1.06l-7.25 7.25a.75.75 0 01-1.06 0L2.22 9.28a.75.75 0 111.06-1.06L6 10.94l6.72-6.72a.75.75 0 011.06 0z" />
      </svg>
    );
  }
  if (status === 'unclear') {
    return (
      <svg aria-hidden="true" className="status-icon" viewBox="0 0 16 16" fill="currentColor" width="14" height="14">
        <path d="M8 1.5a6.5 6.5 0 100 13 6.5 6.5 0 000-13zM7.25 5a.75.75 0 011.5 0v3.5a.75.75 0 01-1.5 0V5zm.75 6.5a.875.875 0 110-1.75.875.875 0 010 1.75z" />
      </svg>
    );
  }
  return (
    <svg aria-hidden="true" className="status-icon" viewBox="0 0 16 16" fill="currentColor" width="14" height="14">
      <path d="M8 1.5a6.5 6.5 0 100 13 6.5 6.5 0 000-13zM5.78 5.22a.75.75 0 00-1.06 1.06L6.94 8 4.72 10.22a.75.75 0 101.06 1.06L8 9.06l2.22 2.22a.75.75 0 101.06-1.06L9.06 8l2.22-2.22a.75.75 0 00-1.06-1.06L8 6.94 5.78 4.72z" />
    </svg>
  );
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
