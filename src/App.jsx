import { useEffect, useRef, useState } from 'react';
import AppShell from './components/AppShell.jsx';
import BackgroundFX from './components/BackgroundFX.jsx';
import ConfirmDialog from './components/ConfirmDialog.jsx';
import DictionaryPanel from './components/DictionaryPanel.jsx';
import EditableSection from './components/EditableSection.jsx';
import ExportPanel from './components/ExportPanel.jsx';
import HistoryPanel from './components/HistoryPanel.jsx';
import { BriefLogoIcon, CrossIcon, CursorIcon, QuestionIcon, SparkleIcon } from './components/icons.jsx';
import MergePreview from './components/MergePreview.jsx';
import NoAssumptionsNotice from './components/NoAssumptionsNotice.jsx';
import OriginalPane from './components/OriginalPane.jsx';
import PrintView from './components/PrintView.jsx';
import ReferenceDate from './components/ReferenceDate.jsx';
import ReplyPanel from './components/ReplyPanel.jsx';
import RequestInput from './components/RequestInput.jsx';
import ReviewPane from './components/ReviewPane.jsx';
import StorageNotice from './components/StorageNotice.jsx';
import ThemeToggle from './components/ThemeToggle.jsx';
import { analyzeRequest } from './engine/analyze.js';
import {
  applyMerge,
  previewMerge,
  replayReplies,
  resolveItemConflict,
} from './engine/replyMerge.js';
import { MAX_REQUEST_LENGTH, MESSAGES } from './engine/utils.js';
import { triggerButtonRipple } from './hooks/ripple.js';
import { useBusy } from './hooks/useBusy.js';
import { useDictionary } from './hooks/useDictionary.js';
import { loadInitialDraft, useDraftPersistence } from './hooks/useDraft.js';
import { useHistory } from './hooks/useHistory.js';
import { useSpotlight } from './hooks/useSpotlight.js';
import { useTheme } from './hooks/useTheme.js';
import { storage } from './storage/storage.js';

const EMPTY_EDITS = {
  brief: '',
  checklist: '',
  questions: '',
  dirty: false,
};

function getTodayLocalISO() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function prefersReducedMotion() {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export default function App({ cursorEnabled = true, onToggleCursor = null } = {}) {
  const {
    dictionary,
    stamp: dictionaryStamp,
    addVague,
    addNotVague,
    editTerm,
    deleteTerm,
    addQuestion,
    editQuestion,
    deleteQuestion,
    exportPayload,
    previewImport,
    applyImport,
    resetDictionary,
  } = useDictionary();

  const {
    entries: historyEntries,
    activeEntryId,
    setActiveEntryId,
    saveAnalysis,
    syncActiveEntry,
    rename: renameHistoryEntry,
    duplicate: duplicateHistoryEntry,
    remove: deleteHistoryEntry,
    clearHistory,
  } = useHistory();

  const [initialState] = useState(() => {
    const draft = loadInitialDraft();
    const today = getTodayLocalISO();
    if (!draft) {
      return {
        text: '',
        referenceDate: today,
        view: 'input',
        analysis: null,
        edits: EMPTY_EDITS,
        replyDraft: '',
        replyReceivedOn: today,
        activeEntryId: null,
        draftRestored: false,
      };
    }

    const refDate = draft.referenceDate || today;
    let restoredAnalysis = null;
    let restoredEdits = draft.edits || EMPTY_EDITS;
    let restoredView = draft.view;

    if (draft.view === 'result' && draft.text.trim() && draft.text.length <= MAX_REQUEST_LENGTH) {
      const base = analyzeRequest(draft.text, { referenceDate: refDate, dictionary });
      const matchingEntry = draft.activeEntryId
        ? historyEntries.find((e) => e.id === draft.activeEntryId)
        : null;
      const replayed = matchingEntry?.replies?.length
        ? replayReplies(base, matchingEntry.replies, dictionary).state
        : { ...base, replies: [] };
      restoredAnalysis = replayed;
      if (!draft.edits) {
        restoredEdits = {
          brief: restoredAnalysis.brief,
          checklist: restoredAnalysis.checklist,
          questions: restoredAnalysis.questions,
          dirty: false,
        };
      }
    } else {
      restoredView = 'input';
    }

    return {
      text: draft.text,
      referenceDate: refDate,
      view: restoredView,
      analysis: restoredAnalysis,
      edits: restoredEdits,
      replyDraft: draft.replyDraft || '',
      replyReceivedOn: draft.replyReceivedOn || today,
      activeEntryId: draft.activeEntryId || null,
      draftRestored: true,
    };
  });

  const [text, setText] = useState(initialState.text);
  const [analyzedText, setAnalyzedText] = useState(() =>
    initialState.analysis ? initialState.text : '',
  );
  const [referenceDate, setReferenceDate] = useState(initialState.referenceDate);
  const [analysis, setAnalysis] = useState(initialState.analysis);
  const [analysisStamp, setAnalysisStamp] = useState(() =>
    initialState.analysis ? dictionaryStamp : '',
  );
  const [edits, setEdits] = useState(initialState.edits);
  const [replyDraft, setReplyDraft] = useState(initialState.replyDraft);
  const [replyReceivedOn, setReplyReceivedOn] = useState(initialState.replyReceivedOn);
  const [replyError, setReplyError] = useState('');
  const [replyException, setReplyException] = useState(false);
  const [activeMergePreview, setActiveMergePreview] = useState(null);
  const [pendingMergeAccept, setPendingMergeAccept] = useState(null);
  const [replayWarnings, setReplayWarnings] = useState([]);

  const [highlightedId, setHighlightedId] = useState(null);
  const [view, setView] = useState(initialState.view);
  const [scanKey, setScanKey] = useState(0);
  const [isLeavingInput, setIsLeavingInput] = useState(false);
  const [error, setError] = useState('');
  const [pendingOverwrite, setPendingOverwrite] = useState(null);
  const [pendingOpenEntry, setPendingOpenEntry] = useState(null);
  const [openedDictNotice, setOpenedDictNotice] = useState(false);

  const [isExportOpen, setIsExportOpen] = useState(false);
  const [isHistoryOpen, setIsHistoryOpen] = useState(false);
  const [isDictionaryOpen, setIsDictionaryOpen] = useState(false);
  const [activeResultTab, setActiveResultTab] = useState('brief');
  const [newlyConfirmedIds, setNewlyConfirmedIds] = useState([]);
  const [cursorAnnouncement, setCursorAnnouncement] = useState('');
  const [exportSections, setExportSections] = useState({
    brief: true,
    checklist: true,
    questions: true,
    original: false,
  });

  const [storageStatus, setStorageStatus] = useState(() => storage.getStatus());
  const [dismissedStatus, setDismissedStatus] = useState('');
  const [draftRestoredNotice, setDraftRestoredNotice] = useState(initialState.draftRestored);

  const transitionTimerRef = useRef(null);
  const flashTimerRef = useRef(null);
  const inputSpotlightRef = useSpotlight();
  const { theme, toggleTheme } = useTheme();
  const { busy, runBusy } = useBusy();

  useEffect(() => {
    if (initialState.activeEntryId) {
      setActiveEntryId(initialState.activeEntryId);
    }
  }, [initialState.activeEntryId, setActiveEntryId]);

  useEffect(() => {
    return storage.subscribe((nextStatus) => {
      setStorageStatus(nextStatus);
      setDismissedStatus('');
    });
  }, []);

  const { clearDraft } = useDraftPersistence({
    text,
    referenceDate,
    view,
    edits,
    replyDraft,
    replyReceivedOn,
    activeEntryId,
  });

  useEffect(() => {
    return () => {
      if (transitionTimerRef.current) {
        clearTimeout(transitionTimerRef.current);
      }
      if (flashTimerRef.current) {
        clearTimeout(flashTimerRef.current);
      }
    };
  }, []);

  function validateText(value) {
    if (!value.trim()) {
      return MESSAGES.empty;
    }
    if (value.length > MAX_REQUEST_LENGTH) {
      return MESSAGES.tooLong;
    }
    return '';
  }

  function applyAnalysis(
    targetText = text,
    targetDate = referenceDate,
    shouldSaveHistory = true,
    repliesToReplay = [],
  ) {
    const base = analyzeRequest(targetText, {
      referenceDate: targetDate,
      dictionary,
    });
    const { state: finalState, notApplied } =
      repliesToReplay.length > 0
        ? replayReplies(base, repliesToReplay, dictionary)
        : { state: { ...base, replies: [] }, notApplied: [] };

    const nextEdits = {
      brief: finalState.brief,
      checklist: finalState.checklist,
      questions: finalState.questions,
      dirty: false,
    };

    setAnalysis(finalState);
    setAnalyzedText(targetText);
    setAnalysisStamp(dictionaryStamp);
    setEdits(nextEdits);
    setReplayWarnings(notApplied);
    setHighlightedId(null);
    setPendingOverwrite(null);
    setOpenedDictNotice(false);
    setError('');
    setIsLeavingInput(false);
    setScanKey((prev) => prev + 1);
    setView('result');

    if (shouldSaveHistory) {
      saveAnalysis({
        text: targetText,
        referenceDate: targetDate,
        edits: nextEdits,
        replies: finalState.replies || [],
        counts: finalState.meta.counts,
        dictionaryStamp,
      });
    }
  }

  function runAnalysisWithTransition(
    targetText = text,
    targetDate = referenceDate,
    repliesToReplay = [],
  ) {
    if (view === 'input' && !prefersReducedMotion()) {
      setIsLeavingInput(true);
      if (transitionTimerRef.current) {
        clearTimeout(transitionTimerRef.current);
      }
      transitionTimerRef.current = setTimeout(() => {
        applyAnalysis(targetText, targetDate, true, repliesToReplay);
      }, 170);
      return;
    }
    applyAnalysis(targetText, targetDate, true, repliesToReplay);
  }

  function handleAnalyze() {
    runBusy(() => {
      if (isLeavingInput) return;
      const validationError = validateText(text);
      if (validationError) {
        setError(validationError);
        return;
      }

      const existingReplies = analysis?.replies || [];
      if (edits.dirty) {
        setPendingOverwrite({ nextDate: referenceDate, replies: existingReplies });
        return;
      }

      runAnalysisWithTransition(text, referenceDate, existingReplies);
    });
  }

  function handleReanalyzeFromDictionary() {
    runBusy(() => {
      const existingReplies = analysis?.replies || [];
      if (edits.dirty) {
        setPendingOverwrite({ nextDate: referenceDate, replies: existingReplies });
        return;
      }
      applyAnalysis(text, referenceDate, true, existingReplies);
    });
  }

  function handleReferenceDateChange(nextDate) {
    if (!nextDate) return;
    if (view === 'result') {
      const validationError = validateText(text);
      if (validationError) {
        setReferenceDate(nextDate);
        setError(validationError);
        return;
      }
      const existingReplies = analysis?.replies || [];
      if (edits.dirty) {
        setPendingOverwrite({ nextDate, replies: existingReplies });
        return;
      }
      setReferenceDate(nextDate);
      applyAnalysis(text, nextDate, true, existingReplies);
      return;
    }

    setReferenceDate(nextDate);
    setPendingOverwrite(null);
  }

  function handleConfirmOverwrite(event) {
    triggerButtonRipple(event);
    const nextDate = pendingOverwrite?.nextDate || referenceDate;
    const repliesToReplay = pendingOverwrite?.replies || [];
    setReferenceDate(nextDate);
    runAnalysisWithTransition(text, nextDate, repliesToReplay);
  }

  function handleCancelOverwrite(event) {
    triggerButtonRipple(event);
    setPendingOverwrite(null);
    if (analysis) {
      setView('result');
    }
  }

  function handleTextChange(nextText) {
    setText(nextText);
    setPendingOverwrite(null);
    if (error) {
      setError('');
    }
  }

  function handleSelectSample(sampleText) {
    setText(sampleText);
    setError('');
    setPendingOverwrite(null);
  }

  function handleClear() {
    setText('');
    setError('');
    setPendingOverwrite(null);
    clearDraft();
  }

  function handleReset(event) {
    triggerButtonRipple(event);
    runBusy(() => {
      if (transitionTimerRef.current) {
        clearTimeout(transitionTimerRef.current);
      }
      setText('');
      setAnalyzedText('');
      setReferenceDate(getTodayLocalISO());
      setAnalysis(null);
      setAnalysisStamp('');
      setEdits(EMPTY_EDITS);
      setReplyDraft('');
      setReplyReceivedOn(getTodayLocalISO());
      setReplyError('');
      setReplyException(false);
      setActiveMergePreview(null);
      setPendingMergeAccept(null);
      setReplayWarnings([]);
      setActiveEntryId(null);
      setHighlightedId(null);
      setNewlyConfirmedIds([]);
      setActiveResultTab('brief');
      setPendingOverwrite(null);
      setOpenedDictNotice(false);
      setIsExportOpen(false);
      setIsLeavingInput(false);
      setScanKey(0);
      setError('');
      setView('input');
      clearDraft();
    });
  }

  function handleEditRequest(event) {
    triggerButtonRipple(event);
    setIsLeavingInput(false);
    setView('input');
    setError('');
  }

  function updateEditsAndSync(updater) {
    setEdits((prev) => {
      const next = updater(prev);
      if (activeEntryId) {
        syncActiveEntry(activeEntryId, { edits: next });
      }
      return next;
    });
  }

  function handleBriefChange(value) {
    updateEditsAndSync((prev) => ({ ...prev, brief: value, dirty: true }));
  }

  function handleChecklistChange(value) {
    updateEditsAndSync((prev) => ({ ...prev, checklist: value, dirty: true }));
  }

  function handleQuestionsChange(value) {
    updateEditsAndSync((prev) => ({ ...prev, questions: value, dirty: true }));
  }

  function handleToggleHighlight(id) {
    const nextId = highlightedId === id ? null : id;
    setHighlightedId(nextId);
    if (nextId && analysis) {
      const target = analysis.items.find((item) => item.id === nextId);
      if (
        target &&
        Array.isArray(target.evidence) &&
        target.evidence.length > 0 &&
        target.start === null
      ) {
        setActiveResultTab('reply');
      }
    }
  }

  function handleToggleExportSection(key) {
    setExportSections((prev) => ({ ...prev, [key]: !prev[key] }));
  }

  function handlePreviewMerge() {
    runBusy(() => {
      if (!analysis) return;
      if (!replyDraft.trim()) {
        setReplyException(false);
        setReplyError('Paste the client\'s reply to begin.');
        return;
      }
      if (replyDraft.length > MAX_REQUEST_LENGTH) {
        setReplyException(false);
        setReplyError('Reply is too long (max 10,000 characters). Paste one reply at a time.');
        return;
      }
      setReplyError('');
      setReplyException(false);
      try {
        const preview = previewMerge(
          analysis,
          { text: replyDraft, receivedOn: replyReceivedOn },
          dictionary,
        );
        if (preview.isQuestionList) {
          setReplyError(preview.error);
          return;
        }
        setActiveMergePreview(preview);
      } catch (err) {
        console.error('Reply preview failed:', err);
        setReplyException(true);
        setReplyError('Something went wrong while matching this reply. Reset to clear and try again.');
      }
    });
  }

  function commitMerge(preview, decisions, keepManualEdits = false) {
    if (!analysis || !preview) return;
    let mergedState;
    try {
      mergedState = applyMerge(
        analysis,
        preview,
        { ...decisions, mergedAt: new Date().toISOString() },
        dictionary,
      );
    } catch (err) {
      console.error('Reply merge failed:', err);
      setActiveMergePreview(null);
      setPendingMergeAccept(null);
      setReplyException(true);
      setReplyError('Something went wrong while applying this reply merge. Reset to clear and try again.');
      return;
    }

    const nextEdits = keepManualEdits
      ? edits
      : {
          brief: mergedState.brief,
          checklist: mergedState.checklist,
          questions: mergedState.questions,
          dirty: false,
        };

    const prevStatusById = new Map(
      (analysis.items || []).map((item) => [item.id, item.status]),
    );
    const justConfirmed = mergedState.items
      .filter(
        (item) => item.status === 'confirmed' && prevStatusById.get(item.id) !== 'confirmed',
      )
      .map((item) => item.id);

    setAnalysis(mergedState);
    setEdits(nextEdits);
    setReplyDraft('');
    setReplyError('');
    setReplyException(false);
    setActiveMergePreview(null);
    setPendingMergeAccept(null);
    setNewlyConfirmedIds(justConfirmed);
    if (flashTimerRef.current) clearTimeout(flashTimerRef.current);
    if (justConfirmed.length > 0) {
      flashTimerRef.current = setTimeout(() => setNewlyConfirmedIds([]), 2400);
    }

    if (activeEntryId) {
      syncActiveEntry(activeEntryId, {
        edits: nextEdits,
        replies: mergedState.replies,
        counts: mergedState.meta.counts,
      });
    }
  }

  function handleAcceptMerge(decisions) {
    runBusy(() => {
      if (!activeMergePreview) return;
      if (edits.dirty) {
        setPendingMergeAccept({ preview: activeMergePreview, decisions });
        setActiveMergePreview(null);
        return;
      }
      commitMerge(activeMergePreview, decisions, false);
    });
  }

  function handleResolveConflict(itemId, choice) {
    if (!analysis) return;
    const nextState = resolveItemConflict(analysis, itemId, choice);
    const nextEdits = edits.dirty
      ? edits
      : {
          brief: nextState.brief,
          checklist: nextState.checklist,
          questions: nextState.questions,
          dirty: false,
        };
    setAnalysis(nextState);
    setEdits(nextEdits);
    if (activeEntryId) {
      syncActiveEntry(activeEntryId, {
        edits: nextEdits,
        replies: nextState.replies,
        counts: nextState.meta.counts,
      });
    }
  }

  function performOpenEntry(entry) {
    const refDate = entry.referenceDate || getTodayLocalISO();
    const base = analyzeRequest(entry.text, {
      referenceDate: refDate,
      dictionary,
    });
    const entryReplies = Array.isArray(entry.replies) ? entry.replies : [];
    const { state: result, notApplied } =
      entryReplies.length > 0
        ? replayReplies(base, entryReplies, dictionary)
        : { state: { ...base, replies: [] }, notApplied: [] };

    const restoredEdits = entry.edits
      ? {
          brief: entry.edits.brief ?? result.brief,
          checklist: entry.edits.checklist ?? result.checklist,
          questions: entry.edits.questions ?? result.questions,
          dirty: Boolean(entry.edits.dirty),
        }
      : {
          brief: result.brief,
          checklist: result.checklist,
          questions: result.questions,
          dirty: false,
        };

    setText(entry.text);
    setAnalyzedText(entry.text);
    setReferenceDate(refDate);
    setAnalysis(result);
    setAnalysisStamp(dictionaryStamp);
    setEdits(restoredEdits);
    setReplayWarnings(notApplied);
    setReplyDraft('');
    setReplyError('');
    setActiveEntryId(entry.id);
    setHighlightedId(null);
    setActiveResultTab('brief');
    setPendingOverwrite(null);
    setPendingOpenEntry(null);
    setError('');
    setScanKey((prev) => prev + 1);
    setOpenedDictNotice(
      Boolean(entry.dictionaryStamp && entry.dictionaryStamp !== dictionaryStamp),
    );
    setIsHistoryOpen(false);
    setView('result');
  }

  function handleOpenEntryRequest(entry) {
    const hasUnanalysedTypedText =
      view === 'input' && text.trim().length > 0 && (!analysis || !activeEntryId);
    const hasUnsentReplyDraft = replyDraft.trim().length > 0;

    if (hasUnanalysedTypedText || hasUnsentReplyDraft) {
      setPendingOpenEntry(entry);
      return;
    }

    performOpenEntry(entry);
  }

  const highlightedItem =
    analysis && highlightedId
      ? analysis.items.find((item) => item.id === highlightedId) || null
      : null;

  const openItemsForManualAssign = analysis
    ? analysis.items.filter((i) => i.status === 'missing' || i.status === 'unclear')
    : [];

  const firstDeliverableQuote = analysis
    ? analysis.items.find((item) => item.status === 'confirmed' && item.kind === 'deliverable')?.quote || ''
    : '';

  const activeHistoryEntry = activeEntryId
    ? historyEntries.find((entry) => entry.id === activeEntryId) || null
    : null;

  const exportTitle = activeHistoryEntry?.title || text.trim().replace(/\s+/g, ' ').slice(0, 50);

  const exportContent = {
    brief: edits.brief,
    checklist: edits.checklist,
    questions: edits.questions,
    original: text,
  };

  const isAnalysisStale = Boolean(analysis && text !== analyzedText);
  const canExport = Boolean(analysis && view === 'result' && !isAnalysisStale);
  const exportDisabledHint = !analysis
    ? 'Nothing to export yet. Analyse a request first.'
    : 'Analyse your updated request before exporting.';
  const visibleStorageStatus = storageStatus !== dismissedStatus ? storageStatus : 'ok';
  const dictionaryChanged = Boolean(analysis && analysisStamp && analysisStamp !== dictionaryStamp);

  const RESULT_TABS = [
    { id: 'brief', label: 'Brief' },
    { id: 'checklist', label: 'Checklist' },
    {
      id: 'questions',
      label: 'Questions',
      badge: analysis?.meta?.questionCount || 0,
    },
    {
      id: 'reply',
      label: 'Reply',
      badge: analysis?.replies?.length || 0,
    },
  ];

  const activeResultTabIndex = Math.max(
    0,
    RESULT_TABS.findIndex((t) => t.id === activeResultTab),
  );

  function handleResultTabKeyDown(event, index) {
    if (event.key === 'ArrowRight') {
      event.preventDefault();
      setActiveResultTab(RESULT_TABS[(index + 1) % RESULT_TABS.length].id);
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault();
      setActiveResultTab(RESULT_TABS[(index - 1 + RESULT_TABS.length) % RESULT_TABS.length].id);
    } else if (event.key === 'Home') {
      event.preventDefault();
      setActiveResultTab(RESULT_TABS[0].id);
    } else if (event.key === 'End') {
      event.preventDefault();
      setActiveResultTab(RESULT_TABS[RESULT_TABS.length - 1].id);
    }
  }

  const headerContent = (
    <div className="brand-row">
      <div className="brand-block">
        <h1 className="app-title">
          <BriefLogoIcon className="brand-logo" size={28} />
          <span className="gradient-title fx-title-shimmer">
            <span className="gradient-title-base">BriefReady</span>
            <span className="gradient-title-glow" aria-hidden="true">
              BriefReady
            </span>
          </span>
          <SparkleIcon className="brand-sparkle fx-sparkles" size={16} />
        </h1>
        <p className="app-subtitle">
          Paste a vague client request. Get a clear, honest brief.
        </p>
        <div className="hero-accent-line" aria-hidden="true" />
      </div>
      <div className="header-actions">
        <button
          type="button"
          className="btn btn-secondary fx-ripple"
          onClick={(e) => {
            triggerButtonRipple(e);
            setIsHistoryOpen(true);
          }}
        >
          History ({historyEntries.length})
        </button>
        <button
          type="button"
          className="btn btn-secondary fx-ripple"
          onClick={(e) => {
            triggerButtonRipple(e);
            setIsDictionaryOpen(true);
          }}
        >
          Dictionary
        </button>
        {view === 'result' && (
          <>
            <button
              type="button"
              className="btn btn-secondary fx-ripple"
              onClick={handleEditRequest}
            >
              Edit request
            </button>
            <button
              type="button"
              className="btn btn-secondary fx-ripple"
              disabled={busy}
              aria-busy={busy}
              onClick={handleReset}
            >
              Reset
            </button>
          </>
        )}
        <span className="export-trigger-wrap">
          <button
            type="button"
            className="btn btn-secondary fx-ripple"
            disabled={!canExport}
            title={!canExport ? exportDisabledHint : 'Open export options'}
            aria-describedby={!canExport ? 'export-disabled-hint' : undefined}
            onClick={(e) => {
              triggerButtonRipple(e);
              setIsExportOpen(true);
            }}
          >
            Export
          </button>
          {!canExport && (
            <span id="export-disabled-hint" className="visually-hidden">
              {exportDisabledHint}
            </span>
          )}
        </span>
        {onToggleCursor && (
          <>
            <button
              type="button"
              className={`btn btn-secondary cursor-header-toggle fx-ripple ${cursorEnabled ? 'is-cursor-on' : 'is-cursor-off'}`}
              aria-pressed={cursorEnabled}
              aria-label={cursorEnabled ? 'Custom cursor: on' : 'Custom cursor: off'}
              title={cursorEnabled ? 'Custom cursor: on' : 'Custom cursor: off'}
              onClick={(e) => {
                triggerButtonRipple(e);
                setCursorAnnouncement(cursorEnabled ? 'Custom cursor off' : 'Custom cursor on');
                onToggleCursor();
              }}
            >
              <CursorIcon enabled={cursorEnabled} className="cursor-toggle-icon" />
              <span className="cursor-toggle-label">Cursor</span>
            </button>
            <span className="visually-hidden" aria-live="polite">
              {cursorAnnouncement}
            </span>
          </>
        )}
        <ThemeToggle theme={theme} onToggle={toggleTheme} />
      </div>
    </div>
  );

  const heroNotices = (
    <>
      <NoAssumptionsNotice />
      <StorageNotice
        status={visibleStorageStatus}
        draftRestored={draftRestoredNotice}
        onDismissStatus={() => setDismissedStatus(storageStatus)}
        onDismissDraft={() => setDraftRestoredNotice(false)}
      />
    </>
  );

  const footerContent = (
    <p className="footer-text">
      Built by Team Khotey Sikkey · BriefReady runs in your browser. History, drafts, and dictionary stay on this device only.
    </p>
  );

  return (
    <>
      <BackgroundFX />
      <AppShell header={headerContent} heroNotices={heroNotices} footer={footerContent}>
        {pendingOverwrite && (
          <div className="confirm-banner" role="alertdialog" aria-labelledby="overwrite-title">
            <p id="overwrite-title" className="confirm-text">
              You have edited the draft. Re-analysing will replace your edits.
            </p>
            <div className="button-row">
              <button
                type="button"
                className="btn btn-primary fx-grad-border fx-ripple"
                onClick={handleConfirmOverwrite}
              >
                Replace edits
              </button>
              <button
                type="button"
                className="btn btn-secondary fx-ripple"
                onClick={handleCancelOverwrite}
              >
                Keep my edits
              </button>
            </div>
          </div>
        )}

        {view === 'input' && (
          <section
            ref={inputSpotlightRef}
            className={`input-panel fx-spotlight fx-grad-border ${isLeavingInput ? 'view-leaving' : 'view-enter'}`}
            aria-label="Request input"
          >
            <RequestInput
              text={text}
              referenceDate={referenceDate}
              busy={busy}
              isAnalyzing={isLeavingInput}
              onChange={handleTextChange}
              onReferenceDateChange={handleReferenceDateChange}
              onAnalyze={handleAnalyze}
              onClear={handleClear}
              onSelectSample={handleSelectSample}
              error={error}
            />
          </section>
        )}

        {view === 'result' && analysis && (
          <div className="result-view-enter">
            {dictionaryChanged && (
              <div className="dict-changed-banner" role="status">
                <span className="banner-msg-with-icon">
                  <QuestionIcon size={15} className="notice-inline-icon" />
                  <span>Dictionary changed. Re-analyse to apply it to this request.</span>
                </span>
                <button
                  type="button"
                  className="btn btn-primary btn-small fx-ripple"
                  disabled={busy}
                  aria-busy={busy}
                  onClick={handleReanalyzeFromDictionary}
                >
                  Re-analyse
                </button>
              </div>
            )}

            {openedDictNotice && (
              <div className="storage-notice storage-notice-info" role="status">
                <QuestionIcon size={16} className="notice-icon" />
                <span className="storage-notice-text">
                  Your dictionary changed since this entry was saved; labels reflect your current dictionary.
                </span>
                <button
                  type="button"
                  className="btn btn-secondary btn-small"
                  onClick={() => setOpenedDictNotice(false)}
                >
                  Dismiss
                </button>
              </div>
            )}

            {replayWarnings.length > 0 && (
              <div className="storage-notice storage-notice-corrupted" role="status">
                <CrossIcon size={16} className="notice-icon" />
                <span className="storage-notice-text">
                  {replayWarnings.length} previously merged reply decision(s) could not be re-applied after dictionary changes ({replayWarnings.map((w) => w.itemId).join(', ')}).
                </span>
                <button
                  type="button"
                  className="btn btn-secondary btn-small"
                  onClick={() => setReplayWarnings([])}
                >
                  Dismiss
                </button>
              </div>
            )}

            <div className="result-toolbar">
              <ReferenceDate value={referenceDate} onChange={handleReferenceDateChange} />
            </div>
            <div className="result-layout">
              <OriginalPane
                text={text}
                highlightedItem={highlightedItem}
                scanKey={scanKey}
                onMarkVague={addVague}
              />

              <div className="right-column">
                <ReviewPane
                  items={analysis.items}
                  meta={analysis.meta}
                  highlightedId={highlightedId}
                  newlyConfirmedIds={newlyConfirmedIds}
                  onToggleHighlight={handleToggleHighlight}
                  onMarkNotVague={(term) => {
                    addNotVague(term);
                  }}
                  onResolveConflict={handleResolveConflict}
                />

                <div className="workspace-tabs-shell">
                  <div className="workspace-tabs-bar">
                    <div
                      className="workspace-tablist segmented-tabs"
                      role="tablist"
                      aria-label="Brief outputs and reply"
                      style={{
                        '--tab-count': RESULT_TABS.length,
                        '--tab-index': activeResultTabIndex,
                      }}
                    >
                      <span className="segmented-tabs-indicator" aria-hidden="true" />
                      {RESULT_TABS.map((tab, idx) => (
                        <button
                          key={tab.id}
                          id={`workspace-tab-${tab.id}`}
                          type="button"
                          role="tab"
                          aria-selected={activeResultTab === tab.id}
                          aria-controls={`workspace-panel-${tab.id}`}
                          tabIndex={activeResultTab === tab.id ? 0 : -1}
                          className={`segmented-tab-btn ${activeResultTab === tab.id ? 'is-active' : ''}`}
                          onClick={() => setActiveResultTab(tab.id)}
                          onKeyDown={(e) => handleResultTabKeyDown(e, idx)}
                        >
                          <span>{tab.label}</span>
                          {tab.badge > 0 && <span className="tab-count-badge">{tab.badge}</span>}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div
                    key={activeResultTab}
                    id={`workspace-panel-${activeResultTab}`}
                    role="tabpanel"
                    aria-labelledby={`workspace-tab-${activeResultTab}`}
                    className="tab-panel-fade"
                  >
                    {activeResultTab === 'brief' && (
                      <EditableSection
                        id="brief-editor"
                        title="Draft brief"
                        value={edits.brief}
                        onChange={handleBriefChange}
                        copyLabel="Copy brief"
                        emptyMessage="No draft brief generated yet."
                        animateReveal={false}
                        rows={8}
                      />
                    )}

                    {activeResultTab === 'checklist' && (
                      <EditableSection
                        id="checklist-editor"
                        title="Deliverables checklist"
                        value={edits.checklist}
                        onChange={handleChecklistChange}
                        copyLabel="Copy checklist"
                        emptyMessage="No deliverables checklist generated yet."
                        animateReveal={false}
                        rows={4}
                      />
                    )}

                    {activeResultTab === 'questions' && (
                      <EditableSection
                        id="questions-editor"
                        title="Questions for the client"
                        value={edits.questions}
                        onChange={handleQuestionsChange}
                        copyLabel="Copy questions"
                        emptyMessage="No open questions to send yet."
                        animateReveal={false}
                        rows={6}
                      />
                    )}

                    {activeResultTab === 'reply' && (
                      <ReplyPanel
                        hasAnalysis={Boolean(analysis)}
                        replyText={replyDraft}
                        replyReceivedOn={replyReceivedOn}
                        replyError={replyError}
                        replyException={replyException}
                        mergedReplies={analysis.replies || []}
                        highlightedItem={highlightedItem}
                        busy={busy}
                        onReplyTextChange={(val) => {
                          setReplyDraft(val);
                          if (replyError) setReplyError('');
                          if (replyException) setReplyException(false);
                        }}
                        onReplyDateChange={setReplyReceivedOn}
                        onPreviewMerge={handlePreviewMerge}
                        onClearReply={() => {
                          setReplyDraft('');
                          setReplyError('');
                          setReplyException(false);
                        }}
                        onReset={handleReset}
                      />
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </AppShell>

      <HistoryPanel
        isOpen={isHistoryOpen}
        onClose={() => setIsHistoryOpen(false)}
        entries={historyEntries}
        activeEntryId={activeEntryId}
        busy={busy}
        onOpenEntry={(entry) => runBusy(() => handleOpenEntryRequest(entry))}
        onRenameEntry={(id, title) => {
          let result;
          runBusy(() => {
            result = renameHistoryEntry(id, title);
          });
          return result;
        }}
        onDuplicateEntry={(id) => runBusy(() => duplicateHistoryEntry(id))}
        onDeleteEntry={(id) => runBusy(() => deleteHistoryEntry(id))}
        onClearAll={() => runBusy(() => clearHistory())}
      />

      <DictionaryPanel
        isOpen={isDictionaryOpen}
        onClose={() => setIsDictionaryOpen(false)}
        dictionary={dictionary}
        todayISO={getTodayLocalISO()}
        busy={busy}
        onAddVague={addVague}
        onAddNotVague={addNotVague}
        onEditTerm={editTerm}
        onDeleteTerm={deleteTerm}
        onAddQuestion={addQuestion}
        onEditQuestion={editQuestion}
        onDeleteQuestion={deleteQuestion}
        onExportPayload={exportPayload}
        onPreviewImport={previewImport}
        onApplyImport={(pending, mode) => {
          let result;
          runBusy(() => {
            result = applyImport(pending, mode);
          });
          return result;
        }}
        onResetDictionary={() => runBusy(() => resetDictionary())}
      />

      <MergePreview
        isOpen={Boolean(activeMergePreview)}
        preview={activeMergePreview}
        openItems={openItemsForManualAssign}
        busy={busy}
        onAccept={handleAcceptMerge}
        onCancel={() => setActiveMergePreview(null)}
      />

      <ConfirmDialog
        isOpen={Boolean(pendingMergeAccept)}
        title="Replace edited brief, checklist, and questions?"
        message="You have edited the brief, checklist, or questions. Accepting this reply merge will regenerate them."
        confirmLabel="Replace with merged draft"
        cancelLabel="Cancel"
        restoreFocusSelector="#preview-merge-btn"
        onConfirm={() => {
          if (pendingMergeAccept) {
            commitMerge(pendingMergeAccept.preview, pendingMergeAccept.decisions, false);
          }
        }}
        onCancel={() => setPendingMergeAccept(null)}
      />

      <ConfirmDialog
        isOpen={Boolean(pendingOpenEntry)}
        title="Open saved request?"
        message="You have unanalysed text or an unsent reply draft. Opening this entry will replace your current working draft."
        confirmLabel="Open entry"
        cancelLabel="Cancel"
        onConfirm={() => {
          if (pendingOpenEntry) {
            performOpenEntry(pendingOpenEntry);
          }
        }}
        onCancel={() => setPendingOpenEntry(null)}
      />

      <ExportPanel
        isOpen={isExportOpen}
        onClose={() => setIsExportOpen(false)}
        sections={exportSections}
        onToggleSection={handleToggleExportSection}
        content={exportContent}
        deliverableQuote={firstDeliverableQuote}
        title={exportTitle}
        todayISO={getTodayLocalISO()}
        busy={busy}
        onBusyRun={runBusy}
      />

      <PrintView sections={exportSections} content={exportContent} />
    </>
  );
}
