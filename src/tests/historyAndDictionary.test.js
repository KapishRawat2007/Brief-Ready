import { describe, expect, it } from 'vitest';
import { analyzeRequest } from '../engine/analyze.js';
import {
  addCustomQuestion,
  addExtraVagueTerm,
  addNotVagueTerm,
  emptyDictionary,
  exportDictionaryPayload,
  validateAndPrepareImport,
} from '../engine/dictionary.js';
import {
  HISTORY_MAX_ENTRIES,
  clearAll,
  deleteEntry,
  duplicateEntry,
  historyKey,
  renameEntry,
  upsertEntry,
} from '../engine/history.js';
import { validateDraft } from '../hooks/useDraft.js';

const REF_DATE = '2026-12-10';

describe('History & Draft (HD-1 to HD-8)', () => {
  it('HD-AC1: deduplicates entries with normalized whitespace and updates the matching entry', () => {
    let entries = [];
    const r1 = upsertEntry(
      entries,
      { text: 'Build a website', referenceDate: REF_DATE, counts: { confirmed: 1, unclear: 0, missing: 5 } },
      { nowISO: '2026-12-10T10:00:00.000Z', makeId: () => 'h1' },
    );
    entries = r1.entries;
    expect(entries).toHaveLength(1);

    const r2 = upsertEntry(
      entries,
      { text: 'Build a mobile app', referenceDate: REF_DATE, counts: { confirmed: 1, unclear: 0, missing: 5 } },
      { nowISO: '2026-12-10T10:01:00.000Z', makeId: () => 'h2' },
    );
    entries = r2.entries;
    expect(entries).toHaveLength(2);

    expect(historyKey('  Build   a   website\n')).toBe('Build a website');
    const r3 = upsertEntry(
      entries,
      { text: '  Build   a   website  ', referenceDate: '2026-12-11', counts: { confirmed: 1, unclear: 0, missing: 5 } },
      { nowISO: '2026-12-10T10:02:00.000Z', makeId: () => 'h3' },
    );
    entries = r3.entries;
    expect(entries).toHaveLength(2);
    const first = entries.find((e) => e.id === 'h1');
    expect(first.referenceDate).toBe('2026-12-11');
    expect(first.updatedAt).toBe('2026-12-10T10:02:00.000Z');
  });

  it('HD-AC2: caps history at 50 entries and drops the oldest on the 51st', () => {
    let entries = [];
    for (let i = 1; i <= 51; i += 1) {
      const sec = String(i).padStart(2, '0');
      const res = upsertEntry(
        entries,
        { text: `Build website number ${i}`, referenceDate: REF_DATE },
        { nowISO: `2026-12-10T10:00:${sec}.000Z`, makeId: () => `id-${i}` },
      );
      entries = res.entries;
    }

    expect(entries).toHaveLength(HISTORY_MAX_ENTRIES);
    expect(entries.some((e) => e.id === 'id-1')).toBe(false);
    expect(entries.some((e) => e.id === 'id-51')).toBe(true);
  });

  it('HD-AC3: rename (valid, empty, 81 chars), duplicate (exempt from dedupe), delete, clearAll', () => {
    let entries = upsertEntry(
      [],
      { text: 'Build a logo', referenceDate: REF_DATE },
      { nowISO: '2026-12-10T10:00:00.000Z', makeId: () => 'h1' },
    ).entries;

    expect(renameEntry(entries, 'h1', '   ', '2026-12-10T10:01:00.000Z').ok).toBe(false);
    expect(renameEntry(entries, 'h1', 'a'.repeat(81), '2026-12-10T10:01:00.000Z').ok).toBe(false);

    const renamed = renameEntry(entries, 'h1', 'Organic Tea Logo', '2026-12-10T10:02:00.000Z');
    expect(renamed.ok).toBe(true);
    entries = renamed.entries;
    expect(entries[0].title).toBe('Organic Tea Logo');

    const dup = duplicateEntry(entries, 'h1', {
      nowISO: '2026-12-10T10:03:00.000Z',
      makeId: () => 'h2',
    });
    entries = dup.entries;
    expect(entries).toHaveLength(2);
    expect(entries[0].title).toBe('Copy of Organic Tea Logo');

    entries = deleteEntry(entries, 'h1');
    expect(entries).toHaveLength(1);
    expect(clearAll()).toEqual([]);
  });

  it('HD-AC4: validates saved draft and ignores corrupted drafts', () => {
    const valid = validateDraft({
      text: 'Build a website',
      referenceDate: REF_DATE,
      view: 'result',
      edits: { brief: 'b', checklist: 'c', questions: 'q', dirty: true },
      replyDraft: 'By Friday',
      replyReceivedOn: REF_DATE,
      activeEntryId: 'h1',
    });
    expect(valid.text).toBe('Build a website');
    expect(valid.replyDraft).toBe('By Friday');

    expect(validateDraft(null)).toBeNull();
    expect(validateDraft({ text: 123 })).toBeNull();
    expect(validateDraft({ text: '   ', replyDraft: '' })).toBeNull();
  });
});

describe('Personal Dictionary (HD-9 to HD-16)', () => {
  it('HD-AC5: extra vague terms flag exact quotes; not-vague suppresses built-in/extra; lists are mutually exclusive', () => {
    let dict = emptyDictionary();
    const res1 = addExtraVagueTerm(dict, 'fluffy', { id: 'ev-1', nowISO: '2026-12-10T00:00:00Z' });
    expect(res1.ok).toBe(true);
    dict = res1.dictionary;

    // Built-in word rejected with "Already flagged."
    const builtInAttempt = addExtraVagueTerm(dict, 'modern', { id: 'ev-2', nowISO: '2026-12-10T00:00:00Z' });
    expect(builtInAttempt.ok).toBe(false);
    expect(builtInAttempt.error).toBe('Already flagged.');

    const text = 'Build a Fluffy modern website';
    const analyzed = analyzeRequest(text, { referenceDate: REF_DATE, dictionary: dict });
    const fluffy = analyzed.items.find((i) => i.quote === 'Fluffy');
    expect(fluffy).toBeDefined();
    expect(fluffy.status).toBe('unclear');
    expect(fluffy.source).toBe('dictionary');
    expect(fluffy.quote).toBe(text.slice(fluffy.start, fluffy.end));

    // Mark "modern" as not vague -> suppresses built-in flag
    const res2 = addNotVagueTerm(dict, 'modern', { id: 'nv-1', nowISO: '2026-12-10T00:00:00Z' });
    expect(res2.ok).toBe(true);
    dict = res2.dictionary;

    // Mark "fluffy" as not vague -> moves it out of extraVagueTerms into notVagueTerms
    const res3 = addNotVagueTerm(dict, 'fluffy', { id: 'nv-2', nowISO: '2026-12-10T00:00:00Z' });
    dict = res3.dictionary;
    expect(dict.extraVagueTerms).toHaveLength(0);
    expect(dict.notVagueTerms.map((t) => t.term)).toContain('fluffy');

    const reanalyzed = analyzeRequest(text, { referenceDate: REF_DATE, dictionary: dict });
    expect(reanalyzed.items.some((i) => i.status === 'unclear')).toBe(false);
  });

  it('HD-AC6: custom question triggers only when its keyword matches and escapes special regex chars', () => {
    let dict = emptyDictionary();
    dict = addCustomQuestion(
      dict,
      { question: 'Do you need GST invoicing?', triggerKeywords: 'invoice, C++', priority: 2 },
      { id: 'cq-gst', nowISO: '2026-12-10T00:00:00Z' },
    ).dictionary;

    const withKeyword = analyzeRequest('Build a website with invoice support', {
      referenceDate: REF_DATE,
      dictionary: dict,
    });
    const cqItem = withKeyword.items.find((i) => i.id === 'dict:cq-gst');
    expect(cqItem).toBeDefined();
    expect(cqItem.status).toBe('missing');
    expect(cqItem.source).toBe('dictionary');
    expect(cqItem.triggerKeyword).toBe('invoice');

    // Escaped special chars like "C++" do not throw or act as raw regex
    const withPlus = analyzeRequest('Build a C++ app', {
      referenceDate: REF_DATE,
      dictionary: dict,
    });
    expect(withPlus.items.some((i) => i.id === 'dict:cq-gst' && i.triggerKeyword === 'C++')).toBe(true);

    const withoutKeyword = analyzeRequest('Build a website', {
      referenceDate: REF_DATE,
      dictionary: dict,
    });
    expect(withoutKeyword.items.some((i) => i.id === 'dict:cq-gst')).toBe(false);
  });

  it('HD-AC7: exports valid JSON and validates/rejects bad imports including __proto__, wrong version, oversize, and invalid entries', () => {
    let dict = emptyDictionary();
    dict = addExtraVagueTerm(dict, 'snazzy', { id: 'ev-1', nowISO: '2026-12-10T00:00:00Z' }).dictionary;
    dict = addCustomQuestion(
      dict,
      { question: 'Who handles SEO keywords?', triggerKeywords: 'seo', priority: 3 },
      { id: 'cq-1', nowISO: '2026-12-10T00:00:00Z' },
    ).dictionary;

    const exported = JSON.stringify(exportDictionaryPayload(dict, '2026-12-10T10:00:00Z'));
    const roundTrip = validateAndPrepareImport(exported, emptyDictionary(), {
      makeId: (p) => `${p}-new`,
      nowISO: '2026-12-10T11:00:00Z',
    });
    expect(roundTrip.ok).toBe(true);
    expect(roundTrip.preview.added).toBe(2);
    expect(roundTrip.mergedDictionary.extraVagueTerms[0].term).toBe('snazzy');

    // Invalid JSON
    expect(validateAndPrepareImport('{bad', dict, { makeId: () => 'x', nowISO: 'now' }).ok).toBe(false);
    // Wrong version
    expect(
      validateAndPrepareImport(JSON.stringify({ schemaVersion: 2 }), dict, { makeId: () => 'x', nowISO: 'now' }).ok,
    ).toBe(false);
    // Oversize (> 200 KB)
    expect(
      validateAndPrepareImport('{"schemaVersion":1,"pad":"' + 'a'.repeat(205 * 1024) + '"}', dict, {
        makeId: () => 'x',
        nowISO: 'now',
      }).ok,
    ).toBe(false);
    // __proto__ pollution attempt
    expect(
      validateAndPrepareImport('{"schemaVersion":1,"__proto__":{"polluted":true}}', dict, {
        makeId: () => 'x',
        nowISO: 'now',
      }).ok,
    ).toBe(false);
    // Skips invalid entries while adding valid ones
    const mixed = validateAndPrepareImport(
      JSON.stringify({
        schemaVersion: 1,
        extraVagueTerms: [{ term: '!!!' }, { term: 'snazzy' }, { term: 'fancy' }],
      }),
      dict,
      { makeId: () => 'x-1', nowISO: '2026-12-10T11:00:00Z' },
    );
    expect(mixed.ok).toBe(true);
    expect(mixed.preview).toEqual({ added: 1, skippedDuplicates: 1, rejected: 1 });
  });
});
