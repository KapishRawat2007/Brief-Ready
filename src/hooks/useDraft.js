import { useEffect, useRef } from 'react';
import { STORAGE_KEYS, storage as defaultStorage } from '../storage/storage.js';

export function validateDraft(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  if (typeof raw.text !== 'string') return null;

  const hasContent =
    raw.text.trim().length > 0 ||
    (typeof raw.replyDraft === 'string' && raw.replyDraft.trim().length > 0);
  if (!hasContent) return null;

  return {
    text: raw.text,
    referenceDate: typeof raw.referenceDate === 'string' ? raw.referenceDate : null,
    view: raw.view === 'result' ? 'result' : 'input',
    edits:
      raw.edits && typeof raw.edits === 'object'
        ? {
            brief: typeof raw.edits.brief === 'string' ? raw.edits.brief : '',
            checklist: typeof raw.edits.checklist === 'string' ? raw.edits.checklist : '',
            questions: typeof raw.edits.questions === 'string' ? raw.edits.questions : '',
            dirty: Boolean(raw.edits.dirty),
          }
        : null,
    replyDraft: typeof raw.replyDraft === 'string' ? raw.replyDraft : '',
    replyReceivedOn: typeof raw.replyReceivedOn === 'string' ? raw.replyReceivedOn : null,
    activeEntryId: typeof raw.activeEntryId === 'string' ? raw.activeEntryId : null,
  };
}

export function loadInitialDraft(storageApi = defaultStorage) {
  const raw = storageApi.read(STORAGE_KEYS.draft);
  return validateDraft(raw);
}

/**
 * Persists working draft to storage (debounced) and flushes on visibilitychange / pagehide.
 */
export function useDraftPersistence(draftState, storageApi = defaultStorage) {
  const timerRef = useRef(null);
  const latestRef = useRef(draftState);

  useEffect(() => {
    latestRef.current = draftState;
  });

  useEffect(() => {
    const state = draftState;
    const isEmpty =
      !state.text.trim() &&
      !(state.replyDraft && state.replyDraft.trim()) &&
      state.view === 'input';

    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }

    if (isEmpty) {
      return undefined;
    }

    timerRef.current = setTimeout(() => {
      storageApi.write(STORAGE_KEYS.draft, {
        ...latestRef.current,
        savedAt: new Date().toISOString(),
      });
      timerRef.current = null;
    }, 350);

    return () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }
    };
  }, [
    draftState,
    storageApi,
  ]);

  useEffect(() => {
    function flush() {
      const state = latestRef.current;
      const isEmpty =
        !state.text.trim() &&
        !(state.replyDraft && state.replyDraft.trim()) &&
        state.view === 'input';
      if (isEmpty) return;
      if (timerRef.current) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
      storageApi.write(STORAGE_KEYS.draft, {
        ...state,
        savedAt: new Date().toISOString(),
      });
    }

    function onVisibilityChange() {
      if (document.visibilityState === 'hidden') {
        flush();
      }
    }

    window.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('pagehide', flush);
    return () => {
      window.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('pagehide', flush);
    };
  }, [storageApi]);

  function clearDraft() {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    storageApi.remove(STORAGE_KEYS.draft);
  }

  return { clearDraft };
}
