import { buildUnicodeWordRegex } from './dictionary.js';

export const QUESTION_LIST_ERROR_MESSAGE =
  "This looks like the list of questions, not the client's answers. Paste the client's reply instead.";

// Decisions whose reply answers can be auto-matched as specific Confirmed items (PRD RM-3).
export const SPECIFIC_DECISION_KEYS = new Set([
  'deliverable',
  'pages',
  'features',
  'deadline',
  'platform',
  'contentProvider',
  'deliveryFormat',
  'done',
  'budget',
  'paymentGateway',
  'paymentTerms',
  'support',
]);

// Single-value kinds where a different specific answer triggers a contradiction (PRD RM-7).
export const SINGLE_VALUE_KINDS = new Set(['deadline', 'budget', 'pages']);

// Topic keyword maps for reply matching (one list per decisionKey).
export const REPLY_TOPIC_KEYWORDS = {
  deliverable: ['website', 'app', 'landing page', 'logo', 'brochure', 'poster', 'video', 'article', 'deliverable'],
  pages: ['page', 'pages', 'screen', 'screens', 'home', 'about', 'contact', 'services', 'pricing'],
  features: ['feature', 'features', 'functionality', 'login', 'form', 'payment', 'dashboard', 'search', 'booking'],
  deadline: ['deadline', 'launch', 'deliver', 'due', 'date', 'timeline', 'schedule', 'finish'],
  platform: ['platform', 'tech', 'technology', 'stack', 'react', 'wordpress', 'shopify', 'webflow', 'android', 'ios'],
  contentProvider: ['content', 'text', 'copy', 'images', 'photos', 'assets', 'provide', 'supply', 'send'],
  contentVolume: ['words', 'word count', 'posts', 'articles', 'items', 'slides', 'length', 'how many'],
  deliveryFormat: ['format', 'file', 'files', 'source files', 'pdf', 'png', 'svg', 'mp4', 'figma', 'docx'],
  videoLength: ['seconds', 'minutes', 'min', 'duration', 'length', 'videos'],
  done: ['done', 'sign-off', 'sign off', 'approval', 'approved', 'complete', 'accepted'],
  budget: ['budget', 'cost', 'price', 'rate', 'fee', 'rs', 'inr', 'usd', 'pay'],
  branding: ['brand', 'branding', 'logo', 'colors', 'colours', 'guidelines', 'reference', 'examples', 'example'],
  devices: ['mobile', 'desktop', 'tablet', 'responsive', 'browser', 'browsers', 'devices'],
  paymentGateway: [
    'stripe',
    'razorpay',
    'paypal',
    'payu',
    'paytm',
    'cashfree',
    'upi',
    'calendly',
    'cal.com',
    'shopify',
    'woocommerce',
    'braintree',
    'instamojo',
    'phonepe',
    'gpay',
    'google pay',
    'apple pay',
    'gateway',
    'third-party',
    'cash on delivery',
    'no online payment',
  ],
  audience: ['audience', 'users', 'customers', 'visitors', 'clients', 'target'],
  language: ['language', 'languages', 'english', 'hindi', 'multilingual', 'bilingual'],
  hosting: ['hosting', 'host', 'domain', 'deploy', 'deployment', 'vercel', 'netlify', 'cpanel', 'aws'],
  revisions: ['revision', 'revisions', 'rounds', 'edits', 'changes'],
  approver: ['approve', 'approver', 'approves', 'contact', 'poc', 'point of contact', 'sign off'],
  paymentTerms: [
    'milestone',
    'milestones',
    'upfront',
    'advance',
    'deposit',
    'installment',
    'installments',
    'terms',
    'payment terms',
    'on delivery',
    'upon delivery',
    'net 15',
    'net 30',
    'monthly',
  ],
  support: ['support', 'maintenance', 'retainer', 'amc', 'post-launch', 'after delivery', 'after launch', 'maintain'],
};

const PAYMENT_GATEWAY_SERVICE_RE =
  /\b(?:Razorpay|Stripe|PayPal|PayU|Paytm|Cashfree|UPI|Calendly|Cal\.com|Shopify|WooCommerce|Braintree|Authorize\.Net|Instamojo|PhonePe|Google Pay|GPay|Apple Pay|Mollie|Klarna|Adyen|Acuity)\b|\bSquare\b/g;

const PAYMENT_GATEWAY_SERVICE_CI_RE =
  /\b(?:Razorpay|Stripe|PayPal|PayU|Paytm|Cashfree|UPI|Calendly|Cal\.com|Shopify|WooCommerce|Braintree|Authorize\.Net|Instamojo|PhonePe|Google Pay|GPay|Apple Pay|Mollie|Klarna|Adyen|Acuity)\b/gi;

const PAYMENT_GATEWAY_NONE_RE =
  /\b(?:no\s+online\s+payments?|cash\s+on\s+delivery|\bcod\b|no\s+payment\s+gateway(?:\s+needed)?|no\s+gateway\s+needed|no\s+third[-\s]?party\s+(?:service|integration)|none\s+needed|no\s+integration\s+needed|bank\s+transfer\s+only|offline\s+payment\s+only)\b/i;

export const UNCERTAIN_HEDGE_RE =
  /\b(?:not\s+sure(?:\s+yet)?|unsure|maybe|perhaps|might|possibly|will\s+decide\s+later|decide\s+later|will\s+let\s+you\s+know|let\s+you\s+know|\btbd\b|to\s+be\s+decided|haven'?t\s+decided|not\s+decided(?:\s+yet)?|depends)\b/i;

const STOP_WORDS = new Set([
  'the', 'a', 'an', 'is', 'are', 'was', 'were', 'do', 'does', 'did',
  'what', 'which', 'who', 'whom', 'whose', 'when', 'where', 'why', 'how',
  'will', 'would', 'should', 'could', 'can', 'you', 'your', 'we', 'our',
  'they', 'their', 'them', 'to', 'for', 'of', 'in', 'on', 'at', 'by',
  'with', 'from', 'or', 'and', 'if', 'that', 'this', 'these', 'those',
  'it', 'its', 'be', 'been', 'being', 'have', 'has', 'had', 'there',
  'any', 'some', 'yes', 'no', 'not', 'only', 'also', 'need', 'needed',
  'want', 'prefer', 'please', 'must', 'other', 'details',
  'website', 'site', 'project', 'client', 'page', 'pages', 'app',
]);

function trimTrailingPeriod(segText, endOffset) {
  let end = endOffset;
  if (end > 0 && segText[end - 1] === '.') {
    end -= 1;
  }
  while (end > 0 && /\s/.test(segText[end - 1])) {
    end -= 1;
  }
  return end;
}

export function isUncertainText(text) {
  return typeof text === 'string' && UNCERTAIN_HEDGE_RE.test(text);
}

/**
 * Detect a payment gateway or third-party booking/e-commerce service answer within a segment.
 */
export function detectPaymentGatewayAnswer(segText, { hasTopicContext = false } = {}) {
  if (typeof segText !== 'string' || !segText.trim()) return null;

  const hasGatewayContext =
    hasTopicContext ||
    /\b(?:payment|gateway|stripe|razorpay|paypal|payu|paytm|cashfree|upi|calendly|shopify|woocommerce|checkout|booking|integration|e-?commerce|ecommerce)\b/i.test(
      segText,
    );

  if (isUncertainText(segText)) {
    return hasGatewayContext
      ? { uncertain: true, startOffset: 0, endOffset: trimTrailingPeriod(segText, segText.length) }
      : null;
  }

  const matches = [];
  const csRe = new RegExp(PAYMENT_GATEWAY_SERVICE_RE.source, 'g');
  let m;
  while ((m = csRe.exec(segText)) !== null) {
    matches.push({ text: m[0], start: m.index, end: m.index + m[0].length });
  }
  if (matches.length === 0) {
    const ciRe = new RegExp(PAYMENT_GATEWAY_SERVICE_CI_RE.source, 'gi');
    while ((m = ciRe.exec(segText)) !== null) {
      matches.push({ text: m[0], start: m.index, end: m.index + m[0].length });
    }
  }

  if (matches.length > 0) {
    const first = matches[0];
    const last = matches[matches.length - 1];
    const tokens = Array.from(new Set(matches.map((x) => x.text.trim().toLowerCase()))).sort();
    return {
      uncertain: false,
      startOffset: first.start,
      endOffset: last.end,
      normalized: tokens.join('+'),
    };
  }

  const noneMatch = PAYMENT_GATEWAY_NONE_RE.exec(segText);
  if (noneMatch) {
    return {
      uncertain: false,
      startOffset: noneMatch.index,
      endOffset: noneMatch.index + noneMatch[0].length,
      normalized: 'none',
    };
  }

  return null;
}

/**
 * Detect concrete payment terms or milestone schedules within a segment.
 */
export function detectPaymentTermsAnswer(segText, { hasTopicContext = false } = {}) {
  if (typeof segText !== 'string' || !segText.trim()) return null;

  const endClean = trimTrailingPeriod(segText, segText.length);
  if (endClean <= 0) return null;
  const clean = segText.slice(0, endClean);

  const hasTermsTopic =
    hasTopicContext ||
    /\b(?:payment|terms|milestone|milestones|upfront|advance|deposit|installment|installments|delivery|retainer|billing|net\s*\d+)\b/i.test(
      clean,
    );

  if (isUncertainText(clean)) {
    return hasTermsTopic ? { uncertain: true, startOffset: 0, endOffset: endClean } : null;
  }

  const hasPercentage =
    /\b\d{1,3}\s*%/.test(clean) && !/\b\d{1,3}\s*%\s*(?:responsive|accurate|seo|faster)\b/i.test(clean);
  const hasRatioSplit = /\b\d{1,2}\s*\/\s*\d{1,2}(?:\s*\/\s*\d{1,2})+\b/.test(clean);
  const hasNetDays = /\bnet\s*(?:7|10|15|30|45|60)\b/i.test(clean);
  const hasConcreteSchedule =
    /\b(?:100%|\d+\s*%|\$\s*\d+|rs\.?\s*\d+|₹\s*\d+|in\s+advance|paid\s+upfront|upfront|advance|deposit|on\s+delivery|upon\s+delivery|monthly|bi-?weekly|weekly|installments?)\b/i.test(
      clean,
    ) && hasTermsTopic;
  const hasMilestoneCountOrSplit =
    /\bmilestones?\b/i.test(clean) &&
    /(?:\b\d+|one|two|three|four|five|%|\d+\/\d+|monthly|delivery|upfront|advance)/i.test(clean);

  if (hasPercentage || hasRatioSplit || hasNetDays || hasConcreteSchedule || hasMilestoneCountOrSplit) {
    return {
      uncertain: false,
      startOffset: 0,
      endOffset: endClean,
      normalized: clean.toLowerCase().replace(/\s+/g, ' '),
    };
  }

  return null;
}

/**
 * Detect ongoing support / maintenance answers within a segment.
 */
export function detectSupportAnswer(
  segText,
  { allowBareYesNo = false, hasTopicContext = false } = {},
) {
  if (typeof segText !== 'string' || !segText.trim()) return null;

  const endClean = trimTrailingPeriod(segText, segText.length);
  if (endClean <= 0) return null;
  const clean = segText.slice(0, endClean);

  const mentionsSupport =
    hasTopicContext ||
    /\b(?:support|maintenance|retainer|amc|post-?launch|after\s+(?:delivery|launch)|maintain)\b/i.test(
      clean,
    );

  if (isUncertainText(clean)) {
    return mentionsSupport ? { uncertain: true, startOffset: 0, endOffset: endClean } : null;
  }

  const explicitNo =
    /\b(?:no\s+(?:ongoing\s+)?(?:support|maintenance|retainer|amc)|no\s+support\s+needed(?:\s+after\s+launch)?|(?:support|maintenance)\s+not\s+needed|(?:we|i)\s+will\s+maintain\s+(?:it\s+)?ourselves|will\s+maintain\s+ourselves|self[-\s]?maintain|do\s+not\s+need\s+(?:ongoing\s+)?(?:support|maintenance)|don'?t\s+need\s+(?:ongoing\s+)?(?:support|maintenance)|not\s+needed)\b/i.test(
      clean,
    ) ||
    (allowBareYesNo && /^(?:no|nope|nah|none)(?:\b|$)/i.test(clean));

  if (explicitNo) {
    return {
      uncertain: false,
      startOffset: 0,
      endOffset: endClean,
      normalized: 'no',
    };
  }

  const hasYes = /\b(?:yes|yep|yeah|sure|definitely|absolutely)\b/i.test(clean);
  const hasDuration =
    /\b(?:\d+\s+(?:months?|years?|weeks?)\s+(?:of\s+)?(?:free\s+)?(?:ongoing\s+)?(?:support|maintenance|warranty|care)|monthly\s+retainer|annual\s+maintenance|\bamc\b|post-?launch\s+support|ongoing\s+support\s+(?:needed|required))\b/i.test(
      clean,
    );

  if (hasDuration || (hasYes && (allowBareYesNo || mentionsSupport))) {
    return {
      uncertain: false,
      startOffset: 0,
      endOffset: endClean,
      normalized: clean.toLowerCase().replace(/\s+/g, ' '),
    };
  }

  return null;
}

function normalizeToken(token) {
  let t = token.toLowerCase().replace(/[^a-z0-9]/g, '');
  if (t.length > 4 && t.endsWith('s') && !t.endsWith('ss') && !t.endsWith('tics')) {
    t = t.slice(0, -1);
  }
  return t;
}

export function extractMeaningfulTokens(text) {
  if (typeof text !== 'string' || !text.trim()) return [];
  const raw = text.toLowerCase().match(/[a-z0-9]{3,}/g) || [];
  const out = [];
  const seen = new Set();
  for (const w of raw) {
    if (STOP_WORDS.has(w)) continue;
    const norm = normalizeToken(w);
    if (!norm || norm.length < 3 || STOP_WORDS.has(norm) || seen.has(norm)) continue;
    seen.add(norm);
    out.push(norm);
  }
  return out;
}

export function scoreQuestionOverlap(openItem, segText) {
  if (!openItem || typeof segText !== 'string' || isUncertainText(segText)) return 0;
  const qTokens = new Set([
    ...extractMeaningfulTokens(openItem.question || ''),
    ...extractMeaningfulTokens(openItem.label || ''),
  ]);
  const sTokens = extractMeaningfulTokens(segText);
  if (qTokens.size === 0 || sTokens.length === 0) return 0;

  let exactMatches = 0;
  for (const st of sTokens) {
    if (qTokens.has(st)) {
      exactMatches += 1;
    }
  }
  return exactMatches >= 2 ? exactMatches : 0;
}

/**
 * Find the earliest keyword phrase matching inside `text` for a decisionKey or custom question.
 */
export function findTopicKeywordHit(text, keywords = []) {
  let best = null;
  for (const kw of keywords) {
    const regex = buildUnicodeWordRegex(kw);
    const match = regex.exec(text);
    if (match) {
      if (!best || match.index < best.start) {
        best = {
          quote: match[0],
          start: match.index,
          end: match.index + match[0].length,
        };
      }
    }
  }
  return best;
}
