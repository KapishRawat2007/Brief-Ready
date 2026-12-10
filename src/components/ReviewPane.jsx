import { MESSAGES } from '../engine/utils.js';
import AnimatedCounter from './AnimatedCounter.jsx';
import ItemCard from './ItemCard.jsx';

const GROUPS = [
  { key: 'confirmed', title: 'Confirmed' },
  { key: 'unclear', title: 'Unclear' },
  { key: 'missing', title: 'Missing' },
];

export default function ReviewPane({
  items,
  meta,
  highlightedId,
  onToggleHighlight,
}) {
  const { counts, alreadyDetailed, littleDetected } = meta;

  return (
    <section className="review-pane" aria-labelledby="review-pane-heading">
      <div className="review-header">
        <h2 id="review-pane-heading">Review</h2>
        <div className="summary-counts" aria-label="Summary counts">
          <span className="summary-pill status-confirmed">
            Confirmed: <AnimatedCounter value={counts.confirmed} />
          </span>
          <span className="summary-pill status-unclear">
            Unclear: <AnimatedCounter value={counts.unclear} />
          </span>
          <span className="summary-pill status-missing">
            Missing: <AnimatedCounter value={counts.missing} />
          </span>
        </div>
      </div>

      {alreadyDetailed && (
        <p className="status-banner status-banner-detailed" role="status">
          {MESSAGES.alreadyDetailed}
        </p>
      )}

      {littleDetected && (
        <p className="status-banner status-banner-little" role="status">
          {MESSAGES.littleDetected}
        </p>
      )}

      {GROUPS.map((group) => {
        const groupItems = items.filter((item) => item.status === group.key);
        if (groupItems.length === 0) return null;

        return (
          <div key={group.key} className="review-group">
            <h3 className="review-group-title">
              {group.title} ({groupItems.length})
            </h3>
            <ul className="item-list">
              {groupItems.map((item, index) => (
                <ItemCard
                  key={item.id}
                  item={item}
                  index={index}
                  isHighlighted={highlightedId === item.id}
                  onToggleHighlight={onToggleHighlight}
                />
              ))}
            </ul>
          </div>
        );
      })}
    </section>
  );
}
