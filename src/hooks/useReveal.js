import { useEffect, useRef, useState } from 'react';

function shouldSkipReveal() {
  if (typeof window === 'undefined') return true;
  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    return true;
  }
  return typeof IntersectionObserver !== 'function';
}

/**
 * Reveals an element once as it enters the viewport using IntersectionObserver.
 * Falls back to immediately visible if IntersectionObserver or motion is disabled.
 */
export function useReveal() {
  const ref = useRef(null);
  const skip = shouldSkipReveal();
  const [revealed, setRevealed] = useState(skip);

  useEffect(() => {
    if (skip) return undefined;
    const el = ref.current;
    if (!el) return undefined;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setRevealed(true);
            observer.disconnect();
            break;
          }
        }
      },
      { threshold: 0.08 },
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [skip]);

  return [ref, skip || revealed];
}
