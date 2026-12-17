import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { SAMPLES } from '../data/samples.js';
import { analyzeRequest } from '../engine/analyze.js';
import { resolveDate } from '../engine/dateResolver.js';
import { MAX_REQUEST_LENGTH, PLACEHOLDER, computeStatusRingSegments } from '../engine/utils.js';

const REF_DATE = '2026-12-10'; // Thursday, 10 December 2026
const TESTS_DIR = path.dirname(fileURLToPath(import.meta.url));
const SRC_DIR = path.resolve(TESTS_DIR, '..');
const ROOT_DIR = path.resolve(SRC_DIR, '..');

function collectSourceFiles(dir) {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...collectSourceFiles(fullPath));
    } else if (/\.(js|jsx|css|html)$/i.test(entry.name)) {
      files.push(fullPath);
    }
  }
  return files;
}

describe('BriefReady engine - PRD v1.1 suite', () => {
  it('1. enforces quote === text.slice(start, end) for every Confirmed and Unclear item', () => {
    const inputs = [
      'Build a Modern 5 page website with a contact form by Friday. Budget is $500.',
      ...SAMPLES.map((s) => s.text),
      'Need <b>bold</b> <script>alert(1)</script> website with login by 2026-12-20.',
    ];

    for (const text of inputs) {
      const result = analyzeRequest(text, { referenceDate: REF_DATE });
      for (const item of result.items) {
        if (item.status === 'confirmed' || item.status === 'unclear') {
          expect(item.start).toBeTypeOf('number');
          expect(item.end).toBeTypeOf('number');
          expect(item.quote).toBe(text.slice(item.start, item.end));
        }
      }
    }
  });

  it('2. sets quote, start, and end to null on all Missing items', () => {
    const result = analyzeRequest('Build a modern website quickly', { referenceDate: REF_DATE });
    const missing = result.items.filter((i) => i.status === 'missing');
    expect(missing.length).toBeGreaterThan(0);

    for (const item of missing) {
      expect(item.quote).toBeNull();
      expect(item.start).toBeNull();
      expect(item.end).toBeNull();
    }
  });

  it('3. produces PRD section 9 acceptance output for "Build a modern website quickly"', () => {
    const text = 'Build a modern website quickly';
    const result = analyzeRequest(text, { referenceDate: REF_DATE });

    const confirmed = result.items.filter((i) => i.status === 'confirmed');
    const unclear = result.items.filter((i) => i.status === 'unclear');
    const missing = result.items.filter((i) => i.status === 'missing');

    expect(confirmed.some((i) => i.kind === 'deliverable' && i.quote === 'website')).toBe(true);
    expect(unclear.some((i) => i.quote === 'modern')).toBe(true);
    expect(unclear.some((i) => i.quote === 'quickly')).toBe(true);

    const missingLabels = missing.map((i) => i.label.toLowerCase());
    expect(missingLabels.some((l) => l.includes('pages'))).toBe(true);
    expect(missingLabels.some((l) => l.includes('features'))).toBe(true);
    expect(missingLabels.some((l) => l.includes('deadline'))).toBe(false);
    expect(missingLabels.some((l) => l.includes('platform'))).toBe(true);
    expect(missingLabels.some((l) => l.includes('content provider'))).toBe(true);
    expect(missingLabels.some((l) => l.includes('definition of done'))).toBe(true);
    expect(missingLabels.some((l) => l.includes('budget'))).toBe(true);
    expect(missingLabels.some((l) => l.includes('branding'))).toBe(true);
    expect(missingLabels.some((l) => l.includes('devices'))).toBe(true);
    expect(missingLabels.some((l) => l.includes('target audience'))).toBe(true);
    expect(missingLabels.some((l) => l.includes('language'))).toBe(true);
    expect(missingLabels.some((l) => l.includes('hosting'))).toBe(true);
    expect(missingLabels.some((l) => l.includes('revision'))).toBe(true);
    expect(missingLabels.some((l) => l.includes('approves'))).toBe(true);
    expect(missingLabels.some((l) => l.includes('payment terms'))).toBe(true);
    expect(missingLabels.some((l) => l.includes('support'))).toBe(true);

    expect(result.questions).toContain('Scope and deadline');
    expect(result.questions).toContain('Content and delivery');
    expect(result.questions).toContain('Other details');
    expect(result.questions).toContain('1. You said "quickly"');
  });

  it('4. checklist never contains Unclear or Missing content', () => {
    const result = analyzeRequest('Build a modern website quickly', { referenceDate: REF_DATE });
    expect(result.checklist).toContain('website');
    expect(result.checklist.toLowerCase()).not.toContain('modern');
    expect(result.checklist.toLowerCase()).not.toContain('quickly');
    expect(result.checklist.toLowerCase()).not.toContain('budget');
    expect(result.checklist.toLowerCase()).not.toContain('revision');

    const noDeliverables = analyzeRequest('Need something nice and cheap soon.', { referenceDate: REF_DATE });
    expect(noDeliverables.checklist).toBe('No confirmed deliverables yet (To be confirmed)');
  });

  it('5. keeps vague terms verbatim in original casing and under Needs clarification', () => {
    const result = analyzeRequest('Need a Modern, Sleek website ASAP.', { referenceDate: REF_DATE });
    expect(result.brief).toContain('Needs clarification: "Modern", "Sleek", "ASAP"');
    expect(result.brief).toContain(`Budget: ${PLACEHOLDER}`);
  });

  it('6. detailed sample produces few Missing items and triggers alreadyDetailed', () => {
    const detailedSample = SAMPLES.find((s) => s.id === 'detailed-web');
    expect(detailedSample).toBeDefined();

    const result = analyzeRequest(detailedSample.text, { referenceDate: REF_DATE });
    const highMedMissing = result.items.filter(
      (i) => i.status === 'missing' && (i.priority === 1 || i.priority === 2),
    );
    expect(highMedMissing).toHaveLength(0);
    expect(result.meta.alreadyDetailed).toBe(true);
    expect(result.meta.littleDetected).toBe(false);
  });

  it('7. handles empty, whitespace-only, 10000 and 10001 character inputs', () => {
    expect(analyzeRequest('', { referenceDate: REF_DATE }).items).toEqual([]);
    expect(analyzeRequest('   \n\t  ', { referenceDate: REF_DATE }).items).toEqual([]);

    const exact10000 = 'Build a website. '.padEnd(MAX_REQUEST_LENGTH, 'a');
    expect(exact10000.length).toBe(MAX_REQUEST_LENGTH);
    const exactResult = analyzeRequest(exact10000, { referenceDate: REF_DATE });
    expect(exactResult.items.length).toBeGreaterThan(0);

    const over10000 = 'a'.repeat(MAX_REQUEST_LENGTH + 1);
    expect(analyzeRequest(over10000, { referenceDate: REF_DATE }).items).toEqual([]);
  });

  it('8. is deterministic across repeated runs on the same text and reference date', () => {
    const text = 'Create a mobile app with user login and payment gateway within 2 weeks.';
    expect(analyzeRequest(text, { referenceDate: REF_DATE })).toEqual(
      analyzeRequest(text, { referenceDate: REF_DATE }),
    );
  });

  it('9. source scan confirms localStorage only in storage.js, zero forbidden APIs, and pure engine', () => {
    const files = [
      ...collectSourceFiles(SRC_DIR).filter(
        (filePath) => !filePath.endsWith(`${path.sep}engine.test.js`) && !filePath.includes(`${path.sep}tests${path.sep}`),
      ),
      path.join(ROOT_DIR, 'index.html'),
    ];
    const storageFile = path.join(SRC_DIR, 'storage', 'storage.js');
    const engineDir = path.join(SRC_DIR, 'engine') + path.sep;
    const alwaysForbidden = [
      /\bsessionStorage\b/,
      /\bindexedDB\b/i,
      /\bfetch\s*\(/,
      /\bXMLHttpRequest\b/,
      /\bWebSocket\b/,
      /document\.cookie/,
      /dangerouslySetInnerHTML/,
    ];

    expect(files.length).toBeGreaterThan(0);
    for (const filePath of files) {
      const content = fs.readFileSync(filePath, 'utf8');
      for (const pattern of alwaysForbidden) {
        expect(pattern.test(content), `${pattern} found in ${filePath}`).toBe(false);
      }
      if (filePath !== storageFile) {
        expect(/\blocalStorage\b/.test(content), `localStorage found outside storage.js in ${filePath}`).toBe(false);
      }
      if (filePath.startsWith(engineDir)) {
        expect(/from\s+['"]react['"]/.test(content), `React import found in engine ${filePath}`).toBe(false);
        expect(/\b(?:window|document)\b/.test(content), `DOM global found in engine ${filePath}`).toBe(false);
      }
    }
  });

  it('10. resolves all date cases accurately for reference date 2026-12-10', () => {
    const byFriday = resolveDate('by Friday', REF_DATE);
    expect(byFriday.display).toBe('Friday, 11 December 2026');
    expect(byFriday.assumption).toBe(true);
    expect(byFriday.inPast).toBe(false);

    const dec15 = resolveDate('15 December', REF_DATE);
    expect(dec15.display).toBe('Tuesday, 15 December 2026');
    expect(dec15.assumption).toBe(true);

    const in2Weeks = resolveDate('in 2 weeks', REF_DATE);
    expect(in2Weeks.display).toBe('Thursday, 24 December 2026');
    expect(in2Weeks.assumption).toBe(false);

    const within3Days = resolveDate('within 3 days', REF_DATE);
    expect(within3Days.display).toBe('Sunday, 13 December 2026');
    expect(within3Days.assumption).toBe(false);

    const tomorrow = resolveDate('tomorrow', REF_DATE);
    expect(tomorrow.display).toBe('Friday, 11 December 2026');
    expect(tomorrow.assumption).toBe(false);

    const endOfMonth = resolveDate('end of the month', REF_DATE);
    expect(endOfMonth.display).toBe('Thursday, 31 December 2026');
    expect(endOfMonth.assumption).toBe(false);

    const nextWeek = resolveDate('next week', REF_DATE);
    expect(nextWeek.display).toBe('Monday, 14 December 2026 to Sunday, 20 December 2026');
    expect(nextWeek.startISO).toBe('2026-12-14');
    expect(nextWeek.endISO).toBe('2026-12-20');
    expect(nextWeek.assumption).toBe(true);

    const invalidFeb = analyzeRequest('Build a website by 31 February', { referenceDate: REF_DATE });
    const invalidItem = invalidFeb.items.find((i) => i.quote.includes('31 February'));
    expect(invalidItem).toBeDefined();
    expect(invalidItem.status).toBe('unclear');
    expect(invalidItem.resolved).toBeNull();
    expect(invalidItem.question).toContain('31 February');

    const asapRes = analyzeRequest('Build a website ASAP', { referenceDate: REF_DATE });
    const asapItem = asapRes.items.find((i) => i.quote === 'ASAP');
    expect(asapItem.status).toBe('unclear');
    expect(asapItem.resolved).toBeNull();

    const dec5 = resolveDate('5 December', REF_DATE);
    expect(dec5.display).toBe('Saturday, 5 December 2026');
    expect(dec5.inPast).toBe(true);

    // Confirmation question added for assumed date in full analysis
    const fridayReq = analyzeRequest('Need it by Friday', { referenceDate: REF_DATE });
    const fridayItem = fridayReq.items.find((i) => i.quote === 'by Friday');
    expect(fridayItem.resolved.display).toBe('Friday, 11 December 2026');
    expect(fridayItem.question).toBe(
      'You said "by Friday". We read this as Friday, 11 December 2026. Is that correct?',
    );
  });

  it('11. does not cap questions: total equals unclear + missing + date confirmations (> 10)', () => {
    const text = 'Build a modern website by Friday with payment gateway.';
    const result = analyzeRequest(text, { referenceDate: REF_DATE });

    const unclearCount = result.items.filter((i) => i.status === 'unclear').length;
    const missingCount = result.items.filter((i) => i.status === 'missing').length;
    const dateConfirmCount = result.items.filter(
      (i) => i.status === 'confirmed' && i.resolved && (i.resolved.assumption || i.resolved.inPast),
    ).length;

    const expectedTotal = unclearCount + missingCount + dateConfirmCount;
    expect(expectedTotal).toBeGreaterThan(10);
    expect(result.meta.questionCount).toBe(expectedTotal);
    expect(result.questions).toContain(`Questions for the client (${expectedTotal} total)`);
    expect(result.questions).toContain(`${expectedTotal}. `);
  });

  it('12. produces identical date calculations across Asia/Kolkata, UTC, and America/Los_Angeles', () => {
    const analyzePath = path.join(SRC_DIR, 'engine', 'analyze.js').replace(/\\/g, '/');
    const script = `
      import { analyzeRequest } from 'file:///${analyzePath}';
      const res = analyzeRequest('Need a website by Friday, 15 December, in 2 weeks, and next week.', { referenceDate: '2026-12-10' });
      const resolvedDates = res.items.filter(i => i.resolved).map(i => ({ quote: i.quote, display: i.resolved.display, startISO: i.resolved.startISO, endISO: i.resolved.endISO }));
      console.log(JSON.stringify(resolvedDates));
    `;

    const outputs = ['Asia/Kolkata', 'UTC', 'America/Los_Angeles'].map((tz) =>
      execFileSync(process.execPath, ['--input-type=module', '-e', script], {
        env: { ...process.env, TZ: tz },
        encoding: 'utf8',
      }).trim(),
    );

    expect(outputs[0]).toBe(outputs[1]);
    expect(outputs[1]).toBe(outputs[2]);
    expect(JSON.parse(outputs[0]).length).toBe(4);
  });

  it('verifies medium, non-web samples, unstructured text, and 10000-char performance (<300ms)', () => {
    const medium = SAMPLES.find((s) => s.id === 'medium-web');
    const mediumRes = analyzeRequest(medium.text, { referenceDate: REF_DATE });
    expect(mediumRes.items.some((i) => i.status === 'confirmed' && i.quote === 'by Friday')).toBe(true);

    const nonWeb = SAMPLES.find((s) => s.id === 'non-web-design');
    const nonWebRes = analyzeRequest(nonWeb.text, { referenceDate: REF_DATE });
    expect(nonWebRes.items.some((i) => i.status === 'confirmed' && i.quote === 'logo')).toBe(true);
    expect(nonWebRes.items.some((i) => i.status === 'confirmed' && i.quote === '₹8,000')).toBe(true);
    expect(nonWebRes.items.some((i) => i.status === 'confirmed' && i.quote === 'within 5 days')).toBe(true);

    const unstructured = analyzeRequest('Hello there, let us catch up over coffee at the corner cafe.', {
      referenceDate: REF_DATE,
    });
    expect(unstructured.meta.littleDetected).toBe(true);

    const largeInput = 'Build a 5 page website with contact form. '.repeat(238);
    expect(largeInput.length).toBeLessThanOrEqual(MAX_REQUEST_LENGTH);
    const start = performance.now();
    analyzeRequest(largeInput, { referenceDate: REF_DATE });
    expect(performance.now() - start).toBeLessThan(300);
  });

  it('13. computes status ring segments cleanly for non-zero and zero totals', () => {
    const circumference = 2 * Math.PI * 25;
    const nonZero = computeStatusRingSegments({ confirmed: 3, unclear: 2, missing: 5 }, circumference);

    expect(nonZero.total).toBe(10);
    expect(nonZero.segments.map((s) => s.status)).toEqual(['confirmed', 'unclear', 'missing']);
    const sumLengths = nonZero.segments.reduce((sum, s) => sum + s.length, 0);
    expect(sumLengths).toBeCloseTo(circumference, 6);

    // Zero total returns no segments and never divides by zero
    const zeroRes = computeStatusRingSegments({ confirmed: 0, unclear: 0, missing: 0 }, circumference);
    expect(zeroRes.total).toBe(0);
    expect(zeroRes.segments).toEqual([]);
  });

  it('14. handles RL-2 input edge cases (empty, whitespace, one-word, symbols, 10k/10001, non-Latin, emoji) safely', () => {
    const emptyRes = analyzeRequest('', { referenceDate: REF_DATE });
    expect(emptyRes.items).toEqual([]);
    expect(emptyRes.meta.nonEnglishNotice).toBe(false);

    const wsRes = analyzeRequest('   \n\t   ', { referenceDate: REF_DATE });
    expect(wsRes.items).toEqual([]);

    const oneWord = analyzeRequest('Hello', { referenceDate: REF_DATE });
    expect(oneWord.meta.littleDetected).toBe(true);
    expect(oneWord.meta.nonEnglishNotice).toBe(false);

    const singleDeliverableWord = analyzeRequest('Website', { referenceDate: REF_DATE });
    expect(singleDeliverableWord.items.some((i) => i.status === 'confirmed')).toBe(true);

    const symbolsOnly = analyzeRequest('!@#$%^&*()_+-=[]{};:,.<>/?~`|\\', { referenceDate: REF_DATE });
    expect(symbolsOnly.meta.littleDetected).toBe(true);
    expect(symbolsOnly.meta.nonEnglishNotice).toBe(false);

    const exact10k = `${'Need a landing page by 2026-12-20. '.repeat(275)}`.padEnd(10000, 'x').slice(0, 10000);
    expect(exact10k).toHaveLength(10000);
    const res10k = analyzeRequest(exact10k, { referenceDate: REF_DATE });
    expect(res10k.items.length).toBeGreaterThan(0);

    const over10k = 'z'.repeat(10001);
    const resOver = analyzeRequest(over10k, { referenceDate: REF_DATE });
    expect(resOver.items).toEqual([]);

    const nonLatinInputs = [
      'मुझे एक आधुनिक वेबसाइट चाहिए ₹10,000 में 🚀🔥',
      '我们需要一个现代网站，预算 $500 ✨',
      'نريد موقع ويب حديث بميزانية $800 في أسرع وقت 🎉',
    ];
    for (const input of nonLatinInputs) {
      const res = analyzeRequest(input, { referenceDate: REF_DATE });
      expect(res.meta.nonEnglishNotice).toBe(true);
      for (const item of res.items) {
        if (item.start !== null && item.end !== null) {
          expect(item.quote).toBe(input.slice(item.start, item.end));
          // Must never split UTF-16 surrogate pairs (e.g. emoji)
          expect(/[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/.test(item.quote)).toBe(false);
        }
      }
    }
  });
});
