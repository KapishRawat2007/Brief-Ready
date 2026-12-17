import { BRIEF_HEADINGS, QUESTION_GROUP_TITLES } from './builders.js';
import { PLACEHOLDER } from './utils.js';

export const WHATSAPP_MAX_CHARS = 3500;
export const WHATSAPP_WRAP_WIDTH = 72;

const SECTION_ORDER = [
  { key: 'brief', plain: 'BRIEF', title: 'Brief', wa: '*Brief*', md: '## Brief' },
  {
    key: 'checklist',
    plain: 'DELIVERABLES CHECKLIST',
    title: 'Deliverables checklist',
    wa: '*Deliverables checklist*',
    md: '## Deliverables checklist',
  },
  {
    key: 'questions',
    plain: 'QUESTIONS FOR THE CLIENT',
    title: 'Questions for the client',
    wa: '*Questions for the client*',
    md: '## Questions for the client',
  },
  {
    key: 'original',
    plain: 'ORIGINAL REQUEST',
    title: 'Original request',
    wa: '*Original request*',
    md: '## Original request',
  },
];

function getSectionText(key, content) {
  const raw = content && typeof content[key] === 'string' ? content[key] : '';
  if (!raw.trim()) {
    return PLACEHOLDER;
  }
  return key === 'original' ? raw : raw.trim();
}

function stripSimpleMarkdownForPlain(text) {
  return text
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/\*\*([^*]+)\*\*/g, '$1');
}

function isQuestionHeaderLine(line) {
  const trimmed = line.trim();
  if (!trimmed) return false;
  if (/^Questions for the client \(\d+ total\)$/i.test(trimmed)) return true;
  return QUESTION_GROUP_TITLES.some((title) => title.toLowerCase() === trimmed.toLowerCase());
}

/**
 * Ensure non-heading question lines are numbered continuously when exporting.
 * Preserves existing `1. ...` numbering.
 */
export function normalizeNumberedQuestions(questionsText) {
  const trimmed = (questionsText || '').trim();
  if (!trimmed) return PLACEHOLDER;

  const lines = trimmed.split(/\r?\n/);
  const hasExistingNumbering = lines.some((line) => /^\s*\d+\.\s+/.test(line));
  if (hasExistingNumbering) {
    return lines.join('\n');
  }

  let count = 1;
  return lines
    .map((line) => {
      const t = line.trim();
      if (!t || isQuestionHeaderLine(t)) {
        return t;
      }
      const cleaned = t.replace(/^[-*]\s+/, '');
      const numbered = `${count}. ${cleaned}`;
      count += 1;
      return numbered;
    })
    .join('\n');
}

/**
 * Build an Email subject line capped at 100 characters without assumptions.
 */
export function buildEmailSubject(deliverableQuote) {
  const clean = typeof deliverableQuote === 'string' ? deliverableQuote.replace(/\s+/g, ' ').trim() : '';
  if (!clean) {
    return 'Questions to confirm before starting your project';
  }
  const full = `Questions to confirm before starting: ${clean}`;
  if (full.length <= 100) {
    return full;
  }
  return `${full.slice(0, 97).trimEnd()}...`;
}

/**
 * Format selected sections as plain text (no markup, uppercase headings).
 */
export function toPlainText({ sections = {}, content = {} }) {
  const blocks = [];

  for (const def of SECTION_ORDER) {
    if (!sections[def.key]) continue;
    let body = getSectionText(def.key, content);
    if (def.key !== 'original') {
      body = stripSimpleMarkdownForPlain(body);
    }
    if (def.key === 'questions' && body !== PLACEHOLDER) {
      body = normalizeNumberedQuestions(body);
    }
    blocks.push(`${def.plain}\n${body}`);
  }

  return blocks.join('\n\n').replace(/\n{3,}/g, '\n\n');
}

/**
 * Format selected sections as Markdown for `.md` download.
 */
export function toMarkdown({ sections = {}, content = {} }) {
  const blocks = [];

  for (const def of SECTION_ORDER) {
    if (!sections[def.key]) continue;
    let body = getSectionText(def.key, content);
    if (def.key === 'original') {
      body = body
        .split(/\r?\n/)
        .map((line) => (line ? `> ${line}` : '>'))
        .join('\n');
    } else if (def.key === 'questions' && body !== PLACEHOLDER) {
      body = normalizeNumberedQuestions(body);
    }
    blocks.push(`${def.md}\n\n${body}`);
  }

  return blocks.join('\n\n').replace(/\n{3,}/g, '\n\n');
}

function wrapSingleLine(line, width = WHATSAPP_WRAP_WIDTH) {
  if (line.length <= width) return [line];

  const listMatch = /^(\s*(?:- (?:\[[ xX]\] )?|\d+\. ))(.*)$/.exec(line);
  const firstPrefix = listMatch ? listMatch[1] : '';
  const contPrefix = listMatch ? ' '.repeat(Math.min(firstPrefix.length, 4)) : '';
  const body = listMatch ? listMatch[2] : line;

  const words = body.split(/\s+/).filter(Boolean);
  if (words.length === 0) return [line];

  const out = [];
  let current = firstPrefix;

  for (const word of words) {
    const needsSpace = current.length > (out.length === 0 ? firstPrefix.length : contPrefix.length);
    const candidate = needsSpace ? `${current} ${word}` : `${current}${word}`;
    if (candidate.length <= width) {
      current = candidate;
    } else {
      if (current.trim().length > 0) {
        out.push(current);
      }
      current = `${contPrefix}${word}`;
    }
  }

  if (current.length > 0) {
    out.push(current);
  }

  return out;
}

function formatLineForWhatsApp(line) {
  // Convert markdown headings (# Heading) to *Heading*
  const headingMatch = /^#{1,6}\s+(.+)$/.exec(line.trim());
  if (headingMatch) {
    return `*${headingMatch[1].replace(/\*\*/g, '')}*`;
  }

  // Convert **bold** to *bold*
  let converted = line.replace(/\*\*([^*]+)\*\*/g, '*$1*');

  // Convert pipe table separator rows to nothing, and pipe rows to simple "- a | b" lines
  if (/^\s*\|?(?:\s*:?-{2,}:?\s*\|)+\s*:?-{2,}:?\s*\|?\s*$/.test(converted)) {
    return null;
  }
  if (/^\s*\|.*\|\s*$/.test(converted)) {
    const cells = converted
      .trim()
      .replace(/^\|/, '')
      .replace(/\|$/, '')
      .split('|')
      .map((c) => c.trim())
      .filter(Boolean);
    converted = cells.length > 0 ? `- ${cells.join(' - ')}` : '';
  }

  // Bold exact Brief headings (e.g. "Project: website" -> "*Project:* website")
  for (const heading of BRIEF_HEADINGS) {
    const prefix = `${heading}:`;
    if (converted.startsWith(prefix)) {
      const rest = converted.slice(prefix.length).trimStart();
      converted = rest ? `*${prefix}* ${rest}` : `*${prefix}*`;
      break;
    }
  }

  // Bold exact question group titles
  const trimmed = converted.trim();
  for (const groupTitle of QUESTION_GROUP_TITLES) {
    if (trimmed.toLowerCase() === groupTitle.toLowerCase()) {
      converted = `*${groupTitle}*`;
      break;
    }
  }
  if (/^Questions for the client \(\d+ total\)$/i.test(trimmed)) {
    converted = `*${trimmed}*`;
  }

  return converted;
}

function formatBodyForWhatsApp(text) {
  const rawLines = text.split(/\r?\n/);
  const resultLines = [];

  for (const rawLine of rawLines) {
    const formatted = formatLineForWhatsApp(rawLine);
    if (formatted === null) continue;
    if (!formatted.trim()) {
      resultLines.push('');
      continue;
    }
    const wrapped = wrapSingleLine(formatted, WHATSAPP_WRAP_WIDTH);
    resultLines.push(...wrapped);
  }

  return resultLines.join('\n').replace(/\n{3,}/g, '\n\n').trim();
}

function toWhatsAppText({ sections = {}, content = {} }) {
  const blocks = [];

  for (const def of SECTION_ORDER) {
    if (!sections[def.key]) continue;
    const raw = getSectionText(def.key, content);
    if (def.key === 'original') {
      blocks.push(`${def.wa}\n${raw}`);
    } else if (def.key === 'questions' && raw !== PLACEHOLDER) {
      const numbered = normalizeNumberedQuestions(raw);
      blocks.push(`${def.wa}\n${formatBodyForWhatsApp(numbered)}`);
    } else {
      blocks.push(`${def.wa}\n${formatBodyForWhatsApp(raw)}`);
    }
  }

  return blocks.join('\n\n').replace(/\n{3,}/g, '\n\n');
}

function splitChunkByUnits(units, joiner, maxBodyLen) {
  const chunks = [];
  let current = '';

  for (const unit of units) {
    if (unit.length > maxBodyLen) {
      if (current) {
        chunks.push(current);
        current = '';
      }
      chunks.push(unit);
      continue;
    }

    const candidate = current ? `${current}${joiner}${unit}` : unit;
    if (candidate.length <= maxBodyLen) {
      current = candidate;
    } else {
      if (current) chunks.push(current);
      current = unit;
    }
  }

  if (current) {
    chunks.push(current);
  }
  return chunks;
}

function splitToBodyLimit(text, maxBodyLen) {
  if (text.length <= maxBodyLen) return [text];

  const sections = text.split(/\n\n+/);
  const afterSections = splitChunkByUnits(sections, '\n\n', maxBodyLen);

  const afterLines = [];
  for (const chunk of afterSections) {
    if (chunk.length <= maxBodyLen) {
      afterLines.push(chunk);
    } else {
      afterLines.push(...splitChunkByUnits(chunk.split('\n'), '\n', maxBodyLen));
    }
  }

  const afterWords = [];
  for (const chunk of afterLines) {
    if (chunk.length <= maxBodyLen) {
      afterWords.push(chunk);
    } else {
      afterWords.push(...splitChunkByUnits(chunk.split(' '), ' ', maxBodyLen));
    }
  }

  const finalChunks = [];
  for (const chunk of afterWords) {
    if (chunk.length <= maxBodyLen) {
      finalChunks.push(chunk);
    } else {
      for (let i = 0; i < chunk.length; i += maxBodyLen) {
        finalChunks.push(chunk.slice(i, i + maxBodyLen));
      }
    }
  }

  return finalChunks;
}

/**
 * Split WhatsApp text into messages of at most `maxChars` characters,
 * counting each message's `\n\n(i/n)` suffix inside the limit.
 */
export function splitWhatsApp(text, maxChars = WHATSAPP_MAX_CHARS) {
  const clean = (text || '').trim();
  if (!clean) return [];
  if (clean.length <= maxChars) return [clean];

  let countEstimate = Math.max(2, Math.ceil(clean.length / (maxChars - 10)));
  let chunks = [];

  for (let pass = 0; pass < 4; pass += 1) {
    const maxSuffixLen = `\n\n(${countEstimate}/${countEstimate})`.length;
    const maxBodyLen = Math.max(20, maxChars - maxSuffixLen);
    chunks = splitToBodyLimit(clean, maxBodyLen);
    if (chunks.length <= countEstimate && String(chunks.length).length <= String(countEstimate).length) {
      break;
    }
    countEstimate = chunks.length;
  }

  const total = chunks.length;
  return chunks.map((body, idx) => `${body}\n\n(${idx + 1}/${total})`);
}

/**
 * Build an export payload for `plain`, `email`, or `whatsapp`.
 */
export function buildExport({ format = 'plain', sections = {}, content = {}, deliverableQuote = '' }) {
  if (format === 'email') {
    const subject = buildEmailSubject(deliverableQuote);
    const bodyParts = [`Subject: ${subject}`, '', 'Hello,'];

    if (sections.questions) {
      bodyParts.push('', 'Please confirm the points below so we can lock the scope and timeline.');
    }

    const sectionsText = toPlainText({ sections, content });
    if (sectionsText) {
      bodyParts.push('', sectionsText);
    }

    bodyParts.push('', 'Thank you.');
    return {
      subject,
      text: bodyParts.join('\n').replace(/\n{3,}/g, '\n\n'),
    };
  }

  if (format === 'whatsapp') {
    const text = toWhatsAppText({ sections, content });
    const messages = splitWhatsApp(text, WHATSAPP_MAX_CHARS);
    return { text, messages };
  }

  return {
    text: toPlainText({ sections, content }),
  };
}

/**
 * Create a safe lowercase filename: `briefready-<slug>-<YYYY-MM-DD>.<ext>`.
 */
export function safeFileName(title, isoDate, ext = 'txt') {
  const safeExt = ext === 'md' ? 'md' : 'txt';
  const safeDate = /^\d{4}-\d{2}-\d{2}$/.test(isoDate || '') ? isoDate : 'undated';

  const rawSlug = typeof title === 'string'
    ? title
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
    : '';

  const trimmedSlug = rawSlug.slice(0, 40).replace(/-+$/g, '');
  const slug = trimmedSlug || 'brief';

  return `briefready-${slug}-${safeDate}.${safeExt}`;
}
