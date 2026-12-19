import { useEffect, useRef, useState } from 'react';
import { computeNextScrolled } from '../utils/scrollState.js';

export default function AppShell({ header, heroNotices = null, footer, children }) {
  const headerRef = useRef(null);
  const shellRef = useRef(null);
  const isScrolledRef = useRef(false);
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

    function applyScrollMetrics() {
      frameId = null;
      const rawY = window.scrollY || window.pageYOffset || 0;
      const y = Math.max(0, rawY);

      const nextScrolled = computeNextScrolled(y, isScrolledRef.current);
      if (nextScrolled !== isScrolledRef.current) {
        isScrolledRef.current = nextScrolled;
        setIsScrolled(nextScrolled);
      }

      const headerEl = headerRef.current;
      if (headerEl) {
        const doc = document.documentElement;
        const scrollable = Math.max(1, doc.scrollHeight - window.innerHeight);
        const progress = Math.min(1, Math.max(0, y / scrollable));
        headerEl.style.setProperty('--scroll-progress', progress.toFixed(4));
      }
    }

    function onScrollOrResize() {
      if (frameId === null) {
        frameId = requestAnimationFrame(applyScrollMetrics);
      }
    }

    applyScrollMetrics();
    window.addEventListener('scroll', onScrollOrResize, { passive: true });
    window.addEventListener('resize', onScrollOrResize, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScrollOrResize);
      window.removeEventListener('resize', onScrollOrResize);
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
