import { PLACEHOLDER, sortQuestions } from './utils.js';

function listConfirmedQuotes(items, kinds) {
  const kindSet = new Set(kinds);
  const quotes = items
    .filter((item) => item.status === 'confirmed' && kindSet.has(item.kind) && item.quote)
    .map((item) => item.quote);
  return Array.from(new Set(quotes));
}

function formatLineOrPlaceholder(items, kinds) {
  const quotes = listConfirmedQuotes(items, kinds);
  return quotes.length > 0 ? quotes.join(', ') : PLACEHOLDER;
}

/**
 * Build the editable plain-text brief from Confirmed items only.
 * Unclear terms appear verbatim under "Needs clarification".
 * Every unresolved field reads "To be confirmed".
 */
export function buildBrief(items) {
  const deliverables = listConfirmedQuotes(items, ['deliverable']);
  const pages = listConfirmedQuotes(items, ['pages']);
  const projectParts = [...deliverables, ...pages];
  const projectLine = projectParts.length > 0 ? projectParts.join(' — ') : PLACEHOLDER;

  const unclearQuotes = Array.from(
    new Set(
      items
        .filter((item) => item.status === 'unclear' && item.quote)
        .map((item) => `"${item.quote}"`),
    ),
  );

  const lines = [
    `Project: ${projectLine}`,
    `Deliverables: ${formatLineOrPlaceholder(items, ['deliverable', 'pages'])}`,
    `Features: ${formatLineOrPlaceholder(items, ['feature'])}`,
    `Constraints: ${formatLineOrPlaceholder(items, ['constraint'])}`,
    `Deadline: ${formatLineOrPlaceholder(items, ['deadline'])}`,
    `Budget: ${formatLineOrPlaceholder(items, ['budget'])}`,
    `Responsibilities and content: ${formatLineOrPlaceholder(items, ['responsibility', 'content'])}`,
    `Definition of done: ${formatLineOrPlaceholder(items, ['done'])}`,
    `Needs clarification: ${unclearQuotes.length > 0 ? unclearQuotes.join(', ') : 'None flagged'}`,
    '',
    'Draft generated from the client\'s request. Items marked To be confirmed were not stated.',
  ];

  return lines.join('\n');
}

/**
 * Build an editable plain-text checklist from Confirmed deliverables, features, and constraints ONLY.
 * Never includes Unclear or Missing items.
 */
export function buildChecklist(items) {
  const checklistKinds = new Set(['deliverable', 'feature', 'constraint']);
  const seen = new Set();
  const lines = [];

  for (const item of items) {
    if (item.status !== 'confirmed' || !checklistKinds.has(item.kind) || !item.quote) {
      continue;
    }
    const key = `${item.kind}:${item.quote.toLowerCase()}`;
    if (seen.has(key)) continue;
    seen.add(key);
    lines.push(`- [ ] ${item.label}: ${item.quote}`);
  }

  if (lines.length === 0) {
    return 'No confirmed deliverables yet (To be confirmed)';
  }

  return lines.join('\n');
}

/**
 * Build up to 10 prioritised plain-text questions from Unclear and Missing items.
 */
export function buildQuestions(items) {
  const ordered = sortQuestions(items).slice(0, 10);
  if (ordered.length === 0) {
    return 'No open questions.';
  }
  return ordered.map((item, idx) => `${idx + 1}. ${item.question}`).join('\n');
}
