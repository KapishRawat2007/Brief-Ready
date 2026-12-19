import { useEffect, useRef, useState } from 'react';
import { storage as defaultStorage } from '../storage/storage.js';

export const CURSOR_PREF_KEY = 'briefready:v1:cursor';

const FINE_POINTER_QUERY = '(hover: hover) and (pointer: fine)';
const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';

const INTERACTIVE_SELECTOR =
  'a, button, [role="button"], [role="tab"], summary, label, select, input[type="checkbox"], input[type="radio"]';

const TEXT_INPUT_SELECTOR =
  'input:not([type="checkbox"]):not([type="radio"]):not([type="button"]):not([type="submit"]):not([type="reset"]), textarea, [contenteditable], [contenteditable="true"]';

/**
 * Reads the persisted custom cursor preference safely through the storage wrapper.
 * Defaults to `true` when unset, invalid, or unavailable.
 */
export function readCursorPreference(storageApi = defaultStorage) {
  try {
    if (!storageApi || typeof storageApi.read !== 'function') return true;
    const saved = storageApi.read(CURSOR_PREF_KEY);
    return typeof saved === 'boolean' ? saved : true;
  } catch {
    return true;
  }
}

/**
 * Saves the custom cursor preference safely through the storage wrapper.
 */
export function writeCursorPreference(enabled, storageApi = defaultStorage) {
  const next = Boolean(enabled);
  try {
    if (!storageApi || typeof storageApi.write !== 'function') return false;
    return Boolean(storageApi.write(CURSOR_PREF_KEY, next));
  } catch {
    return false;
  }
}

function isCursorEligibleNow() {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return (
    window.matchMedia(FINE_POINTER_QUERY).matches &&
    !window.matchMedia(REDUCED_MOTION_QUERY).matches
  );
}

function resolveElement(target) {
  if (!target) return null;
  if (target.nodeType === 1) return target;
  return target.parentElement || null;
}

function isDisabledElement(el) {
  if (!el || typeof el.closest !== 'function') return false;
  const target = el.closest('button, input, select, textarea, [aria-disabled="true"]');
  if (!target) return false;
  return Boolean(target.disabled || target.getAttribute('aria-disabled') === 'true');
}

/**
 * Drives a single-rAF 60fps custom cursor (dot + lerp ring + 3 trail dots + click ripple)
 * rendered inside a document.body portal with event delegation on pointerover/pointerout.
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
      htmlEl.classList.remove('cursor-enabled', 'custom-cursor-active');
      if (rootNode) {
        try {
          if (typeof rootNode.hidePopover === 'function' && rootNode.hasAttribute('popover')) {
            rootNode.hidePopover();
          }
        } catch {
          // Ignore cleanup errors
        }
        rootNode.removeAttribute('popover');
      }
      return undefined;
    }

    htmlEl.classList.add('cursor-enabled', 'custom-cursor-active');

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
    let inTopLayer = false;
    let lastHoverTarget = null;

    function syncAllToTarget(x, y) {
      const t = `translate3d(${x}px, ${y}px, 0)`;
      if (dotRef.current) dotRef.current.style.transform = t;
      if (ringRef.current) ringRef.current.style.transform = t;
      if (trail0Ref.current) trail0Ref.current.style.transform = t;
      if (trail1Ref.current) trail1Ref.current.style.transform = t;
      if (trail2Ref.current) trail2Ref.current.style.transform = t;
    }

    function syncDialogTopLayer() {
      const rootEl = rootRef.current;
      if (!rootEl || typeof rootEl.showPopover !== 'function') return;

      const openModal = document.querySelector('dialog[open]');
      if (openModal) {
        try {
          if (!rootEl.hasAttribute('popover')) {
            rootEl.setAttribute('popover', 'manual');
          }
          if (inTopLayer && typeof rootEl.hidePopover === 'function') {
            rootEl.hidePopover();
          }
          rootEl.showPopover();
          inTopLayer = true;
        } catch {
          inTopLayer = false;
          rootEl.removeAttribute('popover');
        }
      } else if (inTopLayer) {
        try {
          if (typeof rootEl.hidePopover === 'function') {
            rootEl.hidePopover();
          }
        } catch {
          // Ignore close errors
        }
        rootEl.removeAttribute('popover');
        inTopLayer = false;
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

    function applyInteractiveState(targetNode) {
      const rootEl = rootRef.current;
      if (!rootEl) return;

      const el = resolveElement(targetNode);
      const overIframe = Boolean(el && el.tagName === 'IFRAME');
      const onText = Boolean(el && el.closest(TEXT_INPUT_SELECTOR));
      const disabled = Boolean(el && isDisabledElement(el));
      const interactiveEl = !overIframe && !onText && !disabled && el ? el.closest(INTERACTIVE_SELECTOR) : null;

      rootEl.classList.toggle('is-over-iframe', overIframe);
      rootEl.classList.toggle('is-text-target', onText);
      rootEl.classList.toggle('is-disabled', disabled);
      rootEl.classList.toggle('is-hover', Boolean(interactiveEl));
    }

    function handlePointerOver(event) {
      applyInteractiveState(event.target);
    }

    function handlePointerOut(event) {
      const currentEl = resolveElement(event.target);
      const nextEl = resolveElement(event.relatedTarget);

      // Ignore transitions within the same interactive ancestor (button -> icon/text)
      if (currentEl && nextEl) {
        const currentInteractive = currentEl.closest(INTERACTIVE_SELECTOR);
        const nextInteractive = nextEl.closest(INTERACTIVE_SELECTOR);
        if (currentInteractive && currentInteractive === nextInteractive) {
          return;
        }
      }

      applyInteractiveState(event.relatedTarget);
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
        lastHoverTarget = event.target;
        applyInteractiveState(event.target);
        setLayerVisible(true);
      } else {
        if (dotRef.current) {
          dotRef.current.style.transform = `translate3d(${targetX}px, ${targetY}px, 0)`;
        }
        if (event.target !== lastHoverTarget) {
          lastHoverTarget = event.target;
          applyInteractiveState(event.target);
        }
      }

      ensureLoop();
    }

    function handleScroll() {
      if (!visible || scrollFrameId !== null) return;
      scrollFrameId = requestAnimationFrame(() => {
        scrollFrameId = null;
        if (!visible || typeof document.elementFromPoint !== 'function') return;
        const under = document.elementFromPoint(targetX, targetY);
        applyInteractiveState(under);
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

    syncDialogTopLayer();
    let dialogObserver = null;
    if (typeof MutationObserver === 'function') {
      dialogObserver = new MutationObserver(() => {
        syncDialogTopLayer();
      });
      dialogObserver.observe(document.body, {
        subtree: true,
        attributes: true,
        attributeFilter: ['open'],
        childList: true,
      });
    }

    document.addEventListener('pointerover', handlePointerOver, { passive: true });
    document.addEventListener('pointerout', handlePointerOut, { passive: true });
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
      if (dialogObserver) dialogObserver.disconnect();
      htmlEl.classList.remove('cursor-enabled', 'custom-cursor-active');
      if (rootNode) {
        try {
          if (typeof rootNode.hidePopover === 'function' && rootNode.hasAttribute('popover')) {
            rootNode.hidePopover();
          }
        } catch {
          // Ignore close cleanup errors
        }
        rootNode.removeAttribute('popover');
      }
      document.removeEventListener('pointerover', handlePointerOver);
      document.removeEventListener('pointerout', handlePointerOut);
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
