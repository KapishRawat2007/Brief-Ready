import { useEffect, useRef, useState } from 'react';
import AppShell from './components/AppShell.jsx';
import BackgroundFX from './components/BackgroundFX.jsx';
import EditableSection from './components/EditableSection.jsx';
import ExportPanel from './components/ExportPanel.jsx';
import { SparkleIcon } from './components/icons.jsx';
import NoAssumptionsNotice from './components/NoAssumptionsNotice.jsx';
import OriginalPane from './components/OriginalPane.jsx';
import PrintView from './components/PrintView.jsx';
import ReferenceDate from './components/ReferenceDate.jsx';
import RequestInput from './components/RequestInput.jsx';
import ReviewPane from './components/ReviewPane.jsx';
import ThemeToggle from './components/ThemeToggle.jsx';
import { analyzeRequest } from './engine/analyze.js';
import { MAX_REQUEST_LENGTH, MESSAGES } from './engine/utils.js';
import { triggerButtonRipple } from './hooks/ripple.js';
import { useSpotlight } from './hooks/useSpotlight.js';
import { useTheme } from './hooks/useTheme.js';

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
  const [text, setText] = useState('');
  const [referenceDate, setReferenceDate] = useState(getTodayLocalISO);
  const [analysis, setAnalysis] = useState(null);
  const [edits, setEdits] = useState(EMPTY_EDITS);
  const [highlightedId, setHighlightedId] = useState(null);
  const [view, setView] = useState('input');
  const [scanKey, setScanKey] = useState(0);
  const [isLeavingInput, setIsLeavingInput] = useState(false);
  const [error, setError] = useState('');
  const [pendingOverwrite, setPendingOverwrite] = useState(null);
  const [isExportOpen, setIsExportOpen] = useState(false);
  const [exportSections, setExportSections] = useState({
    brief: true,
    checklist: true,
    questions: true,
    original: false,
  });
  const transitionTimerRef = useRef(null);
  const inputSpotlightRef = useSpotlight();
  const { theme, toggleTheme } = useTheme();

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

  function applyAnalysis(targetText = text, targetDate = referenceDate) {
    const result = analyzeRequest(targetText, { referenceDate: targetDate });
    setAnalysis(result);
    setEdits({
      brief: result.brief,
      checklist: result.checklist,
      questions: result.questions,
      dirty: false,
    });
    setHighlightedId(null);
    setPendingOverwrite(null);
    setError('');
    setIsLeavingInput(false);
    setScanKey((prev) => prev + 1);
    setView('result');
  }

  function runAnalysisWithTransition(targetText = text, targetDate = referenceDate) {
    if (view === 'input' && !prefersReducedMotion()) {
      setIsLeavingInput(true);
      if (transitionTimerRef.current) {
        clearTimeout(transitionTimerRef.current);
      }
      transitionTimerRef.current = setTimeout(() => {
        applyAnalysis(targetText, targetDate);
      }, 170);
      return;
    }
    applyAnalysis(targetText, targetDate);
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
      applyAnalysis(text, nextDate);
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
  }

  function handleReset(event) {
    triggerButtonRipple(event);
    if (transitionTimerRef.current) {
      clearTimeout(transitionTimerRef.current);
    }
    setText('');
    setReferenceDate(getTodayLocalISO());
    setAnalysis(null);
    setEdits(EMPTY_EDITS);
    setHighlightedId(null);
    setPendingOverwrite(null);
    setIsExportOpen(false);
    setIsLeavingInput(false);
    setScanKey(0);
    setError('');
    setView('input');
  }

  function handleEditRequest(event) {
    triggerButtonRipple(event);
    setIsLeavingInput(false);
    setView('input');
    setError('');
  }

  function handleBriefChange(value) {
    setEdits((prev) => ({ ...prev, brief: value, dirty: true }));
  }

  function handleChecklistChange(value) {
    setEdits((prev) => ({ ...prev, checklist: value, dirty: true }));
  }

  function handleQuestionsChange(value) {
    setEdits((prev) => ({ ...prev, questions: value, dirty: true }));
  }

  function handleToggleHighlight(id) {
    setHighlightedId((prev) => (prev === id ? null : id));
  }

  function handleToggleExportSection(key) {
    setExportSections((prev) => ({ ...prev, [key]: !prev[key] }));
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
    </>
  );

  const footerContent = (
    <p className="footer-text">
      BriefReady runs in your browser. Nothing is saved or sent anywhere.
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
            <div className="result-toolbar">
              <ReferenceDate value={referenceDate} onChange={handleReferenceDateChange} />
            </div>
            <div className="result-layout">
              <OriginalPane
                text={text}
                highlightedItem={highlightedItem}
                scanKey={scanKey}
              />

              <div className="right-column">
                <ReviewPane
                  items={analysis.items}
                  meta={analysis.meta}
                  highlightedId={highlightedId}
                  onToggleHighlight={handleToggleHighlight}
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
