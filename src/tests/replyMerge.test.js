import { describe, expect, it } from 'vitest';
import { SAMPLES } from '../data/samples.js';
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

  it('Other details & Fix A/C: numbered replies confirm paymentGateway, paymentTerms, and support with exact quotes', () => {
    const detailed = SAMPLES.find((s) => s.id === 'detailed-web');
    const base = analyzeRequest(detailed.text, { referenceDate: REF_DATE });
    const replyText = '1. Razorpay 2. 50% advance and 50% on delivery 3. Yes, 3 months of free support';
    const preview = previewMerge(base, { text: replyText, receivedOn: REF_DATE });

    expect(preview.isQuestionList).toBe(false);
    expect(preview.changes).toHaveLength(3);
    expect(preview.unmatched).toHaveLength(0);

    const merged = applyMerge(base, preview, { mergedAt: '2026-12-10T12:00:00Z' });
    const gw = merged.items.find((i) => i.id === 'miss:paymentGateway');
    const terms = merged.items.find((i) => i.id === 'miss:paymentTerms');
    const sup = merged.items.find((i) => i.id === 'miss:support');

    expect(gw.status).toBe('confirmed');
    expect(gw.evidence[0].quote).toBe('Razorpay');
    expect(replyText.slice(gw.evidence[0].start, gw.evidence[0].end)).toBe('Razorpay');

    expect(terms.status).toBe('confirmed');
    expect(terms.evidence[0].quote).toBe('50% advance and 50% on delivery');
    expect(replyText.slice(terms.evidence[0].start, terms.evidence[0].end)).toBe(
      '50% advance and 50% on delivery',
    );

    expect(sup.status).toBe('confirmed');
    expect(sup.evidence[0].quote).toBe('Yes, 3 months of free support');
    expect(replyText.slice(sup.evidence[0].start, sup.evidence[0].end)).toBe(
      'Yes, 3 months of free support',
    );
  });

  it('Other details prose: confirms Stripe, milestone split 30/40/30, and No support needed', () => {
    const detailed = SAMPLES.find((s) => s.id === 'detailed-web');
    const base = analyzeRequest(detailed.text, { referenceDate: REF_DATE });
    const replyText =
      'We will use Stripe. Payment in three milestones: 30/40/30. No support needed after launch.';
    const preview = previewMerge(base, { text: replyText, receivedOn: REF_DATE });

    expect(preview.changes).toHaveLength(3);
    const merged = applyMerge(base, preview, { mergedAt: '2026-12-10T12:00:00Z' });
    expect(merged.items.find((i) => i.id === 'miss:paymentGateway').status).toBe('confirmed');
    expect(merged.items.find((i) => i.id === 'miss:paymentGateway').evidence[0].quote).toBe('Stripe');
    expect(merged.items.find((i) => i.id === 'miss:paymentTerms').status).toBe('confirmed');
    expect(merged.items.find((i) => i.id === 'miss:paymentTerms').evidence[0].quote).toBe(
      'Payment in three milestones: 30/40/30',
    );
    expect(merged.items.find((i) => i.id === 'miss:support').status).toBe('confirmed');
    expect(merged.items.find((i) => i.id === 'miss:support').evidence[0].quote).toBe(
      'No support needed after launch',
    );
  });

  it('Other details uncertainty: "Not sure yet, will let you know" confirms none, "Maybe support, we will decide later" stays Unclear', () => {
    const detailed = SAMPLES.find((s) => s.id === 'detailed-web');
    const base = analyzeRequest(detailed.text, { referenceDate: REF_DATE });

    const pNone = previewMerge(base, { text: 'Not sure yet, will let you know', receivedOn: REF_DATE });
    expect(pNone.changes).toHaveLength(0);
    expect(pNone.summary.answered).toBe(0);

    const pMaybe = previewMerge(base, {
      text: 'Maybe support, we will decide later',
      receivedOn: REF_DATE,
    });
    expect(pMaybe.changes).toHaveLength(0);
    expect(pMaybe.vagueNoChange.some((v) => v.itemId === 'miss:support')).toBe(true);
    const mergedMaybe = applyMerge(base, pMaybe, { mergedAt: '2026-12-10T12:00:00Z' });
    expect(mergedMaybe.items.find((i) => i.id === 'miss:support').status).toBe('unclear');
  });

  it('Short single answer "Razorpay." confirms only question 1 and keeps others missing; same reply twice changes nothing', () => {
    const detailed = SAMPLES.find((s) => s.id === 'detailed-web');
    const base = analyzeRequest(detailed.text, { referenceDate: REF_DATE });

    const pOne = previewMerge(base, { text: 'Razorpay.', receivedOn: REF_DATE });
    expect(pOne.changes).toHaveLength(1);
    expect(pOne.unmatched).toHaveLength(0);

    const mergedOnce = applyMerge(base, pOne, { mergedAt: '2026-12-10T12:00:00Z' });
    expect(mergedOnce.items.find((i) => i.id === 'miss:paymentGateway').status).toBe('confirmed');
    expect(mergedOnce.items.find((i) => i.id === 'miss:paymentTerms').status).toBe('missing');
    expect(mergedOnce.items.find((i) => i.id === 'miss:support').status).toBe('missing');

    const pTwice = previewMerge(mergedOnce, { text: 'Razorpay.', receivedOn: REF_DATE });
    expect(pTwice.alreadyMerged).toBe(true);
    expect(applyMerge(mergedOnce, pTwice, {})).toEqual(mergedOnce);
  });

  it('Fix C & conflicts: rejects pasted question list safely, allows real replies with ?, and flags different gateway conflict', () => {
    const detailed = SAMPLES.find((s) => s.id === 'detailed-web');
    const base = analyzeRequest(detailed.text, { referenceDate: REF_DATE });

    // Pasted question list is rejected with friendly message and changes nothing
    const pQuestionList = previewMerge(base, { text: base.questions, receivedOn: REF_DATE });
    expect(pQuestionList.isQuestionList).toBe(true);
    expect(pQuestionList.error).toBe(
      "This looks like the list of questions, not the client's answers. Paste the client's reply instead.",
    );
    expect(pQuestionList.changes).toHaveLength(0);
    expect(applyMerge(base, pQuestionList, {})).toEqual(base);

    // Real reply containing a question mark is NOT blocked
    const pRealWithQuestionMark = previewMerge(base, {
      text: 'Razorpay. Does 50% advance work for you? Yes, 3 months support.',
      receivedOn: REF_DATE,
    });
    expect(pRealWithQuestionMark.isQuestionList).toBe(false);
    expect(pRealWithQuestionMark.changes).toHaveLength(3);

    // Different gateway against already Confirmed gateway produces conflict
    const mergedRazorpay = applyMerge(
      base,
      previewMerge(base, { text: 'Razorpay.', receivedOn: REF_DATE }),
      { mergedAt: '2026-12-10T12:00:00Z' },
    );
    const pConflict = previewMerge(mergedRazorpay, { text: 'Use Stripe instead.', receivedOn: REF_DATE });
    expect(pConflict.conflicts).toHaveLength(1);
    expect(pConflict.conflicts[0].earlier.quote).toBe('Razorpay');
    expect(pConflict.conflicts[0].proposed.quote).toBe('Stripe');

    const resolved = applyMerge(mergedRazorpay, pConflict, {
      conflictChoices: { [pConflict.conflicts[0].itemId]: 'use_reply' },
    });
    const resolvedGw = resolved.items.find((i) => i.id === 'miss:paymentGateway');
    expect(resolvedGw.quote).toBe('Stripe');
    expect(resolvedGw.supersededEvidence[0].quote).toBe('Razorpay');
  });

  it('Fallback overlap suggests non-extractor question matches without auto-confirming', () => {
    let dict = addCustomQuestion(
      emptyDictionary(),
      { question: 'Which typography palette should we apply?', triggerKeywords: 'fonts', priority: 3 },
      { id: 'cq-typo', nowISO: '2026-12-10T00:00:00Z' },
    ).dictionary;
    const base = analyzeRequest('Build a website with fonts', { referenceDate: REF_DATE, dictionary: dict });
    const p = previewMerge(base, { text: 'Follow bold Swiss typography palette.', receivedOn: REF_DATE }, dict);
    const sugg = p.possible.find((x) => x.itemId === 'dict:cq-typo');
    expect(sugg).toBeTruthy();
    expect(sugg.matchReason).toBe('Suggested match');
    expect(p.changes).toHaveLength(0);
  });

  it('Reproduces Bug 1 & Bug 2: 30/40/30 does not mark open deadline as Unclear, two-step merge confirms all 3, and brief includes support', () => {
    const openReq = analyzeRequest(
      'Build a modern React website with contact form and booking system. Client provides content.',
      { referenceDate: REF_DATE },
    );
    const replyB =
      'We will use Stripe. Payment in three milestones: 30/40/30. No support needed after launch.';
    const pOpen = previewMerge(openReq, { text: replyB, receivedOn: REF_DATE });

    expect(pOpen.changes).toHaveLength(3);
    expect(pOpen.vagueNoChange.some((v) => v.itemId === 'miss:deadline')).toBe(false);

    const mergedOpen = applyMerge(openReq, pOpen, { mergedAt: '2026-12-10T12:00:00Z' });
    expect(mergedOpen.items.find((i) => i.id === 'miss:deadline').status).toBe('missing');

    // Two-step merge on detailed-web + brief includes all 3 confirmed reply answers including support
    const detailed = SAMPLES.find((s) => s.id === 'detailed-web');
    const base = analyzeRequest(detailed.text, { referenceDate: REF_DATE });
    const step1 = applyMerge(base, previewMerge(base, { text: 'Razorpay.', receivedOn: REF_DATE }), {
      mergedAt: '2026-12-10T12:00:00Z',
    });
    const step2 = applyMerge(
      step1,
      previewMerge(step1, {
        text: '50% advance and 50% on delivery. Yes, 3 months of free support.',
        receivedOn: REF_DATE,
      }),
      { mergedAt: '2026-12-10T12:05:00Z' },
    );

    expect(step2.meta.counts.confirmed).toBe(19);
    expect(step2.meta.counts.missing).toBe(0);
    expect(step2.brief).toContain('Razorpay (Client reply)');
    expect(step2.brief).toContain('50% advance and 50% on delivery (Client reply)');
    expect(step2.brief).toContain('Yes, 3 months of free support (Client reply)');
  });
});
