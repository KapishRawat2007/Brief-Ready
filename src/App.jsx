import { useEffect, useRef, useState } from 'react';
import AppShell from './components/AppShell.jsx';
import BackgroundFX from './components/BackgroundFX.jsx';
import ConfirmDialog from './components/ConfirmDialog.jsx';
import DictionaryPanel from './components/DictionaryPanel.jsx';
import EditableSection from './components/EditableSection.jsx';
import ExportPanel from './components/ExportPanel.jsx';
import HistoryPanel from './components/HistoryPanel.jsx';
import { SparkleIcon } from './components/icons.jsx';
import NoAssumptionsNotice from './components/NoAssumptionsNotice.jsx';
import OriginalPane from './components/OriginalPane.jsx';
import PrintView from './components/PrintView.jsx';
import ReferenceDate from './components/ReferenceDate.jsx';
import RequestInput from './components/RequestInput.jsx';
import ReviewPane from './components/ReviewPane.jsx';
import StorageNotice from './components/StorageNotice.jsx';
import ThemeToggle from './components/ThemeToggle.jsx';
import { analyzeRequest } from './engine/analyze.js';
import { MAX_REQUEST_LENGTH, MESSAGES } from './engine/utils.js';
import { triggerButtonRipple } from './hooks/ripple.js';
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

export default function App() {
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
      restoredAnalysis = analyzeRequest(draft.text, { referenceDate: refDate, dictionary });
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
  const [referenceDate, setReferenceDate] = useState(initialState.referenceDate);
  const [analysis, setAnalysis] = useState(initialState.analysis);
  const [analysisStamp, setAnalysisStamp] = useState(() =>
    initialState.analysis ? dictionaryStamp : '',
  );
  const [edits, setEdits] = useState(initialState.edits);
  const [replyDraft, setReplyDraft] = useState(initialState.replyDraft);
  const [replyReceivedOn, setReplyReceivedOn] = useState(initialState.replyReceivedOn);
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
  const inputSpotlightRef = useSpotlight();
  const { theme, toggleTheme } = useTheme();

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

  function applyAnalysis(targetText = text, targetDate = referenceDate, shouldSaveHistory = true) {
    const result = analyzeRequest(targetText, {
      referenceDate: targetDate,
      dictionary,
    });
    const nextEdits = {
      brief: result.brief,
      checklist: result.checklist,
      questions: result.questions,
      dirty: false,
    };

    setAnalysis(result);
    setAnalysisStamp(dictionaryStamp);
    setEdits(nextEdits);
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
        replies: [],
        counts: result.meta.counts,
        dictionaryStamp,
      });
    }
  }

  function runAnalysisWithTransition(targetText = text, targetDate = referenceDate) {
    if (view === 'input' && !prefersReducedMotion()) {
      setIsLeavingInput(true);
      if (transitionTimerRef.current) {
        clearTimeout(transitionTimerRef.current);
      }
      transitionTimerRef.current = setTimeout(() => {
        applyAnalysis(targetText, targetDate, true);
      }, 170);
      return;
    }
    applyAnalysis(targetText, targetDate, true);
  }

  function handleAnalyze() {
    const validationError = validateText(text);
    if (validationError) {
      setError(validationError);
      return;
    }

    if (edits.dirty) {
      setPendingOverwrite({ nextDate: referenceDate });
      return;
    }

    runAnalysisWithTransition(text, referenceDate);
  }

  function handleReanalyzeFromDictionary() {
    if (edits.dirty) {
      setPendingOverwrite({ nextDate: referenceDate });
      return;
    }
    applyAnalysis(text, referenceDate, true);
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
      if (edits.dirty) {
        setPendingOverwrite({ nextDate });
        return;
      }
      setReferenceDate(nextDate);
      applyAnalysis(text, nextDate, true);
      return;
    }

    setReferenceDate(nextDate);
    setPendingOverwrite(null);
  }

  function handleConfirmOverwrite(event) {
    triggerButtonRipple(event);
    const nextDate = pendingOverwrite?.nextDate || referenceDate;
    setReferenceDate(nextDate);
    runAnalysisWithTransition(text, nextDate);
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
    if (transitionTimerRef.current) {
      clearTimeout(transitionTimerRef.current);
    }
    setText('');
    setReferenceDate(getTodayLocalISO());
    setAnalysis(null);
    setAnalysisStamp('');
    setEdits(EMPTY_EDITS);
    setReplyDraft('');
    setReplyReceivedOn(getTodayLocalISO());
    setActiveEntryId(null);
    setHighlightedId(null);
    setPendingOverwrite(null);
    setOpenedDictNotice(false);
    setIsExportOpen(false);
    setIsLeavingInput(false);
    setScanKey(0);
    setError('');
    setView('input');
    clearDraft();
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
    setHighlightedId((prev) => (prev === id ? null : id));
  }

  function handleToggleExportSection(key) {
    setExportSections((prev) => ({ ...prev, [key]: !prev[key] }));
  }

  function performOpenEntry(entry) {
    const refDate = entry.referenceDate || getTodayLocalISO();
    const result = analyzeRequest(entry.text, {
      referenceDate: refDate,
      dictionary,
    });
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
    setReferenceDate(refDate);
    setAnalysis(result);
    setAnalysisStamp(dictionaryStamp);
    setEdits(restoredEdits);
    setActiveEntryId(entry.id);
    setHighlightedId(null);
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

  const firstDeliverableQuote = analysis
    ? analysis.items.find((item) => item.status === 'confirmed' && item.kind === 'deliverable')?.quote || ''
    : '';

  const exportTitle = text.trim().replace(/\s+/g, ' ').slice(0, 50);

  const exportContent = {
    brief: edits.brief,
    checklist: edits.checklist,
    questions: edits.questions,
    original: text,
  };

  const visibleStorageStatus = storageStatus !== dismissedStatus ? storageStatus : 'ok';
  const dictionaryChanged = Boolean(analysis && analysisStamp && analysisStamp !== dictionaryStamp);

  const headerContent = (
    <>
      <div className="brand-row">
        <div className="brand-block">
          <h1 className="app-title">
            <SparkleIcon className="brand-sparkle fx-sparkles" size={22} />
            <span className="gradient-title fx-title-shimmer">
              <span className="gradient-title-base">BriefReady</span>
              <span className="gradient-title-glow" aria-hidden="true">
                BriefReady
              </span>
            </span>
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
              disabled={!analysis}
              title={!analysis ? 'Nothing to export yet. Analyse a request first.' : 'Open export options'}
              aria-describedby={!analysis ? 'export-disabled-hint' : undefined}
              onClick={(e) => {
                triggerButtonRipple(e);
                setIsExportOpen(true);
              }}
            >
              Export
            </button>
            {!analysis && (
              <span id="export-disabled-hint" className="visually-hidden">
                Nothing to export yet. Analyse a request first.
              </span>
            )}
          </span>
          <ThemeToggle theme={theme} onToggle={toggleTheme} />
        </div>
      </div>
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
      BriefReady runs in your browser. History, drafts, and dictionary stay on this device only.
    </p>
  );

  return (
    <>
      <BackgroundFX />
      <AppShell header={headerContent} footer={footerContent}>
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
                <span>Dictionary changed. Re-analyse to apply it to this request.</span>
                <button
                  type="button"
                  className="btn btn-primary btn-small fx-ripple"
                  onClick={handleReanalyzeFromDictionary}
                >
                  Re-analyse
                </button>
              </div>
            )}

            {openedDictNotice && (
              <div className="storage-notice storage-notice-info" role="status">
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
                  onToggleHighlight={handleToggleHighlight}
                  onMarkNotVague={(term) => {
                    addNotVague(term);
                  }}
                />

                <div className="draft-sections">
                  <EditableSection
                    id="brief-editor"
                    title="Draft brief"
                    value={edits.brief}
                    onChange={handleBriefChange}
                    copyLabel="Copy brief"
                    rows={8}
                  />

                  <EditableSection
                    id="checklist-editor"
                    title="Deliverables checklist"
                    value={edits.checklist}
                    onChange={handleChecklistChange}
                    copyLabel="Copy checklist"
                    rows={4}
                  />

                  <EditableSection
                    id="questions-editor"
                    title="Questions for the client"
                    value={edits.questions}
                    onChange={handleQuestionsChange}
                    copyLabel="Copy questions"
                    rows={6}
                  />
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
        onOpenEntry={handleOpenEntryRequest}
        onRenameEntry={renameHistoryEntry}
        onDuplicateEntry={duplicateHistoryEntry}
        onDeleteEntry={deleteHistoryEntry}
        onClearAll={clearHistory}
      />

      <DictionaryPanel
        isOpen={isDictionaryOpen}
        onClose={() => setIsDictionaryOpen(false)}
        dictionary={dictionary}
        todayISO={getTodayLocalISO()}
        onAddVague={addVague}
        onAddNotVague={addNotVague}
        onEditTerm={editTerm}
        onDeleteTerm={deleteTerm}
        onAddQuestion={addQuestion}
        onEditQuestion={editQuestion}
        onDeleteQuestion={deleteQuestion}
        onExportPayload={exportPayload}
        onPreviewImport={previewImport}
        onApplyImport={applyImport}
        onResetDictionary={resetDictionary}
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
      />

      <PrintView sections={exportSections} content={exportContent} />
    </>
  );
}
