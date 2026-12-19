import { useState } from 'react';
import {
  addCustomQuestion,
  addExtraVagueTerm,
  addNotVagueTerm,
  dictionaryStamp,
  emptyDictionary,
  exportDictionaryPayload,
  removeCustomQuestion,
  removeTermFromList,
  updateCustomQuestion,
  updateTermInList,
  validateAndPrepareImport,
  validateStoredDictionary,
} from '../engine/dictionary.js';
import { STORAGE_KEYS, storage as defaultStorage } from '../storage/storage.js';

function makeId(prefix = 'dict') {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

export function useDictionary(storageApi = defaultStorage) {
  const [dictionary, setDictionary] = useState(() => {
    const raw = storageApi.read(STORAGE_KEYS.dictionary);
    return validateStoredDictionary(raw) || emptyDictionary();
  });

  function commit(nextDict) {
    setDictionary(nextDict);
    storageApi.write(STORAGE_KEYS.dictionary, nextDict);
  }

  function addVague(rawTerm) {
    const res = addExtraVagueTerm(dictionary, rawTerm, {
      id: makeId('ev'),
      nowISO: new Date().toISOString(),
    });
    if (res.ok) {
      commit(res.dictionary);
    }
    return res;
  }

  function addNotVague(rawTerm) {
    const res = addNotVagueTerm(dictionary, rawTerm, {
      id: makeId('nv'),
      nowISO: new Date().toISOString(),
    });
    if (res.ok) {
      commit(res.dictionary);
    }
    return res;
  }

  function editTerm(listKey, id, nextTerm) {
    const res = updateTermInList(dictionary, listKey, id, nextTerm);
    if (res.ok) {
      commit(res.dictionary);
    }
    return res;
  }

  function deleteTerm(listKey, id) {
    const next = removeTermFromList(dictionary, listKey, id);
    commit(next);
  }

  function addQuestion(input) {
    const res = addCustomQuestion(dictionary, input, {
      id: makeId('cq'),
      nowISO: new Date().toISOString(),
    });
    if (res.ok) {
      commit(res.dictionary);
    }
    return res;
  }

  function editQuestion(id, input) {
    const res = updateCustomQuestion(dictionary, id, input);
    if (res.ok) {
      commit(res.dictionary);
    }
    return res;
  }

  function deleteQuestion(id) {
    const next = removeCustomQuestion(dictionary, id);
    commit(next);
  }

  function exportPayload() {
    return exportDictionaryPayload(dictionary, new Date().toISOString());
  }

  function previewImport(rawJsonText) {
    return validateAndPrepareImport(rawJsonText, dictionary, {
      makeId,
      nowISO: new Date().toISOString(),
    });
  }

  function applyImport(mergedDictionary) {
    commit(mergedDictionary);
  }

  function resetDictionary() {
    commit(emptyDictionary());
  }

  return {
    dictionary,
    stamp: dictionaryStamp(dictionary),
    addVague,
    addNotVague,
    editTerm,
    deleteTerm,
    addQuestion,
    editQuestion,
    deleteQuestion,
    exportPayload,
    previewImport,
    applyImport,
    resetDictionary,
  };
}
