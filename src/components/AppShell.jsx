import { useEffect, useRef, useState } from 'react';

export default function AppShell({ header, footer, children }) {
  const headerRef = useRef(null);
  const shellRef = useRef(null);
  const [isScrolled, setIsScrolled] = useState(false);

  useEffect(() => {
    const headerEl = headerRef.current;
    const shellEl = shellRef.current;
    if (!headerEl || !shellEl) return undefined;

    function syncHeaderHeight() {
      const h = Math.ceil(headerEl.getBoundingClientRect().height);
      if (h > 0) {
        shellEl.style.setProperty('--header-h', `${h}px`);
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
    function onScroll() {
      setIsScrolled(window.scrollY > 8);
    }
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <div ref={shellRef} className="app-shell fx-scrollbars" data-fx="on">
      <header
        ref={headerRef}
        className={`app-header fx-sticky-header hero-enter ${isScrolled ? 'is-scrolled' : ''}`}
      >
        {header}
      </header>
      <main className="app-main">{children}</main>
      <footer className="app-footer">{footer}</footer>
    </div>
  );
}
