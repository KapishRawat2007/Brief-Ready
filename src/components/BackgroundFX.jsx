import { useEffect } from 'react';

export default function BackgroundFX() {
  useEffect(() => {
    if (typeof document === 'undefined') return undefined;

    function syncVisibility() {
      document.documentElement.setAttribute(
        'data-tab-hidden',
        document.visibilityState === 'hidden' ? 'true' : 'false',
      );
    }

    syncVisibility();
    document.addEventListener('visibilitychange', syncVisibility);
    return () => document.removeEventListener('visibilitychange', syncVisibility);
  }, []);

  return (
    <div className="background-fx" aria-hidden="true">
      <div className="hero-grid-pattern" />
      <div className="bg-blob bg-blob-1" />
      <div className="bg-blob bg-blob-2" />
      <div className="bg-blob bg-blob-3" />
      <div className="grain-overlay fx-grain" />
    </div>
  );
}
