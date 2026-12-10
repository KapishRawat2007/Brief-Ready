import { SAMPLES } from '../data/samples.js';
import { MAX_REQUEST_LENGTH } from '../engine/utils.js';

export default function RequestInput({
  text,
  onChange,
  onAnalyze,
  onClear,
  onSelectSample,
  error,
}) {
  const length = text.length;
  const isOverLimit = length > MAX_REQUEST_LENGTH;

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
        <span
          className={`char-counter ${isOverLimit ? 'char-counter-over' : ''}`}
          aria-live="polite"
        >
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
    </form>
  );
}
