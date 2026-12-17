export const HISTORY_MAX_ENTRIES = 50;
export const TITLE_MAX_LENGTH = 80;

/**
 * Canonical key for history deduplication:
 * trims outer whitespace and collapses whitespace runs to one space (case-sensitive).
 */
export function historyKey(text) {
  if (typeof text !== 'string') return '';
  return text.trim().replace(/\s+/g, ' ');
}

/**
 * Default title from first 50 characters on a single line, or "Untitled request".
 */
export function defaultHistoryTitle(text) {
  const singleLine = historyKey(text);
  if (!singleLine) return 'Untitled request';
  return singleLine.slice(0, 50);
}

/**
 * Keep at most `max` entries ordered by `updatedAt` descending (drops oldest).
 */
export function capEntries(entries, max = HISTORY_MAX_ENTRIES) {
  if (!Array.isArray(entries)) return [];
  const sorted = [...entries].sort((a, b) => {
    const tA = typeof a.updatedAt === 'string' ? a.updatedAt : '';
    const tB = typeof b.updatedAt === 'string' ? b.updatedAt : '';
    if (tB > tA) return 1;
    if (tB < tA) return -1;
    return 0;
  });
  return sorted.slice(0, max);
}

/**
 * Insert or update a history entry without creating duplicates for identical normalized text.
 * Returns `{ entries, entry }`.
 */
export function upsertEntry(entries, payload, { activeId = null, nowISO, makeId }) {
  const list = Array.isArray(entries) ? entries : [];
  const key = historyKey(payload.text);

  let target = null;
  if (activeId) {
    const byActive = list.find((item) => item.id === activeId);
    if (byActive && historyKey(byActive.text) === key) {
      target = byActive;
    }
  }
  if (!target) {
    target = list.find((item) => historyKey(item.text) === key) || null;
  }

  if (target) {
    const updated = {
      ...target,
      text: payload.text,
      referenceDate: payload.referenceDate,
      edits: payload.edits ?? target.edits,
      replies: payload.replies ?? target.replies ?? [],
      counts: payload.counts ?? target.counts,
      dictionaryStamp: payload.dictionaryStamp ?? target.dictionaryStamp,
      updatedAt: nowISO,
    };
    const nextList = capEntries(list.map((item) => (item.id === target.id ? updated : item)));
    return { entries: nextList, entry: updated };
  }

  const created = {
    id: makeId(),
    title: defaultHistoryTitle(payload.text),
    createdAt: nowISO,
    updatedAt: nowISO,
    text: payload.text,
    referenceDate: payload.referenceDate,
    edits: payload.edits ?? null,
    replies: payload.replies ?? [],
    counts: payload.counts ?? { confirmed: 0, unclear: 0, missing: 0 },
    dictionaryStamp: payload.dictionaryStamp ?? '',
  };

  const nextList = capEntries([created, ...list]);
  return { entries: nextList, entry: created };
}

/**
 * Update an existing entry by ID (e.g. after editing brief/checklist/questions or merging replies).
 */
export function updateEntryById(entries, id, patch, nowISO) {
  if (!id || !Array.isArray(entries)) return entries || [];
  let changed = false;
  const next = entries.map((entry) => {
    if (entry.id !== id) return entry;
    changed = true;
    return {
      ...entry,
      ...patch,
      updatedAt: nowISO,
    };
  });
  return changed ? capEntries(next) : entries;
}

/**
 * Rename an entry (1..80 chars after trimming). Returns `{ ok, entries, error? }`.
 */
export function renameEntry(entries, id, rawTitle, nowISO) {
  const trimmed = typeof rawTitle === 'string' ? rawTitle.trim() : '';
  if (!trimmed) {
    return { ok: false, entries, error: 'Title cannot be empty.' };
  }
  if (trimmed.length > TITLE_MAX_LENGTH) {
    return { ok: false, entries, error: `Title must be at most ${TITLE_MAX_LENGTH} characters.` };
  }

  const next = capEntries(
    (entries || []).map((entry) =>
      entry.id === id ? { ...entry, title: trimmed, updatedAt: nowISO } : entry,
    ),
  );
  return { ok: true, entries: next };
}

/**
 * Explicitly duplicate an entry (exempt from the no-duplicates rule; cap still applies).
 */
export function duplicateEntry(entries, id, { nowISO, makeId }) {
  const list = Array.isArray(entries) ? entries : [];
  const source = list.find((entry) => entry.id === id);
  if (!source) return { entries: list, entry: null };

  const copyTitle = `Copy of ${source.title}`.slice(0, TITLE_MAX_LENGTH);
  const copy = {
    ...source,
    id: makeId(),
    title: copyTitle,
    createdAt: nowISO,
    updatedAt: nowISO,
    edits: source.edits ? { ...source.edits } : null,
    replies: Array.isArray(source.replies) ? source.replies.map((r) => ({ ...r })) : [],
    counts: source.counts ? { ...source.counts } : { confirmed: 0, unclear: 0, missing: 0 },
  };

  const next = capEntries([copy, ...list]);
  return { entries: next, entry: copy };
}

/**
 * Delete a single history entry by ID.
 */
export function deleteEntry(entries, id) {
  if (!Array.isArray(entries)) return [];
  return entries.filter((entry) => entry.id !== id);
}

/**
 * Remove all history entries.
 */
export function clearAll() {
  return [];
}

/**
 * Validate raw history array loaded from storage.
 */
export function validateHistoryList(raw) {
  if (!Array.isArray(raw)) return null;
  const valid = raw.filter(
    (item) =>
      item &&
      typeof item === 'object' &&
      typeof item.id === 'string' &&
      typeof item.title === 'string' &&
      typeof item.text === 'string' &&
      typeof item.updatedAt === 'string',
  );
  return capEntries(valid);
}
