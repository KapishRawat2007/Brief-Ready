/**
 * Browser-only actions for clipboard copy, file download, and printing.
 * Kept separate from src/engine/ so the engine stays pure JavaScript.
 */

function fallbackCopy(text) {
  const textarea = document.createElement('textarea');
  textarea.value = text;
  textarea.setAttribute('readonly', '');
  textarea.style.position = 'fixed';
  textarea.style.left = '-9999px';
  document.body.appendChild(textarea);
  textarea.select();

  let ok = false;
  try {
    ok = document.execCommand('copy');
  } catch {
    ok = false;
  } finally {
    document.body.removeChild(textarea);
  }
  return ok;
}

/**
 * Copy `text` to the clipboard, returning `{ ok, usedFallback }`.
 */
export async function copyToClipboard(text) {
  if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
    try {
      await navigator.clipboard.writeText(text);
      return { ok: true, usedFallback: false };
    } catch {
      const ok = fallbackCopy(text);
      return { ok, usedFallback: ok };
    }
  }

  const ok = fallbackCopy(text);
  return { ok, usedFallback: ok };
}

/**
 * Trigger a browser download for plain text or Markdown using Blob + ObjectURL.
 */
export function downloadTextFile(filename, content, mimeType = 'text/plain;charset=utf-8') {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.style.display = 'none';
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 1000);
}

/**
 * Trigger the browser print dialog for PDF export.
 */
export function printDocument() {
  if (typeof window !== 'undefined' && typeof window.print === 'function') {
    window.print();
  }
}
