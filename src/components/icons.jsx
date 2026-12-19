export function CheckIcon({ className = '', size = 14 }) {
  return (
    <svg aria-hidden="true" className={className} viewBox="0 0 16 16" fill="currentColor" width={size} height={size}>
      <path d="M13.78 4.22a.75.75 0 010 1.06l-7.25 7.25a.75.75 0 01-1.06 0L2.22 9.28a.75.75 0 111.06-1.06L6 10.94l6.72-6.72a.75.75 0 011.06 0z" />
    </svg>
  );
}

export function QuestionIcon({ className = '', size = 14 }) {
  return (
    <svg aria-hidden="true" className={className} viewBox="0 0 16 16" fill="currentColor" width={size} height={size}>
      <path d="M8 1.5a6.5 6.5 0 100 13 6.5 6.5 0 000-13zM7.25 5a.75.75 0 011.5 0v3.5a.75.75 0 01-1.5 0V5zm.75 6.5a.875.875 0 110-1.75.875.875 0 010 1.75z" />
    </svg>
  );
}

export function CrossIcon({ className = '', size = 14 }) {
  return (
    <svg aria-hidden="true" className={className} viewBox="0 0 16 16" fill="currentColor" width={size} height={size}>
      <path d="M8 1.5a6.5 6.5 0 100 13 6.5 6.5 0 000-13zM5.78 5.22a.75.75 0 00-1.06 1.06L6.94 8 4.72 10.22a.75.75 0 101.06 1.06L8 9.06l2.22 2.22a.75.75 0 101.06-1.06L9.06 8l2.22-2.22a.75.75 0 00-1.06-1.06L8 6.94 5.78 4.72z" />
    </svg>
  );
}

export function CalendarIcon({ className = '', size = 14 }) {
  return (
    <svg aria-hidden="true" className={className} viewBox="0 0 16 16" fill="currentColor" width={size} height={size}>
      <path d="M4.75 1a.75.75 0 01.75.75V3h5V1.75a.75.75 0 011.5 0V3h1.25c.966 0 1.75.784 1.75 1.75v8.5A1.75 1.75 0 0113.25 15H2.75A1.75 1.75 0 011 13.25v-8.5C1 3.784 1.784 3 2.75 3H4V1.75A.75.75 0 014.75 1zM2.5 7.5v5.75c0 .138.112.25.25.25h10.5a.25.25 0 00.25-.25V7.5h-11z" />
    </svg>
  );
}

export function CopyIcon({ className = '', size = 15 }) {
  return (
    <svg aria-hidden="true" className={className} viewBox="0 0 16 16" fill="currentColor" width={size} height={size}>
      <path d="M0 6.75C0 5.784.784 5 1.75 5h1.5a.75.75 0 010 1.5h-1.5a.25.25 0 00-.25.25v7.5c0 .138.112.25.25.25h7.5a.25.25 0 00.25-.25v-1.5a.75.75 0 011.5 0v1.5A1.75 1.75 0 019.25 16h-7.5A1.75 1.75 0 010 14.25v-7.5z" />
      <path d="M5 1.75C5 .784 5.784 0 6.75 0h7.5C15.216 0 16 .784 16 1.75v7.5A1.75 1.75 0 0114.25 11h-7.5A1.75 1.75 0 015 9.25v-7.5zm1.75-.25a.25.25 0 00-.25.25v7.5c0 .138.112.25.25.25h7.5a.25.25 0 00.25-.25v-7.5a.25.25 0 00-.25-.25h-7.5z" />
    </svg>
  );
}

export function AnimatedCheckIcon({ className = '', size = 15 }) {
  return (
    <svg aria-hidden="true" className={`copy-check-svg ${className}`} viewBox="0 0 16 16" fill="none" width={size} height={size}>
      <path
        className="copy-check-path"
        d="M3 8.5L6.5 12L13 4.5"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function SunIcon({ className = '', size = 18 }) {
  return (
    <svg aria-hidden="true" className={className} viewBox="0 0 20 20" fill="currentColor" width={size} height={size}>
      <path
        fillRule="evenodd"
        d="M10 2a1 1 0 011 1v1a1 1 0 11-2 0V3a1 1 0 011-1zm4 8a4 4 0 11-8 0 4 4 0 018 0zm-.464 4.95l.707.707a1 1 0 001.414-1.414l-.707-.707a1 1 0 00-1.414 1.414zm2.12-10.607a1 1 0 010 1.414l-.706.707a1 1 0 11-1.414-1.414l.707-.707a1 1 0 011.414 0zM17 11a1 1 0 100-2h-1a1 1 0 100 2h1zm-7 4a1 1 0 011 1v1a1 1 0 11-2 0v-1a1 1 0 011-1zM5.05 6.464A1 1 0 106.465 5.05l-.708-.707a1 1 0 00-1.414 1.414l.707.707zm1.414 8.486l-.707.707a1 1 0 01-1.414-1.414l.707-.707a1 1 0 011.414 1.414zM4 11a1 1 0 100-2H3a1 1 0 000 2h1z"
        clipRule="evenodd"
      />
    </svg>
  );
}

export function MoonIcon({ className = '', size = 18 }) {
  return (
    <svg aria-hidden="true" className={className} viewBox="0 0 20 20" fill="currentColor" width={size} height={size}>
      <path d="M17.293 13.293A8 8 0 016.707 2.707a8.001 8.001 0 1010.586 10.586z" />
    </svg>
  );
}

export function SparkleIcon({ className = '', size = 16 }) {
  return (
    <svg aria-hidden="true" className={className} viewBox="0 0 20 20" fill="currentColor" width={size} height={size}>
      <path d="M10 1.5l1.9 4.9 4.9 1.9-4.9 1.9L10 15.1l-1.9-4.9-4.9-1.9 4.9-1.9L10 1.5z" />
    </svg>
  );
}

export function ShieldIcon({ className = '', size = 18 }) {
  return (
    <svg aria-hidden="true" className={className} viewBox="0 0 20 20" fill="currentColor" width={size} height={size}>
      <path
        fillRule="evenodd"
        d="M10 1.944A11.954 11.954 0 012.166 5C2.056 5.649 2 6.319 2 7c0 5.225 3.34 9.67 8 11.317C14.66 16.67 18 12.225 18 7c0-.682-.057-1.35-.166-2.001A11.954 11.954 0 0110 1.944zM13.707 8.707a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z"
        clipRule="evenodd"
      />
    </svg>
  );
}

export function BriefLogoIcon({ className = '', size = 28 }) {
  return (
    <svg aria-hidden="true" className={className} viewBox="0 0 32 32" fill="none" width={size} height={size}>
      <defs>
        <linearGradient id="briefLogoGrad" x1="0" y1="0" x2="32" y2="32" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="var(--grad-start)" />
          <stop offset="55%" stopColor="var(--grad-mid)" />
          <stop offset="100%" stopColor="var(--grad-end)" />
        </linearGradient>
      </defs>
      <rect width="32" height="32" rx="9" fill="url(#briefLogoGrad)" />
      <path d="M9 10h14M9 15.5h8.5M9 21h6" stroke="#ffffff" strokeWidth="2.3" strokeLinecap="round" />
      <path d="M18.5 20.5l2.5 2.5 4.5-5" stroke="#5eead4" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function AlertIcon({ className = '', size = 14 }) {
  return (
    <svg aria-hidden="true" className={className} viewBox="0 0 16 16" fill="currentColor" width={size} height={size}>
      <path d="M7.938 2.016A.13.13 0 0 1 8.002 2a.13.13 0 0 1 .063.016.15.15 0 0 1 .054.057l6.857 11.667c.036.06.035.124.002.183a.2.2 0 0 1-.054.06.1.1 0 0 1-.066.017H1.146a.1.1 0 0 1-.066-.017.2.2 0 0 1-.054-.06.18.18 0 0 1 .002-.183L7.884 2.073a.15.15 0 0 1 .054-.057zm1.044-.45a1.13 1.13 0 0 0-1.96 0L.165 13.233c-.457.778.091 1.767.98 1.767h13.713c.889 0 1.438-.99.98-1.767L8.982 1.566z" />
      <path d="M7.002 12a1 1 0 1 1 2 0 1 1 0 0 1-2 0zM7.1 5.995a.905.905 0 1 1 1.8 0l-.35 3.507a.552.552 0 0 1-1.1 0z" />
    </svg>
  );
}

export function SpinnerIcon({ className = '', size = 15 }) {
  return (
    <svg aria-hidden="true" className={`btn-spinner ${className}`} viewBox="0 0 16 16" fill="none" width={size} height={size}>
      <circle cx="8" cy="8" r="6" stroke="currentColor" strokeOpacity="0.28" strokeWidth="2.2" />
      <path d="M14 8a6 6 0 0 0-6-6" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
    </svg>
  );
}

export function EmptyIllustration({ className = '', size = 56 }) {
  return (
    <svg aria-hidden="true" className={`empty-svg-float ${className}`} viewBox="0 0 64 64" fill="none" width={size} height={size}>
      <rect x="12" y="8" width="40" height="48" rx="9" fill="var(--surface-solid)" stroke="var(--border-strong)" strokeWidth="2" />
      <rect x="20" y="18" width="24" height="4" rx="2" fill="var(--grad-start)" fillOpacity="0.55" />
      <rect x="20" y="27" width="18" height="4" rx="2" fill="var(--grad-mid)" fillOpacity="0.4" />
      <rect x="20" y="36" width="14" height="4" rx="2" fill="var(--accent-teal)" fillOpacity="0.45" />
      <circle cx="46" cy="44" r="10" fill="var(--calc-bg)" stroke="var(--calc-border)" strokeWidth="2" />
      <path d="M42.5 44l2.2 2.2 4.3-4.4" stroke="var(--calc-text)" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function CursorIcon({ enabled = true, className = '', size = 18 }) {
  return (
    <svg aria-hidden="true" className={className} viewBox="0 0 20 20" fill="none" width={size} height={size}>
      <path
        d="M4.5 2.5L16 10.5l-5.2 1.2-2.6 5.3-3.7-14.5z"
        fill={enabled ? 'var(--primary)' : 'none'}
        stroke={enabled ? 'var(--primary)' : 'currentColor'}
        strokeWidth="1.75"
        strokeLinejoin="round"
      />
      {!enabled && (
        <line
          x1="3"
          y1="3"
          x2="17"
          y2="17"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
      )}
    </svg>
  );
}
