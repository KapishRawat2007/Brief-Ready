import { useEffect, useRef, useState } from 'react';
import { triggerButtonRipple } from '../hooks/ripple.js';
import { copyToClipboard } from '../utils/browserActions.js';
import { AnimatedCheckIcon, CopyIcon } from './icons.jsx';

export default function CopyButton({ text, label = 'Copy' }) {
  const [copied, setCopied] = useState(false);
  const [fallbackVisible, setFallbackVisible] = useState(false);
  const timerRef = useRef(null);
  const fallbackRef = useRef(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (fallbackVisible && fallbackRef.current) {
      fallbackRef.current.focus();
      fallbackRef.current.select();
    }
  }, [fallbackVisible]);

  async function handleCopy(event) {
    triggerButtonRipple(event);
    setFallbackVisible(false);
    const res = await copyToClipboard(text);

    if (res.ok) {
      setCopied(true);
      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }
      timerRef.current = setTimeout(() => {
        setCopied(false);
      }, 2000);
    } else {
      setFallbackVisible(true);
    }
  }

  return (
    <div className="copy-control-wrap">
      <div className="copy-control">
        <button type="button" className="btn btn-secondary btn-small fx-ripple" onClick={handleCopy}>
          {copied ? <AnimatedCheckIcon /> : <CopyIcon />}
          <span>{copied ? 'Copied' : label}</span>
        </button>
        <span className="visually-hidden" aria-live="polite">
          {copied ? 'Copied' : ''}
        </span>
      </div>
      {fallbackVisible && (
        <div className="copy-fallback-box">
          <p className="copy-fallback-msg" role="status">
            Copy did not work automatically. The text is selected below. Press Ctrl+C (or Cmd+C) to copy.
          </p>
          <textarea
            ref={fallbackRef}
            className="editable-textarea fx-scrollbars"
            readOnly
            rows={3}
            value={text}
            aria-label={`Selectable text for ${label}`}
          />
        </div>
      )}
    </div>
  );
}
