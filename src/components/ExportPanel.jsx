import { useEffect, useMemo, useRef, useState } from 'react';
import { buildExport, safeFileName, toMarkdown, toPlainText } from '../engine/exporters.js';
import { triggerButtonRipple } from '../hooks/ripple.js';
import { copyToClipboard, downloadTextFile, printDocument } from '../utils/browserActions.js';
import ExportPreview from './ExportPreview.jsx';
import { AnimatedCheckIcon, CopyIcon, CrossIcon } from './icons.jsx';

const FORMAT_OPTIONS = [
  { id: 'plain', label: 'Plain text' },
  { id: 'email', label: 'Email' },
  { id: 'whatsapp', label: 'WhatsApp' },
];

const SECTION_OPTIONS = [
  { key: 'brief', label: 'Brief' },
  { key: 'checklist', label: 'Checklist' },
  { key: 'questions', label: 'Questions' },
  { key: 'original', label: 'Original request' },
];

export default function ExportPanel({
  isOpen,
  onClose,
  sections,
  onToggleSection,
  content,
  deliverableQuote,
  title,
  todayISO,
  busy = false,
  onBusyRun,
}) {
  const dialogRef = useRef(null);
  const fallbackRef = useRef(null);
  const [format, setFormat] = useState('plain');
  const [copiedKey, setCopiedKey] = useState('');
  const [fallbackText, setFallbackText] = useState(null);
  const copyTimerRef = useRef(null);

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

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) {
        clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (fallbackText !== null && fallbackRef.current) {
      fallbackRef.current.focus();
      fallbackRef.current.select();
    }
  }, [fallbackText]);

  const hasAnySection = Object.values(sections).some(Boolean);

  const exportResult = useMemo(() => {
    if (!hasAnySection) {
      return { text: '', messages: [] };
    }
    return buildExport({
      format,
      sections,
      content,
      deliverableQuote,
    });
  }, [format, sections, content, deliverableQuote, hasAnySection]);

  async function handleCopy(textToCopy, key, event) {
    triggerButtonRipple(event);
    setFallbackText(null);
    const res = await copyToClipboard(textToCopy);
    if (res.ok) {
      setCopiedKey(key);
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      copyTimerRef.current = setTimeout(() => setCopiedKey(''), 2000);
    } else {
      setFallbackText(textToCopy);
    }
  }

  function handleDownload(ext, event) {
    triggerButtonRipple(event);
    if (!hasAnySection) return;
    const text = ext === 'md' ? toMarkdown({ sections, content }) : toPlainText({ sections, content });
    const mime = ext === 'md' ? 'text/markdown;charset=utf-8' : 'text/plain;charset=utf-8';
    downloadTextFile(safeFileName(title, todayISO, ext), text, mime);
  }

  function handlePrint(event) {
    triggerButtonRipple(event);
    if (!hasAnySection) return;
    printDocument();
  }

  function handleFormatChange(nextFormat) {
    setFormat(nextFormat);
    setFallbackText(null);
    setCopiedKey('');
  }

  const whatsappMessages = format === 'whatsapp' ? exportResult.messages || [] : [];

  return (
    <dialog
      ref={dialogRef}
      className="modal-dialog export-dialog"
      aria-labelledby="export-dialog-title"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClose={onClose}
    >
      <div className="dialog-surface">
        <div className="dialog-header">
          <h2 id="export-dialog-title">Export brief</h2>
          <button
            type="button"
            className="btn btn-secondary btn-small fx-ripple"
            onClick={onClose}
            aria-label="Close export dialog"
          >
            <CrossIcon />
            <span>Close</span>
          </button>
        </div>

        <div className="dialog-body fx-scrollbars">
          <div className="export-controls">
            <fieldset className="export-fieldset">
              <legend className="export-legend">Format</legend>
              <div
                className="export-tabs segmented-tabs"
                role="radiogroup"
                aria-label="Export format"
                style={{
                  '--tab-count': FORMAT_OPTIONS.length,
                  '--tab-index': Math.max(0, FORMAT_OPTIONS.findIndex((o) => o.id === format)),
                }}
              >
                <span className="segmented-tabs-indicator" aria-hidden="true" />
                {FORMAT_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    role="radio"
                    aria-checked={format === opt.id}
                    className={`segmented-tab-btn ${format === opt.id ? 'is-active' : ''}`}
                    onClick={() => handleFormatChange(opt.id)}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </fieldset>

            <fieldset className="export-fieldset">
              <legend className="export-legend">Sections</legend>
              <div className="export-checkboxes">
                {SECTION_OPTIONS.map((sec) => (
                  <label key={sec.key} className="checkbox-label">
                    <input
                      type="checkbox"
                      checked={Boolean(sections[sec.key])}
                      onChange={() => {
                        setFallbackText(null);
                        onToggleSection(sec.key);
                      }}
                    />
                    <span>{sec.label}</span>
                  </label>
                ))}
              </div>
            </fieldset>
          </div>

          {!hasAnySection ? (
            <p className="error-message" role="alert">
              <CrossIcon size={15} className="notice-inline-icon" />
              <span>Select at least one section to export.</span>
            </p>
          ) : format === 'whatsapp' && whatsappMessages.length > 1 ? (
            <div className="whatsapp-split-list">
              {whatsappMessages.map((msg, idx) => {
                const key = `wa-${idx}`;
                const isCopied = copiedKey === key;
                return (
                  <div key={key} className="whatsapp-chunk">
                    <div className="whatsapp-chunk-header">
                      <span className="whatsapp-chunk-title">
                        Message {idx + 1} of {whatsappMessages.length} ({msg.length.toLocaleString()} chars)
                      </span>
                      <button
                        type="button"
                        className="btn btn-secondary btn-small fx-ripple"
                        onClick={(e) => handleCopy(msg, key, e)}
                      >
                        {isCopied ? <AnimatedCheckIcon /> : <CopyIcon />}
                        <span>{isCopied ? 'Copied' : `Copy message ${idx + 1}`}</span>
                      </button>
                    </div>
                    <ExportPreview text={msg} />
                  </div>
                );
              })}
            </div>
          ) : (
            <ExportPreview text={exportResult.text} />
          )}

          <div className="visually-hidden" aria-live="polite">
            {copiedKey ? 'Copied' : ''}
          </div>

          {fallbackText !== null && (
            <div className="copy-fallback-box">
              <p className="copy-fallback-msg" role="status">
                Copy did not work automatically. The text is selected below. Press Ctrl+C (or Cmd+C) to copy.
              </p>
              <textarea
                ref={fallbackRef}
                className="editable-textarea fx-scrollbars"
                readOnly
                rows={5}
                value={fallbackText}
                aria-label="Selectable export text"
              />
            </div>
          )}

          <div className="export-actions-bar">
            {!(format === 'whatsapp' && whatsappMessages.length > 1) && (
              <button
                type="button"
                className="btn btn-primary fx-ripple"
                disabled={busy || !hasAnySection}
                aria-busy={busy}
                onClick={(e) => {
                  const run = () => handleCopy(exportResult.text, 'main', e);
                  if (onBusyRun) onBusyRun(run);
                  else run();
                }}
              >
                {copiedKey === 'main' ? <AnimatedCheckIcon /> : <CopyIcon />}
                <span>{copiedKey === 'main' ? 'Copied' : 'Copy'}</span>
              </button>
            )}
            <button
              type="button"
              className="btn btn-secondary fx-ripple"
              disabled={busy || !hasAnySection}
              aria-busy={busy}
              onClick={(e) => {
                const run = () => handleDownload('md', e);
                if (onBusyRun) onBusyRun(run);
                else run();
              }}
            >
              Download .md
            </button>
            <button
              type="button"
              className="btn btn-secondary fx-ripple"
              disabled={busy || !hasAnySection}
              aria-busy={busy}
              onClick={(e) => {
                const run = () => handleDownload('txt', e);
                if (onBusyRun) onBusyRun(run);
                else run();
              }}
            >
              Download .txt
            </button>
            <button
              type="button"
              className="btn btn-secondary fx-ripple"
              disabled={busy || !hasAnySection}
              aria-busy={busy}
              onClick={(e) => {
                const run = () => handlePrint(e);
                if (onBusyRun) onBusyRun(run);
                else run();
              }}
            >
              Print or save as PDF
            </button>
          </div>
          <p className="export-print-hint">
            Choose &ldquo;Save as PDF&rdquo; in the print dialog to export a PDF.
          </p>
        </div>
      </div>
    </dialog>
  );
}
