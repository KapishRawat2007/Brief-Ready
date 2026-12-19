import { runPattern } from './utils.js';

// Vague adjectives/adverbs that must NOT be falsely promoted to Confirmed constraints.
const VAGUE_ONLY_CONSTRAINT = /^(?:must|should|has to|have to|needs to)\s+(?:be|look|feel|stay|remain|load|run|work)\s+(?:very\s+|super\s+|really\s+)?(?:modern|simple|clean|nice|good|professional|attractive|beautiful|user-friendly|easy|fast|quick|quickly|minimal|sleek|premium|creative|catchy|basic|standard|cheap|affordable|well|smoothly)\s*$/i;

const MONTH_NAME_PATTERN =
  '(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:t(?:ember)?)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)';

const WEEKDAY_PATTERN =
  '(?:Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday)';

// Each rule has a comment, regex, kind, label, priority, and optional captureGroup/filter.
const EXTRACTOR_RULES = [
  // Explicit multi-word deliverables (web, app, design, media, writing)
  {
    kind: 'deliverable',
    label: 'Deliverable',
    priority: 1,
    regex: /\b(?:landing page|web app|web application|mobile app|android app|ios app|e-commerce website|e-commerce site|ecommerce website|ecommerce site|portfolio website|portfolio site|company website|business website|online store|storefront|promo video|explainer video|pitch deck|ui design|brand identity|social media posts|instagram posts|blog posts|blog post|case study|product descriptions|product description|user guide)\b/i,
  },
  // Single-word explicit deliverables
  {
    kind: 'deliverable',
    label: 'Deliverable',
    priority: 1,
    regex: /\b(?:website|web site|logo|poster|flyer|brochure|banner|video|thumbnail|presentation|wireframe|mockup|prototype|articles|article|whitepaper|report|newsletter|documentation|copywriting)\b/i,
  },
  // "app" / "application" / "site" / "copy" when clearly used as a project deliverable
  {
    kind: 'deliverable',
    label: 'Deliverable',
    priority: 1,
    regex: /\b(?:build|create|design|develop|make|redesign|launch|need|want|write|edit)\s+(?:a|an|the|my|our|new)?\s*(?:\w+\s+){0,2}?(app|application|site|copy)\b/i,
    captureGroup: 1,
  },

  // Explicit page or screen counts (e.g. "5 pages", "five pages", "4 to 6 screens")
  {
    kind: 'pages',
    label: 'Pages / screens',
    priority: 1,
    regex: /\b(?:\d+|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|fifteen|twenty)\s*(?:-|to\s+(?:\d+|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|fifteen|twenty)\s*)?(?:pages|page|screens|screen|views|view)\b/i,
  },
  // Named pages (e.g. "Home, About and Contact pages" or "Home page")
  {
    kind: 'pages',
    label: 'Named pages',
    priority: 1,
    regex: /\b(?:home|about(?:\s+us)?|contact(?:\s+us)?|services|pricing|faq|portfolio|gallery|blog|testimonials|privacy\s+policy|terms)(?:\s*,\s*(?:home|about(?:\s+us)?|contact(?:\s+us)?|services|pricing|faq|portfolio|gallery|blog|testimonials|privacy\s+policy|terms))*(?:\s+(?:and|&)\s+(?:home|about(?:\s+us)?|contact(?:\s+us)?|services|pricing|faq|portfolio|gallery|blog|testimonials|privacy\s+policy|terms))?\s+pages?\b/i,
  },

  // Explicit features and functionality
  {
    kind: 'feature',
    label: 'Feature',
    priority: 1,
    regex: /\b(?:contact form|signup form|sign-up form|registration form|booking form|lead form|multi-step form|user login|login|authentication|sign up|signup|payment gateway|payment integration|payments|checkout|shopping cart|cart|admin panel|admin dashboard|dashboard|search bar|search functionality|search|gallery|photo gallery|portfolio gallery|newsletter signup|live chat|chatbot|google maps|analytics|notifications|file upload|booking system|appointment booking|dark mode|blog)\b/i,
  },
  // Named payment and booking/e-commerce gateways (more specific vague "like <Brand>" rules win overlap checks)
  {
    kind: 'feature',
    decisionKey: 'paymentGateway',
    label: 'Payment / third-party integration',
    priority: 2,
    regex: /\b(?:Razorpay|Stripe|PayPal|PayU|Paytm|Cashfree|UPI|Calendly|Cal\.com|WooCommerce|Braintree|Authorize\.Net|Instamojo|PhonePe|Google Pay|GPay|Apple Pay|Mollie|Klarna|Adyen|Acuity)\b/i,
  },

  // Explicit constraints: "must ..." / "should ..." (excluding purely vague phrases)
  {
    kind: 'constraint',
    label: 'Constraint',
    priority: 1,
    regex: /\b(?:must|should|has to|have to|needs to)\s+(?:be|have|use|support|work|load|run|include|stay|fit)[^.,;\n]{1,75}/i,
    filter: (quote) => !VAGUE_ONLY_CONSTRAINT.test(quote.trim()),
  },
  // Explicit negative or limit constraints
  {
    kind: 'constraint',
    label: 'Constraint',
    priority: 1,
    regex: /\b(?:no more than|at most|at least|without|must not|should not|do not include|don't include)\s+[^.,;\n]{1,55}/i,
  },
  // Explicit device/accessibility/format constraints
  {
    kind: 'constraint',
    label: 'Constraint',
    priority: 1,
    regex: /\b(?:mobile-friendly|mobile friendly|responsive|cross-browser|accessible|wcag|seo-friendly|seo friendly|4K|1080p|A4)\b/i,
  },

  // Platforms and technologies (FR-3, FR-6)
  {
    kind: 'platform',
    label: 'Platform / technology',
    priority: 2,
    regex: /\b(?:React Native|Next\.js|React|Vue|Angular|WordPress|Webflow|Shopify|Flutter|Android|iOS|HTML|CSS|JavaScript|Python|Node\.js|Figma|Canva|Vercel|Netlify)\b/i,
  },

  // Delivery formats and source files (FR-3, FR-6)
  {
    kind: 'format',
    label: 'Delivery format',
    priority: 2,
    regex: /\b(?:source files|editable files|PDF|PNG|SVG|JPG|JPEG|MP4|MOV|PSD|DOCX)\b/i,
  },

  // Deadlines: end of month
  {
    kind: 'deadline',
    label: 'Deadline',
    priority: 1,
    regex: /\b(?:by\s+)?end\s+of\s+(?:the\s+|this\s+|next\s+)?month\b/i,
  },
  // Deadlines: today, tonight, tomorrow, day after tomorrow
  {
    kind: 'deadline',
    label: 'Deadline',
    priority: 1,
    regex: /\b(?:by\s+)?(?:day after tomorrow|tomorrow|tonight|today)\b/i,
  },
  // Deadlines: relative durations ("within 3 days", "in 2 weeks", "in 2 months")
  {
    kind: 'deadline',
    label: 'Deadline',
    priority: 1,
    regex: /\b(?:within|in)\s+\d+\s+(?:hours?|days?|weeks?|months?)\b/i,
  },
  // Deadlines: this week / next week ranges
  {
    kind: 'deadline',
    label: 'Deadline',
    priority: 1,
    regex: /\b(?:this|next)\s+week\b/i,
  },
  // Deadlines: explicit preposition + date or weekday ("by Friday", "due on 15 December", "by 15/12/2026")
  {
    kind: 'deadline',
    label: 'Deadline',
    priority: 1,
    regex: new RegExp(
      `\\b(?:by|before|until|on|due(?:\\s+on)?|deadline(?:\\s+is)?)\\s+(?:(?:this|next)\\s+)?(?:${WEEKDAY_PATTERN}|\\d{1,2}(?:st|nd|rd|th)?\\s+${MONTH_NAME_PATTERN}(?:\\s+\\d{4})?|${MONTH_NAME_PATTERN}\\s+\\d{1,2}(?:st|nd|rd|th)?(?:,?\\s+\\d{4})?|\\d{1,2}[/-]\\d{1,2}[/-]\\d{2,4}|\\d{4}-\\d{2}-\\d{2})\\b`,
      'i',
    ),
  },
  // Deadlines: standalone month/day, ISO date, numeric DD/MM/YYYY, or standalone weekday
  {
    kind: 'deadline',
    label: 'Deadline',
    priority: 1,
    regex: new RegExp(
      `\\b(?:\\d{1,2}(?:st|nd|rd|th)?\\s+${MONTH_NAME_PATTERN}(?:\\s+\\d{4})?|${MONTH_NAME_PATTERN}\\s+\\d{1,2}(?:st|nd|rd|th)?(?:,?\\s+\\d{4})?|\\d{4}-\\d{2}-\\d{2}|\\d{1,2}[/-]\\d{1,2}[/-]\\d{2,4}|(?:(?:this|next)\\s+)?${WEEKDAY_PATTERN})\\b`,
      'i',
    ),
  },

  // Budget with explicit currency or "budget of ..."
  {
    kind: 'budget',
    label: 'Budget',
    priority: 2,
    regex: /\bbudget\s+(?:is|of|around|up to|under|max(?:imum)?)\s+((?:₹|Rs\.?\s*|INR\s*|\$|USD\s*|€|EUR\s*|£|GBP\s*)?\d[\d,]*(?:\.\d{1,2})?(?:\s*(?:k|K|lakh|lakhs))?(?:\s*(?:-|to)\s*(?:₹|Rs\.?\s*|INR\s*|\$|USD\s*|€|EUR\s*|£|GBP\s*)?\d[\d,]*(?:\.\d{1,2})?(?:\s*(?:k|K|lakh|lakhs))?)?)/i,
    captureGroup: 1,
  },
  {
    kind: 'budget',
    label: 'Budget',
    priority: 2,
    regex: /(?:₹|Rs\.?\s*|INR\s*|\$|USD\s*|€|EUR\s*|£|GBP\s*)\d[\d,]*(?:\.\d{1,2})?(?:\s*(?:k|K|lakh|lakhs))?(?:\s*(?:-|to)\s*(?:₹|Rs\.?\s*|INR\s*|\$|USD\s*|€|EUR\s*|£|GBP\s*)?\d[\d,]*(?:\.\d{1,2})?(?:\s*(?:k|K|lakh|lakhs))?)?/i,
  },

  // Responsibilities & content provider ("I will provide...", "you will...")
  {
    kind: 'responsibility',
    label: 'Responsibility / content',
    priority: 2,
    regex: /\b(?:I|we|client|you|they)\s+(?:will|can|shall|'ll)\s+(?:provide|supply|send|share|prepare|write|source|handle|deliver)\s+[^.,;\n]{1,70}/i,
  },
  {
    kind: 'responsibility',
    label: 'Responsibility / content',
    priority: 2,
    regex: /\b(?:text|copy|images|photos|content|assets|branding)\s+(?:will be|are)\s+(?:provided|supplied|shared)\s+by\s+[^.,;\n]{1,40}/i,
  },

  // Definition of done
  {
    kind: 'done',
    label: 'Definition of done',
    priority: 2,
    regex: /\b(?:done when|considered done|complete when|accepted when|approved by|sign-off|sign off|final approval)\b[^.,;\n]{0,70}/i,
  },

  // Explicit target audience or brand guidelines
  {
    kind: 'other',
    label: 'Target audience',
    priority: 3,
    regex: /\b(?:target audience|audience|aimed at|built for)\s+(?:is|are|:)?\s*[^.,;\n]{2,50}/i,
  },
  {
    kind: 'design',
    label: 'Design / branding',
    priority: 3,
    regex: /\bbrand\s+(?:colors?|colours?|guidelines?|kit)\b[^.,;\n]{0,40}/i,
  },
];

/**
 * Extract all Confirmed items from the original unmodified request text.
 * Every returned item has exact quote === text.slice(start, end).
 */
export function extractConfirmedItems(text) {
  const items = [];

  for (const rule of EXTRACTOR_RULES) {
    const matches = runPattern(
      text,
      rule.regex,
      (quote) => {
        if (rule.filter && !rule.filter(quote)) {
          return null;
        }
        return {
          kind: rule.kind,
          status: 'confirmed',
          label: rule.label,
          priority: rule.priority,
          question: null,
          resolved: null,
        };
      },
      rule.captureGroup || 0,
    );

    items.push(...matches);
  }

  return items;
}
