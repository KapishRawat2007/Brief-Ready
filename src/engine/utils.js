export const MAX_REQUEST_LENGTH = 10000;
export const WARNING_REQUEST_LENGTH = 9000;

export const PLACEHOLDER = 'To be confirmed';

export const MESSAGES = {
  empty: 'Paste a project request to begin.',
  tooLong: 'Request is too long (max 10,000 characters). Paste one request at a time.',
  alreadyDetailed: 'This request is already detailed. Only minor gaps remain.',
  littleDetected: 'We found very little structure in this text. Check that it is a project request.',
  nonEnglish: 'BriefReady works best with English requests. Text in other languages may show little structure.',
  notice: 'BriefReady never assumes. Anything the client did not state is marked To be confirmed.',
  pastDate: 'This date has already passed.',
};

/**
 * Return true if the input has alphabetic letters and fewer than half are Latin script.
 */
export function isMostlyNonLatin(text) {
  if (typeof text !== 'string' || !text.trim()) return false;
  const letters = text.match(/\p{L}/gu) || [];
  if (letters.length === 0) return false;
  const latin = text.match(/\p{Script=Latin}/gu) || [];
  return latin.length / letters.length < 0.5;
}

/**
 * Adjust [start, end) so neither endpoint falls between a UTF-16 surrogate pair.
 */
export function clampCodePointRange(text, start, end) {
  if (typeof text !== 'string') return { start: 0, end: 0 };
  let s = Math.max(0, Math.min(start, text.length));
  let e = Math.max(s, Math.min(end, text.length));
  if (s > 0 && s < text.length) {
    const code = text.charCodeAt(s);
    if (code >= 0xdc00 && code <= 0xdfff) s -= 1;
  }
  if (e > 0 && e < text.length) {
    const code = text.charCodeAt(e);
    if (code >= 0xdc00 && code <= 0xdfff) e += 1;
  }
  return { start: s, end: e };
}

/**
 * Run a regex against `text` and map each match to a candidate item.
 * Preserves exact character offsets into the original unmodified `text`.
 */
export function runPattern(text, regex, mapMatch, captureGroup = 0) {
  const flags = new Set(regex.flags.split(''));
  flags.add('g');
  if (captureGroup > 0) {
    flags.add('d');
  }
  const re = new RegExp(regex.source, Array.from(flags).join(''));
  const results = [];
  let match;

  while ((match = re.exec(text)) !== null) {
    if (match[0].length === 0) {
      re.lastIndex += 1;
      continue;
    }

    let start = match.index;
    let end = match.index + match[0].length;

    if (captureGroup > 0 && match.indices && match.indices[captureGroup]) {
      [start, end] = match.indices[captureGroup];
    }

    if (end <= start) {
      continue;
    }

    const quote = text.slice(start, end);
    const mapped = mapMatch(quote, start, end, match);
    if (mapped) {
      results.push({
        ...mapped,
        quote,
        start,
        end,
      });
    }
  }

  return results;
}

/**
 * Return true if two [start, end) ranges overlap.
 */
export function rangesOverlap(a, b) {
  return a.start < b.end && b.start < a.end;
}

/**
 * Deduplicate and resolve overlapping ranged items.
 * Prefers longer, more specific matches; ensures no Confirmed and Unclear item
 * share an overlapping range. Missing items (null offsets) pass through untouched.
 */
export function dedupeAndResolveOverlaps(items) {
  const ranged = items.filter((item) => item.start !== null && item.end !== null);
  const missing = items.filter((item) => item.start === null || item.end === null);

  const ranked = [...ranged].sort((a, b) => {
    const lenDiff = (b.end - b.start) - (a.end - a.start);
    if (lenDiff !== 0) return lenDiff;
    if (a.start !== b.start) return a.start - b.start;
    if (a.priority !== b.priority) return a.priority - b.priority;
    if (a.status === b.status) return 0;
    return a.status === 'confirmed' ? -1 : 1;
  });

  const accepted = [];
  for (const candidate of ranked) {
    const hasOverlap = accepted.some((existing) => rangesOverlap(existing, candidate));
    if (!hasOverlap) {
      accepted.push(candidate);
    }
  }

  accepted.sort((a, b) => a.start - b.start || a.priority - b.priority);
  return [...accepted, ...missing];
}

/**
 * Assign deterministic IDs (`req:<kind>:<start>`, `miss:<decisionKey>`, `dict:<questionId>`)
 * and ensure Round 3 fields default cleanly.
 */
export function assignItemIds(items) {
  return items.map((item, index) => {
    let id = item.id;
    if (!id) {
      if (item.status === 'missing') {
        id = item.decisionKey ? `miss:${item.decisionKey}` : `miss:${item.kind}:${index + 1}`;
      } else {
        id = `req:${item.kind}:${item.start}`;
      }
    }
    return {
      ...item,
      id,
      resolved: item.resolved ?? null,
      source: item.source ?? 'request',
      evidence: Array.isArray(item.evidence) ? item.evidence : [],
      previousStatus: item.previousStatus ?? null,
      conflict: item.conflict ?? null,
      supersededEvidence: Array.isArray(item.supersededEvidence) ? item.supersededEvidence : [],
      triggerKeyword: item.triggerKeyword ?? null,
    };
  });
}

/**
 * Sort questions by priority (1 first), then position in request (nulls last).
 */
export function sortQuestions(items) {
  return [...items]
    .filter((item) => Boolean(item.question))
    .sort((a, b) => {
      if (a.priority !== b.priority) return a.priority - b.priority;
      const posA = a.start === null ? Number.MAX_SAFE_INTEGER : a.start;
      const posB = b.start === null ? Number.MAX_SAFE_INTEGER : b.start;
      if (posA !== posB) return posA - posB;
      return 0;
    });
}

/**
 * Pure helper for the StatusRing SVG donut.
 * Returns { total, segments } where segments appear in order:
 * confirmed, unclear, missing, and their lengths sum to `circumference`.
 * When total is 0, returns { total: 0, segments: [] } with no division by zero.
 */
export function computeStatusRingSegments(counts, circumference) {
  const confirmed = Math.max(0, Number(counts?.confirmed) || 0);
  const unclear = Math.max(0, Number(counts?.unclear) || 0);
  const missing = Math.max(0, Number(counts?.missing) || 0);
  const total = confirmed + unclear + missing;

  if (total === 0 || circumference <= 0) {
    return { total: 0, segments: [] };
  }

  const ordered = [
    { status: 'confirmed', count: confirmed },
    { status: 'unclear', count: unclear },
    { status: 'missing', count: missing },
  ];

  let offset = 0;
  const segments = ordered.map((entry) => {
    const length = (entry.count / total) * circumference;
    const segment = {
      status: entry.status,
      count: entry.count,
      length,
      offset,
    };
    offset += length;
    return segment;
  });

  return { total, segments };
}
