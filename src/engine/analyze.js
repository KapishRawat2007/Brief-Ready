import { extractConfirmedItems } from './extractors.js';
import { extractUnclearItems } from './vagueTerms.js';
import { detectMissingDecisions } from './expectedDecisions.js';
import { buildBrief, buildChecklist, buildQuestions } from './builders.js';
import {
  MAX_REQUEST_LENGTH,
  assignItemIds,
  dedupeAndResolveOverlaps,
} from './utils.js';

/**
 * Pure, deterministic, synchronous request analyzer.
 * Returns { items, brief, checklist, questions, meta }.
 */
export function analyzeRequest(text) {
  const safeText = typeof text === 'string' ? text : '';
  const trimmed = safeText.trim();

  if (!trimmed || safeText.length > MAX_REQUEST_LENGTH) {
    return {
      items: [],
      brief: '',
      checklist: '',
      questions: '',
      meta: {
        counts: { confirmed: 0, unclear: 0, missing: 0 },
        alreadyDetailed: false,
        littleDetected: false,
      },
    };
  }

  const confirmed = extractConfirmedItems(safeText);
  const unclear = extractUnclearItems(safeText);
  const resolvedRanged = dedupeAndResolveOverlaps([...confirmed, ...unclear]);
  const missing = detectMissingDecisions(safeText, resolvedRanged);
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
    brief: buildBrief(items),
    checklist: buildChecklist(items),
    questions: buildQuestions(items),
    meta: {
      counts,
      alreadyDetailed: counts.confirmed > 0 && !hasHighOrMedMissing,
      littleDetected: counts.confirmed === 0 && counts.unclear === 0,
    },
  };
}
