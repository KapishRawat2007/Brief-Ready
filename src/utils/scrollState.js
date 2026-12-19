export const SCROLL_ENTER_PX = 24;
export const SCROLL_EXIT_PX = 8;

/**
 * Computes next scrolled boolean with hysteresis so fractional or overscroll jitter
 * near scrollY = 0 never flips state back and forth.
 */
export function computeNextScrolled(rawScrollY, wasScrolled) {
  const y = Math.max(0, Number.isFinite(rawScrollY) ? rawScrollY : 0);
  if (!wasScrolled && y > SCROLL_ENTER_PX) return true;
  if (wasScrolled && y < SCROLL_EXIT_PX) return false;
  return wasScrolled;
}
