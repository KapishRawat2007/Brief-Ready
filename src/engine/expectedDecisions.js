const WEB_OR_APP_RE = /\b(?:website|web site|site|landing page|web app|web application|mobile app|android app|ios app|app|application|online store|storefront)\b/i;
const WEBSITE_RE = /\b(?:website|web site|site|landing page|online store|storefront|web app|web application)\b/i;
const LANDING_PAGE_RE = /\blanding page\b/i;
const MULTI_PAGE_WEB_RE = /\b(?:website|web site|site|web app|web application|mobile app|android app|ios app|app|application|online store|storefront)\b/i;
const DESIGN_RE = /\b(?:logo|poster|flyer|brochure|banner|ui design|brand identity|wireframe|mockup|prototype|thumbnail|pitch deck)\b/i;
const CONTENT_INVOLVED_RE = /\b(?:website|web site|site|landing page|web app|mobile app|app|poster|flyer|brochure|banner|video|presentation|pitch deck|blog|article|report|newsletter|copy|text|images|photos|content)\b/i;
const HOSTING_MENTIONED_RE = /\b(?:hosting|domain|vercel|netlify|cpanel|aws|cloudflare|godaddy|namecheap|self-hosted)\b/i;
const REVISIONS_MENTIONED_RE = /\b(?:revisions?|rounds? of changes|edits included)\b/i;

function hasConfirmedKind(items, kind) {
  return items.some((item) => item.status === 'confirmed' && item.kind === kind);
}

function hasAnyKind(items, kind) {
  return items.some((item) => item.kind === kind);
}

// Expected decisions from PRD FR-5.
// Do not add a Missing item when an Unclear item already covers the same decision kind.
export const EXPECTED_DECISIONS = [
  {
    kind: 'deliverable',
    label: 'What exactly is to be delivered',
    priority: 1,
    question: 'What exact deliverable do you need (for example website, app, logo, or article)?',
    shouldAsk: (_text, items) => !hasAnyKind(items, 'deliverable'),
  },
  {
    kind: 'pages',
    label: 'Number of pages / screens',
    priority: 1,
    question: 'How many pages or screens are needed, and what should each one be?',
    shouldAsk: (text, items) => {
      const hasWebOrApp = WEB_OR_APP_RE.test(text);
      const isLandingOnly = LANDING_PAGE_RE.test(text) && !/\b(?:website|web site|app|application|storefront|online store)\b/i.test(text);
      return hasWebOrApp && !isLandingOnly && MULTI_PAGE_WEB_RE.test(text) && !hasAnyKind(items, 'pages');
    },
  },
  {
    kind: 'feature',
    label: 'Features / functionality',
    priority: 1,
    question: 'Which specific features or functionality must be included?',
    shouldAsk: (text, items) => WEB_OR_APP_RE.test(text) && !hasAnyKind(items, 'feature'),
  },
  {
    kind: 'deadline',
    label: 'Deadline',
    priority: 1,
    question: 'What is your target deadline or launch date?',
    shouldAsk: (_text, items) => !hasAnyKind(items, 'deadline'),
  },
  {
    kind: 'content',
    label: 'Content provider (text, images)',
    priority: 2,
    question: 'Who will provide the text, images, and other content?',
    shouldAsk: (text, items) =>
      CONTENT_INVOLVED_RE.test(text) &&
      !hasConfirmedKind(items, 'responsibility') &&
      !hasAnyKind(items, 'content'),
  },
  {
    kind: 'done',
    label: 'Definition of done',
    priority: 2,
    question: 'How will we both agree that the project is finished and ready for sign-off?',
    shouldAsk: (_text, items) => !hasAnyKind(items, 'done'),
  },
  {
    kind: 'budget',
    label: 'Budget',
    priority: 2,
    question: 'What is your budget or budget range for this project?',
    shouldAsk: (_text, items) => !hasAnyKind(items, 'budget'),
  },
  {
    kind: 'design',
    label: 'Branding / design references',
    priority: 3,
    question: 'Do you have brand guidelines, colours, or 1 to 2 design references to follow?',
    shouldAsk: (text, items) =>
      (WEB_OR_APP_RE.test(text) || DESIGN_RE.test(text)) &&
      !hasAnyKind(items, 'design'),
  },
  {
    kind: 'other',
    label: 'Number of revision rounds',
    priority: 3,
    question: 'How many rounds of revisions should be included?',
    shouldAsk: (text) => !REVISIONS_MENTIONED_RE.test(text),
  },
  {
    kind: 'other',
    label: 'Hosting / domain',
    priority: 3,
    question: 'Do you already have a domain and hosting, or do those need to be set up?',
    shouldAsk: (text) => WEBSITE_RE.test(text) && !HOSTING_MENTIONED_RE.test(text),
  },
  {
    kind: 'other',
    label: 'Target audience',
    priority: 3,
    question: 'Who is the primary target audience for this project?',
    shouldAsk: (text, items) =>
      (WEB_OR_APP_RE.test(text) || CONTENT_INVOLVED_RE.test(text)) &&
      !items.some((item) => item.status === 'confirmed' && item.label === 'Target audience'),
  },
];

/**
 * Evaluate expected decisions against current Confirmed and Unclear items,
 * returning Missing items (always null quote and offsets).
 */
export function detectMissingDecisions(text, existingItems) {
  const missing = [];

  for (const rule of EXPECTED_DECISIONS) {
    if (rule.shouldAsk(text, existingItems)) {
      missing.push({
        kind: rule.kind,
        status: 'missing',
        label: rule.label,
        quote: null,
        start: null,
        end: null,
        priority: rule.priority,
        question: rule.question,
      });
    }
  }

  return missing;
}
