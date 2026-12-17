import { buildUnicodeWordRegex } from './dictionary.js';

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
  paymentGateway: ['stripe', 'razorpay', 'paypal', 'paytm', 'cashfree', 'calendly', 'gateway', 'third-party'],
  audience: ['audience', 'users', 'customers', 'visitors', 'clients', 'target'],
  language: ['language', 'languages', 'english', 'hindi', 'multilingual', 'bilingual'],
  hosting: ['hosting', 'host', 'domain', 'deploy', 'deployment', 'vercel', 'netlify', 'cpanel', 'aws'],
  revisions: ['revision', 'revisions', 'rounds', 'edits', 'changes'],
  approver: ['approve', 'approver', 'approves', 'contact', 'poc', 'point of contact', 'sign off'],
  paymentTerms: ['milestone', 'milestones', 'upfront', 'advance', 'deposit', 'installment', 'terms', 'payment terms'],
  support: ['support', 'maintenance', 'retainer', 'amc', 'post-launch', 'after delivery'],
};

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
