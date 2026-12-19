import { createPortal } from 'react-dom';
import { useCursor } from '../hooks/useCursor.js';

export default function CustomCursor({ enabled = true }) {
  const { active, rootRef, dotRef, ringRef, rippleRef, trailRefs } = useCursor(enabled);

  if (!active || typeof document === 'undefined' || !document.body) {
    return null;
  }

  return createPortal(
    <div ref={rootRef} className="custom-cursor-layer" aria-hidden="true">
      {trailRefs.map((refObj, idx) => (
        <span
          key={idx}
          ref={refObj}
          className={`custom-cursor-trail custom-cursor-trail-${idx}`}
        />
      ))}
      <span ref={rippleRef} className="custom-cursor-ripple" />
      <span ref={ringRef} className="custom-cursor-ring" />
      <span ref={dotRef} className="custom-cursor-dot" />
    </div>,
    document.body,
  );
}
