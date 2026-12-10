import { useEffect, useRef, useState } from 'react';

function copyWithFallback(text) {
  const textarea = document.createElement('textarea');
  textarea.value = text;
  textarea.setAttribute('readonly', '');
  textarea.style.position = 'fixed';
  textarea.style.left = '-9999px';
  document.body.appendChild(textarea);
  textarea.select();
  let success = false;
  try {
    success = document.execCommand('copy');
  } finally {
    document.body.removeChild(textarea);
  }
  return success;
}

export default function CopyButton({ text, label = 'Copy' }) {
  const [statusMessage, setStatusMessage] = useState('');
  const timerRef = useRef(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }
    };
  }, []);

  async function handleCopy() {
    let copied = false;
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      try {
        await navigator.clipboard.writeText(text);
        copied = true;
      } catch {
        copied = copyWithFallback(text);
      }
    } else {
      copied = copyWithFallback(text);
    }

    if (copied) {
      setStatusMessage('Copied');
      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }
      timerRef.current = setTimeout(() => {
        setStatusMessage('');
      }, 2000);
    }
  }

  return (
    <div className="copy-control">
      <button type="button" className="btn btn-secondary btn-small" onClick={handleCopy}>
        {label}
      </button>
      <span className="copy-status" aria-live="polite">
        {statusMessage}
      </span>
    </div>
  );
}
