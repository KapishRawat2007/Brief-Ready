import { computeStatusRingSegments } from '../engine/utils.js';
import AnimatedCounter from './AnimatedCounter.jsx';

const SIZE = 56;
const STROKE = 6;
const RADIUS = (SIZE - STROKE) / 2;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

export default function StatusRing({ counts }) {
  const { total, segments } = computeStatusRingSegments(counts, CIRCUMFERENCE);

  return (
    <div className="status-ring-wrap fx-status-ring" aria-hidden="true">
      <svg
        className="status-ring-svg"
        width={SIZE}
        height={SIZE}
        viewBox={`0 0 ${SIZE} ${SIZE}`}
      >
        <circle
          className="status-ring-track"
          cx={SIZE / 2}
          cy={SIZE / 2}
          r={RADIUS}
          strokeWidth={STROKE}
          fill="none"
        />
        {segments.map(
          (seg) =>
            seg.count > 0 && (
              <circle
                key={seg.status}
                className={`status-ring-seg status-ring-${seg.status}`}
                cx={SIZE / 2}
                cy={SIZE / 2}
                r={RADIUS}
                strokeWidth={STROKE}
                fill="none"
                strokeDasharray={`${seg.length} ${CIRCUMFERENCE}`}
                strokeDashoffset={-seg.offset}
              />
            ),
        )}
      </svg>
      <span className="status-ring-total">
        <AnimatedCounter value={total} />
      </span>
    </div>
  );
}
