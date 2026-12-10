import { useEffect, useRef } from 'react';

function canUsePointerEffects() {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return false;
  if (window.matchMedia('(hover: none)').matches) return false;
  if (window.matchMedia('(max-width: 640px)').matches) return false;
  return window.matchMedia('(hover: hover) and (pointer: fine)').matches;
}

/**
 * Tracks pointer position inside an element and updates --mx / --my CSS variables
 * throttled with requestAnimationFrame. No-op on touch, narrow screens, or reduced motion.
 */
export function useSpotlight() {
  const ref = useRef(null);

  useEffect(() => {
    const el = ref.current;
    if (!el || !canUsePointerEffects()) return undefined;

    let frameId = null;
    let lastX = 0;
    let lastY = 0;

    function commit() {
      frameId = null;
      el.style.setProperty('--mx', `${lastX}px`);
      el.style.setProperty('--my', `${lastY}px`);
    }

    function handleMove(event) {
      const rect = el.getBoundingClientRect();
      lastX = Math.round(event.clientX - rect.left);
      lastY = Math.round(event.clientY - rect.top);
      if (frameId === null) {
        frameId = requestAnimationFrame(commit);
      }
    }

    el.addEventListener('pointermove', handleMove, { passive: true });
    return () => {
      el.removeEventListener('pointermove', handleMove);
      if (frameId !== null) {
        cancelAnimationFrame(frameId);
      }
    };
  }, []);

  return ref;
}

/**
 * Soft 3D tilt (up to 4 degrees) toward pointer using transform-only CSS variables.
 * Disabled on touch devices, <= 640px, and prefers-reduced-motion.
 */
export function useTilt(maxDeg = 4) {
  const ref = useRef(null);

  useEffect(() => {
    const el = ref.current;
    if (!el || !canUsePointerEffects()) return undefined;

    let frameId = null;
    let rx = 0;
    let ry = 0;

    function commit() {
      frameId = null;
      el.style.setProperty('--tilt-rx', `${rx.toFixed(2)}deg`);
      el.style.setProperty('--tilt-ry', `${ry.toFixed(2)}deg`);
    }

    function handleMove(event) {
      const rect = el.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;
      const nx = ((event.clientX - rect.left) / rect.width) * 2 - 1;
      const ny = ((event.clientY - rect.top) / rect.height) * 2 - 1;
      rx = -ny * maxDeg;
      ry = nx * maxDeg;
      if (frameId === null) {
        frameId = requestAnimationFrame(commit);
      }
    }

    function handleLeave() {
      rx = 0;
      ry = 0;
      if (frameId === null) {
        frameId = requestAnimationFrame(commit);
      }
    }

    el.addEventListener('pointermove', handleMove, { passive: true });
    el.addEventListener('pointerleave', handleLeave, { passive: true });
    return () => {
      el.removeEventListener('pointermove', handleMove);
      el.removeEventListener('pointerleave', handleLeave);
      if (frameId !== null) {
        cancelAnimationFrame(frameId);
      }
    };
  }, [maxDeg]);

  return ref;
}
