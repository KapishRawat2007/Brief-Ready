import { MESSAGES } from '../engine/utils.js';
import { useSpotlight, useTilt } from '../hooks/useSpotlight.js';
import AnimatedCounter from './AnimatedCounter.jsx';
import EmptyState from './EmptyState.jsx';
import { AlertIcon, CheckIcon, QuestionIcon, SparkleIcon } from './icons.jsx';
import ItemCard from './ItemCard.jsx';
import StatusRing from './StatusRing.jsx';

const GROUPS = [
  { key: 'confirmed', title: 'Confirmed' },
  { key: 'unclear', title: 'Unclear' },
  { key: 'missing', title: 'Missing' },
];

function SummaryStatPill({ status, label, count }) {
  const tiltRef = useTilt(4);
  const Icon =
    status === 'confirmed' ? CheckIcon : status === 'unclear' ? QuestionIcon : AlertIcon;
  return (
    <span ref={tiltRef} className={`summary-pill status-${status} fx-tilt`}>
      <Icon className="status-icon" size={13} />
      <span>
        {label}: <AnimatedCounter value={count} />
      </span>
    </span>
  );
}

export default function ReviewPane({
  items,
  meta,
  highlightedId,
  newlyConfirmedIds = [],
  onToggleHighlight,
  onMarkNotVague,
  onResolveConflict,
}) {
  const { counts, alreadyDetailed, littleDetected, nonEnglishNotice } = meta;
  const spotlightRef = useSpotlight();

  return (
    <section
      ref={spotlightRef}
      className="review-pane fx-spotlight"
      aria-labelledby="review-pane-heading"
    >
      <div className="review-header">
        <h2 id="review-pane-heading">Review</h2>
        <div className="summary-visual-row">
          <StatusRing counts={counts} />
          <div className="summary-counts" aria-label="Summary counts">
            <SummaryStatPill status="confirmed" label="Confirmed" count={counts.confirmed} />
            <SummaryStatPill status="unclear" label="Unclear" count={counts.unclear} />
            <SummaryStatPill status="missing" label="Missing" count={counts.missing} />
          </div>
        </div>
      </div>

      {alreadyDetailed && (
        <p className="status-banner status-banner-detailed" role="status">
          <SparkleIcon className="detailed-sparkle fx-sparkles" size={16} />
          <span>{MESSAGES.alreadyDetailed}</span>
        </p>
      )}

      {nonEnglishNotice && (
        <p className="status-banner status-banner-little" role="status">
          <QuestionIcon className="notice-inline-icon" size={16} />
          <span>{MESSAGES.nonEnglish}</span>
        </p>
      )}

      {littleDetected && (
        <p className="status-banner status-banner-little" role="status">
          <QuestionIcon className="notice-inline-icon" size={16} />
          <span>{MESSAGES.littleDetected}</span>
        </p>
      )}

      {items.length === 0 && (
        <EmptyState message="No review items yet. Analyse a request to inspect details." />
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
                  isNewlyConfirmed={newlyConfirmedIds.includes(item.id)}
                  onToggleHighlight={onToggleHighlight}
                  onMarkNotVague={onMarkNotVague}
                  onResolveConflict={onResolveConflict}
                />
              ))}
            </ul>
          </div>
        );
      })}
    </section>
  );
}
