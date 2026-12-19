import { useEffect, useRef } from 'react';

function restoreFocus(opener, fallbackSelector) {
  queueMicrotask(() => {
    if (opener && opener.isConnected && typeof opener.focus === 'function') {
      opener.focus();
    } else if (fallbackSelector && typeof document !== 'undefined') {
      const fallback = document.querySelector(fallbackSelector);
      if (fallback && typeof fallback.focus === 'function') {
        fallback.focus();
      }
    }
  });
}

/**
 * Manages modal open/close synchronization for native <dialog> elements,
 * restoring focus cleanly to the opener (or fallback selector if unmounted) on close.
 */
export function useDialogModal(dialogRef, isOpen, fallbackSelector = '') {
  const openerRef = useRef(null);
  const wasOpenRef = useRef(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) {
      if (wasOpenRef.current) {
        wasOpenRef.current = false;
        const opener = openerRef.current;
        openerRef.current = null;
        restoreFocus(opener, fallbackSelector);
      }
      return undefined;
    }

    if (isOpen && (!wasOpenRef.current || !dialog.open)) {
      if (typeof document !== 'undefined' && document.activeElement instanceof HTMLElement && !wasOpenRef.current) {
        openerRef.current = document.activeElement;
      }
      if (!dialog.open) {
        if (typeof dialog.showModal === 'function') {
          dialog.showModal();
        } else {
          dialog.setAttribute('open', '');
        }
      }
      wasOpenRef.current = true;
    } else if (!isOpen && wasOpenRef.current) {
      if (dialog.open) {
        dialog.close();
      }
      wasOpenRef.current = false;
      const opener = openerRef.current;
      openerRef.current = null;
      restoreFocus(opener, fallbackSelector);
    }

    return undefined;
  }, [dialogRef, isOpen, fallbackSelector]);

  useEffect(() => {
    return () => {
      if (wasOpenRef.current) {
        wasOpenRef.current = false;
        const opener = openerRef.current;
        openerRef.current = null;
        restoreFocus(opener, fallbackSelector);
      }
    };
  }, [fallbackSelector]);
}
