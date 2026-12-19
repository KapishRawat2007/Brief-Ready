import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Synchronous ref-based lock paired with React `busy` state so rapid
 * double-clicks on critical actions cannot run the handler twice.
 */
export function useBusy() {
  const lockRef = useRef(false);
  const timerRef = useRef(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  const release = useCallback(() => {
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      lockRef.current = false;
      setBusy(false);
      timerRef.current = null;
    }, 0);
  }, []);

  const runBusy = useCallback(
    (fn) => {
      if (lockRef.current) return false;
      lockRef.current = true;
      setBusy(true);
      let isAsync = false;
      try {
        const result = fn();
        if (result && typeof result.then === 'function') {
          isAsync = true;
          Promise.resolve(result).finally(release);
          return true;
        }
        return true;
      } finally {
        if (!isAsync) {
          release();
        }
      }
    },
    [release],
  );

  return { busy, runBusy };
}
