import { useEffect, useRef, useState } from 'react';

const FINE_POINTER_QUERY = '(hover: hover) and (pointer: fine)';
const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';

const INTERACTIVE_SELECTOR = [
  'a[href]',
  'button',
  'select',
  'summary',
  'label',
  '[role="button"]',
  '[role="tab"]',
  '[role="radio"]',
  '[role="checkbox"]',
].join(',');

const TEXT_INPUT_SELECTOR =
  'input:not([type="checkbox"]):not([type="radio"]):not([type="button"]):not([type="submit"]):not([type="reset"]), textarea, [contenteditable="true"]';

function isCursorEligibleNow() {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return (
    window.matchMedia(FINE_POINTER_QUERY).matches &&
    !window.matchMedia(REDUCED_MOTION_QUERY).matches
  );
}

function isDisabledElement(el) {
  if (!el || typeof el.closest !== 'function') return false;
  const target = el.closest('button, input, select, textarea, [aria-disabled="true"]');
  if (!target) return false;
  return Boolean(target.disabled || target.getAttribute('aria-disabled') === 'true');
}

/**
 * Drives a single-rAF 60fps custom cursor (dot + lerp ring + 3 trail dots + click ripple)
 * via ref transforms with zero React re-renders during pointer motion or scroll.
 */
export function useCursor(enabled = true) {
  const [eligible, setEligible] = useState(isCursorEligibleNow);

  const rootRef = useRef(null);
  const dotRef = useRef(null);
  const ringRef = useRef(null);
  const rippleRef = useRef(null);
  const trail0Ref = useRef(null);
  const trail1Ref = useRef(null);
  const trail2Ref = useRef(null);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return undefined;
    const fineMedia = window.matchMedia(FINE_POINTER_QUERY);
    const motionMedia = window.matchMedia(REDUCED_MOTION_QUERY);

    function handleEnvChange() {
      setEligible(fineMedia.matches && !motionMedia.matches);
    }

    fineMedia.addEventListener('change', handleEnvChange);
    motionMedia.addEventListener('change', handleEnvChange);
    return () => {
      fineMedia.removeEventListener('change', handleEnvChange);
      motionMedia.removeEventListener('change', handleEnvChange);
    };
  }, []);

  const active = Boolean(enabled && eligible);

  useEffect(() => {
    if (typeof document === 'undefined') return undefined;
    const htmlEl = document.documentElement;
    const rootNode = rootRef.current;

    if (!active) {
      htmlEl.classList.remove('custom-cursor-active');
      if (rootNode && typeof rootNode.hidePopover === 'function') {
        try {
          rootNode.hidePopover();
        } catch {
          // Ignore if already closed
        }
      }
      return undefined;
    }

    htmlEl.classList.add('custom-cursor-active');
    const supportsPopover = Boolean(rootNode && typeof rootNode.showPopover === 'function');
    if (supportsPopover) {
      try {
        rootNode.showPopover();
      } catch {
        // Ignore if not supported in environment
      }
    }

    let frameId = null;
    let scrollFrameId = null;
    let visible = false;
    let targetX = -100;
    let targetY = -100;
    let ringX = -100;
    let ringY = -100;
    const trailX = [-100, -100, -100];
    const trailY = [-100, -100, -100];
    let rippleAnim = null;
    let lastDialogEl = null;

    function syncAllToTarget(x, y) {
      const t = `translate3d(${x}px, ${y}px, 0)`;
      if (dotRef.current) dotRef.current.style.transform = t;
      if (ringRef.current) ringRef.current.style.transform = t;
      if (trail0Ref.current) trail0Ref.current.style.transform = t;
      if (trail1Ref.current) trail1Ref.current.style.transform = t;
      if (trail2Ref.current) trail2Ref.current.style.transform = t;
    }

    function promoteOverDialog(el) {
      const dialogEl = el && typeof el.closest === 'function' ? el.closest('dialog[open]') : null;
      if (dialogEl !== lastDialogEl) {
        lastDialogEl = dialogEl;
        if (supportsPopover && dialogEl && rootRef.current) {
          try {
            rootRef.current.hidePopover();
            rootRef.current.showPopover();
          } catch {
            // Ignore popover promote errors
          }
        }
      }
      if (!supportsPopover && rootRef.current) {
        rootRef.current.classList.toggle('is-native-dialog-fallback', Boolean(dialogEl));
      }
    }

    function setLayerVisible(nextVisible) {
      visible = nextVisible;
      const rootEl = rootRef.current;
      if (rootEl) {
        rootEl.classList.toggle('is-visible', nextVisible);
      }
    }

    function stopLoop() {
      if (frameId !== null) {
        cancelAnimationFrame(frameId);
        frameId = null;
      }
    }

    function renderFrame() {
      frameId = null;
      if (!visible || document.visibilityState === 'hidden') {
        return;
      }

      const ringLerp = 0.17;
      ringX += (targetX - ringX) * ringLerp;
      ringY += (targetY - ringY) * ringLerp;

      if (dotRef.current) {
        dotRef.current.style.transform = `translate3d(${targetX}px, ${targetY}px, 0)`;
      }
      if (ringRef.current) {
        ringRef.current.style.transform = `translate3d(${ringX.toFixed(2)}px, ${ringY.toFixed(2)}px, 0)`;
      }

      const trailRefs = [trail0Ref.current, trail1Ref.current, trail2Ref.current];
      const leadX = [ringX, trailX[0], trailX[1]];
      const leadY = [ringY, trailY[0], trailY[1]];
      for (let i = 0; i < trailRefs.length; i += 1) {
        trailX[i] += (leadX[i] - trailX[i]) * 0.24;
        trailY[i] += (leadY[i] - trailY[i]) * 0.24;
        if (trailRefs[i]) {
          trailRefs[i].style.transform = `translate3d(${trailX[i].toFixed(2)}px, ${trailY[i].toFixed(2)}px, 0)`;
        }
      }

      const dist = Math.hypot(targetX - ringX, targetY - ringY);
      if (dist > 0.25) {
        frameId = requestAnimationFrame(renderFrame);
      }
    }

    function ensureLoop() {
      if (frameId === null && visible && document.visibilityState !== 'hidden') {
        frameId = requestAnimationFrame(renderFrame);
      }
    }

    function updateHoverState(target) {
      const rootEl = rootRef.current;
      if (!rootEl) return;
      const el = target && target.nodeType === 1 ? target : null;
      promoteOverDialog(el);

      const overIframe = Boolean(el && el.tagName === 'IFRAME');
      const onText = Boolean(el && el.closest(TEXT_INPUT_SELECTOR));
      const disabled = Boolean(el && isDisabledElement(el));
      const interactive = Boolean(
        !overIframe && !onText && !disabled && el && el.closest(INTERACTIVE_SELECTOR),
      );

      rootEl.classList.toggle('is-over-iframe', overIframe);
      rootEl.classList.toggle('is-text-target', onText);
      rootEl.classList.toggle('is-disabled', disabled);
      rootEl.classList.toggle('is-hover', interactive);
    }

    function handlePointerMove(event) {
      if (event.pointerType && event.pointerType !== 'mouse' && event.pointerType !== 'pen') {
        return;
      }

      targetX = event.clientX;
      targetY = event.clientY;

      if (!visible) {
        ringX = targetX;
        ringY = targetY;
        trailX[0] = targetX;
        trailY[0] = targetY;
        trailX[1] = targetX;
        trailY[1] = targetY;
        trailX[2] = targetX;
        trailY[2] = targetY;
        syncAllToTarget(targetX, targetY);
        setLayerVisible(true);
      } else if (dotRef.current) {
        dotRef.current.style.transform = `translate3d(${targetX}px, ${targetY}px, 0)`;
      }

      updateHoverState(event.target);
      ensureLoop();
    }

    function handleScroll() {
      if (!visible || scrollFrameId !== null) return;
      scrollFrameId = requestAnimationFrame(() => {
        scrollFrameId = null;
        if (!visible || typeof document.elementFromPoint !== 'function') return;
        const under = document.elementFromPoint(targetX, targetY);
        updateHoverState(under);
      });
    }

    function handlePointerDown(event) {
      if (event.pointerType && event.pointerType !== 'mouse' && event.pointerType !== 'pen') {
        return;
      }
      const rootEl = rootRef.current;
      if (rootEl) {
        rootEl.classList.add('is-pressed');
      }

      const rippleEl = rippleRef.current;
      if (rippleEl) {
        rippleEl.style.transform = `translate3d(${event.clientX}px, ${event.clientY}px, 0)`;
        if (typeof rippleEl.animate === 'function') {
          if (rippleAnim) rippleAnim.cancel();
          rippleAnim = rippleEl.animate(
            [
              { opacity: 0.65, scale: 0.35 },
              { opacity: 0, scale: 1.85 },
            ],
            { duration: 360, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' },
          );
        }
      }
    }

    function handlePointerUp() {
      const rootEl = rootRef.current;
      if (rootEl) {
        rootEl.classList.remove('is-pressed');
      }
    }

    function handlePointerLeave() {
      setLayerVisible(false);
      handlePointerUp();
      stopLoop();
    }

    function handleVisibilityChange() {
      if (document.visibilityState === 'hidden') {
        setLayerVisible(false);
        stopLoop();
      }
    }

    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    window.addEventListener('pointerdown', handlePointerDown, { passive: true });
    window.addEventListener('pointerup', handlePointerUp, { passive: true });
    window.addEventListener('pointercancel', handlePointerUp, { passive: true });
    window.addEventListener('scroll', handleScroll, { passive: true, capture: true });
    window.addEventListener('blur', handlePointerLeave);
    document.documentElement.addEventListener('mouseleave', handlePointerLeave);
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      stopLoop();
      if (scrollFrameId !== null) cancelAnimationFrame(scrollFrameId);
      if (rippleAnim) rippleAnim.cancel();
      htmlEl.classList.remove('custom-cursor-active');
      if (supportsPopover && rootNode) {
        try {
          rootNode.hidePopover();
        } catch {
          // Ignore close cleanup errors
        }
      }
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerUp);
      window.removeEventListener('scroll', handleScroll, { capture: true });
      window.removeEventListener('blur', handlePointerLeave);
      document.documentElement.removeEventListener('mouseleave', handlePointerLeave);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [active]);

  return {
    active,
    rootRef,
    dotRef,
    ringRef,
    rippleRef,
    trailRefs: [trail0Ref, trail1Ref, trail2Ref],
  };
}
