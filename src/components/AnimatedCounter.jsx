import { useEffect, useRef, useState } from 'react';

function prefersReducedMotion() {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export default function AnimatedCounter({ value, duration = 600 }) {
  const [animatedValue, setAnimatedValue] = useState(0);
  const prevValueRef = useRef(0);
  const skipAnimation =
    prefersReducedMotion() || typeof requestAnimationFrame !== 'function';

  useEffect(() => {
    const startFrom = prevValueRef.current;
    prevValueRef.current = value;
    if (skipAnimation) {
      return undefined;
    }

    let frameId = null;
    const startTime = performance.now();

    function step(now) {
      const elapsed = now - startTime;
      const progress = Math.min(elapsed / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      setAnimatedValue(Math.round(startFrom + (value - startFrom) * eased));

      if (progress < 1) {
        frameId = requestAnimationFrame(step);
      }
    }

    frameId = requestAnimationFrame(step);
    return () => {
      if (frameId !== null) {
        cancelAnimationFrame(frameId);
      }
    };
  }, [value, duration, skipAnimation]);

  return <span>{skipAnimation ? value : animatedValue}</span>;
}
