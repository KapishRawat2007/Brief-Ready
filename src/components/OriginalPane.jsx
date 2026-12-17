import { useEffect, useRef, useState } from 'react';
import { clampCodePointRange } from '../engine/utils.js';
import { useSpotlight } from '../hooks/useSpotlight.js';
import EmptyState from './EmptyState.jsx';
import MarkVagueButton from './MarkVagueButton.jsx';

export default function OriginalPane({
  text,
  highlightedItem,
  scanKey = 0,
  onMarkVague,
}) {
  const markRef = useRef(null);
  const textBoxRef = useRef(null);
  const spotlightRef = useSpotlight();
  const [selState, setSelState] = useState({ sourceText: '', selected: '', feedback: '' });
  const selectedText = selState.sourceText === text ? selState.selected : '';
  const markFeedback = selState.sourceText === text ? selState.feedback : '';

  useEffect(() => {
    if (markRef.current && typeof markRef.current.scrollIntoView === 'function') {
      const reduced =
        typeof window !== 'undefined' &&
        window.matchMedia &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      markRef.current.scrollIntoView({
        block: 'nearest',
        behavior: reduced ? 'auto' : 'smooth',
      });
    }
  }, [highlightedItem]);

  function handleSelectionCheck() {
    if (typeof window === 'undefined' || !window.getSelection || !textBoxRef.current) return;
    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0 || sel.isCollapsed) {
      setSelState((prev) => ({
        sourceText: text,
        selected: '',
        feedback: prev.sourceText === text ? prev.feedback : '',
      }));
      return;
    }
    const anchor = sel.anchorNode;
    const focus = sel.focusNode;
    if (!textBoxRef.current.contains(anchor) || !textBoxRef.current.contains(focus)) {
      setSelState((prev) => ({
        sourceText: text,
        selected: '',
        feedback: prev.sourceText === text ? prev.feedback : '',
      }));
      return;
    }
    const raw = sel.toString().trim();
    if (raw) {
      setSelState({ sourceText: text, selected: raw, feedback: '' });
    } else {
      setSelState((prev) => ({
        sourceText: text,
        selected: '',
        feedback: prev.sourceText === text ? prev.feedback : '',
      }));
    }
  }

  function handleMarkSelected(term) {
    if (!onMarkVague) return;
    const res = onMarkVague(term);
    if (!res.ok) {
      setSelState({ sourceText: text, selected: term, feedback: res.error });
    } else {
      setSelState({
        sourceText: text,
        selected: '',
        feedback: `Added "${term}" to dictionary.`,
      });
      if (window.getSelection) {
        window.getSelection()?.removeAllRanges();
      }
    }
  }

  const hasValidRange =
    highlightedItem &&
    typeof highlightedItem.start === 'number' &&
    typeof highlightedItem.end === 'number' &&
    highlightedItem.start >= 0 &&
    highlightedItem.end <= text.length &&
    highlightedItem.start < highlightedItem.end;

  let content;
  if (!text || !text.trim()) {
    content = null;
  } else if (hasValidRange) {
    const safeRange = clampCodePointRange(text, highlightedItem.start, highlightedItem.end);
    const before = text.slice(0, safeRange.start);
    const match = text.slice(safeRange.start, safeRange.end);
    const after = text.slice(safeRange.end);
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
        <p className="pane-hint">
          Click any Confirmed or Unclear badge to highlight its quote. Select text to mark it as vague.
        </p>
      </div>
      {content === null ? (
        <EmptyState message="No original request text to show yet." />
      ) : (
        <div
          ref={textBoxRef}
          className="original-text-box"
          tabIndex={0}
          aria-label="Original client request"
          onMouseUp={handleSelectionCheck}
          onKeyUp={handleSelectionCheck}
        >
          <p className="original-text">{content}</p>
        </div>
      )}
      {onMarkVague && (
        <MarkVagueButton
          selectedText={selectedText}
          feedback={markFeedback}
          onMark={handleMarkSelected}
        />
      )}
    </section>
  );
}
