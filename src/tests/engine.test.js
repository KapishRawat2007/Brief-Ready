import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { SAMPLES } from '../data/samples.js';
import { analyzeRequest } from '../engine/analyze.js';
import { MAX_REQUEST_LENGTH, PLACEHOLDER } from '../engine/utils.js';

const SRC_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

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

describe('BriefReady engine - full test suite', () => {
  it('1. enforces quote === text.slice(start, end) for every Confirmed and Unclear item', () => {
    const inputs = [
      'Build a Modern 5 page website with a contact form by next Friday. Budget is $500.',
      ...SAMPLES.map((s) => s.text),
      'Need <b>bold</b> <script>alert(1)</script> website with login by 2026-06-01.',
    ];

    for (const text of inputs) {
      const result = analyzeRequest(text);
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
    const result = analyzeRequest('Build a modern website quickly');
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
    const result = analyzeRequest(text);

    const confirmed = result.items.filter((i) => i.status === 'confirmed');
    const unclear = result.items.filter((i) => i.status === 'unclear');
    const missing = result.items.filter((i) => i.status === 'missing');

    expect(confirmed.some((i) => i.kind === 'deliverable' && i.quote === 'website')).toBe(true);
    expect(unclear.some((i) => i.quote === 'modern')).toBe(true);
    expect(unclear.some((i) => i.quote === 'quickly')).toBe(true);

    const missingLabels = missing.map((i) => i.label.toLowerCase());
    expect(missingLabels.some((l) => l.includes('pages'))).toBe(true);
    expect(missingLabels.some((l) => l.includes('features'))).toBe(true);
    expect(missingLabels.some((l) => l.includes('deadline'))).toBe(true);
    expect(missingLabels.some((l) => l.includes('content provider'))).toBe(true);
    expect(missingLabels.some((l) => l.includes('definition of done'))).toBe(true);
    expect(missingLabels.some((l) => l.includes('budget'))).toBe(true);

    const questionLines = result.questions.split('\n');
    expect(questionLines.length).toBeLessThanOrEqual(10);
    expect(questionLines[0]).toMatch(/quickly|pages|features|deadline/i);
  });

  it('4. checklist never contains Unclear or Missing content', () => {
    const result = analyzeRequest('Build a modern website quickly');
    expect(result.checklist).toContain('website');
    expect(result.checklist.toLowerCase()).not.toContain('modern');
    expect(result.checklist.toLowerCase()).not.toContain('quickly');
    expect(result.checklist.toLowerCase()).not.toContain('budget');
    expect(result.checklist.toLowerCase()).not.toContain('revision');

    const noDeliverables = analyzeRequest('Need something nice and cheap soon.');
    expect(noDeliverables.checklist).toBe('No confirmed deliverables yet (To be confirmed)');
  });

  it('5. keeps vague terms verbatim in original casing and under Needs clarification', () => {
    const input = 'Need a Modern, Sleek website ASAP.';
    const result = analyzeRequest(input);
    expect(result.brief).toContain('Needs clarification: "Modern", "Sleek", "ASAP"');
    expect(result.brief).toContain(`Budget: ${PLACEHOLDER}`);
    // Relative date preserved verbatim without computing calendar dates
    const rel = analyzeRequest('Build a website by Friday');
    expect(rel.brief).toContain('Deadline: by Friday');
  });

  it('6. detailed sample produces few Missing items and triggers alreadyDetailed', () => {
    const detailedSample = SAMPLES.find((s) => s.id === 'detailed-web');
    expect(detailedSample).toBeDefined();

    const result = analyzeRequest(detailedSample.text);
    const highMedMissing = result.items.filter(
      (i) => i.status === 'missing' && (i.priority === 1 || i.priority === 2),
    );
    expect(highMedMissing).toHaveLength(0);
    expect(result.meta.alreadyDetailed).toBe(true);
    expect(result.meta.littleDetected).toBe(false);
  });

  it('7. handles empty, whitespace-only, 5000 and 5001 character inputs', () => {
    expect(analyzeRequest('').items).toEqual([]);
    expect(analyzeRequest('   \n\t  ').items).toEqual([]);

    const exact5000 = 'Build a website. '.padEnd(MAX_REQUEST_LENGTH, 'a');
    expect(exact5000.length).toBe(MAX_REQUEST_LENGTH);
    const exactResult = analyzeRequest(exact5000);
    expect(exactResult.items.length).toBeGreaterThan(0);

    const over5000 = 'a'.repeat(MAX_REQUEST_LENGTH + 1);
    expect(analyzeRequest(over5000).items).toEqual([]);
  });

  it('8. is deterministic across repeated runs on the same input', () => {
    const text = 'Create a mobile app with user login and payment gateway within 2 weeks.';
    expect(analyzeRequest(text)).toEqual(analyzeRequest(text));
  });

  it('9. source scan confirms zero forbidden storage, network, or raw HTML injection APIs in src/', () => {
    const files = collectSourceFiles(SRC_DIR).filter(
      (filePath) => !filePath.endsWith(`${path.sep}engine.test.js`),
    );
    const forbidden = [
      /\blocalStorage\b/,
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
      for (const pattern of forbidden) {
        expect(pattern.test(content), `${pattern} found in ${filePath}`).toBe(false);
      }
    }
  });

  it('extracts expected items for medium-web and non-web-design samples', () => {
    const medium = SAMPLES.find((s) => s.id === 'medium-web');
    const mediumRes = analyzeRequest(medium.text);
    expect(mediumRes.items.some((i) => i.status === 'confirmed' && i.kind === 'pages')).toBe(true);
    expect(mediumRes.items.some((i) => i.status === 'confirmed' && i.kind === 'feature')).toBe(true);
    expect(mediumRes.items.some((i) => i.status === 'confirmed' && i.kind === 'constraint')).toBe(true);
    expect(mediumRes.items.some((i) => i.status === 'confirmed' && i.kind === 'deadline' && i.quote === 'next month')).toBe(true);

    const nonWeb = SAMPLES.find((s) => s.id === 'non-web-design');
    const nonWebRes = analyzeRequest(nonWeb.text);
    expect(nonWebRes.items.some((i) => i.status === 'confirmed' && i.quote === 'logo')).toBe(true);
    expect(nonWebRes.items.some((i) => i.status === 'confirmed' && i.quote === 'brochure')).toBe(true);
    expect(nonWebRes.items.some((i) => i.status === 'confirmed' && i.quote === '₹8,000')).toBe(true);
    expect(nonWebRes.items.some((i) => i.status === 'confirmed' && i.quote === 'within 5 days')).toBe(true);
    expect(nonWebRes.items.some((i) => i.status === 'unclear' && i.quote === 'clean')).toBe(true);
    expect(nonWebRes.items.some((i) => i.status === 'unclear' && i.quote === 'minimal')).toBe(true);
  });

  it('flags little structure on unrelated plain text and handles 5000 chars within 200ms', () => {
    const unstructured = analyzeRequest('Hello there, let us catch up over coffee tomorrow afternoon.');
    expect(unstructured.meta.littleDetected).toBe(true);

    const largeInput = 'Build a 5 page website with contact form. '.repeat(119);
    expect(largeInput.length).toBeLessThanOrEqual(MAX_REQUEST_LENGTH);
    const start = performance.now();
    analyzeRequest(largeInput);
    const elapsed = performance.now() - start;
    expect(elapsed).toBeLessThan(200);
  });
});
