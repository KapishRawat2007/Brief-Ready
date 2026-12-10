import { SAMPLES } from '../data/samples.js';
import { MAX_REQUEST_LENGTH, WARNING_REQUEST_LENGTH } from '../engine/utils.js';
import ReferenceDate from './ReferenceDate.jsx';

export default function RequestInput({
  text,
  referenceDate,
  onChange,
  onReferenceDateChange,
  onAnalyze,
  onClear,
  onSelectSample,
  error,
}) {
  const length = text.length;
  const isWarning = length >= WARNING_REQUEST_LENGTH && length < MAX_REQUEST_LENGTH;
  const isOverLimit = length > MAX_REQUEST_LENGTH;
  const isAtOrOverLimit = length >= MAX_REQUEST_LENGTH;

  let counterClass = 'char-counter';
  if (isAtOrOverLimit) {
    counterClass += ' char-counter-over';
  } else if (isWarning) {
    counterClass += ' char-counter-warn';
  }

  function handleSubmit(e) {
    e.preventDefault();
    onAnalyze();
  }

  return (
    <form className="request-form" onSubmit={handleSubmit} noValidate>
      <div className="samples-bar" role="group" aria-label="Sample requests">
        <span className="samples-label">Try a sample:</span>
        <div className="samples-buttons">
          {SAMPLES.map((sample) => (
            <button
              key={sample.id}
              type="button"
              className="btn btn-sample"
              onClick={() => onSelectSample(sample.text)}
            >
              {sample.title}
            </button>
          ))}
        </div>
      </div>

      <div className="input-header">
        <label htmlFor="request-textarea" className="input-label">
          Client request
        </label>
        <span className={counterClass} aria-live="polite">
          {length.toLocaleString()} / {MAX_REQUEST_LENGTH.toLocaleString()} characters
        </span>
      </div>

      <textarea
        id="request-textarea"
        className={`request-textarea ${isOverLimit ? 'input-error-border' : ''}`}
        value={text}
        onChange={(e) => onChange(e.target.value)}
        placeholder="Paste one client request from WhatsApp, email, or a freelance platform..."
        rows={9}
        aria-describedby={error ? 'input-error-message' : undefined}
        aria-invalid={Boolean(error)}
      />

      {error && (
        <p id="input-error-message" className="error-message" role="alert">
          {error}
        </p>
      )}

      <div className="form-footer-row">
        <div className="button-row">
          <button type="submit" className="btn btn-primary">
            Analyse
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={onClear}
            disabled={length === 0 && !error}
          >
            Clear
          </button>
        </div>

        <ReferenceDate value={referenceDate} onChange={onReferenceDateChange} />
      </div>
    </form>
  );
}
