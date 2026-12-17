import { useEffect, useRef, useState } from 'react';
import {
  clearAll,
  deleteEntry,
  duplicateEntry,
  renameEntry,
  updateEntryById,
  upsertEntry,
  validateHistoryList,
} from '../engine/history.js';
import { STORAGE_KEYS, storage as defaultStorage } from '../storage/storage.js';

function createEntryId() {
  return `hist-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

export function useHistory(storageApi = defaultStorage) {
  const [entries, setEntries] = useState(() => {
    const raw = storageApi.read(STORAGE_KEYS.history);
    return validateHistoryList(raw) || [];
  });
  const [activeEntryId, setActiveEntryId] = useState(null);
  const debounceRef = useRef(null);

  useEffect(() => {
    return () => {
      if (debounceRef.current) {
        clearTimeout(debounceRef.current);
      }
    };
  }, []);

  function persistImmediate(nextEntries) {
    if (debounceRef.current) {
      clearTimeout(debounceRef.current);
      debounceRef.current = null;
    }
    storageApi.write(STORAGE_KEYS.history, nextEntries);
  }

  function saveAnalysis(payload) {
    const nowISO = new Date().toISOString();
    const { entries: nextEntries, entry } = upsertEntry(entries, payload, {
      activeId: activeEntryId,
      nowISO,
      makeId: createEntryId,
    });
    setEntries(nextEntries);
    setActiveEntryId(entry.id);
    persistImmediate(nextEntries);
    return entry;
  }

  function syncActiveEntry(id, patch) {
    if (!id) return;
    const nowISO = new Date().toISOString();
    setEntries((prev) => {
      const nextEntries = updateEntryById(prev, id, patch, nowISO);
      if (debounceRef.current) {
        clearTimeout(debounceRef.current);
      }
      debounceRef.current = setTimeout(() => {
        storageApi.write(STORAGE_KEYS.history, nextEntries);
        debounceRef.current = null;
      }, 500);
      return nextEntries;
    });
  }

  function rename(id, nextTitle) {
    const nowISO = new Date().toISOString();
    const res = renameEntry(entries, id, nextTitle, nowISO);
    if (!res.ok) return res;
    setEntries(res.entries);
    persistImmediate(res.entries);
    return res;
  }

  function duplicate(id) {
    const nowISO = new Date().toISOString();
    const { entries: nextEntries, entry } = duplicateEntry(entries, id, {
      nowISO,
      makeId: createEntryId,
    });
    setEntries(nextEntries);
    persistImmediate(nextEntries);
    return entry;
  }

  function remove(id) {
    const nextEntries = deleteEntry(entries, id);
    setEntries(nextEntries);
    if (activeEntryId === id) {
      setActiveEntryId(null);
    }
    persistImmediate(nextEntries);
  }

  function clearHistory() {
    const nextEntries = clearAll();
    setEntries(nextEntries);
    setActiveEntryId(null);
    persistImmediate(nextEntries);
  }

  return {
    entries,
    activeEntryId,
    setActiveEntryId,
    saveAnalysis,
    syncActiveEntry,
    rename,
    duplicate,
    remove,
    clearHistory,
  };
}
