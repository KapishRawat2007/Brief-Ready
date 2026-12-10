import { MESSAGES } from '../engine/utils.js';
import { CalendarIcon } from './icons.jsx';

export default function DateChip({ resolved }) {
  if (!resolved) return null;

  return (
    <div className="date-chip-block">
      <div className="date-chip">
        <CalendarIcon className="date-chip-icon" />
        <span>
          <strong>Calculated:</strong> {resolved.display}
        </span>
      </div>
      <p className="date-chip-basis">
        {resolved.basis}
        {resolved.assumption ? ' — Interpretation assumed' : ''}
      </p>
      {resolved.inPast && (
        <p className="date-chip-past" role="status">
          {MESSAGES.pastDate}
        </p>
      )}
    </div>
  );
}
