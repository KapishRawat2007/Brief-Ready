import { QuestionIcon, SparkleIcon } from './icons.jsx';

export default function EmptyState({
  variant = 'message',
  message = '',
  onTrySample,
  sampleLabel = 'Try a sample',
}) {
  if (variant === 'onboarding') {
    return (
      <div className="first-load-guide" aria-label="How BriefReady works">
        <ol className="onboarding-steps">
          <li className="onboarding-step">
            <span className="onboarding-step-num" aria-hidden="true">1</span>
            <div>
              <strong>Paste</strong>
              <span>Drop in a messy client message or pick a sample.</span>
            </div>
          </li>
          <li className="onboarding-step">
            <span className="onboarding-step-num" aria-hidden="true">2</span>
            <div>
              <strong>Review</strong>
              <span>See what is Confirmed, Unclear, or To be confirmed.</span>
            </div>
          </li>
          <li className="onboarding-step">
            <span className="onboarding-step-num" aria-hidden="true">3</span>
            <div>
              <strong>Copy</strong>
              <span>Copy or export the brief, checklist, and questions.</span>
            </div>
          </li>
        </ol>
        {onTrySample && (
          <button
            type="button"
            className="btn btn-secondary btn-small onboarding-sample-btn fx-ripple"
            onClick={onTrySample}
          >
            <SparkleIcon size={14} />
            <span>{sampleLabel}</span>
          </button>
        )}
      </div>
    );
  }

  return (
    <p className="empty-state-message empty-state-with-icon" role="status">
      <QuestionIcon size={15} className="notice-inline-icon" />
      <span>{message}</span>
    </p>
  );
}
