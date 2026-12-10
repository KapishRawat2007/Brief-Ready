import { useSpotlight } from '../hooks/useSpotlight.js';
import DateChip from './DateChip.jsx';
import StatusBadge from './StatusBadge.jsx';

export default function ItemCard({
  item,
  index = 0,
  isHighlighted = false,
  onToggleHighlight,
}) {
  const hasRange = item.start !== null && item.end !== null;
  const cappedIndex = Math.min(index, 24);
  const spotlightRef = useSpotlight();

  return (
    <li
      ref={spotlightRef}
      className={`item-card fx-spotlight item-status-${item.status} ${isHighlighted ? 'item-card-highlighted' : ''}`}
      style={{ '--i': cappedIndex }}
    >
      <div className="item-card-header">
        <StatusBadge
          status={item.status}
          interactive={hasRange}
          isHighlighted={isHighlighted}
          onToggle={hasRange ? () => onToggleHighlight(item.id) : undefined}
        />
        <span className="item-label">{item.label}</span>
      </div>
      {item.quote !== null && (
        <blockquote className="item-quote">&ldquo;{item.quote}&rdquo;</blockquote>
      )}
      {item.resolved && <DateChip resolved={item.resolved} />}
      {item.question && <p className="item-question">{item.question}</p>}
    </li>
  );
}
