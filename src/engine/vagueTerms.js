import { buildUnicodeWordRegex } from './dictionary.js';
import { runPattern } from './utils.js';

// Easy-to-extend dictionary of vague terms.
// All patterns match whole words, case-insensitively, preserving the client's exact casing.
export const VAGUE_TERM_ENTRIES = [
  {
    term: 'modern',
    kind: 'other',
    priority: 3,
    regex: /\bmodern\b/i,
    ask: (quote) => `You said "${quote}". Can you share 1 or 2 example sites or describe the look you want?`,
  },
  {
    term: 'simple',
    kind: 'other',
    priority: 2,
    regex: /\bsimple\b/i,
    ask: (quote) => `You said "${quote}". Which specific pages or features should be included, and what should be left out?`,
  },
  {
    term: 'clean',
    kind: 'other',
    priority: 3,
    regex: /\bclean\b/i,
    ask: (quote) => `You said "${quote}". Can you share 1 or 2 visual references for the layout style you prefer?`,
  },
  {
    term: 'nice',
    kind: 'other',
    priority: 3,
    regex: /\bnice\b/i,
    ask: (quote) => `You said "${quote}". What specific visual style or examples match what you have in mind?`,
  },
  {
    term: 'good',
    kind: 'other',
    priority: 3,
    regex: /\bgood\b/i,
    ask: (quote) => `You said "${quote}". How will you judge whether the result meets your expectations?`,
  },
  {
    term: 'professional',
    kind: 'other',
    priority: 3,
    regex: /\bprofessional\b/i,
    ask: (quote) => `You said "${quote}". Are there 1 or 2 competitor or reference examples whose tone fits your brand?`,
  },
  {
    term: 'attractive',
    kind: 'other',
    priority: 3,
    regex: /\battractive\b/i,
    ask: (quote) => `You said "${quote}". What colours, style, or reference examples should guide the look?`,
  },
  {
    term: 'beautiful',
    kind: 'other',
    priority: 3,
    regex: /\bbeautiful\b/i,
    ask: (quote) => `You said "${quote}". Can you share 1 or 2 design examples that show the look you want?`,
  },
  {
    term: 'user-friendly',
    kind: 'other',
    priority: 2,
    regex: /\buser-friendly\b/i,
    ask: (quote) => `You said "${quote}". Which key actions must visitors be able to complete without friction?`,
  },
  {
    term: 'easy',
    kind: 'other',
    priority: 2,
    regex: /\beasy\b/i,
    ask: (quote) => `You said "${quote}". Which specific task or workflow needs to be simplified?`,
  },
  {
    term: 'fast',
    kind: 'other',
    priority: 1,
    regex: /\bfast\b/i,
    ask: (quote) => `You said "${quote}". Do you mean a specific delivery date, or a page-speed target?`,
  },
  {
    term: 'quick',
    kind: 'deadline',
    priority: 1,
    regex: /\bquick\b/i,
    ask: (quote) => `You said "${quote}". What exact turnaround time or target date do you need?`,
  },
  {
    term: 'quickly',
    kind: 'deadline',
    priority: 1,
    regex: /\bquickly\b/i,
    ask: (quote) => `You said "${quote}". What exact deadline or turnaround time do you have in mind?`,
  },
  {
    term: 'end of the week',
    kind: 'deadline',
    priority: 1,
    regex: /\b(?:by\s+)?end\s+of\s+(?:the\s+)?week\b/i,
    ask: (quote) => `You said "${quote}". Which exact day and time is your deadline?`,
  },
  {
    term: 'soon',
    kind: 'deadline',
    priority: 1,
    regex: /\bsoon\b/i,
    ask: (quote) => `You said "${quote}". What specific date do you need this delivered by?`,
  },
  {
    term: 'asap',
    kind: 'deadline',
    priority: 1,
    regex: /\basap\b/i,
    ask: (quote) => `You said "${quote}". What is the exact target date or cutoff time you need?`,
  },
  {
    term: 'urgent',
    kind: 'deadline',
    priority: 1,
    regex: /\burgent\b/i,
    ask: (quote) => `You said "${quote}". What exact date and time is the hard deadline?`,
  },
  {
    term: 'cheap',
    kind: 'budget',
    priority: 2,
    regex: /\bcheap\b/i,
    ask: (quote) => `You said "${quote}". What specific budget range are you working within?`,
  },
  {
    term: 'affordable',
    kind: 'budget',
    priority: 2,
    regex: /\baffordable\b/i,
    ask: (quote) => `You said "${quote}". What specific budget range do you have in mind?`,
  },
  {
    term: 'minimal',
    kind: 'other',
    priority: 3,
    regex: /\bminimal\b/i,
    ask: (quote) => `You said "${quote}". Which elements must stay on screen and can you share a reference example?`,
  },
  {
    term: 'sleek',
    kind: 'other',
    priority: 3,
    regex: /\bsleek\b/i,
    ask: (quote) => `You said "${quote}". Can you share 1 or 2 visual examples that feel right to you?`,
  },
  {
    term: 'premium',
    kind: 'other',
    priority: 3,
    regex: /\bpremium\b/i,
    ask: (quote) => `You said "${quote}". Which reference brands or visual details define that look for you?`,
  },
  {
    term: 'creative',
    kind: 'other',
    priority: 3,
    regex: /\bcreative\b/i,
    ask: (quote) => `You said "${quote}". Are there 1 or 2 examples that show the style or direction you want?`,
  },
  {
    term: 'catchy',
    kind: 'other',
    priority: 3,
    regex: /\bcatchy\b/i,
    ask: (quote) => `You said "${quote}". What tone of voice or example headlines fit your audience?`,
  },
  {
    term: 'basic',
    kind: 'other',
    priority: 2,
    regex: /\bbasic\b/i,
    ask: (quote) => `You said "${quote}". Which exact features or sections are essential in version one?`,
  },
  {
    term: 'standard',
    kind: 'other',
    priority: 2,
    regex: /\bstandard\b/i,
    ask: (quote) => `You said "${quote}". Which specific items or pages do you expect included?`,
  },
  {
    term: 'a few',
    kind: 'other',
    priority: 2,
    regex: /\ba few\b/i,
    ask: (quote) => `You said "${quote}". What is the exact count you need?`,
  },
  {
    term: 'some',
    kind: 'other',
    priority: 2,
    regex: /\bsome\b/i,
    ask: (quote) => `You said "${quote}". Can you list the exact items or quantities needed?`,
  },
  {
    term: 'many',
    kind: 'other',
    priority: 2,
    regex: /\bmany\b/i,
    ask: (quote) => `You said "${quote}". Approximately how many items do you expect?`,
  },
  {
    term: 'like-brand',
    kind: 'design',
    priority: 3,
    regex: /\blike\s+(?:Apple|Nike|Airbnb|Stripe|Amazon|Flipkart|Zomato|Swiggy|Netflix|Spotify|Notion|Linear|Uber|Google|Shopify|Wix|Squarespace|Canva|Figma)\b/i,
    ask: (quote) => `You said "${quote}". Which specific parts of that reference do you want to follow?`,
  },
];

/**
 * Scan the original text for built-in and dictionary vague terms,
 * suppressing any term present in `dictionary.notVagueTerms`.
 * Preserves exact casing and character offsets.
 */
export function extractUnclearItems(text, dictionary = null) {
  const items = [];
  const notVagueSet = new Set(
    (dictionary?.notVagueTerms || []).map((entry) => entry.term.trim().toLowerCase()),
  );

  for (const entry of VAGUE_TERM_ENTRIES) {
    const matches = runPattern(text, entry.regex, (quote) => {
      if (notVagueSet.has(quote.trim().toLowerCase())) {
        return null;
      }
      return {
        kind: entry.kind,
        status: 'unclear',
        label: 'Vague wording',
        priority: entry.priority,
        question: entry.ask(quote),
        resolved: null,
        source: 'request',
      };
    });

    items.push(...matches);
  }

  for (const entry of dictionary?.extraVagueTerms || []) {
    const term = entry.term.trim();
    if (!term || notVagueSet.has(term.toLowerCase())) continue;

    const regex = buildUnicodeWordRegex(term);
    const matches = runPattern(text, regex, (quote) => {
      if (notVagueSet.has(quote.trim().toLowerCase())) {
        return null;
      }
      return {
        kind: 'other',
        status: 'unclear',
        label: 'Vague wording',
        priority: 2,
        question: `You said "${quote}". Can you clarify what you mean specifically?`,
        resolved: null,
        source: 'dictionary',
      };
    });

    items.push(...matches);
  }

  return items;
}
