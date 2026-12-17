import { buildBrief, buildChecklist, buildQuestions } from './builders.js';
import { resolveDate } from './dateResolver.js';
import { extractConfirmedItems } from './extractors.js';
import {
  REPLY_TOPIC_KEYWORDS,
  SINGLE_VALUE_KINDS,
  SPECIFIC_DECISION_KEYS,
  findTopicKeywordHit,
} from './replyTopics.js';
import { dedupeAndResolveOverlaps, sortQuestions } from './utils.js';
import { extractUnclearItems } from './vagueTerms.js';

const NUMBER_WORDS = {
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
  eleven: 11,
  twelve: 12,
  fifteen: 15,
  twenty: 20,
};

/**
 * Deterministic FNV-1a 32-bit hash of normalized reply text (no crypto dependency).
 */
export function computeReplyId(replyText) {
  const normalized = (replyText || '').trim().replace(/\s+/g, ' ');
  let hash = 0x811c9dc5;
  for (let i = 0; i < normalized.length; i += 1) {
    hash ^= normalized.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return `reply-${(hash >>> 0).toString(16).padStart(8, '0')}`;
}

/**
 * Split reply text into non-empty segments at line breaks, list markers, sentence ends,
 * and semicolons, keeping exact [start, end) offsets into `replyText`.
 */
export function segmentReply(replyText) {
  if (typeof replyText !== 'string' || !replyText.trim()) return [];

  // Split on line breaks, semicolons, and sentence endings, preserving [start, end) offsets.
  const rawRanges = [];
  let segStart = 0;
  for (let i = 0; i < replyText.length; i += 1) {
    const ch = replyText[i];
    if (ch === '\n' || ch === ';' || ch === '.' || ch === '!' || ch === '?') {
      rawRanges.push([segStart, i + (ch === '.' || ch === '!' || ch === '?' ? 1 : 0)]);
      segStart = i + 1;
    }
  }
  if (segStart < replyText.length) {
    rawRanges.push([segStart, replyText.length]);
  }

  // Refine comma-separated clauses cleanly when a single line contains multiple distinct answers
  const refined = [];
  for (const [rStart, rEnd] of rawRanges) {
    const slice = replyText.slice(rStart, rEnd);
    const parts = [];
    let pStart = 0;
    for (let idx = 0; idx < slice.length; idx += 1) {
      if (slice[idx] === ',') {
        const left = slice.slice(pStart, idx);
        const right = slice.slice(idx + 1);
        // Split comma when right looks like a new clause (not "15 Dec, 2026" or "$1,000")
        const isNumberComma = /\d$/.test(left) && /^\d/.test(right);
        const isYearComma = /\d{1,2}$/.test(left) && /^\s*\d{4}\b/.test(right);
        if (!isNumberComma && !isYearComma && right.trim().length > 2) {
          parts.push([rStart + pStart, rStart + idx]);
          pStart = idx + 1;
        }
      }
    }
    parts.push([rStart + pStart, rEnd]);
    refined.push(...parts);
  }

  const segments = [];
  for (const [rawStart, rawEnd] of refined) {
    let start = rawStart;
    let end = rawEnd;
    while (start < end && /[\s\-*•]/.test(replyText[start])) {
      // Skip leading whitespace and bullet markers like "- " or "* "
      if ((replyText[start] === '-' || replyText[start] === '*') && !/\s/.test(replyText[start + 1] || '')) {
        break;
      }
      start += 1;
    }
    // Strip leading numbered marker like "1. "
    const sliceCheck = replyText.slice(start, end);
    const numPrefix = /^\d+\.\s+/.exec(sliceCheck);
    if (numPrefix) {
      start += numPrefix[0].length;
    }
    while (end > start && /\s/.test(replyText[end - 1])) {
      end -= 1;
    }
    if (end > start) {
      segments.push({
        index: segments.length,
        quote: replyText.slice(start, end),
        start,
        end,
      });
    }
  }

  return segments;
}

function decisionKeyOfItem(item) {
  if (item.decisionKey) return item.decisionKey;
  if (item.id && item.id.startsWith('miss:')) return item.id.slice(5);
  return null;
}

function matchesExtractorHit(openItem, hit) {
  const key = decisionKeyOfItem(openItem);
  if (openItem.kind === 'deadline' || key === 'deadline') {
    return hit.kind === 'deadline';
  }
  if (openItem.kind === 'budget' || key === 'budget') {
    return hit.kind === 'budget';
  }
  if (openItem.kind === 'pages' || key === 'pages') {
    return hit.kind === 'pages';
  }
  if (openItem.kind === 'deliverable' || key === 'deliverable') {
    return hit.kind === 'deliverable';
  }
  if (openItem.kind === 'feature' || key === 'features') {
    return hit.kind === 'feature';
  }
  if (openItem.kind === 'platform' || key === 'platform') {
    return hit.kind === 'platform';
  }
  if (openItem.kind === 'format' || key === 'deliveryFormat') {
    return hit.kind === 'format';
  }
  if (openItem.kind === 'done' || key === 'done') {
    return hit.kind === 'done';
  }
  if (openItem.kind === 'content' || key === 'contentProvider') {
    return hit.kind === 'responsibility' || hit.kind === 'content';
  }
  if (openItem.kind === 'constraint') {
    return hit.kind === 'constraint';
  }
  return false;
}

function normalizeComparableValue(kind, quote, resolved) {
  if (kind === 'deadline' && resolved && !resolved.invalid) {
    return resolved.endISO ? `${resolved.startISO}..${resolved.endISO}` : resolved.startISO;
  }
  if (kind === 'budget') {
    const numStr = (quote || '').replace(/[^\d.]/g, '');
    return numStr || (quote || '').trim().toLowerCase();
  }
  if (kind === 'pages') {
    const lower = (quote || '').trim().toLowerCase();
    const digitMatch = /\d+/.exec(lower);
    if (digitMatch) return digitMatch[0];
    for (const [word, val] of Object.entries(NUMBER_WORDS)) {
      if (lower.includes(word)) return String(val);
    }
    return lower;
  }
  return (quote || '').trim().toLowerCase().replace(/\s+/g, ' ');
}

function dedupeEvidence(existing = [], incoming = []) {
  const seen = new Set();
  const out = [];
  for (const ev of [...existing, ...incoming]) {
    const key = `${ev.replyId}:${ev.start}:${ev.end}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(ev);
  }
  return out;
}

function isSpecificOpenItem(item) {
  const key = decisionKeyOfItem(item);
  if (key && SPECIFIC_DECISION_KEYS.has(key)) return true;
  if (!key && item.status === 'unclear') {
    return ['deliverable', 'pages', 'feature', 'deadline', 'platform', 'budget', 'format', 'done', 'content', 'constraint'].includes(
      item.kind,
    );
  }
  return false;
}

/**
 * Pure merge preview: does not mutate `state` or any item.
 */
export function previewMerge(state, reply, dictionary = null) {
  const replyText = typeof reply?.text === 'string' ? reply.text : '';
  const receivedOn = reply?.receivedOn || state?.meta?.referenceDate || null;
  const replyId = computeReplyId(replyText);
  const existingReplies = Array.isArray(state?.replies) ? state.replies : [];

  const items = Array.isArray(state?.items) ? state.items : [];
  const openPoints = items.filter((item) => item.status === 'missing' || item.status === 'unclear');

  if (existingReplies.some((r) => r.id === replyId)) {
    return {
      replyId,
      replyText,
      receivedOn,
      alreadyMerged: true,
      segments: [],
      changes: [],
      vagueNoChange: [],
      conflicts: [],
      possible: [],
      unmatched: [],
      summary: { answered: 0, total: openPoints.length },
    };
  }

  const segments = segmentReply(replyText);
  const rawConfirmed = extractConfirmedItems(replyText);
  const rawUnclear = extractUnclearItems(replyText, dictionary);
  const resolvedHits = dedupeAndResolveOverlaps([...rawConfirmed, ...rawUnclear]).map((hit) => {
    if (hit.status === 'confirmed' && hit.kind === 'deadline') {
      const resolved = resolveDate(hit.quote, receivedOn);
      if (resolved && resolved.invalid) {
        return { ...hit, status: 'unclear', resolved: null };
      }
      return { ...hit, resolved };
    }
    return hit;
  });

  const confirmedHits = resolvedHits.filter((h) => h.status === 'confirmed');
  const unclearHits = resolvedHits.filter((h) => h.status === 'unclear');

  const changes = [];
  const vagueNoChange = [];
  const conflicts = [];
  const possible = [];
  const matchedSegmentIndices = new Set();

  function markSegmentMatched(start, end) {
    for (const seg of segments) {
      if (seg.start < end && start < seg.end) {
        matchedSegmentIndices.add(seg.index);
      }
    }
  }

  // 1. Check single-value Confirmed items in existing state for conflicts against specific reply hits
  const singleConfirmed = items.filter(
    (item) => item.status === 'confirmed' && SINGLE_VALUE_KINDS.has(item.kind),
  );
  const conflictedItemIds = new Set();

  for (const existing of singleConfirmed) {
    const matchingHit = confirmedHits.find((h) => h.kind === existing.kind);
    if (!matchingHit) continue;
    markSegmentMatched(matchingHit.start, matchingHit.end);

    const earlierVal = normalizeComparableValue(existing.kind, existing.quote, existing.resolved);
    const proposedVal = normalizeComparableValue(
      matchingHit.kind,
      matchingHit.quote,
      matchingHit.resolved,
    );

    if (earlierVal !== proposedVal) {
      conflictedItemIds.add(existing.id);
      const lastEv =
        Array.isArray(existing.evidence) && existing.evidence.length > 0
          ? existing.evidence[existing.evidence.length - 1]
          : null;
      conflicts.push({
        itemId: existing.id,
        kind: existing.kind,
        label: existing.label,
        earlier: {
          quote: lastEv ? lastEv.quote : existing.quote,
          replyId: lastEv ? lastEv.replyId : null,
          resolved: existing.resolved,
        },
        proposed: {
          replyId,
          quote: matchingHit.quote,
          start: matchingHit.start,
          end: matchingHit.end,
          resolved: matchingHit.resolved || null,
        },
      });
    }
  }

  // 2. Match open points (Missing and Unclear)
  const usedConfirmedHitKeys = new Set();

  for (const openItem of openPoints) {
    const key = decisionKeyOfItem(openItem);

    // 2a. Try specific extractor hit when decision supports specific answers
    const specificHit = isSpecificOpenItem(openItem)
      ? confirmedHits.find((hit) => matchesExtractorHit(openItem, hit))
      : null;

    if (specificHit) {
      usedConfirmedHitKeys.add(`${specificHit.kind}:${specificHit.start}`);
      markSegmentMatched(specificHit.start, specificHit.end);
      changes.push({
        itemId: openItem.id,
        kind: openItem.kind,
        label: openItem.label,
        previousStatus: openItem.status,
        quote: specificHit.quote,
        start: specificHit.start,
        end: specificHit.end,
        resolved: specificHit.resolved || null,
      });
      continue;
    }

    // 2b. Check topic-only or vague segment match
    const keywords =
      openItem.source === 'dictionary' && openItem.triggerKeyword
        ? [openItem.triggerKeyword]
        : REPLY_TOPIC_KEYWORDS[key] || REPLY_TOPIC_KEYWORDS[openItem.kind] || [];

    // Check if an unclear (vague) hit sits inside the reply and applies to this item
    let matchedVague = null;
    if (openItem.status === 'unclear' && openItem.quote) {
      // Exact or same-kind vague word in reply
      matchedVague = unclearHits.find(
        (u) =>
          u.quote.toLowerCase() === openItem.quote.toLowerCase() ||
          (u.kind === openItem.kind && u.kind !== 'other'),
      );
    }

    // Or a segment mentioning this topic contains only a vague term and no specific value
    if (!matchedVague && keywords.length > 0) {
      for (const seg of segments) {
        const kwHit = findTopicKeywordHit(seg.quote, keywords);
        const segUnclear = unclearHits.find((u) => u.start >= seg.start && u.end <= seg.end);
        const segConfirmed = confirmedHits.find((c) => c.start >= seg.start && c.end <= seg.end);
        if ((kwHit || openItem.kind === 'deadline') && segUnclear && !segConfirmed) {
          matchedVague = segUnclear;
          break;
        }
      }
    }

    if (!matchedVague && openItem.kind === 'deadline') {
      matchedVague = unclearHits.find((u) => u.kind === 'deadline') || null;
    }
    if (!matchedVague && openItem.kind === 'budget') {
      matchedVague = unclearHits.find((u) => u.kind === 'budget') || null;
    }

    if (matchedVague) {
      markSegmentMatched(matchedVague.start, matchedVague.end);
      vagueNoChange.push({
        itemId: openItem.id,
        label: openItem.label,
        previousStatus: openItem.status,
        nextStatus: 'unclear',
        quote: matchedVague.quote,
        start: matchedVague.start,
        end: matchedVague.end,
      });
      continue;
    }

    // 2c. For non-specific topic-only decisions, check topic keywords -> goes to `possible`
    if (!isSpecificOpenItem(openItem) && keywords.length > 0) {
      for (const seg of segments) {
        const kwHit = findTopicKeywordHit(seg.quote, keywords);
        if (kwHit) {
          const segUnclear = unclearHits.find((u) => u.start >= seg.start && u.end <= seg.end);
          if (segUnclear) {
            markSegmentMatched(seg.start, seg.end);
            vagueNoChange.push({
              itemId: openItem.id,
              label: openItem.label,
              previousStatus: openItem.status,
              nextStatus: 'unclear',
              quote: segUnclear.quote,
              start: segUnclear.start,
              end: segUnclear.end,
            });
          } else {
            markSegmentMatched(seg.start, seg.end);
            possible.push({
              itemId: openItem.id,
              label: openItem.label,
              segmentQuote: seg.quote,
              quote: seg.quote,
              start: seg.start,
              end: seg.end,
            });
          }
          break;
        }
      }
    }
  }

  // 2d. Add new multi-value Confirmed hits that don't duplicate existing Confirmed items
  const MULTI_VALUE_KINDS = new Set(['deliverable', 'feature', 'constraint', 'platform', 'format']);
  for (const hit of confirmedHits) {
    const hitKey = `${hit.kind}:${hit.start}`;
    if (usedConfirmedHitKeys.has(hitKey) || !MULTI_VALUE_KINDS.has(hit.kind)) continue;
    const alreadyExists = items.some(
      (i) =>
        i.status === 'confirmed' &&
        i.kind === hit.kind &&
        i.quote &&
        i.quote.toLowerCase() === hit.quote.toLowerCase(),
    );
    if (alreadyExists) continue;
    markSegmentMatched(hit.start, hit.end);
    changes.push({
      itemId: `reply:${replyId}:${hit.kind}:${hit.start}`,
      isNewMultiValue: true,
      kind: hit.kind,
      label: hit.label,
      priority: hit.priority,
      previousStatus: null,
      quote: hit.quote,
      start: hit.start,
      end: hit.end,
      resolved: hit.resolved || null,
    });
  }

  // Also capture any vague hits that didn't match an open point so segments aren't falsely marked unmatched
  for (const u of unclearHits) {
    markSegmentMatched(u.start, u.end);
  }
  for (const c of confirmedHits) {
    markSegmentMatched(c.start, c.end);
  }

  const unmatched = segments
    .filter((seg) => !matchedSegmentIndices.has(seg.index))
    .map((seg) => ({
      segmentIndex: seg.index,
      quote: seg.quote,
      start: seg.start,
      end: seg.end,
    }));

  return {
    replyId,
    replyText,
    receivedOn,
    alreadyMerged: false,
    segments,
    changes,
    vagueNoChange,
    conflicts,
    possible,
    unmatched,
    summary: {
      answered: changes.length,
      total: openPoints.length,
    },
  };
}

/**
 * Pure merge applier: returns a new state without mutating `state` or `preview`.
 */
export function applyMerge(state, preview, decisions = {}, dictionary = null) {
  if (!state || !preview || preview.alreadyMerged) {
    return state;
  }

  const confirmedPossibleSet = new Set(decisions.confirmedPossibleIds || []);
  const conflictChoices = decisions.conflictChoices || {};
  const manualAssignments = decisions.manualAssignments || {};
  const mergedAt = decisions.mergedAt || null;

  const replyUnclearItems = extractUnclearItems(preview.replyText, dictionary);
  const replyConfirmedItems = extractConfirmedItems(preview.replyText);

  const changeByItemId = new Map(preview.changes.map((c) => [c.itemId, c]));
  const vagueByItemId = new Map(preview.vagueNoChange.map((v) => [v.itemId, v]));
  const conflictByItemId = new Map(preview.conflicts.map((c) => [c.itemId, c]));
  const possibleByItemId = new Map(preview.possible.map((p) => [p.itemId, p]));

  // Manual assignments keyed by itemId
  const manualByItemId = new Map();
  for (const seg of preview.unmatched) {
    const choice = manualAssignments[seg.segmentIndex];
    if (choice && choice.action === 'assign' && choice.itemId) {
      const hasVague = replyUnclearItems.some((u) => u.start >= seg.start && u.end <= seg.end);
      const hasSpecific = replyConfirmedItems.some((c) => c.start >= seg.start && c.end <= seg.end);
      manualByItemId.set(choice.itemId, {
        segment: seg,
        isVagueOnly: hasVague && !hasSpecific,
      });
    }
  }

  const nextItems = state.items.map((item) => {
    // Conflict resolution or flagging
    const conflict = conflictByItemId.get(item.id);
    if (conflict) {
      const choice = conflictChoices[item.id];
      const proposedEvidence = {
        replyId: preview.replyId,
        quote: conflict.proposed.quote,
        start: conflict.proposed.start,
        end: conflict.proposed.end,
      };
      if (choice === 'use_reply') {
        const superseded = [
          ...(item.supersededEvidence || []),
          {
            quote: conflict.earlier.quote,
            replyId: conflict.earlier.replyId,
          },
        ];
        return {
          ...item,
          quote: item.source === 'request' ? item.quote : conflict.proposed.quote,
          resolved: conflict.proposed.resolved || item.resolved,
          evidence: dedupeEvidence(item.evidence, [proposedEvidence]),
          conflict: null,
          supersededEvidence: superseded,
          question: null,
        };
      }
      if (choice === 'keep_earlier') {
        return {
          ...item,
          conflict: null,
        };
      }
      // Undecided conflict: leave earlier point unchanged, flag conflict on item
      return {
        ...item,
        conflict,
      };
    }

    // Specific change
    const change = changeByItemId.get(item.id);
    if (change) {
      const ev = {
        replyId: preview.replyId,
        quote: change.quote,
        start: change.start,
        end: change.end,
      };
      const resolved = change.resolved || item.resolved;
      const needsDateConfirm = Boolean(resolved && (resolved.assumption || resolved.inPast));
      return {
        ...item,
        status: 'confirmed',
        previousStatus: item.previousStatus || change.previousStatus,
        quote: item.quote ?? change.quote,
        resolved,
        evidence: dedupeEvidence(item.evidence, [ev]),
        question: needsDateConfirm
          ? `You said "${change.quote}". We read this as ${resolved.display}. Is that correct?`
          : null,
      };
    }

    // Ticked possible answer
    const poss = possibleByItemId.get(item.id);
    if (poss && confirmedPossibleSet.has(item.id)) {
      const ev = {
        replyId: preview.replyId,
        quote: poss.quote,
        start: poss.start,
        end: poss.end,
      };
      return {
        ...item,
        status: 'confirmed',
        previousStatus: item.previousStatus || item.status,
        quote: item.quote ?? poss.quote,
        evidence: dedupeEvidence(item.evidence, [ev]),
        question: null,
      };
    }

    // Manual assignment from unmatched
    const manual = manualByItemId.get(item.id);
    if (manual) {
      const seg = manual.segment;
      const ev = {
        replyId: preview.replyId,
        quote: seg.quote,
        start: seg.start,
        end: seg.end,
      };
      if (manual.isVagueOnly) {
        return {
          ...item,
          status: item.status === 'confirmed' ? 'confirmed' : 'unclear',
          previousStatus: item.previousStatus || item.status,
          evidence: dedupeEvidence(item.evidence, [ev]),
        };
      }
      return {
        ...item,
        status: 'confirmed',
        previousStatus: item.previousStatus || item.status,
        quote: item.quote ?? seg.quote,
        evidence: dedupeEvidence(item.evidence, [ev]),
        question: null,
      };
    }

    // Vague answer (never confirms)
    const vague = vagueByItemId.get(item.id);
    if (vague && item.status !== 'confirmed') {
      const ev = {
        replyId: preview.replyId,
        quote: vague.quote,
        start: vague.start,
        end: vague.end,
      };
      return {
        ...item,
        status: 'unclear',
        previousStatus: item.previousStatus || (item.status === 'missing' ? 'missing' : item.previousStatus),
        evidence: dedupeEvidence(item.evidence, [ev]),
      };
    }

    return item;
  });

  const addedItems = [];
  for (const change of preview.changes) {
    if (!change.isNewMultiValue) continue;
    if (nextItems.some((i) => i.id === change.itemId)) continue;
    addedItems.push({
      id: change.itemId,
      kind: change.kind,
      status: 'confirmed',
      label: change.label,
      quote: change.quote,
      start: null,
      end: null,
      priority: change.priority || 1,
      question: null,
      resolved: change.resolved || null,
      source: 'request',
      evidence: [
        {
          replyId: preview.replyId,
          quote: change.quote,
          start: change.start,
          end: change.end,
        },
      ],
      previousStatus: null,
      conflict: null,
      supersededEvidence: [],
      triggerKeyword: null,
    });
  }

  const finalItems = [...nextItems, ...addedItems];

  const referenceDate = state.meta?.referenceDate || preview.receivedOn || null;
  const counts = {
    confirmed: finalItems.filter((item) => item.status === 'confirmed').length,
    unclear: finalItems.filter((item) => item.status === 'unclear').length,
    missing: finalItems.filter((item) => item.status === 'missing').length,
  };
  const hasHighOrMedMissing = finalItems.some(
    (item) => item.status === 'missing' && (item.priority === 1 || item.priority === 2),
  );

  const recordedReply = {
    id: preview.replyId,
    text: preview.replyText,
    receivedOn: preview.receivedOn,
    mergedAt,
    decisions: {
      confirmedPossibleIds: Array.from(confirmedPossibleSet),
      conflictChoices: { ...conflictChoices },
      manualAssignments: { ...manualAssignments },
    },
  };

  return {
    items: finalItems,
    brief: buildBrief(finalItems, referenceDate),
    checklist: buildChecklist(finalItems),
    questions: buildQuestions(finalItems),
    meta: {
      ...state.meta,
      counts,
      questionCount: sortQuestions(finalItems).length,
      alreadyDetailed: counts.confirmed > 0 && !hasHighOrMedMissing,
      littleDetected: counts.confirmed === 0 && counts.unclear === 0,
    },
    replies: [...(state.replies || []), recordedReply],
  };
}

/**
 * Resolve an undecided conflict directly from an item card after merge.
 */
export function resolveItemConflict(state, itemId, choice) {
  if (!state || !Array.isArray(state.items)) return state;
  const target = state.items.find((i) => i.id === itemId && i.conflict);
  if (!target) return state;

  const conflict = target.conflict;
  const nextItems = state.items.map((item) => {
    if (item.id !== itemId) return item;
    if (choice === 'use_reply') {
      const proposedEvidence = {
        replyId: conflict.proposed.replyId,
        quote: conflict.proposed.quote,
        start: conflict.proposed.start,
        end: conflict.proposed.end,
      };
      const superseded = [
        ...(item.supersededEvidence || []),
        { quote: conflict.earlier.quote, replyId: conflict.earlier.replyId },
      ];
      return {
        ...item,
        quote: item.source === 'request' ? item.quote : conflict.proposed.quote,
        resolved: conflict.proposed.resolved || item.resolved,
        evidence: dedupeEvidence(item.evidence, [proposedEvidence]),
        conflict: null,
        supersededEvidence: superseded,
        question: null,
      };
    }
    return { ...item, conflict: null };
  });

  const referenceDate = state.meta?.referenceDate || null;
  const nextReplies = (state.replies || []).map((r) =>
    r.id === conflict.proposed.replyId
      ? {
          ...r,
          decisions: {
            ...r.decisions,
            conflictChoices: {
              ...(r.decisions?.conflictChoices || {}),
              [itemId]: choice,
            },
          },
        }
      : r,
  );

  return {
    ...state,
    items: nextItems,
    brief: buildBrief(nextItems, referenceDate),
    checklist: buildChecklist(nextItems),
    questions: buildQuestions(nextItems),
    meta: {
      ...state.meta,
      questionCount: sortQuestions(nextItems).length,
    },
    replies: nextReplies,
  };
}

/**
 * Replay recorded replies sequentially against a base analysis state.
 * Returns `{ state, notApplied }` where `notApplied` lists decisions whose target item
 * no longer exists (e.g. after dictionary edits).
 */
export function replayReplies(baseState, replies = [], dictionary = null) {
  let current = { ...baseState, replies: [] };
  const notApplied = [];

  for (const recorded of replies || []) {
    const preview = previewMerge(current, { text: recorded.text, receivedOn: recorded.receivedOn }, dictionary);
    if (preview.alreadyMerged) continue;

    const currentItemIds = new Set(current.items.map((i) => i.id));
    const decisions = recorded.decisions || {};

    for (const id of decisions.confirmedPossibleIds || []) {
      if (!currentItemIds.has(id)) {
        notApplied.push({ replyId: recorded.id, itemId: id, reason: 'Item no longer present' });
      }
    }
    for (const segChoice of Object.values(decisions.manualAssignments || {})) {
      if (segChoice?.action === 'assign' && segChoice.itemId && !currentItemIds.has(segChoice.itemId)) {
        notApplied.push({ replyId: recorded.id, itemId: segChoice.itemId, reason: 'Item no longer present' });
      }
    }

    current = applyMerge(current, preview, { ...decisions, mergedAt: recorded.mergedAt }, dictionary);
  }

  return { state: current, notApplied };
}
