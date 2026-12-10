export const MAX_REQUEST_LENGTH = 5000;

export const PLACEHOLDER = 'To be confirmed';

export const MESSAGES = {
  empty: 'Paste a project request to begin.',
  tooLong: 'Request is too long (max 5,000 characters). Paste one request at a time.',
  alreadyDetailed: 'This request is already detailed. Only minor gaps remain.',
  littleDetected: 'We found very little structure in this text. Check that it is a project request.',
  notice: 'BriefReady never assumes. Anything the client did not state is marked To be confirmed.',
};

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

  // Sort by length descending, then earlier start, then higher priority (1 before 3),
  // then confirmed before unclear if identical range.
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
 * Assign deterministic IDs to items after sorting/deduplication.
 */
export function assignItemIds(items) {
  return items.map((item, index) => ({
    ...item,
    id: `${item.status}-${item.kind}-${index + 1}`,
  }));
}

/**
 * Sort questions by priority (1 first), then position in request (nulls last).
 */
export function sortQuestions(items) {
  return [...items]
    .filter((item) => (item.status === 'unclear' || item.status === 'missing') && item.question)
    .sort((a, b) => {
      if (a.priority !== b.priority) return a.priority - b.priority;
      const posA = a.start === null ? Number.MAX_SAFE_INTEGER : a.start;
      const posB = b.start === null ? Number.MAX_SAFE_INTEGER : b.start;
      if (posA !== posB) return posA - posB;
      return 0;
    });
}
