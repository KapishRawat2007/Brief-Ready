import { formatFullDateUTC, parseReferenceDate } from './dateResolver.js';
import { PLACEHOLDER, sortQuestions } from './utils.js';

export const BRIEF_HEADINGS = [
  'Project',
  'Deliverables',
  'Features',
  'Constraints',
  'Deadline',
  'Budget',
  'Responsibilities and content',
  'Definition of done',
  'Needs clarification',
];

export const BRIEF_FOOTER =
  "Draft generated from the client's request. Items marked To be confirmed were not stated. Calculated dates were worked out by BriefReady and need confirmation.";

export const QUESTION_GROUP_TITLES = [
  'Scope and deadline',
  'Content and delivery',
  'Other details',
];

function listConfirmedEntries(items, kinds) {
  const kindSet = new Set(kinds);
  const seen = new Set();
  const entries = [];
  for (const item of items) {
    if (item.status !== 'confirmed' || !kindSet.has(item.kind) || !item.quote) continue;
    const isFromReply = Array.isArray(item.evidence) && item.evidence.length > 0;
    const display = isFromReply ? `${item.quote} (Client reply)` : item.quote;
    const key = display.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    entries.push(display);
  }
  return entries;
}

function formatLineOrPlaceholder(items, kinds) {
  const quotes = listConfirmedEntries(items, kinds);
  return quotes.length > 0 ? quotes.join(', ') : PLACEHOLDER;
}

function formatDeadlineLines(items, referenceDate) {
  const deadlines = items.filter(
    (item) => item.status === 'confirmed' && item.kind === 'deadline' && item.quote,
  );
  if (deadlines.length === 0) {
    return [`Deadline: ${PLACEHOLDER}`];
  }

  const parsedRef = parseReferenceDate(referenceDate);
  const refDisplay = parsedRef ? formatFullDateUTC(parsedRef) : null;
  const lines = [];

  for (const item of deadlines) {
    const isFromReply = Array.isArray(item.evidence) && item.evidence.length > 0;
    const sourceSuffix = isFromReply ? ' (Client reply)' : '';
    if (item.resolved && !item.resolved.invalid) {
      lines.push(`Deadline: "${item.quote}" (client's words)${sourceSuffix}`);
      const basisClause = refDisplay
        ? `from request received on ${refDisplay}`
        : item.resolved.basis;
      const confirmSuffix = item.resolved.assumption || item.resolved.inPast
        ? ' Confirm with client.'
        : '';
      lines.push(`  Calculated: ${item.resolved.display} (${basisClause}).${confirmSuffix}`);
    } else {
      lines.push(`Deadline: ${item.quote}${sourceSuffix}`);
    }
  }

  return lines;
}

/**
 * Build the editable plain-text brief from Confirmed items only.
 * Unclear terms appear verbatim under "Needs clarification".
 * Every unresolved field reads "To be confirmed".
 */
export function buildBrief(items, referenceDate = null) {
  const deliverables = listConfirmedEntries(items, ['deliverable']);
  const pages = listConfirmedEntries(items, ['pages']);
  const projectParts = [...deliverables, ...pages];
  const projectLine = projectParts.length > 0 ? projectParts.join(' — ') : PLACEHOLDER;

  const unclearQuotes = Array.from(
    new Set(
      items
        .filter((item) => item.status === 'unclear' && item.quote)
        .map((item) => `"${item.quote}"`),
    ),
  );

  const otherReplyEntries = Array.from(
    new Set(
      items
        .filter(
          (item) =>
            item.status === 'confirmed' &&
            item.kind === 'other' &&
            item.quote &&
            (item.decisionKey === 'support' ||
              (Array.isArray(item.evidence) && item.evidence.length > 0)),
        )
        .map((item) => {
          const isFromReply = Array.isArray(item.evidence) && item.evidence.length > 0;
          return isFromReply ? `${item.quote} (Client reply)` : item.quote;
        }),
    ),
  );

  const lines = [
    `Project: ${projectLine}`,
    `Deliverables: ${formatLineOrPlaceholder(items, ['deliverable', 'pages'])}`,
    `Features: ${formatLineOrPlaceholder(items, ['feature'])}`,
    `Constraints: ${formatLineOrPlaceholder(items, ['constraint', 'platform', 'format'])}`,
    ...formatDeadlineLines(items, referenceDate),
    `Budget: ${formatLineOrPlaceholder(items, ['budget'])}`,
    `Responsibilities and content: ${formatLineOrPlaceholder(items, ['responsibility', 'content'])}`,
    `Definition of done: ${formatLineOrPlaceholder(items, ['done'])}`,
    ...(otherReplyEntries.length > 0
      ? [`Support and other details: ${otherReplyEntries.join(', ')}`]
      : []),
    `Needs clarification: ${unclearQuotes.length > 0 ? unclearQuotes.join(', ') : 'None flagged'}`,
    '',
    BRIEF_FOOTER,
  ];

  return lines.join('\n');
}

/**
 * Build an editable plain-text checklist from Confirmed deliverables, features, constraints,
 * and deadlines with calculated dates ONLY. Never includes Unclear or Missing items.
 */
export function buildChecklist(items) {
  const checklistKinds = new Set(['deliverable', 'feature', 'constraint']);
  const seen = new Set();
  const lines = [];

  for (const item of items) {
    if (item.status !== 'confirmed' || !item.quote) continue;
    const isFromReply = Array.isArray(item.evidence) && item.evidence.length > 0;
    const sourceSuffix = isFromReply ? ' (Client reply)' : '';

    if (checklistKinds.has(item.kind)) {
      const key = `${item.kind}:${item.quote.toLowerCase()}`;
      if (seen.has(key)) continue;
      seen.add(key);
      lines.push(`- [ ] ${item.label}: ${item.quote}${sourceSuffix}`);
    } else if (item.kind === 'deadline' && item.resolved && !item.resolved.invalid) {
      const key = `deadline:${item.quote.toLowerCase()}`;
      if (seen.has(key)) continue;
      seen.add(key);
      lines.push(`- [ ] Deliver by "${item.quote}" (Calculated: ${item.resolved.display})${sourceSuffix}`);
    }
  }

  if (lines.length === 0) {
    return 'No confirmed deliverables yet (To be confirmed)';
  }

  return lines.join('\n');
}

const QUESTION_GROUPS = [
  { priority: 1, title: QUESTION_GROUP_TITLES[0] },
  { priority: 2, title: QUESTION_GROUP_TITLES[1] },
  { priority: 3, title: QUESTION_GROUP_TITLES[2] },
];

/**
 * Build an uncapped, grouped plain-text question list from EVERY Unclear item,
 * EVERY Missing item, and EVERY calculated date needing confirmation.
 * Continuous numbering across groups.
 */
export function buildQuestions(items) {
  const ordered = sortQuestions(items);
  if (ordered.length === 0) {
    return 'No open questions.';
  }

  const lines = [`Questions for the client (${ordered.length} total)`];
  let number = 1;

  for (const group of QUESTION_GROUPS) {
    const groupItems = ordered.filter((item) => item.priority === group.priority);
    if (groupItems.length === 0) continue;

    lines.push('', group.title);
    for (const item of groupItems) {
      lines.push(`${number}. ${item.question}`);
      number += 1;
    }
  }

  return lines.join('\n');
}
