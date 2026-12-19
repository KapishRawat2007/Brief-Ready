import { triggerButtonRipple } from '../hooks/ripple.js';
import { useSpotlight } from '../hooks/useSpotlight.js';
import DateChip from './DateChip.jsx';
import StatusBadge from './StatusBadge.jsx';

export default function ItemCard({
  item,
  index = 0,
  isHighlighted = false,
  isNewlyConfirmed = false,
  onToggleHighlight,
  onMarkNotVague,
  onResolveConflict,
}) {
  const hasRequestRange = item.start !== null && item.end !== null;
  const hasEvidence = Array.isArray(item.evidence) && item.evidence.length > 0;
  const canHighlight = hasRequestRange || hasEvidence;
  const cappedIndex = Math.min(index, 24);
  const spotlightRef = useSpotlight();

  const sourceLabel = hasEvidence
    ? 'Client reply'
    : item.source === 'dictionary'
      ? 'From your dictionary'
      : 'Request';

  const canMarkNotVague =
    Boolean(onMarkNotVague) &&
    item.status === 'unclear' &&
    item.quote &&
    item.label !== 'Invalid date';

  return (
    <li
      ref={spotlightRef}
      className={`item-card fx-spotlight item-status-${item.status} ${
        isHighlighted ? 'item-card-highlighted' : ''
      } ${isNewlyConfirmed ? 'item-card-just-confirmed' : ''}`}
      style={{ '--i': cappedIndex }}
    >
      <div className="item-card-header">
        <StatusBadge
          status={item.status}
          interactive={canHighlight}
          isHighlighted={isHighlighted}
          onToggle={canHighlight ? () => onToggleHighlight(item.id) : undefined}
        />
        <span className="item-label">{item.label}</span>
        <span className={`source-tag source-${hasEvidence ? 'reply' : item.source || 'request'}`}>
          {sourceLabel}
        </span>
        {item.previousStatus && (
          <span className="previous-status-tag">
            Previously {item.previousStatus}
          </span>
        )}
      </div>

      {item.triggerKeyword && (
        <p className="trigger-keyword-note">
          Trigger keyword: &ldquo;{item.triggerKeyword}&rdquo;
        </p>
      )}

      {item.quote !== null && (
        <blockquote className="item-quote">&ldquo;{item.quote}&rdquo;</blockquote>
      )}

      {hasEvidence && (
        <div className="evidence-list">
          {item.evidence.map((ev, evIdx) => (
            <blockquote key={`${ev.replyId}-${ev.start}-${evIdx}`} className="item-quote item-quote-reply">
              &ldquo;{ev.quote}&rdquo; <span className="evidence-source">(Client reply)</span>
            </blockquote>
          ))}
        </div>
      )}

      {item.resolved && <DateChip resolved={item.resolved} />}

      {item.conflict && (
        <div className="item-conflict-box" role="group" aria-label="Unresolved contradiction">
          <p className="conflict-compare">
            Contradiction: earlier &ldquo;{item.conflict.earlier.quote}&rdquo; vs reply &ldquo;
            {item.conflict.proposed.quote}&rdquo;
          </p>
          {onResolveConflict && (
            <div className="button-row">
              <button
                type="button"
                className="btn btn-secondary btn-small"
                onClick={() => onResolveConflict(item.id, 'keep_earlier')}
              >
                Keep earlier
              </button>
              <button
                type="button"
                className="btn btn-primary btn-small"
                onClick={() => onResolveConflict(item.id, 'use_reply')}
              >
                Use client reply
              </button>
            </div>
          )}
        </div>
      )}

      {item.question && <p className="item-question">{item.question}</p>}

      {canMarkNotVague && (
        <div className="item-card-actions">
          <button
            type="button"
            className="btn btn-secondary btn-small fx-ripple"
            onClick={(e) => {
              triggerButtonRipple(e);
              onMarkNotVague(item.quote);
            }}
          >
            Mark as not vague
          </button>
        </div>
      )}
    </li>
  );
}
