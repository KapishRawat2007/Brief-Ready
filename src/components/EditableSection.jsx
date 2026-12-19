import { useEffect, useRef } from 'react';
import { useReveal } from '../hooks/useReveal.js';
import { useSpotlight } from '../hooks/useSpotlight.js';
import CopyButton from './CopyButton.jsx';
import EmptyState from './EmptyState.jsx';

export default function EditableSection({
  id,
  title,
  value,
  onChange,
  copyLabel = 'Copy',
  emptyMessage = '',
  animateReveal = true,
  rows = 6,
}) {
  const textareaRef = useRef(null);
  const [revealRef, isRevealed] = useReveal();
  const spotlightRef = useSpotlight();

  function setSectionRefs(node) {
    revealRef.current = node;
    spotlightRef.current = node;
  }

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    const maxPx = Math.min(384, Math.round(window.innerHeight * 0.48));
    const nextHeight = Math.min(el.scrollHeight + 2, maxPx);
    if (nextHeight > 0) {
      el.style.height = `${nextHeight}px`;
    }
  }, [value]);

  const revealClasses = animateReveal
    ? `fx-reveal ${isRevealed ? 'is-revealed' : ''}`
    : '';

  return (
    <section
      ref={setSectionRefs}
      className={`editable-section fx-spotlight ${revealClasses}`}
      aria-labelledby={`${id}-heading`}
    >
      <div className="editable-header">
        <h3 id={`${id}-heading`}>{title}</h3>
        <CopyButton text={value} label={copyLabel} />
      </div>
      {(!value || !value.trim()) && emptyMessage && <EmptyState message={emptyMessage} />}
      <label htmlFor={id} className="visually-hidden">
        {title}
      </label>
      <textarea
        ref={textareaRef}
        id={id}
        className="editable-textarea fx-scrollbars"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        rows={rows}
      />
    </section>
  );
}
