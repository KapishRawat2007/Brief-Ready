import { SAMPLES } from '../data/samples.js';
import { MAX_REQUEST_LENGTH, WARNING_REQUEST_LENGTH } from '../engine/utils.js';
import { triggerButtonRipple } from '../hooks/ripple.js';
import { useTilt } from '../hooks/useSpotlight.js';
import EmptyState from './EmptyState.jsx';
import { CrossIcon, SpinnerIcon } from './icons.jsx';
import ReferenceDate from './ReferenceDate.jsx';

function SampleChip({ sample, disabled = false, onSelect }) {
  const tiltRef = useTilt(4);

  function handleClick(event) {
    triggerButtonRipple(event);
    onSelect(sample.text);
  }

  return (
    <button
      ref={tiltRef}
      type="button"
      className="btn btn-sample fx-tilt fx-ripple"
      disabled={disabled}
      onClick={handleClick}
    >
      {sample.title}
    </button>
  );
}

export default function RequestInput({
  text,
  referenceDate,
  busy = false,
  isAnalyzing = false,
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
      {!text.trim() && (
        <EmptyState
          variant="onboarding"
          onTrySample={() => onSelectSample(SAMPLES[0].text)}
        />
      )}

      <div className="samples-bar" role="group" aria-label="Sample requests">
        <span className="samples-label">Try a sample:</span>
        <div className="samples-buttons">
          {SAMPLES.map((sample) => (
            <SampleChip
              key={sample.id}
              sample={sample}
              disabled={busy}
              onSelect={onSelectSample}
            />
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
        className={`request-textarea fx-scrollbars ${isOverLimit ? 'input-error-border' : ''}`}
        value={text}
        onChange={(e) => onChange(e.target.value)}
        placeholder="Paste one client request from WhatsApp, email, or a freelance platform..."
        rows={8}
        aria-describedby={error ? 'input-error-message' : undefined}
        aria-invalid={Boolean(error)}
      />

      {error && (
        <p id="input-error-message" className="error-message" role="alert">
          <CrossIcon size={15} className="notice-inline-icon" />
          <span>{error}</span>
        </p>
      )}

      {isAnalyzing && (
        <div className="analysis-skeleton" role="status" aria-label="Analysing request">
          <div className="skeleton-line skeleton-line-lg" />
          <div className="skeleton-line skeleton-line-md" />
        </div>
      )}

      <div className="form-footer-row">
        <div className="button-row">
          <button
            type="submit"
            className="btn btn-primary fx-grad-border fx-ripple"
            disabled={busy || isAnalyzing}
            aria-busy={busy || isAnalyzing}
            onClick={triggerButtonRipple}
          >
            {(busy || isAnalyzing) && <SpinnerIcon size={15} />}
            <span>Analyse</span>
          </button>
          <button
            type="button"
            className="btn btn-secondary fx-ripple"
            onClick={(e) => {
              triggerButtonRipple(e);
              onClear();
            }}
            disabled={busy || (length === 0 && !error)}
          >
            Clear
          </button>
        </div>

        <ReferenceDate value={referenceDate} onChange={onReferenceDateChange} />
      </div>
    </form>
  );
}
