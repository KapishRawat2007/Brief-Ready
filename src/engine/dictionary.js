export const DICTIONARY_LIMITS = {
  maxTermsPerList: 200,
  maxCustomQuestions: 50,
  maxKeywordsPerQuestion: 10,
  termMinLength: 1,
  termMaxLength: 60,
  questionMinLength: 5,
  questionMaxLength: 200,
  keywordMinLength: 1,
  keywordMaxLength: 40,
  importMaxBytes: 200 * 1024,
};

export const BUILT_IN_VAGUE_WORDS = [
  'modern',
  'simple',
  'clean',
  'nice',
  'good',
  'professional',
  'attractive',
  'beautiful',
  'user-friendly',
  'easy',
  'fast',
  'quick',
  'quickly',
  'end of the week',
  'soon',
  'asap',
  'urgent',
  'cheap',
  'affordable',
  'minimal',
  'sleek',
  'premium',
  'creative',
  'catchy',
  'basic',
  'standard',
  'a few',
  'some',
  'many',
];

const BUILT_IN_SET = new Set(BUILT_IN_VAGUE_WORDS.map((w) => w.toLowerCase()));
const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

export function emptyDictionary() {
  return {
    schemaVersion: 1,
    extraVagueTerms: [],
    notVagueTerms: [],
    customQuestions: [],
  };
}

/**
 * Deterministic fingerprint of dictionary contents to detect changes after save.
 */
export function dictionaryStamp(dictionary) {
  const dict = dictionary || emptyDictionary();
  const extra = (dict.extraVagueTerms || []).map((t) => t.term.toLowerCase()).sort();
  const notVague = (dict.notVagueTerms || []).map((t) => t.term.toLowerCase()).sort();
  const custom = (dict.customQuestions || [])
    .map((q) => `${q.id}:${q.priority}:${q.question}:${(q.triggerKeywords || []).join(',')}`)
    .sort();
  return JSON.stringify({ extra, notVague, custom });
}

/**
 * Escape all regex metacharacters so user strings never run as raw regex.
 */
export function escapeRegex(str) {
  return String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Build a Unicode-aware whole-word/phrase case-insensitive regex from an escaped term.
 * Never uses `\b` so non-Latin scripts and accented letters work cleanly.
 */
export function buildUnicodeWordRegex(term) {
  const escaped = escapeRegex(term.trim());
  return new RegExp(`(?<![\\p{L}\\p{N}])${escaped}(?![\\p{L}\\p{N}])`, 'iu');
}

export function isOnlySymbols(str) {
  return !/[\p{L}\p{N}]/u.test(str || '');
}

export function validateTermText(rawTerm) {
  const term = typeof rawTerm === 'string' ? rawTerm.trim().replace(/\s+/g, ' ') : '';
  if (term.length < DICTIONARY_LIMITS.termMinLength || term.length > DICTIONARY_LIMITS.termMaxLength) {
    return {
      ok: false,
      error: `Term must be ${DICTIONARY_LIMITS.termMinLength} to ${DICTIONARY_LIMITS.termMaxLength} characters.`,
    };
  }
  if (isOnlySymbols(term)) {
    return { ok: false, error: 'Term cannot contain only symbols.' };
  }
  return { ok: true, term };
}

export function isBuiltInVagueTerm(term) {
  const normalized = typeof term === 'string' ? term.trim().toLowerCase() : '';
  if (!normalized) return false;
  if (BUILT_IN_SET.has(normalized)) return true;
  if (/^like\s+[\p{L}\p{N}.&-]+$/iu.test(normalized)) {
    return /^like\s+(?:apple|nike|airbnb|stripe|amazon|flipkart|zomato|swiggy|netflix|spotify|notion|linear|uber|google|shopify|wix|squarespace|canva|figma)$/i.test(
      normalized,
    );
  }
  return false;
}

export function addExtraVagueTerm(dictionary, rawTerm, { id, nowISO }) {
  const dict = dictionary || emptyDictionary();
  const check = validateTermText(rawTerm);
  if (!check.ok) return check;
  const term = check.term;
  const lower = term.toLowerCase();

  const inNotVague = (dict.notVagueTerms || []).some((t) => t.term.toLowerCase() === lower);
  if (isBuiltInVagueTerm(term) && !inNotVague) {
    return { ok: false, error: 'Already flagged.' };
  }
  if ((dict.extraVagueTerms || []).some((t) => t.term.toLowerCase() === lower)) {
    return { ok: false, error: 'Already flagged.' };
  }
  if ((dict.extraVagueTerms || []).length >= DICTIONARY_LIMITS.maxTermsPerList) {
    return {
      ok: false,
      error: `Extra vague terms limit (${DICTIONARY_LIMITS.maxTermsPerList}) reached.`,
    };
  }

  const nextNotVague = (dict.notVagueTerms || []).filter((t) => t.term.toLowerCase() !== lower);
  const nextExtra = [{ id, term, createdAt: nowISO }, ...(dict.extraVagueTerms || [])];

  return {
    ok: true,
    dictionary: {
      ...dict,
      extraVagueTerms: nextExtra,
      notVagueTerms: nextNotVague,
    },
  };
}

export function addNotVagueTerm(dictionary, rawTerm, { id, nowISO }) {
  const dict = dictionary || emptyDictionary();
  const check = validateTermText(rawTerm);
  if (!check.ok) return check;
  const term = check.term;
  const lower = term.toLowerCase();

  if ((dict.notVagueTerms || []).some((t) => t.term.toLowerCase() === lower)) {
    return { ok: false, error: 'Term is already marked as not vague.' };
  }
  if ((dict.notVagueTerms || []).length >= DICTIONARY_LIMITS.maxTermsPerList) {
    return {
      ok: false,
      error: `Not-vague terms limit (${DICTIONARY_LIMITS.maxTermsPerList}) reached.`,
    };
  }

  const nextExtra = (dict.extraVagueTerms || []).filter((t) => t.term.toLowerCase() !== lower);
  const nextNotVague = [{ id, term, createdAt: nowISO }, ...(dict.notVagueTerms || [])];

  return {
    ok: true,
    dictionary: {
      ...dict,
      extraVagueTerms: nextExtra,
      notVagueTerms: nextNotVague,
    },
  };
}

export function updateTermInList(dictionary, listKey, id, rawTerm) {
  const dict = dictionary || emptyDictionary();
  if (listKey !== 'extraVagueTerms' && listKey !== 'notVagueTerms') {
    return { ok: false, error: 'Invalid dictionary list.' };
  }

  const check = validateTermText(rawTerm);
  if (!check.ok) return check;
  const term = check.term;
  const lower = term.toLowerCase();

  if (
    listKey === 'extraVagueTerms' &&
    isBuiltInVagueTerm(term) &&
    !(dict.notVagueTerms || []).some((t) => t.term.toLowerCase() === lower)
  ) {
    return { ok: false, error: 'Already flagged.' };
  }

  const duplicateInSame = (dict[listKey] || []).some(
    (t) => t.id !== id && t.term.toLowerCase() === lower,
  );
  if (duplicateInSame) {
    return { ok: false, error: 'Term already exists in this list.' };
  }

  const otherKey = listKey === 'extraVagueTerms' ? 'notVagueTerms' : 'extraVagueTerms';
  const nextList = (dict[listKey] || []).map((t) => (t.id === id ? { ...t, term } : t));
  const nextOther = (dict[otherKey] || []).filter((t) => t.term.toLowerCase() !== lower);

  return {
    ok: true,
    dictionary: {
      ...dict,
      [listKey]: nextList,
      [otherKey]: nextOther,
    },
  };
}

export function removeTermFromList(dictionary, listKey, id) {
  const dict = dictionary || emptyDictionary();
  if (listKey !== 'extraVagueTerms' && listKey !== 'notVagueTerms') return dict;
  return {
    ...dict,
    [listKey]: (dict[listKey] || []).filter((t) => t.id !== id),
  };
}

export function normalizeKeywords(rawKeywords) {
  const arr = Array.isArray(rawKeywords)
    ? rawKeywords
    : typeof rawKeywords === 'string'
      ? rawKeywords.split(',')
      : [];

  const seen = new Set();
  const valid = [];

  for (const item of arr) {
    const kw = typeof item === 'string' ? item.trim().replace(/\s+/g, ' ') : '';
    if (!kw) continue;
    if (
      kw.length < DICTIONARY_LIMITS.keywordMinLength ||
      kw.length > DICTIONARY_LIMITS.keywordMaxLength ||
      isOnlySymbols(kw)
    ) {
      return {
        ok: false,
        error: `Each keyword must be ${DICTIONARY_LIMITS.keywordMinLength} to ${DICTIONARY_LIMITS.keywordMaxLength} characters and not symbols only.`,
      };
    }
    const lower = kw.toLowerCase();
    if (!seen.has(lower)) {
      seen.add(lower);
      valid.push(kw);
    }
  }

  if (valid.length === 0) {
    return { ok: false, error: 'Add at least one trigger keyword.' };
  }
  if (valid.length > DICTIONARY_LIMITS.maxKeywordsPerQuestion) {
    return {
      ok: false,
      error: `At most ${DICTIONARY_LIMITS.maxKeywordsPerQuestion} keywords per question.`,
    };
  }

  return { ok: true, keywords: valid };
}

export function validateCustomQuestionInput({ question, triggerKeywords, priority }) {
  const qText = typeof question === 'string' ? question.trim().replace(/\s+/g, ' ') : '';
  if (
    qText.length < DICTIONARY_LIMITS.questionMinLength ||
    qText.length > DICTIONARY_LIMITS.questionMaxLength
  ) {
    return {
      ok: false,
      error: `Question must be ${DICTIONARY_LIMITS.questionMinLength} to ${DICTIONARY_LIMITS.questionMaxLength} characters.`,
    };
  }

  const kwCheck = normalizeKeywords(triggerKeywords);
  if (!kwCheck.ok) return kwCheck;

  const p = priority === 1 || priority === 2 || priority === 3 ? priority : 2;
  return { ok: true, question: qText, triggerKeywords: kwCheck.keywords, priority: p };
}

export function addCustomQuestion(dictionary, input, { id, nowISO }) {
  const dict = dictionary || emptyDictionary();
  if ((dict.customQuestions || []).length >= DICTIONARY_LIMITS.maxCustomQuestions) {
    return {
      ok: false,
      error: `Custom questions limit (${DICTIONARY_LIMITS.maxCustomQuestions}) reached.`,
    };
  }

  const check = validateCustomQuestionInput(input);
  if (!check.ok) return check;

  const duplicate = (dict.customQuestions || []).some(
    (q) => q.question.toLowerCase() === check.question.toLowerCase(),
  );
  if (duplicate) {
    return { ok: false, error: 'That custom question already exists.' };
  }

  return {
    ok: true,
    dictionary: {
      ...dict,
      customQuestions: [
        {
          id,
          question: check.question,
          triggerKeywords: check.triggerKeywords,
          priority: check.priority,
          createdAt: nowISO,
        },
        ...(dict.customQuestions || []),
      ],
    },
  };
}

export function updateCustomQuestion(dictionary, id, input) {
  const dict = dictionary || emptyDictionary();
  const check = validateCustomQuestionInput(input);
  if (!check.ok) return check;

  const duplicate = (dict.customQuestions || []).some(
    (q) => q.id !== id && q.question.toLowerCase() === check.question.toLowerCase(),
  );
  if (duplicate) {
    return { ok: false, error: 'That custom question already exists.' };
  }

  return {
    ok: true,
    dictionary: {
      ...dict,
      customQuestions: (dict.customQuestions || []).map((q) =>
        q.id === id
          ? {
              ...q,
              question: check.question,
              triggerKeywords: check.triggerKeywords,
              priority: check.priority,
            }
          : q,
      ),
    },
  };
}

export function removeCustomQuestion(dictionary, id) {
  const dict = dictionary || emptyDictionary();
  return {
    ...dict,
    customQuestions: (dict.customQuestions || []).filter((q) => q.id !== id),
  };
}

export function exportDictionaryPayload(dictionary, exportedAtISO) {
  const dict = dictionary || emptyDictionary();
  return {
    app: 'BriefReady',
    schemaVersion: 1,
    exportedAt: exportedAtISO,
    extraVagueTerms: (dict.extraVagueTerms || []).map(({ id, term, createdAt }) => ({
      id,
      term,
      createdAt,
    })),
    notVagueTerms: (dict.notVagueTerms || []).map(({ id, term, createdAt }) => ({
      id,
      term,
      createdAt,
    })),
    customQuestions: (dict.customQuestions || []).map(
      ({ id, question, triggerKeywords, priority, createdAt }) => ({
        id,
        question,
        triggerKeywords: [...(triggerKeywords || [])],
        priority,
        createdAt,
      }),
    ),
  };
}

function containsDangerousKey(rawJson) {
  return /"(?:__proto__|constructor|prototype)"\s*:/i.test(rawJson);
}

function isPlainObject(val) {
  return Boolean(val) && typeof val === 'object' && !Array.isArray(val);
}

/**
 * Validate and merge an imported JSON dictionary into `currentDictionary`.
 */
export function validateAndPrepareImport(rawJsonText, currentDictionary, { makeId, nowISO }) {
  if (typeof rawJsonText !== 'string' || !rawJsonText.trim()) {
    return { ok: false, error: 'Import file is empty.' };
  }

  const byteSize = new TextEncoder().encode(rawJsonText).length;
  if (byteSize > DICTIONARY_LIMITS.importMaxBytes) {
    return { ok: false, error: 'Import file exceeds the 200 KB limit.' };
  }

  if (containsDangerousKey(rawJsonText)) {
    return { ok: false, error: 'Import rejected: unsafe property key detected.' };
  }

  let parsed;
  try {
    parsed = JSON.parse(rawJsonText, (key, value) => {
      if (FORBIDDEN_KEYS.has(key)) {
        throw new Error('Unsafe key');
      }
      return value;
    });
  } catch {
    return { ok: false, error: 'Could not parse dictionary JSON.' };
  }

  if (!isPlainObject(parsed) || parsed.schemaVersion !== 1) {
    return { ok: false, error: 'Unsupported or missing dictionary schemaVersion (expected 1).' };
  }

  let next = {
    schemaVersion: 1,
    extraVagueTerms: [...(currentDictionary?.extraVagueTerms || [])],
    notVagueTerms: [...(currentDictionary?.notVagueTerms || [])],
    customQuestions: [...(currentDictionary?.customQuestions || [])],
  };

  let added = 0;
  let skippedDuplicates = 0;
  let rejected = 0;

  if (Array.isArray(parsed.extraVagueTerms)) {
    for (const item of parsed.extraVagueTerms) {
      if (!isPlainObject(item) || typeof item.term !== 'string') {
        rejected += 1;
        continue;
      }
      const check = validateTermText(item.term);
      if (!check.ok) {
        rejected += 1;
        continue;
      }
      const lower = check.term.toLowerCase();
      if (next.extraVagueTerms.some((t) => t.term.toLowerCase() === lower)) {
        skippedDuplicates += 1;
        continue;
      }
      const res = addExtraVagueTerm(next, check.term, {
        id: typeof item.id === 'string' && item.id.trim() ? item.id.trim().slice(0, 60) : makeId('ev'),
        nowISO: typeof item.createdAt === 'string' ? item.createdAt : nowISO,
      });
      if (res.ok) {
        next = res.dictionary;
        added += 1;
      } else if (res.error === 'Already flagged.') {
        skippedDuplicates += 1;
      } else {
        rejected += 1;
      }
    }
  } else if (parsed.extraVagueTerms !== undefined) {
    rejected += 1;
  }

  if (Array.isArray(parsed.notVagueTerms)) {
    for (const item of parsed.notVagueTerms) {
      if (!isPlainObject(item) || typeof item.term !== 'string') {
        rejected += 1;
        continue;
      }
      const check = validateTermText(item.term);
      if (!check.ok) {
        rejected += 1;
        continue;
      }
      const lower = check.term.toLowerCase();
      if (next.notVagueTerms.some((t) => t.term.toLowerCase() === lower)) {
        skippedDuplicates += 1;
        continue;
      }
      const res = addNotVagueTerm(next, check.term, {
        id: typeof item.id === 'string' && item.id.trim() ? item.id.trim().slice(0, 60) : makeId('nv'),
        nowISO: typeof item.createdAt === 'string' ? item.createdAt : nowISO,
      });
      if (res.ok) {
        next = res.dictionary;
        added += 1;
      } else {
        rejected += 1;
      }
    }
  } else if (parsed.notVagueTerms !== undefined) {
    rejected += 1;
  }

  if (Array.isArray(parsed.customQuestions)) {
    for (const item of parsed.customQuestions) {
      if (!isPlainObject(item) || typeof item.question !== 'string') {
        rejected += 1;
        continue;
      }
      const check = validateCustomQuestionInput({
        question: item.question,
        triggerKeywords: item.triggerKeywords,
        priority: item.priority,
      });
      if (!check.ok) {
        rejected += 1;
        continue;
      }
      if (
        next.customQuestions.some((q) => q.question.toLowerCase() === check.question.toLowerCase())
      ) {
        skippedDuplicates += 1;
        continue;
      }
      const customId =
        typeof item.id === 'string' && item.id.trim() ? item.id.trim().slice(0, 60) : makeId('cq');
      const idConflict = next.customQuestions.some((q) => q.id === customId);
      const res = addCustomQuestion(next, check, {
        id: idConflict ? makeId('cq') : customId,
        nowISO: typeof item.createdAt === 'string' ? item.createdAt : nowISO,
      });
      if (res.ok) {
        next = res.dictionary;
        added += 1;
      } else {
        rejected += 1;
      }
    }
  } else if (parsed.customQuestions !== undefined) {
    rejected += 1;
  }

  return {
    ok: true,
    preview: { added, skippedDuplicates, rejected },
    mergedDictionary: next,
  };
}

export function validateStoredDictionary(raw) {
  if (!isPlainObject(raw) || raw.schemaVersion !== 1) return null;
  const empty = emptyDictionary();
  const res = validateAndPrepareImport(
    JSON.stringify({
      schemaVersion: 1,
      extraVagueTerms: Array.isArray(raw.extraVagueTerms) ? raw.extraVagueTerms : [],
      notVagueTerms: Array.isArray(raw.notVagueTerms) ? raw.notVagueTerms : [],
      customQuestions: Array.isArray(raw.customQuestions) ? raw.customQuestions : [],
    }),
    empty,
    {
      makeId: (prefix) => `${prefix}-recovered`,
      nowISO: '2026-12-10T00:00:00.000Z',
    },
  );
  return res.ok ? res.mergedDictionary : empty;
}
