import { useEffect, useRef } from 'react';
import { useSpotlight } from '../hooks/useSpotlight.js';

export default function OriginalPane({ text, highlightedItem, scanKey = 0 }) {
  const markRef = useRef(null);
  const spotlightRef = useSpotlight();

  useEffect(() => {
    if (markRef.current && typeof markRef.current.scrollIntoView === 'function') {
      markRef.current.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
  }, [highlightedItem]);

  const hasValidRange =
    highlightedItem &&
    typeof highlightedItem.start === 'number' &&
    typeof highlightedItem.end === 'number' &&
    highlightedItem.start >= 0 &&
    highlightedItem.end <= text.length &&
    highlightedItem.start < highlightedItem.end;

  let content;
  if (hasValidRange) {
    const before = text.slice(0, highlightedItem.start);
    const match = text.slice(highlightedItem.start, highlightedItem.end);
    const after = text.slice(highlightedItem.end);
    content = (
      <>
        {before}
        <mark ref={markRef} className={`highlight-mark highlight-${highlightedItem.status}`}>
          {match}
        </mark>
        {after}
      </>
    );
  } else {
    content = text;
  }

  return (
    <section
      ref={spotlightRef}
      className="pane original-pane fx-spotlight fx-scrollbars"
      aria-labelledby="original-pane-heading"
    >
      {scanKey > 0 && (
        <div key={scanKey} className="scan-beam fx-scan-beam" aria-hidden="true" />
      )}
      <div className="pane-header">
        <h2 id="original-pane-heading">Original request</h2>
        <p className="pane-hint">Click any Confirmed or Unclear badge to highlight its quote.</p>
      </div>
      <div className="original-text-box" tabIndex={0} aria-label="Original client request">
        <p className="original-text">{content}</p>
      </div>
    </section>
  );
}
