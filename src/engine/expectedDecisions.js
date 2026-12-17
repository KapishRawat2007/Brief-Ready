import { buildUnicodeWordRegex } from './dictionary.js';

const WEB_OR_APP_RE = /\b(?:website|web site|site|landing page|web app|web application|mobile app|android app|ios app|app|application|online store|storefront)\b/i;
const WEBSITE_OR_WEB_APP_RE = /\b(?:website|web site|site|landing page|web app|web application|online store|storefront)\b/i;
const SOFTWARE_RE = /\b(?:website|web site|site|landing page|web app|web application|mobile app|android app|ios app|app|application|online store|storefront|software|dashboard|portal)\b/i;
const LANDING_PAGE_RE = /\blanding page\b/i;
const DESIGN_OR_VIDEO_RE = /\b(?:logo|poster|flyer|brochure|banner|ui design|brand identity|wireframe|mockup|prototype|thumbnail|pitch deck|video|promo video|explainer video)\b/i;
const WRITING_OR_CONTENT_RE = /\b(?:article|articles|blog post|blog posts|case study|whitepaper|report|newsletter|product description|product descriptions|copywriting|copy|documentation|user guide|social media posts|instagram posts)\b/i;
const DESIGN_VIDEO_WRITING_RE = /\b(?:logo|poster|flyer|brochure|banner|ui design|brand identity|wireframe|mockup|prototype|thumbnail|pitch deck|video|promo video|explainer video|article|articles|blog post|blog posts|case study|whitepaper|report|newsletter|product description|product descriptions|copywriting|documentation|user guide|social media posts|instagram posts)\b/i;
const VIDEO_RE = /\b(?:video|promo video|explainer video)\b/i;
const CONTENT_INVOLVED_RE = /\b(?:website|web site|site|landing page|web app|mobile app|app|poster|flyer|brochure|banner|video|presentation|pitch deck|blog|article|report|newsletter|copy|text|images|photos|content)\b/i;
const PAYMENT_BOOKING_ECOM_RE = /\b(?:payment|payments|payment gateway|checkout|shopping cart|cart|booking|appointment booking|booking system|e-commerce|ecommerce|online store|storefront)\b/i;

const CONTENT_VOLUME_RE = /\b\d+\s*(?:words?|posts?|articles?|descriptions?|slides?|emails?|pages?|items?)\b/i;
const VIDEO_LENGTH_OR_COUNT_RE = /\b\d+\s*(?:seconds?|secs?|minutes?|mins?|videos?)\b/i;
const DEVICES_MENTIONED_RE = /\b(?:mobile-friendly|mobile friendly|mobile|responsive|desktop|tablet|browser|cross-browser)\b/i;
const PAYMENT_SERVICE_MENTIONED_RE = /\b(?:stripe|razorpay|paypal|paytm|cashfree|calendly|cal\.com|shopify|woocommerce|square)\b/i;
const LANGUAGE_MENTIONED_RE = /\b(?:english|hindi|spanish|french|german|tamil|telugu|marathi|bengali|multilingual|bilingual|language|languages)\b/i;
const HOSTING_MENTIONED_RE = /\b(?:hosting|domain|deployment|deploy|vercel|netlify|cpanel|aws|cloudflare|godaddy|namecheap|self-hosted)\b/i;
const REVISIONS_MENTIONED_RE = /\b(?:revisions?|rounds? of changes|edits included)\b/i;
const APPROVER_MENTIONED_RE = /\b(?:point of contact|poc|approver|approved by|sign-off|sign off)\b/i;
const PAYMENT_TERMS_MENTIONED_RE = /\b(?:milestone|milestones|upfront|advance|deposit|installment|payment terms|50%|net\s*\d+)\b/i;
const SUPPORT_MENTIONED_RE = /\b(?:support|maintenance|retainer|amc|after delivery|post-launch)\b/i;

function hasConfirmedKind(items, kind) {
  return items.some((item) => item.status === 'confirmed' && item.kind === kind);
}

function hasAnyKind(items, kind) {
  return items.some((item) => item.kind === kind);
}

// Expanded expected decisions from PRD FR-6.
// A decision is added only when its trigger applies to the detected project type
// and the request does not already settle it (or cover it via an Unclear item).
export const EXPECTED_DECISIONS = [
  {
    decisionKey: 'deliverable',
    kind: 'deliverable',
    label: 'What exactly is to be delivered',
    priority: 1,
    question: 'What exact deliverable do you need (for example website, app, logo, or article)?',
    shouldAsk: (_text, items) => !hasAnyKind(items, 'deliverable'),
  },
  {
    decisionKey: 'pages',
    kind: 'pages',
    label: 'Number of pages / screens',
    priority: 1,
    question: 'How many pages or screens are needed, and what should each one be?',
    shouldAsk: (text, items) => {
      const hasWebOrApp = WEB_OR_APP_RE.test(text);
      const isLandingOnly =
        LANDING_PAGE_RE.test(text) &&
        !/\b(?:website|web site|app|application|storefront|online store)\b/i.test(text);
      return hasWebOrApp && !isLandingOnly && !hasAnyKind(items, 'pages');
    },
  },
  {
    decisionKey: 'features',
    kind: 'feature',
    label: 'Features / functionality',
    priority: 1,
    question: 'Which specific features or functionality must be included?',
    shouldAsk: (text, items) => SOFTWARE_RE.test(text) && !hasAnyKind(items, 'feature'),
  },
  {
    decisionKey: 'deadline',
    kind: 'deadline',
    label: 'Deadline',
    priority: 1,
    question: 'What is your target deadline or launch date?',
    shouldAsk: (_text, items) => !hasAnyKind(items, 'deadline'),
  },
  {
    decisionKey: 'platform',
    kind: 'platform',
    label: 'Platform / technology preference',
    priority: 2,
    question: 'Which platform or technology do you prefer (or do you have no preference)?',
    shouldAsk: (text, items) => SOFTWARE_RE.test(text) && !hasAnyKind(items, 'platform'),
  },
  {
    decisionKey: 'contentProvider',
    kind: 'content',
    label: 'Content provider (text, images, logo)',
    priority: 2,
    question: 'Who will provide the text, images, logo, and other content?',
    shouldAsk: (text, items) =>
      CONTENT_INVOLVED_RE.test(text) &&
      !hasConfirmedKind(items, 'responsibility') &&
      !hasAnyKind(items, 'content'),
  },
  {
    decisionKey: 'contentVolume',
    kind: 'content',
    label: 'Content volume (word count, number of posts or items)',
    priority: 2,
    question: 'What quantity or volume is needed (such as word count, number of posts, or items)?',
    shouldAsk: (text) => WRITING_OR_CONTENT_RE.test(text) && !CONTENT_VOLUME_RE.test(text),
  },
  {
    decisionKey: 'deliveryFormat',
    kind: 'format',
    label: 'Delivery format and source files',
    priority: 2,
    question: 'Which delivery file formats and source files do you need at handover?',
    shouldAsk: (text, items) =>
      DESIGN_VIDEO_WRITING_RE.test(text) && !hasAnyKind(items, 'format'),
  },
  {
    decisionKey: 'videoLength',
    kind: 'other',
    label: 'Video length and number of videos',
    priority: 2,
    question: 'How many videos are needed and what is the target length of each?',
    shouldAsk: (text) => VIDEO_RE.test(text) && !VIDEO_LENGTH_OR_COUNT_RE.test(text),
  },
  {
    decisionKey: 'done',
    kind: 'done',
    label: 'Definition of done',
    priority: 2,
    question: 'How will we both agree that the project is finished and ready for sign-off?',
    shouldAsk: (_text, items) => !hasAnyKind(items, 'done'),
  },
  {
    decisionKey: 'budget',
    kind: 'budget',
    label: 'Budget',
    priority: 2,
    question: 'What is your budget or budget range for this project?',
    shouldAsk: (_text, items) => !hasAnyKind(items, 'budget'),
  },
  {
    decisionKey: 'branding',
    kind: 'design',
    label: 'Branding assets / design references',
    priority: 3,
    question: 'Do you have brand assets (logo, colours, guidelines) or 1 to 2 design references?',
    shouldAsk: (text, items) =>
      (WEB_OR_APP_RE.test(text) || DESIGN_OR_VIDEO_RE.test(text)) &&
      !hasAnyKind(items, 'design'),
  },
  {
    decisionKey: 'devices',
    kind: 'constraint',
    label: 'Devices and browsers (mobile, responsive)',
    priority: 3,
    question: 'Which devices and screen sizes must be supported (mobile, tablet, desktop)?',
    shouldAsk: (text) => WEB_OR_APP_RE.test(text) && !DEVICES_MENTIONED_RE.test(text),
  },
  {
    decisionKey: 'paymentGateway',
    kind: 'feature',
    label: 'Payment gateway / third-party services',
    priority: 3,
    question: 'Which payment gateway or third-party booking/e-commerce service should be integrated?',
    shouldAsk: (text) =>
      PAYMENT_BOOKING_ECOM_RE.test(text) && !PAYMENT_SERVICE_MENTIONED_RE.test(text),
  },
  {
    decisionKey: 'audience',
    kind: 'other',
    label: 'Target audience',
    priority: 3,
    question: 'Who is the primary target audience for this project?',
    shouldAsk: (text, items) =>
      (WEB_OR_APP_RE.test(text) || WRITING_OR_CONTENT_RE.test(text) || VIDEO_RE.test(text)) &&
      !items.some((item) => item.status === 'confirmed' && item.label === 'Target audience'),
  },
  {
    decisionKey: 'language',
    kind: 'other',
    label: 'Language(s)',
    priority: 3,
    question: 'Which language(s) should the content and interface support?',
    shouldAsk: (text) =>
      (WEBSITE_OR_WEB_APP_RE.test(text) || WRITING_OR_CONTENT_RE.test(text)) &&
      !LANGUAGE_MENTIONED_RE.test(text),
  },
  {
    decisionKey: 'hosting',
    kind: 'other',
    label: 'Hosting / domain / deployment',
    priority: 3,
    question: 'Do you already have a domain and hosting, or do those need to be set up?',
    shouldAsk: (text) => WEBSITE_OR_WEB_APP_RE.test(text) && !HOSTING_MENTIONED_RE.test(text),
  },
  {
    decisionKey: 'revisions',
    kind: 'other',
    label: 'Number of revision rounds',
    priority: 3,
    question: 'How many rounds of revisions should be included?',
    shouldAsk: (text) => !REVISIONS_MENTIONED_RE.test(text),
  },
  {
    decisionKey: 'approver',
    kind: 'other',
    label: 'Who approves the work (point of contact)',
    priority: 3,
    question: 'Who will be the main point of contact to review and approve the work?',
    shouldAsk: (text) => !APPROVER_MENTIONED_RE.test(text),
  },
  {
    decisionKey: 'paymentTerms',
    kind: 'budget',
    label: 'Payment terms / milestones',
    priority: 3,
    question: 'What payment terms or milestone schedule do you prefer?',
    shouldAsk: (text) => !PAYMENT_TERMS_MENTIONED_RE.test(text),
  },
  {
    decisionKey: 'support',
    kind: 'other',
    label: 'Support or maintenance after delivery',
    priority: 3,
    question: 'Will you need ongoing support or maintenance after delivery?',
    shouldAsk: (text) => WEB_OR_APP_RE.test(text) && !SUPPORT_MENTIONED_RE.test(text),
  },
];

/**
 * Evaluate expected decisions and custom dictionary questions against current items,
 * returning Missing items (always null quote, offsets, and resolved).
 */
export function detectMissingDecisions(text, existingItems, dictionary = null) {
  const missing = [];

  for (const rule of EXPECTED_DECISIONS) {
    if (rule.shouldAsk(text, existingItems)) {
      missing.push({
        id: `miss:${rule.decisionKey}`,
        decisionKey: rule.decisionKey,
        kind: rule.kind,
        status: 'missing',
        label: rule.label,
        quote: null,
        start: null,
        end: null,
        priority: rule.priority,
        question: rule.question,
        resolved: null,
        source: 'request',
      });
    }
  }

  for (const cq of dictionary?.customQuestions || []) {
    const keywords = Array.isArray(cq.triggerKeywords) ? cq.triggerKeywords : [];
    let matchedKeyword = null;
    for (const kw of keywords) {
      const regex = buildUnicodeWordRegex(kw);
      const match = regex.exec(text);
      if (match) {
        matchedKeyword = match[0];
        break;
      }
    }

    if (matchedKeyword) {
      missing.push({
        id: `dict:${cq.id}`,
        decisionKey: `dict:${cq.id}`,
        kind: 'other',
        status: 'missing',
        label: cq.question,
        quote: null,
        start: null,
        end: null,
        priority: cq.priority === 1 || cq.priority === 2 || cq.priority === 3 ? cq.priority : 2,
        question: cq.question,
        resolved: null,
        source: 'dictionary',
        triggerKeyword: matchedKeyword,
      });
    }
  }

  return missing;
}
