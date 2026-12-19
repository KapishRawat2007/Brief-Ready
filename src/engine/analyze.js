import { resolveDate } from './dateResolver.js';
import { extractConfirmedItems } from './extractors.js';
import { extractUnclearItems } from './vagueTerms.js';
import { detectMissingDecisions } from './expectedDecisions.js';
import { buildBrief, buildChecklist, buildQuestions } from './builders.js';
import {
  MAX_REQUEST_LENGTH,
  assignItemIds,
  dedupeAndResolveOverlaps,
  isMostlyNonLatin,
  sortQuestions,
} from './utils.js';

function applyDateResolution(items, referenceDate) {
  return items.map((item) => {
    if (item.status !== 'confirmed' || item.kind !== 'deadline' || !item.quote) {
      return item;
    }

    const resolved = resolveDate(item.quote, referenceDate);

    if (resolved && resolved.invalid) {
      return {
        ...item,
        status: 'unclear',
        label: 'Invalid date',
        priority: 1,
        resolved: null,
        question: `You said "${item.quote}". That is not a valid calendar date—what exact date did you mean?`,
      };
    }

    if (resolved) {
      const needsConfirmation = Boolean(resolved.assumption || resolved.inPast);
      return {
        ...item,
        resolved,
        question: needsConfirmation
          ? `You said "${item.quote}". We read this as ${resolved.display}. Is that correct?`
          : null,
      };
    }

    return item;
  });
}

/**
 * Pure, deterministic, synchronous request analyzer.
 * Accepts `{ referenceDate, dictionary }`.
 */
export function analyzeRequest(text, options = {}) {
  const safeText = typeof text === 'string' ? text : '';
  const trimmed = safeText.trim();
  const { referenceDate = null, dictionary = null } = options || {};

  if (!trimmed || safeText.length > MAX_REQUEST_LENGTH) {
    return {
      items: [],
      brief: '',
      checklist: '',
      questions: '',
      meta: {
        counts: { confirmed: 0, unclear: 0, missing: 0 },
        questionCount: 0,
        alreadyDetailed: false,
        littleDetected: false,
        nonEnglishNotice: false,
        referenceDate,
      },
    };
  }

  const confirmed = extractConfirmedItems(safeText);
  const unclear = extractUnclearItems(safeText, dictionary);
  const resolvedRanged = applyDateResolution(
    dedupeAndResolveOverlaps([...confirmed, ...unclear]),
    referenceDate,
  );
  const missing = detectMissingDecisions(safeText, resolvedRanged, dictionary);
  const items = assignItemIds([...resolvedRanged, ...missing]);

  const counts = {
    confirmed: items.filter((item) => item.status === 'confirmed').length,
    unclear: items.filter((item) => item.status === 'unclear').length,
    missing: items.filter((item) => item.status === 'missing').length,
  };

  const hasHighOrMedMissing = items.some(
    (item) => item.status === 'missing' && (item.priority === 1 || item.priority === 2),
  );

  return {
    items,
    brief: buildBrief(items, referenceDate),
    checklist: buildChecklist(items),
    questions: buildQuestions(items),
    meta: {
      counts,
      questionCount: sortQuestions(items).length,
      alreadyDetailed: counts.confirmed > 0 && !hasHighOrMedMissing,
      littleDetected: counts.confirmed === 0 && counts.unclear === 0,
      nonEnglishNotice: isMostlyNonLatin(safeText),
      referenceDate,
    },
  };
}
