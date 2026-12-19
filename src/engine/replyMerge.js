import { buildBrief, buildChecklist, buildQuestions } from './builders.js';
import { resolveDate } from './dateResolver.js';
import { extractConfirmedItems } from './extractors.js';
import {
  QUESTION_LIST_ERROR_MESSAGE,
  REPLY_TOPIC_KEYWORDS,
  SPECIFIC_DECISION_KEYS,
  detectPaymentGatewayAnswer,
  detectPaymentTermsAnswer,
  detectSupportAnswer,
  extractMeaningfulTokens,
  findTopicKeywordHit,
  isUncertainText,
  scoreQuestionOverlap,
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

const LEAD_CLAUSE_NO_COMMA_SPLIT_RE =
  /^(?:yes|yep|yeah|no|nope|sure|okay|ok|well|actually|maybe|probably|not sure|not sure yet)$/i;

const QUESTION_GROUP_HEADER_RE = /^(?:Scope and deadline|Content and delivery|Other details)$/i;

function trimRangePeriodAndSpace(text, start, end) {
  let s = start;
  let e = end;
  while (s < e && /\s/.test(text[s])) s += 1;
  while (e > s && /\s/.test(text[e - 1])) e -= 1;
  if (e > s && text[e - 1] === '.') {
    e -= 1;
    while (e > s && /\s/.test(text[e - 1])) e -= 1;
  }
  return { start: s, end: e };
}

/**
 * Detect whether pasted text looks like the exported questions list rather than a client reply (Fix C).
 */
export function looksLikeQuestionList(replyText, openPoints = []) {
  if (typeof replyText !== 'string' || !replyText.trim()) return false;

  const hasHeading = /^\s*questions\s+for\s+the\s+client\b/im.test(replyText);
  const hasTotalBadge = /\(\s*\d+\s+total\s*\)/i.test(replyText);
  if (hasHeading || (hasTotalBadge && replyText.includes('?'))) {
    return true;
  }

  const questionTokenSets = openPoints
    .map((item) => item?.question)
    .filter((q) => typeof q === 'string' && q.trim())
    .map((q) => new Set(extractMeaningfulTokens(q)));

  if (questionTokenSets.length === 0) return false;

  const lines = replyText
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line && !QUESTION_GROUP_HEADER_RE.test(line));

  if (lines.length === 0) return false;

  let questionLineCount = 0;
  let matchedQuestionCount = 0;

  for (const line of lines) {
    if (!line.endsWith('?')) continue;
    questionLineCount += 1;
    const stripped = line.replace(/^\d{1,2}[.)]\s+/, '');
    const lineTokens = extractMeaningfulTokens(stripped);
    if (lineTokens.length === 0) continue;

    const overlapsOpenQuestion = questionTokenSets.some((qSet) => {
      if (qSet.size === 0) return false;
      let shared = 0;
      for (const tok of lineTokens) {
        if (qSet.has(tok)) shared += 1;
      }
      return shared >= 3 || shared / qSet.size >= 0.55;
    });

    if (overlapsOpenQuestion) {
      matchedQuestionCount += 1;
    }
  }

  if (matchedQuestionCount >= 2) return true;
  if (matchedQuestionCount === 1 && questionLineCount === lines.length) return true;
  return false;
}

/**
 * Find sequential numbered list markers like "1. ... 2. ... 3. ..." across lines or inline.
 */
function findNumberedMarkers(text) {
  const markers = [];
  const re = /(?:^|[\n\r;]|(?<=\s))(\d{1,2})([.)])\s+(?=\S)/g;
  let m;
  while ((m = re.exec(text)) !== null) {
    const num = Number.parseInt(m[1], 10);
    if (num < 1 || num > 99) continue;
    const atLineStart = m.index === 0 || text[m.index - 1] === '\n' || text[m.index - 1] === '\r';
    const prev = markers[markers.length - 1];
    if (atLineStart || num === 1 || (prev && num === prev.num + 1)) {
      markers.push({
        num,
        markerStart: m.index,
        contentStart: m.index + m[0].length,
        atLineStart,
      });
    }
  }

  // Keep only a valid list: either at line starts, or starting at 1, or 2+ sequential markers
  if (markers.length === 1 && !markers[0].atLineStart && markers[0].num !== 1) {
    return [];
  }
  return markers;
}

/**
 * Split a chunk into sentence / newline / refined comma clauses, inheriting an optional listNumber.
 */
function splitChunkIntoSegments(replyText, chunkStart, chunkEnd, listNumber, segments) {
  const rawRanges = [];
  let segStart = chunkStart;
  for (let i = chunkStart; i < chunkEnd; i += 1) {
    const ch = replyText[i];
    if (ch === '.') {
      const prev = replyText[i - 1] || '';
      const next = replyText[i + 1] || '';
      // Keep decimals ($1.50) and domains/abbreviations (Cal.com, Next.js, Authorize.Net) intact
      if (/\d/.test(prev) && /\d/.test(next)) continue;
      if (/[a-z]/i.test(prev) && /[a-z]/i.test(next)) continue;
    }
    if (ch === '\n' || ch === ';' || ch === '.' || ch === '!' || ch === '?') {
      rawRanges.push([segStart, i + (ch === '.' || ch === '!' || ch === '?' ? 1 : 0)]);
      segStart = i + 1;
    }
  }
  if (segStart < chunkEnd) {
    rawRanges.push([segStart, chunkEnd]);
  }

  const refined = [];
  for (const [rStart, rEnd] of rawRanges) {
    const slice = replyText.slice(rStart, rEnd);
    const parts = [];
    let pStart = 0;
    for (let idx = 0; idx < slice.length; idx += 1) {
      if (slice[idx] === ',') {
        const left = slice.slice(pStart, idx);
        const right = slice.slice(idx + 1);
        const isNumberComma = /\d$/.test(left) && /^\d/.test(right);
        const isYearComma = /\d{1,2}$/.test(left) && /^\s*\d{4}\b/.test(right);
        const isLeadWord = LEAD_CLAUSE_NO_COMMA_SPLIT_RE.test(left.trim());
        const isUncertainClausePair = isUncertainText(left) && isUncertainText(right);
        if (!isNumberComma && !isYearComma && !isLeadWord && !isUncertainClausePair && right.trim().length > 2) {
          parts.push([rStart + pStart, rStart + idx]);
          pStart = idx + 1;
        }
      }
    }
    parts.push([rStart + pStart, rEnd]);
    refined.push(...parts);
  }

  for (const [rawStart, rawEnd] of refined) {
    let start = rawStart;
    let end = rawEnd;
    while (start < end && /[\s\-*•]/.test(replyText[start])) {
      if ((replyText[start] === '-' || replyText[start] === '*') && !/\s/.test(replyText[start + 1] || '')) {
        break;
      }
      start += 1;
    }
    const sliceCheck = replyText.slice(start, end);
    const numPrefix = /^\d{1,2}[.)]\s+/.exec(sliceCheck);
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
        listNumber: listNumber ?? null,
      });
    }
  }
}

/**
 * Split reply text into non-empty segments at numbered markers, line breaks, sentence ends,
 * and semicolons, keeping exact [start, end) offsets into `replyText`.
 */
export function segmentReply(replyText) {
  if (typeof replyText !== 'string' || !replyText.trim()) return [];

  const markers = findNumberedMarkers(replyText);
  const segments = [];

  if (markers.length === 0) {
    splitChunkIntoSegments(replyText, 0, replyText.length, null, segments);
    return segments;
  }

  if (markers[0].markerStart > 0) {
    splitChunkIntoSegments(replyText, 0, markers[0].markerStart, null, segments);
  }

  for (let i = 0; i < markers.length; i += 1) {
    const marker = markers[i];
    const nextStart = i + 1 < markers.length ? markers[i + 1].markerStart : replyText.length;
    splitChunkIntoSegments(replyText, marker.contentStart, nextStart, marker.num, segments);
  }

  return segments;
}

function decisionKeyOfItem(item) {
  if (item.decisionKey) return item.decisionKey;
  if (item.id && item.id.startsWith('miss:')) return item.id.slice(5);
  return null;
}

function singleValueBucketOf(item) {
  const key = decisionKeyOfItem(item);
  if (key === 'paymentGateway') return 'paymentGateway';
  if (key === 'paymentTerms') return 'paymentTerms';
  if (key === 'budget' || (item.kind === 'budget' && key !== 'paymentTerms')) return 'budget';
  if (item.kind === 'deadline' || key === 'deadline') return 'deadline';
  if (item.kind === 'pages' || key === 'pages') return 'pages';
  if (item.kind === 'feature' && item.quote) {
    const gw = detectPaymentGatewayAnswer(item.quote, { hasTopicContext: false });
    if (gw && !gw.uncertain) return 'paymentGateway';
  }
  return null;
}

function matchesExtractorHit(openItem, hit) {
  const key = decisionKeyOfItem(openItem);
  if (key === 'paymentGateway') {
    return hit.decisionKey === 'paymentGateway';
  }
  if (key === 'paymentTerms') {
    return hit.decisionKey === 'paymentTerms';
  }
  if (key === 'support') {
    return hit.decisionKey === 'support';
  }
  if (openItem.kind === 'deadline' || key === 'deadline') {
    return hit.kind === 'deadline';
  }
  if (openItem.kind === 'budget' || key === 'budget') {
    return hit.kind === 'budget' && hit.decisionKey !== 'paymentTerms';
  }
  if (openItem.kind === 'pages' || key === 'pages') {
    return hit.kind === 'pages';
  }
  if (openItem.kind === 'deliverable' || key === 'deliverable') {
    return hit.kind === 'deliverable';
  }
  if (openItem.kind === 'feature' || key === 'features') {
    return hit.kind === 'feature' && hit.decisionKey !== 'paymentGateway';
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

function normalizeComparableValue(kindOrBucket, quote, resolved) {
  if (kindOrBucket === 'paymentGateway') {
    const gw = detectPaymentGatewayAnswer(quote || '');
    if (gw && !gw.uncertain && gw.normalized) return gw.normalized;
    return (quote || '').trim().toLowerCase().replace(/\s+/g, ' ');
  }
  if (kindOrBucket === 'deadline' && resolved && !resolved.invalid) {
    return resolved.endISO ? `${resolved.startISO}..${resolved.endISO}` : resolved.startISO;
  }
  if (kindOrBucket === 'budget') {
    const numStr = (quote || '').replace(/[^\d.]/g, '');
    return numStr || (quote || '').trim().toLowerCase();
  }
  if (kindOrBucket === 'pages') {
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

function buildSyntheticHitsForSegments(replyText, segments) {
  const syntheticConfirmed = [];
  const syntheticUnclear = [];

  for (const seg of segments) {
    const gw = detectPaymentGatewayAnswer(seg.quote);
    if (gw) {
      const start = seg.start + gw.startOffset;
      const end = seg.start + gw.endOffset;
      if (gw.uncertain) {
        syntheticUnclear.push({
          decisionKey: 'paymentGateway',
          kind: 'feature',
          quote: replyText.slice(start, end),
          start,
          end,
          segIndex: seg.index,
        });
      } else if (end > start) {
        syntheticConfirmed.push({
          kind: 'feature',
          decisionKey: 'paymentGateway',
          label: 'Payment / third-party integration',
          priority: 3,
          status: 'confirmed',
          quote: replyText.slice(start, end),
          start,
          end,
          resolved: null,
          normalized: gw.normalized,
          segIndex: seg.index,
        });
      }
    }

    const terms = detectPaymentTermsAnswer(seg.quote);
    if (terms) {
      const start = seg.start + terms.startOffset;
      const end = seg.start + terms.endOffset;
      if (terms.uncertain) {
        syntheticUnclear.push({
          decisionKey: 'paymentTerms',
          kind: 'budget',
          quote: replyText.slice(start, end),
          start,
          end,
          segIndex: seg.index,
        });
      } else if (end > start) {
        syntheticConfirmed.push({
          kind: 'budget',
          decisionKey: 'paymentTerms',
          label: 'Payment terms',
          priority: 3,
          status: 'confirmed',
          quote: replyText.slice(start, end),
          start,
          end,
          resolved: null,
          normalized: terms.normalized,
          segIndex: seg.index,
        });
      }
    }

    const sup = detectSupportAnswer(seg.quote);
    if (sup) {
      const start = seg.start + sup.startOffset;
      const end = seg.start + sup.endOffset;
      if (sup.uncertain) {
        syntheticUnclear.push({
          decisionKey: 'support',
          kind: 'other',
          quote: replyText.slice(start, end),
          start,
          end,
          segIndex: seg.index,
        });
      } else if (end > start) {
        syntheticConfirmed.push({
          kind: 'other',
          decisionKey: 'support',
          label: 'Ongoing support',
          priority: 3,
          status: 'confirmed',
          quote: replyText.slice(start, end),
          start,
          end,
          resolved: null,
          normalized: sup.normalized,
          segIndex: seg.index,
        });
      }
    }
  }

  return { syntheticConfirmed, syntheticUnclear };
}

function tryTargetSpecificSynthetic(replyText, seg, openItem) {
  const key = decisionKeyOfItem(openItem);
  if (key === 'paymentGateway') {
    const gw = detectPaymentGatewayAnswer(seg.quote, { hasTopicContext: true });
    if (!gw) return null;
    const start = seg.start + gw.startOffset;
    const end = seg.start + gw.endOffset;
    return { ...gw, quote: replyText.slice(start, end), start, end };
  }
  if (key === 'paymentTerms') {
    const terms = detectPaymentTermsAnswer(seg.quote, { hasTopicContext: true });
    if (!terms) return null;
    const start = seg.start + terms.startOffset;
    const end = seg.start + terms.endOffset;
    return { ...terms, quote: replyText.slice(start, end), start, end };
  }
  if (key === 'support') {
    const sup = detectSupportAnswer(seg.quote, { allowBareYesNo: true, hasTopicContext: true });
    if (!sup) return null;
    const start = seg.start + sup.startOffset;
    const end = seg.start + sup.endOffset;
    return { ...sup, quote: replyText.slice(start, end), start, end };
  }
  return null;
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
  const orderedOpenPoints = sortQuestions(openPoints);

  if (existingReplies.some((r) => r.id === replyId)) {
    return {
      replyId,
      replyText,
      receivedOn,
      alreadyMerged: true,
      isQuestionList: false,
      error: '',
      segments: [],
      changes: [],
      vagueNoChange: [],
      conflicts: [],
      possible: [],
      unmatched: [],
      summary: { answered: 0, total: openPoints.length },
    };
  }

  if (looksLikeQuestionList(replyText, openPoints)) {
    return {
      replyId,
      replyText,
      receivedOn,
      alreadyMerged: false,
      isQuestionList: true,
      error: QUESTION_LIST_ERROR_MESSAGE,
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
  const { syntheticConfirmed, syntheticUnclear } = buildSyntheticHitsForSegments(replyText, segments);

  const rawConfirmed = extractConfirmedItems(replyText);
  const rawUnclear = extractUnclearItems(replyText, dictionary);
  const resolvedHits = dedupeAndResolveOverlaps([...rawConfirmed, ...rawUnclear]).map((hit) => {
    if (hit.status === 'confirmed' && hit.kind === 'deadline') {
      const resolved = resolveDate(hit.quote, receivedOn);
      if (resolved && resolved.invalid) {
        return { ...hit, status: 'unclear', resolved: null, invalidDate: true };
      }
      return { ...hit, resolved };
    }
    return hit;
  });

  const baseConfirmedHits = resolvedHits.filter((h) => h.status === 'confirmed');
  const unclearHits = resolvedHits.filter((h) => {
    if (h.status !== 'unclear') return false;
    // Do not let payment split tokens like "30/40/30" falsely turn deadline into Unclear as invalid dates
    if (
      h.invalidDate &&
      syntheticConfirmed.some(
        (syn) => syn.decisionKey === 'paymentTerms' && h.start < syn.end && syn.start < h.end,
      )
    ) {
      return false;
    }
    return true;
  });

  // Combine extracted confirmed hits + synthetic reply-specific hits (avoiding double-counting same range)
  const confirmedHits = [...baseConfirmedHits];
  for (const syn of syntheticConfirmed) {
    const dupIndex = confirmedHits.findIndex(
      (h) => h.kind === syn.kind && h.start <= syn.start && h.end >= syn.end,
    );
    if (dupIndex >= 0) {
      if (syn.decisionKey && !confirmedHits[dupIndex].decisionKey) {
        confirmedHits[dupIndex] = { ...confirmedHits[dupIndex], decisionKey: syn.decisionKey };
      }
    } else {
      confirmedHits.push(syn);
    }
  }

  const changes = [];
  const vagueNoChange = [];
  const conflicts = [];
  const possible = [];
  const matchedSegmentIndices = new Set();
  const matchedHitKeySet = new Set();
  const conflictedHitKeys = new Set();
  const handledOpenItemIds = new Set();

  function hitKeyOf(hit) {
    return `${hit.kind}:${hit.decisionKey || ''}:${hit.start}:${hit.end}`;
  }

  function markSegmentMatched(start, end) {
    for (const seg of segments) {
      if (seg.start < end && start < seg.end) {
        matchedSegmentIndices.add(seg.index);
      }
    }
  }

  // 1. Check single-value Confirmed items in existing state for conflicts against specific reply hits
  const singleConfirmed = items.filter((item) => item.status === 'confirmed' && singleValueBucketOf(item) !== null);
  const conflictedItemIds = new Set();

  for (const existing of singleConfirmed) {
    const bucket = singleValueBucketOf(existing);
    const matchingHit = confirmedHits.find((h) => {
      if (bucket === 'paymentGateway') return h.decisionKey === 'paymentGateway';
      if (bucket === 'paymentTerms') return h.decisionKey === 'paymentTerms';
      if (bucket === 'budget') return h.kind === 'budget' && h.decisionKey !== 'paymentTerms';
      return h.kind === bucket;
    });
    if (!matchingHit) continue;
    markSegmentMatched(matchingHit.start, matchingHit.end);

    const earlierVal = normalizeComparableValue(bucket, existing.quote, existing.resolved);
    const proposedVal = normalizeComparableValue(bucket, matchingHit.quote, matchingHit.resolved);

    if (earlierVal !== proposedVal) {
      conflictedItemIds.add(existing.id);
      conflictedHitKeys.add(hitKeyOf(matchingHit));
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
    } else if (bucket === 'paymentGateway' || bucket === 'paymentTerms') {
      matchedHitKeySet.add(hitKeyOf(matchingHit));
    }
  }

  // 2. Pass A: Map explicitly numbered reply items ("1. ... 2. ... 3. ...") to ordered open questions
  for (const seg of segments) {
    if (!seg.listNumber || seg.listNumber < 1 || seg.listNumber > orderedOpenPoints.length) {
      continue;
    }
    const targetItem = orderedOpenPoints[seg.listNumber - 1];
    if (!targetItem || handledOpenItemIds.has(targetItem.id) || conflictedItemIds.has(targetItem.id)) {
      continue;
    }

    const segConfirmed = confirmedHits.filter((c) => c.start >= seg.start && c.end <= seg.end);
    const segUnclear = unclearHits.find((u) => u.start >= seg.start && u.end <= seg.end);

    // If this numbered segment carries a strong specific hit for a DIFFERENT open point, skip Pass A
    // and let topic-based matching assign it accurately.
    const hitsTarget = segConfirmed.find((hit) => matchesExtractorHit(targetItem, hit));
    const targetSynthetic = tryTargetSpecificSynthetic(replyText, seg, targetItem);
    const hitsDifferentSpecific =
      !hitsTarget &&
      !targetSynthetic &&
      segConfirmed.some((hit) =>
        orderedOpenPoints.some((other) => other.id !== targetItem.id && matchesExtractorHit(other, hit)),
      );
    if (hitsDifferentSpecific) continue;

    const cleanRange = trimRangePeriodAndSpace(replyText, seg.start, seg.end);
    const cleanQuote = replyText.slice(cleanRange.start, cleanRange.end) || seg.quote;

    if ((targetSynthetic && targetSynthetic.uncertain) || (isUncertainText(seg.quote) && segConfirmed.length === 0) || (segUnclear && segConfirmed.length === 0 && !targetSynthetic)) {
      const unclearQuote = segUnclear ? segUnclear.quote : targetSynthetic ? targetSynthetic.quote : cleanQuote;
      const uStart = segUnclear ? segUnclear.start : targetSynthetic ? targetSynthetic.start : cleanRange.start;
      const uEnd = segUnclear ? segUnclear.end : targetSynthetic ? targetSynthetic.end : cleanRange.end;
      markSegmentMatched(seg.start, seg.end);
      handledOpenItemIds.add(targetItem.id);
      vagueNoChange.push({
        itemId: targetItem.id,
        label: targetItem.label,
        previousStatus: targetItem.status,
        nextStatus: 'unclear',
        quote: unclearQuote,
        start: uStart,
        end: uEnd,
        matchedByNumber: seg.listNumber,
      });
      continue;
    }

    if (targetSynthetic && !targetSynthetic.uncertain) {
      markSegmentMatched(seg.start, seg.end);
      for (const h of segConfirmed) {
        if (matchesExtractorHit(targetItem, h)) {
          matchedHitKeySet.add(hitKeyOf(h));
        }
      }
      handledOpenItemIds.add(targetItem.id);
      changes.push({
        itemId: targetItem.id,
        kind: targetItem.kind,
        label: targetItem.label,
        previousStatus: targetItem.status,
        quote: targetSynthetic.quote,
        start: targetSynthetic.start,
        end: targetSynthetic.end,
        resolved: null,
        matchedByNumber: seg.listNumber,
      });
      continue;
    }

    if (isSpecificOpenItem(targetItem) && hitsTarget) {
      markSegmentMatched(seg.start, seg.end);
      matchedHitKeySet.add(hitKeyOf(hitsTarget));
      handledOpenItemIds.add(targetItem.id);
      changes.push({
        itemId: targetItem.id,
        kind: targetItem.kind,
        label: targetItem.label,
        previousStatus: targetItem.status,
        quote: hitsTarget.quote,
        start: hitsTarget.start,
        end: hitsTarget.end,
        resolved: hitsTarget.resolved || null,
        matchedByNumber: seg.listNumber,
      });
      continue;
    }

    // Non-specific numbered item -> propose as Possible for user verification
    markSegmentMatched(seg.start, seg.end);
    handledOpenItemIds.add(targetItem.id);
    possible.push({
      itemId: targetItem.id,
      label: targetItem.label,
      segmentQuote: cleanQuote,
      quote: cleanQuote,
      start: cleanRange.start,
      end: cleanRange.end,
      matchedByNumber: seg.listNumber,
      matchReason: `Matched by number (#${seg.listNumber})`,
    });
  }

  // 3. Pass B: Match remaining open points (Missing and Unclear) by extractors, uncertainty, or topics
  for (const openItem of orderedOpenPoints) {
    if (handledOpenItemIds.has(openItem.id)) continue;
    const key = decisionKeyOfItem(openItem);

    // 3a. Check uncertain synthetic hit for this key first so e.g. "Maybe support, we will decide later" never confirms
    const matchingSynthUnclear = syntheticUnclear.find((u) => u.decisionKey === key);
    if (matchingSynthUnclear) {
      markSegmentMatched(matchingSynthUnclear.start, matchingSynthUnclear.end);
      handledOpenItemIds.add(openItem.id);
      vagueNoChange.push({
        itemId: openItem.id,
        label: openItem.label,
        previousStatus: openItem.status,
        nextStatus: 'unclear',
        quote: matchingSynthUnclear.quote,
        start: matchingSynthUnclear.start,
        end: matchingSynthUnclear.end,
      });
      continue;
    }

    // 3b. Try specific extractor hit when decision supports specific answers
    const specificHit = isSpecificOpenItem(openItem)
      ? confirmedHits.find(
          (hit) =>
            !matchedHitKeySet.has(hitKeyOf(hit)) &&
            !conflictedHitKeys.has(hitKeyOf(hit)) &&
            matchesExtractorHit(openItem, hit),
        )
      : null;

    if (specificHit) {
      matchedHitKeySet.add(hitKeyOf(specificHit));
      if (typeof specificHit.segIndex === 'number') {
        matchedSegmentIndices.add(specificHit.segIndex);
      } else {
        markSegmentMatched(specificHit.start, specificHit.end);
      }
      handledOpenItemIds.add(openItem.id);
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

    // 3c. Check topic-only or vague segment match
    const keywords =
      openItem.source === 'dictionary' && openItem.triggerKeyword
        ? [openItem.triggerKeyword]
        : REPLY_TOPIC_KEYWORDS[key] || REPLY_TOPIC_KEYWORDS[openItem.kind] || [];

    let matchedVague = null;
    if (openItem.status === 'unclear' && openItem.quote) {
      matchedVague = unclearHits.find(
        (u) =>
          u.quote.toLowerCase() === openItem.quote.toLowerCase() ||
          (u.kind === openItem.kind && u.kind !== 'other'),
      );
    }

    if (!matchedVague && keywords.length > 0) {
      for (const seg of segments) {
        const kwHit = findTopicKeywordHit(seg.quote, keywords);
        const segUnclear = unclearHits.find((u) => u.start >= seg.start && u.end <= seg.end);
        const segConfirmed = confirmedHits.find((c) => c.start >= seg.start && c.end <= seg.end);
        if ((kwHit || openItem.kind === 'deadline') && segUnclear && !segConfirmed) {
          matchedVague = segUnclear;
          break;
        }
        if (kwHit && isUncertainText(seg.quote) && !segConfirmed) {
          matchedVague = { quote: seg.quote, start: seg.start, end: seg.end };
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
      handledOpenItemIds.add(openItem.id);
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

    // 3d. For non-specific topic-only decisions, check topic keywords -> goes to `possible`
    if (!isSpecificOpenItem(openItem) && keywords.length > 0) {
      for (const seg of segments) {
        const kwHit = findTopicKeywordHit(seg.quote, keywords);
        if (kwHit) {
          const segUnclear = unclearHits.find((u) => u.start >= seg.start && u.end <= seg.end);
          if (segUnclear || isUncertainText(seg.quote)) {
            markSegmentMatched(seg.start, seg.end);
            handledOpenItemIds.add(openItem.id);
            vagueNoChange.push({
              itemId: openItem.id,
              label: openItem.label,
              previousStatus: openItem.status,
              nextStatus: 'unclear',
              quote: segUnclear ? segUnclear.quote : seg.quote,
              start: segUnclear ? segUnclear.start : seg.start,
              end: segUnclear ? segUnclear.end : seg.end,
            });
          } else {
            markSegmentMatched(seg.start, seg.end);
            handledOpenItemIds.add(openItem.id);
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

  // 4. Fallback: match remaining unmatched segments to remaining open questions by question-keyword overlap
  for (const seg of segments) {
    if (matchedSegmentIndices.has(seg.index)) continue;
    if (isUncertainText(seg.quote)) continue;
    const hasUnclearOnly = unclearHits.some((u) => u.start >= seg.start && u.end <= seg.end);
    if (hasUnclearOnly) continue;

    let bestItem = null;
    let bestScore = 0;
    for (const openItem of orderedOpenPoints) {
      if (handledOpenItemIds.has(openItem.id)) continue;
      const score = scoreQuestionOverlap(openItem, seg.quote);
      if (score > bestScore) {
        bestScore = score;
        bestItem = openItem;
      }
    }

    if (bestItem && bestScore > 0) {
      const cleanRange = trimRangePeriodAndSpace(replyText, seg.start, seg.end);
      const cleanQuote = replyText.slice(cleanRange.start, cleanRange.end) || seg.quote;
      markSegmentMatched(seg.start, seg.end);
      handledOpenItemIds.add(bestItem.id);
      possible.push({
        itemId: bestItem.id,
        label: bestItem.label,
        segmentQuote: cleanQuote,
        quote: cleanQuote,
        start: cleanRange.start,
        end: cleanRange.end,
        matchType: 'suggested',
        matchReason: 'Suggested match',
      });
    }
  }

  // 5. Add new multi-value Confirmed hits that don't duplicate existing Confirmed items or handled hits
  const MULTI_VALUE_KINDS = new Set(['deliverable', 'feature', 'constraint', 'platform', 'format']);
  for (const hit of confirmedHits) {
    const hKey = hitKeyOf(hit);
    if (matchedHitKeySet.has(hKey) || conflictedHitKeys.has(hKey) || !MULTI_VALUE_KINDS.has(hit.kind)) {
      continue;
    }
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
      decisionKey: hit.decisionKey || null,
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
  for (const u of syntheticUnclear) {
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
    isQuestionList: false,
    error: '',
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
  if (!state || !preview || preview.alreadyMerged || preview.isQuestionList) {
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
      const hasVague =
        isUncertainText(seg.quote) ||
        replyUnclearItems.some((u) => u.start >= seg.start && u.end <= seg.end);
      const hasSpecific = replyConfirmedItems.some((c) => c.start >= seg.start && c.end <= seg.end);
      manualByItemId.set(choice.itemId, {
        segment: seg,
        isVagueOnly: (hasVague || isUncertainText(seg.quote)) && !hasSpecific,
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
          quote: conflict.proposed.quote,
          start: null,
          end: null,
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
        quote: item.quote ?? vague.quote,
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
      decisionKey: change.decisionKey || null,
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
        quote: conflict.proposed.quote,
        start: null,
        end: null,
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
