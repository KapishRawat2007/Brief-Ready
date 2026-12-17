import { describe, expect, it } from 'vitest';
import { analyzeRequest } from '../engine/analyze.js';
import { addCustomQuestion, emptyDictionary } from '../engine/dictionary.js';
import { applyMerge, previewMerge, replayReplies, resolveItemConflict } from '../engine/replyMerge.js';

const REF_DATE = '2026-12-10';

describe('Reply merging (RM-1 to RM-13)', () => {
  it('RM-AC1 & RM-AC8: confirms deadline, pages, and content provider with exact reply quotes and Calculated date', () => {
    const base = analyzeRequest('Build a website', { referenceDate: REF_DATE });
    const replyText = 'We need it by 20 December, five pages, we will send the content';
    const preview = previewMerge(base, { text: replyText, receivedOn: REF_DATE });

    expect(preview.alreadyMerged).toBe(false);
    expect(preview.summary.answered).toBe(3);

    const merged = applyMerge(base, preview, { mergedAt: '2026-12-10T12:00:00Z' });

    const deadline = merged.items.find((i) => i.id === 'miss:deadline');
    expect(deadline.status).toBe('confirmed');
    expect(deadline.previousStatus).toBe('missing');
    expect(deadline.resolved.display).toBe('Sunday, 20 December 2026');
    expect(deadline.evidence[0].quote).toBe(
      replyText.slice(deadline.evidence[0].start, deadline.evidence[0].end),
    );
    expect(deadline.evidence[0].quote).toBe('by 20 December');

    const pages = merged.items.find((i) => i.id === 'miss:pages');
    expect(pages.status).toBe('confirmed');
    expect(pages.evidence[0].quote).toBe(
      replyText.slice(pages.evidence[0].start, pages.evidence[0].end),
    );
    expect(pages.evidence[0].quote).toBe('five pages');

    const content = merged.items.find((i) => i.id === 'miss:contentProvider');
    expect(content.status).toBe('confirmed');
    expect(content.evidence[0].quote).toBe(
      replyText.slice(content.evidence[0].start, content.evidence[0].end),
    );
    expect(content.evidence[0].quote).toBe('we will send the content');

    expect(merged.brief).toContain('(Client reply)');
    expect(merged.checklist).toContain('(Client reply)');
  });

  it('RM-AC2 & RM-5: vague reply "Soon, something simple" confirms nothing and leaves Confirmed items untouched', () => {
    const base = analyzeRequest('Build a website for $500', { referenceDate: REF_DATE });
    const replyText = 'Soon, something simple';
    const preview = previewMerge(base, { text: replyText, receivedOn: REF_DATE });

    expect(preview.summary.answered).toBe(0);
    expect(preview.changes).toHaveLength(0);

    const merged = applyMerge(base, preview, {});
    const budget = merged.items.find((i) => i.kind === 'budget' && i.status === 'confirmed');
    expect(budget.quote).toBe('$500');

    const deadline = merged.items.find((i) => i.id === 'miss:deadline');
    expect(deadline.status).toBe('unclear');
    expect(deadline.previousStatus).toBe('missing');
    expect(deadline.evidence[0].quote).toBe('Soon');
  });

  it('RM-AC3: detects contradiction on single-value kind and keeps earlier until user chooses', () => {
    const base = analyzeRequest('Build a website by 20 December 2026', { referenceDate: REF_DATE });
    const preview = previewMerge(base, { text: 'Actually we need it by 25 December 2026', receivedOn: REF_DATE });

    expect(preview.conflicts).toHaveLength(1);
    expect(preview.conflicts[0].earlier.quote).toBe('by 20 December 2026');
    expect(preview.conflicts[0].proposed.quote).toBe('by 25 December 2026');

    // Undecided: earlier stays Confirmed, conflict flagged
    const undecided = applyMerge(base, preview, {});
    const deadlineUndecided = undecided.items.find((i) => i.kind === 'deadline');
    expect(deadlineUndecided.resolved.startISO).toBe('2026-12-20');
    expect(deadlineUndecided.conflict).not.toBeNull();

    // Keep earlier
    const kept = resolveItemConflict(undecided, deadlineUndecided.id, 'keep_earlier');
    expect(kept.items.find((i) => i.kind === 'deadline').resolved.startISO).toBe('2026-12-20');
    expect(kept.items.find((i) => i.kind === 'deadline').conflict).toBeNull();

    // Use client reply -> updates resolved & stores supersededEvidence
    const replaced = resolveItemConflict(undecided, deadlineUndecided.id, 'use_reply');
    const replacedDeadline = replaced.items.find((i) => i.kind === 'deadline');
    expect(replacedDeadline.resolved.startISO).toBe('2026-12-25');
    expect(replacedDeadline.supersededEvidence[0].quote).toBe('by 20 December 2026');
  });

  it('RM-AC4: idempotent when merging the same reply twice, and merges sequential replies', () => {
    const base = analyzeRequest('Build a website', { referenceDate: REF_DATE });
    const r1 = { text: 'Five pages please', receivedOn: REF_DATE };
    const p1 = previewMerge(base, r1);
    const after1 = applyMerge(base, p1, { mergedAt: '2026-12-10T10:00:00Z' });

    // Same reply again (even extra whitespace) -> alreadyMerged: true, unchanged state
    const p1Again = previewMerge(after1, { text: '  Five   pages  please  ', receivedOn: REF_DATE });
    expect(p1Again.alreadyMerged).toBe(true);
    const afterSame = applyMerge(after1, p1Again, {});
    expect(afterSame).toEqual(after1);

    // Second different reply
    const p2 = previewMerge(after1, { text: 'Budget is $1200', receivedOn: REF_DATE });
    const after2 = applyMerge(after1, p2, { mergedAt: '2026-12-10T11:00:00Z' });
    expect(after2.replies).toHaveLength(2);
    expect(after2.items.find((i) => i.id === 'miss:pages').status).toBe('confirmed');
    expect(after2.items.find((i) => i.id === 'miss:budget').status).toBe('confirmed');
  });

  it('RM-AC5 & non-mutation: previewMerge and applyMerge never mutate inputs', () => {
    const base = analyzeRequest('Build a website', { referenceDate: REF_DATE });
    const snapshot = JSON.stringify(base);

    const preview = previewMerge(base, { text: 'Budget is $900, contact form', receivedOn: REF_DATE });
    expect(JSON.stringify(base)).toBe(snapshot);

    const next = applyMerge(base, preview, {});
    expect(JSON.stringify(base)).toBe(snapshot);
    expect(next).not.toEqual(base);
  });

  it('RM-6 & RM-AC6: topic-only possible matches require tick, and manual assignment of vague segment gives Unclear', () => {
    const base = analyzeRequest('Build a website', { referenceDate: REF_DATE });
    const reply = 'Our target audience is students. Something nice for the footer.';
    const preview = previewMerge(base, { text: reply, receivedOn: REF_DATE });

    expect(preview.possible.some((p) => p.itemId === 'miss:audience')).toBe(true);

    // Without ticking, audience remains Missing
    const unticked = applyMerge(base, preview, { confirmedPossibleIds: [] });
    expect(unticked.items.find((i) => i.id === 'miss:audience').status).toBe('missing');

    // With ticking, audience moves to Confirmed
    const ticked = applyMerge(base, preview, { confirmedPossibleIds: ['miss:audience'] });
    expect(ticked.items.find((i) => i.id === 'miss:audience').status).toBe('confirmed');

    // Manual assignment of vague segment -> Unclear, not Confirmed
    const base2 = analyzeRequest('Build a website', { referenceDate: REF_DATE });
    const pVagueUnmatched = previewMerge(base2, { text: 'Keep it standard', receivedOn: REF_DATE });
    // Even if manually assigned, "standard" is vague -> becomes Unclear
    const segIdx = pVagueUnmatched.unmatched[0]?.segmentIndex;
    if (segIdx !== undefined) {
      const assigned = applyMerge(base2, pVagueUnmatched, {
        manualAssignments: { [segIdx]: { action: 'assign', itemId: 'miss:hosting' } },
      });
      expect(assigned.items.find((i) => i.id === 'miss:hosting').status).toBe('unclear');
    }
  });

  it('RM-AC7: replays replies after re-analysis and reports decisions whose target disappeared', () => {
    let dict = addCustomQuestion(
      emptyDictionary(),
      { question: 'Need GST invoice?', triggerKeywords: 'invoice', priority: 2 },
      { id: 'cq-1', nowISO: '2026-12-10T00:00:00Z' },
    ).dictionary;

    const base1 = analyzeRequest('Build a website with invoice', { referenceDate: REF_DATE, dictionary: dict });
    const p = previewMerge(base1, { text: 'Yes, need GST billing', receivedOn: REF_DATE }, dict);
    const seg = p.possible.find((x) => x.itemId === 'dict:cq-1') || p.unmatched[0];
    const decisions = p.possible.some((x) => x.itemId === 'dict:cq-1')
      ? { confirmedPossibleIds: ['dict:cq-1'] }
      : { manualAssignments: { [seg.segmentIndex]: { action: 'assign', itemId: 'dict:cq-1' } } };

    const merged = applyMerge(base1, p, decisions, dict);
    expect(merged.items.find((i) => i.id === 'dict:cq-1').status).toBe('confirmed');

    // Remove custom question from dictionary, re-analyse, and replay
    dict = emptyDictionary();
    const base2 = analyzeRequest('Build a website with invoice', { referenceDate: REF_DATE, dictionary: dict });
    const replayed = replayReplies(base2, merged.replies, dict);
    expect(replayed.notApplied.length).toBeGreaterThan(0);
    expect(replayed.notApplied[0].itemId).toBe('dict:cq-1');
  });

  it('RM-5 & RM-8: covers remaining vague-answer cases and explicit ignore on unmatched segments', () => {
    // 1. Existing Unclear item + vague answer -> stays Unclear and gains reply evidence
    const baseUnclear = analyzeRequest('Build a modern website', { referenceDate: REF_DATE });
    const vaguePreview = previewMerge(baseUnclear, { text: 'Still modern and clean', receivedOn: REF_DATE });
    expect(vaguePreview.summary.answered).toBe(0);
    const mergedUnclear = applyMerge(baseUnclear, vaguePreview, {});
    const modernItem = mergedUnclear.items.find((i) => i.status === 'unclear' && i.quote.toLowerCase() === 'modern');
    expect(modernItem).toBeTruthy();
    expect(modernItem.evidence.length).toBeGreaterThan(0);

    // 2. Confirmed item is never overwritten by a vague reply mentioning the topic
    const baseConfirmed = analyzeRequest('Build a website for $1,500', { referenceDate: REF_DATE });
    const pBudgetVague = previewMerge(baseConfirmed, { text: 'Budget is affordable', receivedOn: REF_DATE });
    const mergedConfirmed = applyMerge(baseConfirmed, pBudgetVague, {});
    expect(mergedConfirmed.items.find((i) => i.kind === 'budget' && i.status === 'confirmed').quote).toBe('$1,500');

    // 3. Ignoring an unmatched segment keeps the target item Missing
    const baseMiss = analyzeRequest('Build a website', { referenceDate: REF_DATE });
    const pUnmatched = previewMerge(baseMiss, { text: 'Let us review internally first', receivedOn: REF_DATE });
    expect(pUnmatched.unmatched.length).toBeGreaterThan(0);
    const segIdx = pUnmatched.unmatched[0].segmentIndex;
    const ignored = applyMerge(baseMiss, pUnmatched, {
      manualAssignments: { [segIdx]: { action: 'ignore' } },
    });
    expect(ignored.items.filter((i) => i.status === 'confirmed').length).toBe(
      baseMiss.items.filter((i) => i.status === 'confirmed').length,
    );
  });

  it('RM-AC9: handles empty, whitespace-only, one-word, 10,000-character, and 10,001-character replies safely', () => {
    const base = analyzeRequest('Build a website', { referenceDate: REF_DATE });

    for (const emptyLike of ['', '   \n\t  ']) {
      const p = previewMerge(base, { text: emptyLike, receivedOn: REF_DATE });
      expect(p.summary.answered).toBe(0);
      expect(p.changes).toHaveLength(0);
      expect(p.unmatched).toHaveLength(0);
    }

    const oneWord = previewMerge(base, { text: 'Okay', receivedOn: REF_DATE });
    expect(oneWord.summary.answered).toBe(0);
    expect(oneWord.unmatched).toHaveLength(1);

    const exact10k = `${'a'.repeat(9991)} five pages`.slice(0, 10000);
    expect(exact10k).toHaveLength(10000);
    const p10k = previewMerge(base, { text: exact10k, receivedOn: REF_DATE });
    expect(p10k.replyText).toHaveLength(10000);

    const over10k = 'b'.repeat(10001);
    expect(over10k).toHaveLength(10001);
    const pOver = previewMerge(base, { text: over10k, receivedOn: REF_DATE });
    expect(pOver.summary.answered).toBe(0);
  });
});
