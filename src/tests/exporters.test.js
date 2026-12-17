import { describe, expect, it } from 'vitest';
import {
  WHATSAPP_MAX_CHARS,
  buildEmailSubject,
  buildExport,
  safeFileName,
  splitWhatsApp,
  toMarkdown,
  toPlainText,
} from '../engine/exporters.js';
import { PLACEHOLDER } from '../engine/utils.js';

const SAMPLE_CONTENT = {
  brief: [
    'Project: website — 5 pages',
    'Deliverables: website, 5 pages',
    'Features: contact form',
    'Constraints: To be confirmed',
    'Deadline: To be confirmed',
    'Budget: To be confirmed',
    'Responsibilities and content: To be confirmed',
    'Definition of done: To be confirmed',
    'Needs clarification: "modern"',
  ].join('\n'),
  checklist: '- [ ] Deliverable: website\n- [ ] Feature: contact form',
  questions: [
    'Questions for the client (3 total)',
    '',
    'Scope and deadline',
    '1. What is your target deadline?',
    '',
    'Content and delivery',
    '2. What is your budget?',
    '',
    'Other details',
    '3. You said "modern". Can you share 1 or 2 examples?',
  ].join('\n'),
  original: 'Build a modern 5 page website with a contact form.',
};

const ALL_TRUE = { brief: true, checklist: true, questions: true, original: true };

describe('BriefReady exporters (EX-1 to EX-10)', () => {
  it('EX-AC1/EX-AC8: builds plain, email, and whatsapp formats and preserves To be confirmed', () => {
    const combos = [
      { brief: true, checklist: false, questions: false, original: false },
      { brief: false, checklist: true, questions: false, original: false },
      { brief: false, checklist: false, questions: true, original: false },
      ALL_TRUE,
    ];

    for (const sections of combos) {
      for (const format of ['plain', 'email', 'whatsapp']) {
        const res = buildExport({
          format,
          sections,
          content: { ...SAMPLE_CONTENT, brief: 'Budget: To be confirmed', checklist: '', questions: '' },
          deliverableQuote: 'website',
        });
        expect(res.text).toContain(PLACEHOLDER);
      }
    }
  });

  it('EX-AC2: email output starts with subject line, neutral greeting, headings, numbered questions', () => {
    const email = buildExport({
      format: 'email',
      sections: { brief: true, checklist: true, questions: true, original: false },
      content: {
        ...SAMPLE_CONTENT,
        questions: 'Scope and deadline\nWhat is your deadline?\nContent and delivery\nWho sends photos?',
      },
      deliverableQuote: 'company website',
    });

    expect(email.subject).toBe('Questions to confirm before starting: company website');
    expect(email.text.startsWith('Subject: Questions to confirm before starting: company website\n\nHello,\n\nPlease confirm')).toBe(true);
    expect(email.text).toContain('1. What is your deadline?');
    expect(email.text).toContain('2. Who sends photos?');
    expect(email.text.endsWith('Thank you.')).toBe(true);

    const noDelivSubject = buildEmailSubject('');
    expect(noDelivSubject).toBe('Questions to confirm before starting your project');
    const longDelivSubject = buildEmailSubject('a'.repeat(120));
    expect(longDelivSubject.length).toBeLessThanOrEqual(100);

    // Without questions selected, intro line for questions is omitted
    const noQuestionsEmail = buildExport({
      format: 'email',
      sections: { brief: true, checklist: false, questions: false, original: false },
      content: SAMPLE_CONTENT,
      deliverableQuote: 'website',
    });
    expect(noQuestionsEmail.text).not.toContain('Please confirm the points below');
  });

  it('EX-AC3: whatsapp uses *bold* headings, no tables, no # headings, no repeated blank lines, ~72 char wrap', () => {
    const wa = buildExport({
      format: 'whatsapp',
      sections: { brief: true, checklist: true, questions: true, original: false },
      content: {
        ...SAMPLE_CONTENT,
        brief: [
          '# Heading Should Become Bold',
          '**Double bold** text and a very long constraint sentence that should wrap cleanly across multiple lines without exceeding seventy two characters.',
          '| Col A | Col B |',
          '| --- | --- |',
          '| Val 1 | Val 2 |',
          '',
          '',
          '',
          'Budget: To be confirmed',
        ].join('\n'),
      },
    });

    expect(wa.text).toContain('*Brief*');
    expect(wa.text).toContain('*Deliverables checklist*');
    expect(wa.text).toContain('*Questions for the client*');
    expect(wa.text).toContain('*Scope and deadline*');
    expect(wa.text).toContain('*Budget:* To be confirmed');
    expect(wa.text).not.toMatch(/^#/m);
    expect(wa.text).not.toContain('**');
    expect(wa.text).not.toMatch(/\n{3,}/);
    expect(wa.text).not.toContain('| --- |');

    for (const line of wa.text.split('\n')) {
      expect(line.length).toBeLessThanOrEqual(72);
    }
  });

  it('EX-AC4: splits a 9,000-char WhatsApp export into >=3 messages <=3500 chars with suffix inside limit and order preserved', () => {
    const items = Array.from({ length: 130 }, (_, i) => `${i + 1}. Question number ${i + 1}: please clarify the exact details for item ${i + 1} in the scope.`).join('\n');
    expect(items.length).toBeGreaterThan(9000);

    const messages = splitWhatsApp(items, WHATSAPP_MAX_CHARS);
    expect(messages.length).toBeGreaterThanOrEqual(3);

    messages.forEach((msg, index) => {
      expect(msg.length).toBeLessThanOrEqual(WHATSAPP_MAX_CHARS);
      expect(msg.endsWith(`\n\n(${index + 1}/${messages.length})`)).toBe(true);
    });

    const strippedJoined = messages
      .map((msg) => msg.replace(/\n\n\(\d+\/\d+\)$/, ''))
      .join('\n');
    expect(strippedJoined).toContain('1. Question number 1:');
    expect(strippedJoined).toContain('130. Question number 130:');

    // Over-long single word (> 3500) hard-splits safely without exceeding limit
    const hugeWord = 'x'.repeat(3600);
    const hugeSplit = splitWhatsApp(hugeWord, WHATSAPP_MAX_CHARS);
    expect(hugeSplit.length).toBe(2);
    for (const msg of hugeSplit) {
      expect(msg.length).toBeLessThanOrEqual(WHATSAPP_MAX_CHARS);
    }
  });

  it('EX-AC6/EX-8: builds .md and .txt layouts and safe filenames for spaces, symbols, non-English, and empty title', () => {
    const md = toMarkdown({ sections: ALL_TRUE, content: SAMPLE_CONTENT });
    expect(md).toContain('## Brief');
    expect(md).toContain('## Original request\n\n> Build a modern 5 page website with a contact form.');

    const txt = toPlainText({ sections: ALL_TRUE, content: SAMPLE_CONTENT });
    expect(txt).toContain('BRIEF\n');
    expect(txt).toContain('ORIGINAL REQUEST\nBuild a modern 5 page website with a contact form.');

    expect(safeFileName('My Client Website!! / Draft', '2026-12-10', 'md')).toBe(
      'briefready-my-client-website-draft-2026-12-10.md',
    );
    expect(safeFileName('वेबसाइट प्रोजेक्ट', '2026-12-10', 'txt')).toBe(
      'briefready-brief-2026-12-10.txt',
    );
    expect(safeFileName('', '2026-12-10', 'txt')).toBe('briefready-brief-2026-12-10.txt');
    expect(safeFileName('a'.repeat(80), '2026-12-10', 'md').length).toBeLessThanOrEqual(
      'briefready-'.length + 40 + '-2026-12-10.md'.length,
    );
  });
});
