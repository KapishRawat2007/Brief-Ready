import { describe, expect, it } from 'vitest';
import { CURRENT_SCHEMA_VERSION, STORAGE_KEYS, createStorage } from '../storage/storage.js';

function createFakeBackend(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    map,
    getItem(k) {
      return map.has(k) ? map.get(k) : null;
    },
    setItem(k, v) {
      map.set(k, String(v));
    },
    removeItem(k) {
      map.delete(k);
    },
  };
}

describe('storage wrapper (HD-15)', () => {
  it('performs valid versioned round-trip without throwing', () => {
    const backend = createFakeBackend();
    const s = createStorage(backend, () => '2026-12-10T10:00:00.000Z');

    expect(s.getStatus()).toBe('ok');
    expect(s.write(STORAGE_KEYS.history, [{ id: '1', title: 'Test' }])).toBe(true);
    expect(s.read(STORAGE_KEYS.history)).toEqual([{ id: '1', title: 'Test' }]);

    const raw = JSON.parse(backend.getItem(STORAGE_KEYS.history));
    expect(raw.schemaVersion).toBe(CURRENT_SCHEMA_VERSION);
    expect(raw.savedAt).toBe('2026-12-10T10:00:00.000Z');

    expect(s.remove(STORAGE_KEYS.history)).toBe(true);
    expect(s.read(STORAGE_KEYS.history)).toBeNull();
  });

  it('falls back to memory and reports unavailable when storage throws or is null', () => {
    const sNull = createStorage(null);
    expect(sNull.getStatus()).toBe('unavailable');
    expect(() => sNull.write(STORAGE_KEYS.draft, { text: 'abc' })).not.toThrow();
    expect(sNull.read(STORAGE_KEYS.draft)).toEqual({ text: 'abc' });

    const blockedBackend = {
      getItem() {
        throw new Error('SecurityError');
      },
      setItem() {
        throw new Error('SecurityError');
      },
      removeItem() {
        throw new Error('SecurityError');
      },
    };
    const sBlocked = createStorage(blockedBackend);
    expect(sBlocked.getStatus()).toBe('unavailable');
    expect(sBlocked.write(STORAGE_KEYS.draft, { text: 'keep' })).toBe(false);
    expect(sBlocked.read(STORAGE_KEYS.draft)).toEqual({ text: 'keep' });
  });

  it('reports full on quota error, keeps data in memory, and never deletes existing stored data', () => {
    const quotaBackend = createFakeBackend({
      [STORAGE_KEYS.history]: JSON.stringify({
        schemaVersion: 1,
        savedAt: '2026-12-10T00:00:00Z',
        data: [{ id: 'old' }],
      }),
    });
    const origSetItem = quotaBackend.setItem.bind(quotaBackend);
    quotaBackend.setItem = (k, v) => {
      if (k === 'briefready:__probe__') return origSetItem(k, v);
      const err = new Error('Quota exceeded');
      err.name = 'QuotaExceededError';
      throw err;
    };

    const s = createStorage(quotaBackend);
    let notifiedStatus = null;
    s.subscribe((next) => {
      notifiedStatus = next;
    });

    expect(s.write(STORAGE_KEYS.draft, { text: 'new' })).toBe(false);
    expect(s.getStatus()).toBe('full');
    expect(notifiedStatus).toBe('full');
    // Existing stored history was never deleted
    expect(quotaBackend.getItem(STORAGE_KEYS.history)).toContain('old');
    // New data stays readable from memory
    expect(s.read(STORAGE_KEYS.draft)).toEqual({ text: 'new' });
  });

  it('reports corrupted on invalid JSON, wrong shape, or newer schema without throwing or wiping raw value', () => {
    const badJson = createFakeBackend({ [STORAGE_KEYS.draft]: '{not valid json' });
    const s1 = createStorage(badJson);
    expect(s1.read(STORAGE_KEYS.draft)).toBeNull();
    expect(s1.getStatus()).toBe('corrupted');
    expect(badJson.getItem(STORAGE_KEYS.draft)).toBe('{not valid json');

    const wrongShape = createFakeBackend({ [STORAGE_KEYS.draft]: JSON.stringify([1, 2, 3]) });
    const s2 = createStorage(wrongShape);
    expect(s2.read(STORAGE_KEYS.draft)).toBeNull();
    expect(s2.getStatus()).toBe('corrupted');

    const newerSchema = createFakeBackend({
      [STORAGE_KEYS.draft]: JSON.stringify({ schemaVersion: 99, savedAt: 'x', data: {} }),
    });
    const s3 = createStorage(newerSchema);
    expect(s3.read(STORAGE_KEYS.draft)).toBeNull();
    expect(s3.getStatus()).toBe('corrupted');
  });
});
