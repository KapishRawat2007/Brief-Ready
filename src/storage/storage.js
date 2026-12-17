export const STORAGE_KEYS = {
  history: 'briefready:v1:history',
  draft: 'briefready:v1:draft',
  dictionary: 'briefready:v1:dictionary',
};

export const CURRENT_SCHEMA_VERSION = 1;

export const STORAGE_MESSAGES = {
  unavailable:
    'Saving is unavailable in this browser. Your work is kept only until you close or refresh this page.',
  full:
    'Browser storage is full. New changes are not being saved. Delete old history entries or export your dictionary to free space.',
  corrupted: 'Some saved data could not be read and was ignored.',
};

// Keyed by schemaVersion for future migrations (v1 is identity).
const MIGRATIONS = {
  1: (data) => data,
};

function isQuotaError(err) {
  if (!err) return false;
  const name = typeof err.name === 'string' ? err.name : '';
  const msg = typeof err.message === 'string' ? err.message : '';
  return (
    name === 'QuotaExceededError' ||
    name === 'NS_ERROR_DOM_QUOTA_REACHED' ||
    err.code === 22 ||
    err.code === 1014 ||
    /quota/i.test(name) ||
    /quota/i.test(msg)
  );
}

function isPlainObject(value) {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function getDefaultBackend() {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

/**
 * Create a safe, versioned storage wrapper with in-memory fallback and status subscriptions.
 * Callers never see an exception; `backend` is injectable for unit tests.
 */
export function createStorage(backend = getDefaultBackend(), nowProvider = () => new Date().toISOString()) {
  const memoryStore = new Map();
  const listeners = new Set();
  let status = backend ? 'ok' : 'unavailable';

  // Probe storage availability safely
  if (backend) {
    try {
      const probeKey = 'briefready:__probe__';
      backend.setItem(probeKey, '1');
      backend.removeItem(probeKey);
    } catch (err) {
      status = isQuotaError(err) ? 'full' : 'unavailable';
    }
  }

  function notify() {
    for (const fn of listeners) {
      try {
        fn(status);
      } catch {
        // Ignore subscriber errors
      }
    }
  }

  function setStatus(nextStatus) {
    if (status !== nextStatus) {
      status = nextStatus;
      notify();
    }
  }

  function read(key) {
    if (!backend || status === 'unavailable') {
      return memoryStore.has(key) ? memoryStore.get(key) : null;
    }

    let raw = null;
    try {
      raw = backend.getItem(key);
    } catch {
      setStatus('unavailable');
      return memoryStore.has(key) ? memoryStore.get(key) : null;
    }

    if (raw === null || raw === undefined) {
      return memoryStore.has(key) ? memoryStore.get(key) : null;
    }

    let parsed;
    try {
      parsed = JSON.parse(raw);
    } catch {
      setStatus('corrupted');
      return null;
    }

    if (
      !isPlainObject(parsed) ||
      typeof parsed.schemaVersion !== 'number' ||
      !Number.isInteger(parsed.schemaVersion) ||
      parsed.schemaVersion < 1 ||
      parsed.schemaVersion > CURRENT_SCHEMA_VERSION ||
      !('data' in parsed)
    ) {
      setStatus('corrupted');
      return null;
    }

    let migrated = parsed.data;
    for (let v = parsed.schemaVersion; v <= CURRENT_SCHEMA_VERSION; v += 1) {
      const migrate = MIGRATIONS[v];
      if (typeof migrate === 'function') {
        migrated = migrate(migrated);
      }
    }

    memoryStore.set(key, migrated);
    return migrated;
  }

  function write(key, data) {
    memoryStore.set(key, data);

    if (!backend || status === 'unavailable') {
      setStatus('unavailable');
      return false;
    }

    const envelope = {
      schemaVersion: CURRENT_SCHEMA_VERSION,
      savedAt: nowProvider(),
      data,
    };

    try {
      backend.setItem(key, JSON.stringify(envelope));
      if (status === 'full') {
        setStatus('ok');
      }
      return true;
    } catch (err) {
      if (isQuotaError(err)) {
        setStatus('full');
      } else {
        setStatus('unavailable');
      }
      return false;
    }
  }

  function remove(key) {
    memoryStore.delete(key);

    if (!backend || status === 'unavailable') {
      return false;
    }

    try {
      backend.removeItem(key);
      return true;
    } catch {
      setStatus('unavailable');
      return false;
    }
  }

  function getStatus() {
    return status;
  }

  function subscribe(fn) {
    if (typeof fn !== 'function') return () => {};
    listeners.add(fn);
    return () => {
      listeners.delete(fn);
    };
  }

  return {
    read,
    write,
    remove,
    getStatus,
    subscribe,
  };
}

export const storage = createStorage();
