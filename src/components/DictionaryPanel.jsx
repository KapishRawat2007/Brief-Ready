import { useEffect, useRef, useState } from 'react';
import { DICTIONARY_LIMITS } from '../engine/dictionary.js';
import { triggerButtonRipple } from '../hooks/ripple.js';
import { downloadTextFile } from '../utils/browserActions.js';
import ConfirmDialog from './ConfirmDialog.jsx';
import DictionaryList from './DictionaryList.jsx';
import { CrossIcon } from './icons.jsx';

export default function DictionaryPanel({
  isOpen,
  onClose,
  dictionary,
  todayISO,
  busy = false,
  onAddVague,
  onAddNotVague,
  onEditTerm,
  onDeleteTerm,
  onAddQuestion,
  onEditQuestion,
  onDeleteQuestion,
  onExportPayload,
  onPreviewImport,
  onApplyImport,
  onResetDictionary,
}) {
  const dialogRef = useRef(null);
  const fileInputRef = useRef(null);

  const [vagueInput, setVagueInput] = useState('');
  const [vagueError, setVagueError] = useState('');

  const [notVagueInput, setNotVagueInput] = useState('');
  const [notVagueError, setNotVagueError] = useState('');

  const [cqText, setCqText] = useState('');
  const [cqKeywords, setCqKeywords] = useState('');
  const [cqPriority, setCqPriority] = useState(2);
  const [cqError, setCqError] = useState('');

  const [editingCqId, setEditingCqId] = useState(null);
  const [editingCqText, setEditingCqText] = useState('');
  const [editingCqKeywords, setEditingCqKeywords] = useState('');
  const [editingCqPriority, setEditingCqPriority] = useState(2);
  const [editingCqError, setEditingCqError] = useState('');

  const [importPreview, setImportPreview] = useState(null);
  const [importError, setImportError] = useState('');
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (isOpen && !dialog.open) {
      if (typeof dialog.showModal === 'function') {
        dialog.showModal();
      } else {
        dialog.setAttribute('open', '');
      }
    } else if (!isOpen && dialog.open) {
      dialog.close();
    }
  }, [isOpen]);

  const extraCount = dictionary.extraVagueTerms.length;
  const notVagueCount = dictionary.notVagueTerms.length;
  const cqCount = dictionary.customQuestions.length;
  const isCompletelyEmpty = extraCount === 0 && notVagueCount === 0 && cqCount === 0;

  function handleAddVagueSubmit(e) {
    e.preventDefault();
    const res = onAddVague(vagueInput);
    if (!res.ok) {
      setVagueError(res.error);
      return;
    }
    setVagueInput('');
    setVagueError('');
  }

  function handleAddNotVagueSubmit(e) {
    e.preventDefault();
    const res = onAddNotVague(notVagueInput);
    if (!res.ok) {
      setNotVagueError(res.error);
      return;
    }
    setNotVagueInput('');
    setNotVagueError('');
  }

  function handleAddQuestionSubmit(e) {
    e.preventDefault();
    const res = onAddQuestion({
      question: cqText,
      triggerKeywords: cqKeywords,
      priority: Number(cqPriority),
    });
    if (!res.ok) {
      setCqError(res.error);
      return;
    }
    setCqText('');
    setCqKeywords('');
    setCqPriority(2);
    setCqError('');
  }

  function startEditQuestion(cq) {
    setEditingCqId(cq.id);
    setEditingCqText(cq.question);
    setEditingCqKeywords((cq.triggerKeywords || []).join(', '));
    setEditingCqPriority(cq.priority);
    setEditingCqError('');
  }

  function submitEditQuestion(id) {
    const res = onEditQuestion(id, {
      question: editingCqText,
      triggerKeywords: editingCqKeywords,
      priority: Number(editingCqPriority),
    });
    if (!res.ok) {
      setEditingCqError(res.error);
      return;
    }
    setEditingCqId(null);
    setEditingCqError('');
  }

  function handleExportJSON(event) {
    triggerButtonRipple(event);
    const payload = onExportPayload();
    const datePart = /^\d{4}-\d{2}-\d{2}$/.test(todayISO || '') ? todayISO : 'undated';
    downloadTextFile(
      `briefready-dictionary-${datePart}.json`,
      JSON.stringify(payload, null, 2),
      'application/json;charset=utf-8',
    );
  }

  function handleFileChange(event) {
    setImportError('');
    setImportPreview(null);
    const file = event.target.files?.[0];
    if (!file) return;

    if (file.size > DICTIONARY_LIMITS.importMaxBytes) {
      setImportError('Import file exceeds the 200 KB limit.');
      event.target.value = '';
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === 'string' ? reader.result : '';
      const res = onPreviewImport(content);
      if (!res.ok) {
        setImportError(res.error);
      } else {
        setImportPreview(res);
      }
    };
    reader.onerror = () => {
      setImportError('Could not read the selected file.');
    };
    reader.readAsText(file);
    event.target.value = '';
  }

  return (
    <>
      <dialog
        ref={dialogRef}
        className="modal-dialog dictionary-dialog"
        aria-labelledby="dictionary-dialog-title"
        onCancel={(e) => {
          e.preventDefault();
          onClose();
        }}
        onClose={onClose}
      >
        <div className="dialog-surface">
          <div className="dialog-header">
            <h2 id="dictionary-dialog-title">Personal dictionary</h2>
            <button
              type="button"
              className="btn btn-secondary btn-small fx-ripple"
              onClick={onClose}
              aria-label="Close dictionary dialog"
            >
              <CrossIcon />
              <span>Close</span>
            </button>
          </div>

          <div className="dialog-body fx-scrollbars">
            <p className="dict-control-note" role="note">
              BriefReady does not train a model. This is a list of terms and questions that you control.
            </p>

            {isCompletelyEmpty && (
              <p className="empty-state-message">
                Your dictionary is empty. Add terms you want flagged, or mark text as vague in a request.
              </p>
            )}

            <section className="dict-section" aria-labelledby="dict-vague-heading">
              <div className="dict-section-head">
                <h3 id="dict-vague-heading">Extra vague terms</h3>
                <span className="count-chip">
                  {extraCount} / {DICTIONARY_LIMITS.maxTermsPerList}
                </span>
              </div>
              <form className="dict-add-form" onSubmit={handleAddVagueSubmit} noValidate>
                <label htmlFor="add-vague-input" className="visually-hidden">
                  Add extra vague term
                </label>
                <input
                  id="add-vague-input"
                  type="text"
                  className="text-input-field"
                  value={vagueInput}
                  onChange={(e) => {
                    setVagueInput(e.target.value);
                    if (vagueError) setVagueError('');
                  }}
                  placeholder="Add term to flag as vague (e.g. fluffy)"
                  maxLength={65}
                />
                <button type="submit" className="btn btn-primary btn-small fx-ripple" disabled={busy}>
                  Add
                </button>
              </form>
              {vagueError && (
                <p className="error-message" role="alert">
                  <CrossIcon size={15} className="notice-inline-icon" />
                  <span>{vagueError}</span>
                </p>
              )}
              <DictionaryList
                items={dictionary.extraVagueTerms}
                listKey="extraVagueTerms"
                emptyText="No extra vague terms added yet."
                onEdit={onEditTerm}
                onDelete={onDeleteTerm}
              />
            </section>

            <section className="dict-section" aria-labelledby="dict-not-vague-heading">
              <div className="dict-section-head">
                <h3 id="dict-not-vague-heading">Not-vague terms</h3>
                <span className="count-chip">
                  {notVagueCount} / {DICTIONARY_LIMITS.maxTermsPerList}
                </span>
              </div>
              <form className="dict-add-form" onSubmit={handleAddNotVagueSubmit} noValidate>
                <label htmlFor="add-not-vague-input" className="visually-hidden">
                  Add not-vague term
                </label>
                <input
                  id="add-not-vague-input"
                  type="text"
                  className="text-input-field"
                  value={notVagueInput}
                  onChange={(e) => {
                    setNotVagueInput(e.target.value);
                    if (notVagueError) setNotVagueError('');
                  }}
                  placeholder="Suppress vague flag for term (e.g. modern)"
                  maxLength={65}
                />
                <button type="submit" className="btn btn-secondary btn-small fx-ripple" disabled={busy}>
                  Add
                </button>
              </form>
              {notVagueError && (
                <p className="error-message" role="alert">
                  <CrossIcon size={15} className="notice-inline-icon" />
                  <span>{notVagueError}</span>
                </p>
              )}
              <DictionaryList
                items={dictionary.notVagueTerms}
                listKey="notVagueTerms"
                emptyText="No terms marked as not vague yet."
                onEdit={onEditTerm}
                onDelete={onDeleteTerm}
              />
            </section>

            <section className="dict-section" aria-labelledby="dict-cq-heading">
              <div className="dict-section-head">
                <h3 id="dict-cq-heading">Custom questions</h3>
                <span className="count-chip">
                  {cqCount} / {DICTIONARY_LIMITS.maxCustomQuestions}
                </span>
              </div>
              <form className="dict-cq-form" onSubmit={handleAddQuestionSubmit} noValidate>
                <div className="form-field">
                  <label htmlFor="cq-question-input" className="input-label-sm">
                    Question (5–200 characters)
                  </label>
                  <input
                    id="cq-question-input"
                    type="text"
                    className="text-input-field"
                    value={cqText}
                    onChange={(e) => {
                      setCqText(e.target.value);
                      if (cqError) setCqError('');
                    }}
                    placeholder="e.g. Do you need GST invoicing included?"
                    maxLength={205}
                  />
                </div>
                <div className="dict-cq-row">
                  <div className="form-field">
                    <label htmlFor="cq-keywords-input" className="input-label-sm">
                      Trigger keywords (comma-separated, 1–10)
                    </label>
                    <input
                      id="cq-keywords-input"
                      type="text"
                      className="text-input-field"
                      value={cqKeywords}
                      onChange={(e) => {
                        setCqKeywords(e.target.value);
                        if (cqError) setCqError('');
                      }}
                      placeholder="e.g. invoice, billing, GST"
                    />
                  </div>
                  <div className="form-field">
                    <label htmlFor="cq-priority-select" className="input-label-sm">
                      Priority
                    </label>
                    <select
                      id="cq-priority-select"
                      className="text-input-field"
                      value={cqPriority}
                      onChange={(e) => setCqPriority(Number(e.target.value))}
                    >
                      <option value={1}>1 — Scope and deadline</option>
                      <option value={2}>2 — Content and delivery</option>
                      <option value={3}>3 — Other details</option>
                    </select>
                  </div>
                </div>
                {cqError && (
                  <p className="error-message" role="alert">
                    <CrossIcon size={15} className="notice-inline-icon" />
                    <span>{cqError}</span>
                  </p>
                )}
                <div>
                  <button type="submit" className="btn btn-primary btn-small fx-ripple" disabled={busy}>
                    Add custom question
                  </button>
                </div>
              </form>

              {cqCount === 0 ? (
                <p className="empty-state-message">No custom questions added yet.</p>
              ) : (
                <ul className="dict-list">
                  {dictionary.customQuestions.map((cq) => (
                    <li key={cq.id} className="dict-cq-item">
                      {editingCqId === cq.id ? (
                        <div className="dict-cq-edit">
                          <label htmlFor={`edit-cq-text-${cq.id}`} className="visually-hidden">
                            Edit question
                          </label>
                          <input
                            id={`edit-cq-text-${cq.id}`}
                            type="text"
                            className="text-input-field"
                            value={editingCqText}
                            onChange={(e) => setEditingCqText(e.target.value)}
                          />
                          <label htmlFor={`edit-cq-kw-${cq.id}`} className="visually-hidden">
                            Edit trigger keywords
                          </label>
                          <input
                            id={`edit-cq-kw-${cq.id}`}
                            type="text"
                            className="text-input-field"
                            value={editingCqKeywords}
                            onChange={(e) => setEditingCqKeywords(e.target.value)}
                          />
                          <select
                            aria-label="Edit priority"
                            className="text-input-field"
                            value={editingCqPriority}
                            onChange={(e) => setEditingCqPriority(Number(e.target.value))}
                          >
                            <option value={1}>1 — Scope and deadline</option>
                            <option value={2}>2 — Content and delivery</option>
                            <option value={3}>3 — Other details</option>
                          </select>
                          {editingCqError && (
                            <p className="error-message" role="alert">
                              <CrossIcon size={15} className="notice-inline-icon" />
                              <span>{editingCqError}</span>
                            </p>
                          )}
                          <div className="button-row">
                            <button
                              type="button"
                              className="btn btn-primary btn-small"
                              onClick={() => submitEditQuestion(cq.id)}
                            >
                              Save
                            </button>
                            <button
                              type="button"
                              className="btn btn-secondary btn-small"
                              onClick={() => setEditingCqId(null)}
                            >
                              Cancel
                            </button>
                          </div>
                        </div>
                      ) : (
                        <>
                          <div>
                            <p className="dict-cq-question">{cq.question}</p>
                            <p className="dict-cq-meta">
                              Priority {cq.priority} · Keywords: {(cq.triggerKeywords || []).join(', ')}
                            </p>
                          </div>
                          <div className="button-row">
                            <button
                              type="button"
                              className="btn btn-secondary btn-small fx-ripple"
                              onClick={() => startEditQuestion(cq)}
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              className="btn btn-secondary btn-small fx-ripple"
                              onClick={(e) => {
                                triggerButtonRipple(e);
                                onDeleteQuestion(cq.id);
                              }}
                            >
                              Delete
                            </button>
                          </div>
                        </>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="dict-section" aria-labelledby="dict-io-heading">
              <h3 id="dict-io-heading">Backup and reset</h3>
              <div className="button-row">
                <button
                  type="button"
                  className="btn btn-secondary btn-small fx-ripple"
                  onClick={handleExportJSON}
                >
                  Export JSON
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-small fx-ripple"
                  disabled={busy}
                  onClick={() => fileInputRef.current?.click()}
                >
                  Import JSON
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".json,application/json"
                  className="visually-hidden"
                  onChange={handleFileChange}
                />
                {!isCompletelyEmpty && (
                  <button
                    type="button"
                    className="btn btn-secondary btn-small fx-ripple"
                    disabled={busy}
                    onClick={() => setConfirmResetOpen(true)}
                  >
                    Reset dictionary
                  </button>
                )}
              </div>

              {importError && (
                <p className="error-message" role="alert">
                  <CrossIcon size={15} className="notice-inline-icon" />
                  <span>{importError}</span>
                </p>
              )}

              {importPreview && (
                <div className="import-preview-box" role="status">
                  <p>
                    Import summary: {importPreview.preview.added} added,{' '}
                    {importPreview.preview.skippedDuplicates} duplicate(s) skipped,{' '}
                    {importPreview.preview.rejected} rejected.
                  </p>
                  <div className="button-row">
                    <button
                      type="button"
                      className="btn btn-primary btn-small"
                      disabled={busy}
                      onClick={() => {
                        onApplyImport(importPreview.mergedDictionary);
                        setImportPreview(null);
                      }}
                    >
                      Confirm import
                    </button>
                    <button
                      type="button"
                      className="btn btn-secondary btn-small"
                      onClick={() => setImportPreview(null)}
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}
            </section>
          </div>
        </div>
      </dialog>

      <ConfirmDialog
        isOpen={confirmResetOpen}
        title="Reset personal dictionary?"
        message="This will empty your extra vague terms, not-vague terms, and custom questions. History entries will not be removed."
        confirmLabel="Reset dictionary"
        cancelLabel="Cancel"
        confirmDanger
        onConfirm={() => {
          setConfirmResetOpen(false);
          onResetDictionary();
        }}
        onCancel={() => setConfirmResetOpen(false)}
      />
    </>
  );
}
