import { useState } from 'react';
import EditableSection from './components/EditableSection.jsx';
import NoAssumptionsNotice from './components/NoAssumptionsNotice.jsx';
import OriginalPane from './components/OriginalPane.jsx';
import RequestInput from './components/RequestInput.jsx';
import ReviewPane from './components/ReviewPane.jsx';
import { analyzeRequest } from './engine/analyze.js';
import { MAX_REQUEST_LENGTH, MESSAGES } from './engine/utils.js';

const EMPTY_EDITS = {
  brief: '',
  checklist: '',
  questions: '',
  dirty: false,
};

export default function App() {
  const [text, setText] = useState('');
  const [analysis, setAnalysis] = useState(null);
  const [edits, setEdits] = useState(EMPTY_EDITS);
  const [highlightedId, setHighlightedId] = useState(null);
  const [view, setView] = useState('input');
  const [error, setError] = useState('');
  const [pendingOverwrite, setPendingOverwrite] = useState(false);

  function validateText(value) {
    if (!value.trim()) {
      return MESSAGES.empty;
    }
    if (value.length > MAX_REQUEST_LENGTH) {
      return MESSAGES.tooLong;
    }
    return '';
  }

  function runAnalysis() {
    const result = analyzeRequest(text);
    setAnalysis(result);
    setEdits({
      brief: result.brief,
      checklist: result.checklist,
      questions: result.questions,
      dirty: false,
    });
    setHighlightedId(null);
    setPendingOverwrite(false);
    setError('');
    setView('result');
  }

  function handleAnalyze() {
    const validationError = validateText(text);
    if (validationError) {
      setError(validationError);
      return;
    }

    if (edits.dirty) {
      setPendingOverwrite(true);
      return;
    }

    runAnalysis();
  }

  function handleConfirmOverwrite() {
    runAnalysis();
  }

  function handleCancelOverwrite() {
    setPendingOverwrite(false);
    setView('result');
  }

  function handleTextChange(nextText) {
    setText(nextText);
    setPendingOverwrite(false);
    if (error) {
      setError('');
    }
  }

  function handleSelectSample(sampleText) {
    setText(sampleText);
    setError('');
    setPendingOverwrite(false);
  }

  function handleClear() {
    setText('');
    setError('');
    setPendingOverwrite(false);
  }

  function handleReset() {
    setText('');
    setAnalysis(null);
    setEdits(EMPTY_EDITS);
    setHighlightedId(null);
    setPendingOverwrite(false);
    setError('');
    setView('input');
  }

  function handleEditRequest() {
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

  const highlightedItem =
    analysis && highlightedId
      ? analysis.items.find((item) => item.id === highlightedId) || null
      : null;

  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="brand-row">
          <div>
            <h1 className="app-title">BriefReady</h1>
            <p className="app-subtitle">
              Paste a vague client request. Get a clear, honest brief.
            </p>
          </div>
          {view === 'result' && (
            <div className="header-actions">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={handleEditRequest}
              >
                Edit request
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={handleReset}
              >
                Reset
              </button>
            </div>
          )}
        </div>
        <NoAssumptionsNotice />
      </header>

      <main className="app-main">
        {view === 'input' && (
          <section className="input-panel" aria-label="Request input">
            <RequestInput
              text={text}
              onChange={handleTextChange}
              onAnalyze={handleAnalyze}
              onClear={handleClear}
              onSelectSample={handleSelectSample}
              error={error}
            />

            {pendingOverwrite && (
              <div className="confirm-banner" role="alertdialog" aria-labelledby="overwrite-title">
                <p id="overwrite-title" className="confirm-text">
                  You have edited the draft. Re-analysing will replace your edits.
                </p>
                <div className="button-row">
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={handleConfirmOverwrite}
                  >
                    Replace edits
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={handleCancelOverwrite}
                  >
                    Keep my edits
                  </button>
                </div>
              </div>
            )}
          </section>
        )}

        {view === 'result' && analysis && (
          <div className="result-layout">
            <OriginalPane text={text} highlightedItem={highlightedItem} />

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
                  rows={11}
                />

                <EditableSection
                  id="checklist-editor"
                  title="Deliverables checklist"
                  value={edits.checklist}
                  onChange={handleChecklistChange}
                  copyLabel="Copy checklist"
                  rows={5}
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
        )}
      </main>
    </div>
  );
}
