import { useEffect, useRef, useState } from 'react';

export default function AppShell({ header, heroNotices = null, footer, children }) {
  const headerRef = useRef(null);
  const shellRef = useRef(null);
  const [isScrolled, setIsScrolled] = useState(false);

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.setAttribute('data-fx', 'on');
    }
  }, []);

  useEffect(() => {
    const headerEl = headerRef.current;
    const shellEl = shellRef.current;
    if (!headerEl || !shellEl) return undefined;

    function syncHeaderHeight() {
      const rect = headerEl.getBoundingClientRect();
      const topOffset = parseFloat(window.getComputedStyle(headerEl).top) || 0;
      const totalOffset = Math.ceil(rect.height + topOffset);
      if (totalOffset > 0) {
        shellEl.style.setProperty('--header-h', `${totalOffset}px`);
      }
    }

    syncHeaderHeight();

    if (typeof ResizeObserver === 'function') {
      const observer = new ResizeObserver(syncHeaderHeight);
      observer.observe(headerEl);
      return () => observer.disconnect();
    }

    window.addEventListener('resize', syncHeaderHeight);
    return () => window.removeEventListener('resize', syncHeaderHeight);
  }, []);

  useEffect(() => {
    let frameId = null;

    function updateScroll() {
      frameId = null;
      const y = window.scrollY || window.pageYOffset || 0;
      setIsScrolled(y > 8);

      const headerEl = headerRef.current;
      if (headerEl) {
        const doc = document.documentElement;
        const scrollable = Math.max(1, doc.scrollHeight - window.innerHeight);
        const progress = Math.min(1, Math.max(0, y / scrollable));
        headerEl.style.setProperty('--scroll-progress', progress.toFixed(4));
      }
    }

    function onScroll() {
      if (frameId === null) {
        frameId = requestAnimationFrame(updateScroll);
      }
    }

    updateScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      if (frameId !== null) {
        cancelAnimationFrame(frameId);
      }
    };
  }, []);

  return (
    <div ref={shellRef} className="app-shell fx-scrollbars" data-fx="on">
      <header
        ref={headerRef}
        className={`app-header fx-sticky-header hero-enter ${isScrolled ? 'is-scrolled' : ''}`}
      >
        {header}
        <span className="header-scroll-progress" aria-hidden="true" />
      </header>
      <main className="app-main">
        {heroNotices && <div className="hero-notices hero-enter hero-enter-delayed">{heroNotices}</div>}
        {children}
      </main>
      <footer className="app-footer">{footer}</footer>
    </div>
  );
}
