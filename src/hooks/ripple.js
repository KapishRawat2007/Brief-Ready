/**
 * Spawns a brief radial ripple inside a button from the click point.
 * Automatically skipped under prefers-reduced-motion.
 */
export function triggerButtonRipple(event) {
  if (typeof window === 'undefined') return;
  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    return;
  }

  const button = event?.currentTarget;
  if (!button || !button.classList.contains('fx-ripple')) return;

  const rect = button.getBoundingClientRect();
  if (rect.width === 0 || rect.height === 0) return;

  const size = Math.max(rect.width, rect.height);
  const isKeyboard = event.clientX === 0 && event.clientY === 0;
  const cx = isKeyboard ? rect.width / 2 : event.clientX - rect.left;
  const cy = isKeyboard ? rect.height / 2 : event.clientY - rect.top;

  const span = document.createElement('span');
  span.className = 'btn-ripple-wave';
  span.setAttribute('aria-hidden', 'true');
  span.style.width = `${size}px`;
  span.style.height = `${size}px`;
  span.style.left = `${cx - size / 2}px`;
  span.style.top = `${cy - size / 2}px`;

  button.appendChild(span);

  const cleanup = () => {
    if (span.parentNode) {
      span.parentNode.removeChild(span);
    }
  };
  span.addEventListener('animationend', cleanup, { once: true });
  setTimeout(cleanup, 600);
}
