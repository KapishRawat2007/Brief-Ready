import { useEffect, useRef, useState } from 'react';
import { triggerButtonRipple } from '../hooks/ripple.js';
import { AnimatedCheckIcon, CopyIcon } from './icons.jsx';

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
  const [copied, setCopied] = useState(false);
  const timerRef = useRef(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }
    };
  }, []);

  async function handleCopy(event) {
    triggerButtonRipple(event);
    let success = false;
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      try {
        await navigator.clipboard.writeText(text);
        success = true;
      } catch {
        success = copyWithFallback(text);
      }
    } else {
      success = copyWithFallback(text);
    }

    if (success) {
      setCopied(true);
      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }
      timerRef.current = setTimeout(() => {
        setCopied(false);
      }, 2000);
    }
  }

  return (
    <div className="copy-control">
      <button type="button" className="btn btn-secondary btn-small fx-ripple" onClick={handleCopy}>
        {copied ? <AnimatedCheckIcon /> : <CopyIcon />}
        <span>{copied ? 'Copied' : label}</span>
      </button>
      <span className="visually-hidden" aria-live="polite">
        {copied ? 'Copied' : ''}
      </span>
    </div>
  );
}
