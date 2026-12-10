import StatusBadge from './StatusBadge.jsx';

export default function ItemCard({ item, isHighlighted = false, onToggleHighlight }) {
  const hasRange = item.start !== null && item.end !== null;

  return (
    <li className={`item-card ${isHighlighted ? 'item-card-highlighted' : ''}`}>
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
      {item.question && <p className="item-question">{item.question}</p>}
    </li>
  );
}
