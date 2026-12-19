// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../App.jsx';
import { computeNextScrolled } from '../utils/scrollState.js';
import CustomCursor from '../components/CustomCursor.jsx';
import ErrorBoundary from '../components/ErrorBoundary.jsx';
import RootApp from '../components/RootApp.jsx';
import { CURSOR_PREF_KEY, readCursorPreference, writeCursorPreference } from '../hooks/useCursor.js';
import { MESSAGES, clampCodePointRange } from '../engine/utils.js';
import { STORAGE_KEYS, storage } from '../storage/storage.js';

beforeEach(() => {
  for (const key of Object.values(STORAGE_KEYS)) {
    storage.remove(key);
  }
  window.localStorage.clear();

  if (!window.matchMedia) {
    window.matchMedia = () => ({
      matches: true,
      media: '',
      addEventListener: () => {},
      removeEventListener: () => {},
      addListener: () => {},
      removeListener: () => {},
    });
  }

  if (!window.IntersectionObserver) {
    window.IntersectionObserver = class {
      observe() {}
      disconnect() {}
      unobserve() {}
    };
  }

  if (!HTMLDialogElement.prototype.showModal) {
    HTMLDialogElement.prototype.showModal = function showModal() {
      this.open = true;
      this.setAttribute('open', '');
    };
  }
  if (!HTMLDialogElement.prototype.close) {
    HTMLDialogElement.prototype.close = function close() {
      this.open = false;
      this.removeAttribute('open');
      this.dispatchEvent(new Event('close'));
    };
  }
});

afterEach(() => {
  cleanup();
});

describe('Reliability & Component tests (RL-1 to RL-11)', () => {
  it('RL-9: first load shows three steps (Paste, Review, Copy) and Try a sample button', async () => {
    const user = userEvent.setup();
    render(<App />);

    expect(screen.getByText('Paste')).toBeInTheDocument();
    expect(screen.getByText('Review')).toBeInTheDocument();
    const guide = screen.getByLabelText('How BriefReady works');
    expect(within(guide).getByText('Copy')).toBeInTheDocument();

    const tryBtn = screen.getByRole('button', { name: /try a sample/i });
    await user.click(tryBtn);

    const textarea = screen.getByLabelText('Client request');
    expect(textarea.value.length).toBeGreaterThan(20);
  });

  it('RL-AC1: empty, 10,001 chars, symbols-only, and Hindi requests produce exact expected messages without crashing', async () => {
    const user = userEvent.setup();
    render(<App />);

    // Empty click on Analyse -> empty validation error with icon
    await user.click(screen.getByRole('button', { name: 'Analyse' }));
    expect(screen.getByRole('alert')).toHaveTextContent(MESSAGES.empty);

    // Over 10,000 characters -> blocked with tooLong message
    const textarea = screen.getByLabelText('Client request');
    fireEvent.change(textarea, { target: { value: 'a'.repeat(10001) } });
    await user.click(screen.getByRole('button', { name: 'Analyse' }));
    expect(screen.getByRole('alert')).toHaveTextContent(MESSAGES.tooLong);

    // Symbols-only -> analysed with littleDetected banner
    fireEvent.change(textarea, { target: { value: '!!! ??? ***' } });
    await user.click(screen.getByRole('button', { name: 'Analyse' }));
    expect(await screen.findByText(MESSAGES.littleDetected)).toBeInTheDocument();

    // Go back and analyse Hindi text -> nonEnglishNotice + littleDetected
    await user.click(screen.getByRole('button', { name: 'Edit request' }));
    const textarea2 = screen.getByLabelText('Client request');
    fireEvent.change(textarea2, { target: { value: 'मुझे एक वेबसाइट चाहिए' } });
    await user.click(screen.getByRole('button', { name: 'Analyse' }));
    expect(await screen.findByText(MESSAGES.nonEnglish)).toBeInTheDocument();
    expect(screen.getByText(MESSAGES.littleDetected)).toBeInTheDocument();
  });

  it('RL-AC2: double-clicking Analyse creates only one history entry and one analysis', async () => {
    const user = userEvent.setup();
    render(<App />);

    const textarea = screen.getByLabelText('Client request');
    fireEvent.change(textarea, {
      target: { value: 'Build a 5 page website with a contact form by 2026-12-20 for $800.' },
    });

    const analyseBtn = screen.getByRole('button', { name: 'Analyse' });
    await user.dblClick(analyseBtn);

    expect(await screen.findByRole('heading', { name: 'Review' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /History \(1\)/ })).toBeInTheDocument();
  });

  it('RL-AC3 & RL-4: ErrorBoundary catches rendering error without stack trace, and Reset clears draft while keeping history & dictionary', async () => {
    const user = userEvent.setup();
    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    storage.write(STORAGE_KEYS.history, [
      { id: 'h-keep', title: 'Kept item', text: 'Build a logo', savedAt: '2026-12-10T00:00:00Z' },
    ]);
    storage.write(STORAGE_KEYS.dictionary, {
      version: 1,
      extraVagueTerms: [{ id: 'v-1', term: 'snappy', createdAt: '2026-12-10T00:00:00Z' }],
      notVagueTerms: [],
      customQuestions: [],
    });
    storage.write(STORAGE_KEYS.draft, {
      version: 1,
      text: 'bad draft',
      referenceDate: '2026-12-10',
      view: 'result',
    });

    let shouldThrow = true;
    function Bomb() {
      if (shouldThrow) {
        throw new Error('Synthetic internal boom with SECRET_STACK_DETAIL');
      }
      return <div>Recovered app</div>;
    }

    let resetCalled = false;
    render(
      <ErrorBoundary
        onReset={() => {
          resetCalled = true;
          storage.remove(STORAGE_KEYS.draft);
          shouldThrow = false;
        }}
      >
        <Bomb />
      </ErrorBoundary>,
    );

    expect(screen.getByRole('alert')).toHaveTextContent('Something went wrong. Use Reset to start again.');
    expect(screen.queryByText(/SECRET_STACK_DETAIL/)).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Reset' }));
    expect(resetCalled).toBe(true);
    expect(screen.getByText('Recovered app')).toBeInTheDocument();

    // Draft was cleared while history & dictionary remained intact
    expect(storage.read(STORAGE_KEYS.draft)).toBeNull();
    expect(storage.read(STORAGE_KEYS.history)).toHaveLength(1);
    expect(storage.read(STORAGE_KEYS.dictionary).extraVagueTerms).toHaveLength(1);
    consoleSpy.mockRestore();
  });

  it('RL-7 & RL-1: modal dialogs open and close cleanly on Escape (cancel event)', async () => {
    const user = userEvent.setup();
    render(<App />);

    const historyBtn = screen.getByRole('button', { name: /History \(0\)/ });
    await user.click(historyBtn);

    const historyDialog = document.querySelector('.history-dialog');
    expect(historyDialog).toHaveAttribute('open');
    expect(within(historyDialog).getByText(/No saved requests yet/i)).toBeInTheDocument();

    // Simulate browser Escape key cancel on native <dialog>
    fireEvent(historyDialog, new Event('cancel', { cancelable: true }));
    expect(historyDialog).not.toHaveAttribute('open');
  });

  it('RL-2 utility: clampCodePointRange never splits surrogate pairs around emoji', () => {
    const text = '🚀 website';
    const clamped = clampCodePointRange(text, 1, 2);
    const slice = text.slice(clamped.start, clamped.end);
    expect(slice).toBe('🚀');
  });

  it('Issue 1 & 3: disables Export when edited text becomes stale and restores focus when closing dialog', async () => {
    const user = userEvent.setup();
    render(<App />);

    const textarea = screen.getByLabelText('Client request');
    fireEvent.change(textarea, {
      target: { value: 'Build a 5 page website with contact form.' },
    });
    await user.click(screen.getByRole('button', { name: 'Analyse' }));

    await screen.findByRole('heading', { name: 'Review' });
    const exportBtn = screen.getByRole('button', { name: 'Export' });
    expect(exportBtn).not.toBeDisabled();

    // Open History then Escape -> focus returns to History opener button
    const historyBtn = screen.getByRole('button', { name: /History \(1\)/ });
    historyBtn.focus();
    await user.click(historyBtn);
    const historyDialog = document.querySelector('.history-dialog');
    expect(historyDialog).toHaveAttribute('open');
    fireEvent(historyDialog, new Event('cancel', { cancelable: true }));
    await Promise.resolve();
    expect(document.activeElement).toBe(historyBtn);

    // Edit request and change text -> Export disables to prevent stale mismatch
    await user.click(screen.getByRole('button', { name: 'Edit request' }));
    const editedInput = screen.getByLabelText('Client request');
    fireEvent.change(editedInput, { target: { value: 'Build a logo instead.' } });
    expect(screen.getByRole('button', { name: 'Export' })).toBeDisabled();
  });

  it('Issue 2: clicking a reply-sourced badge switches to the Reply tab and highlights its quote', async () => {
    const user = userEvent.setup();
    render(<App />);

    const textarea = screen.getByLabelText('Client request');
    fireEvent.change(textarea, { target: { value: 'Build a website' } });
    await user.click(screen.getByRole('button', { name: 'Analyse' }));

    const replyTab = await screen.findByRole('tab', { name: /Reply/i });
    await user.click(replyTab);

    const replyTextarea = screen.getByRole('textbox', { name: 'Client reply' });
    fireEvent.change(replyTextarea, { target: { value: 'Five pages please.' } });
    await user.click(screen.getByRole('button', { name: 'Preview merge' }));

    const mergeDialog = document.querySelector('.merge-preview-dialog');
    await user.click(within(mergeDialog).getByRole('button', { name: 'Accept' }));

    // Switch away to Brief tab, then click the reply-confirmed badge
    await user.click(screen.getByRole('tab', { name: 'Brief' }));
    const badges = screen.getAllByRole('button', { name: 'Confirmed' });
    // First confirmed is Deliverable ("website"), second is Pages / screens ("Five pages")
    await user.click(badges[1]);

    expect(screen.getByRole('tab', { name: /Reply/i })).toHaveAttribute('aria-selected', 'true');
    const replyMark = document.querySelector('.merged-reply-text mark');
    expect(replyMark).toBeInTheDocument();
    expect(replyMark.textContent.toLowerCase()).toBe('five pages');
  });

  it('Issue 4: CustomCursor tracks pointer, hides on textarea/leave, and cleans up root class on unmount', () => {
    const prevMatchMedia = window.matchMedia;
    window.matchMedia = (query) => ({
      matches: query === '(hover: hover) and (pointer: fine)',
      media: query,
      addEventListener: () => {},
      removeEventListener: () => {},
      addListener: () => {},
      removeListener: () => {},
    });

    const { unmount } = render(
      <div>
        <CustomCursor enabled />
        <textarea aria-label="Editor" />
      </div>,
    );

    const layer = document.querySelector('.custom-cursor-layer');
    expect(layer).toBeInTheDocument();
    expect(document.documentElement).toHaveClass('custom-cursor-active');

    const ring = document.querySelector('.custom-cursor-ring');
    const dot = document.querySelector('.custom-cursor-dot');
    const area = screen.getByLabelText('Editor');

    fireEvent(window, new MouseEvent('pointermove', { clientX: 120, clientY: 240, bubbles: true }));
    expect(dot.style.transform).toMatch(/translate3d\(120px,\s*240px,\s*0(px)?\)/);
    expect(ring.style.transform).toMatch(/translate3d\(120px,\s*240px,\s*0(px)?\)/);
    expect(layer).toHaveClass('is-visible');

    fireEvent.pointerMove(area, { clientX: 130, clientY: 250, bubbles: true });
    expect(layer).toHaveClass('is-text-target');

    fireEvent(document.documentElement, new MouseEvent('mouseleave'));
    expect(layer).not.toHaveClass('is-visible');

    unmount();
    expect(document.documentElement).not.toHaveClass('custom-cursor-active');
    window.matchMedia = prevMatchMedia;
  });

  it('CustomCursor portal, hover over buttons & child icons, disabled state, and cleanup on 20 toggles', () => {
    const prevMatchMedia = window.matchMedia;
    window.matchMedia = (query) => ({
      matches: query === '(hover: hover) and (pointer: fine)',
      media: query,
      addEventListener: () => {},
      removeEventListener: () => {},
      addListener: () => {},
      removeListener: () => {},
    });

    const { rerender, unmount } = render(
      <div>
        <CustomCursor enabled />
        <button type="button" className="btn btn-primary">
          <span data-testid="btn-icon">*</span>
          <span data-testid="btn-text">Analyse</span>
        </button>
        <button type="button" disabled data-testid="disabled-btn">
          Disabled
        </button>
      </div>,
    );

    const layer = document.querySelector('.custom-cursor-layer');
    expect(layer.parentElement).toBe(document.body);
    expect(document.documentElement).toHaveClass('cursor-enabled');

    // First pointermove over button child icon -> hover stays active without vanishing when moving to child text
    const iconChild = screen.getByTestId('btn-icon');
    const textChild = screen.getByTestId('btn-text');
    fireEvent(window, new MouseEvent('pointermove', { clientX: 60, clientY: 60, bubbles: true }));
    fireEvent.pointerOver(iconChild, { clientX: 60, clientY: 60, bubbles: true });
    expect(layer).toHaveClass('is-hover');
    expect(layer).toHaveClass('is-visible');

    fireEvent.pointerOut(iconChild, { relatedTarget: textChild, bubbles: true });
    expect(layer).toHaveClass('is-hover');

    // Disabled button applies is-disabled while remaining visible
    const disabledBtn = screen.getByTestId('disabled-btn');
    fireEvent.pointerOver(disabledBtn, { bubbles: true });
    expect(layer).toHaveClass('is-disabled');
    expect(layer).not.toHaveClass('is-hover');

    // Toggle off & on 20 times -> clean class and portal unmount/remount
    for (let i = 0; i < 20; i += 1) {
      rerender(<CustomCursor enabled={i % 2 === 1} />);
    }
    expect(document.documentElement).toHaveClass('cursor-enabled');
    rerender(<CustomCursor enabled={false} />);
    expect(document.documentElement).not.toHaveClass('cursor-enabled');
    expect(document.querySelector('.custom-cursor-layer')).toBeNull();

    unmount();
    window.matchMedia = prevMatchMedia;
  });

  it('Cursor preference: default, saved value, invalid value, storage failure, and header toggle', async () => {
    const user = userEvent.setup();
    const prevMatchMedia = window.matchMedia;
    window.matchMedia = (query) => ({
      matches: query === '(hover: hover) and (pointer: fine)',
      media: query,
      addEventListener: () => {},
      removeEventListener: () => {},
      addListener: () => {},
      removeListener: () => {},
    });

    // 1. Default when unset
    expect(readCursorPreference(storage)).toBe(true);

    // 2. Saved false -> read returns false
    expect(writeCursorPreference(false, storage)).toBe(true);
    expect(readCursorPreference(storage)).toBe(false);

    // 3. Invalid saved type -> defaults to true
    storage.write(CURSOR_PREF_KEY, 'not-a-boolean');
    expect(readCursorPreference(storage)).toBe(true);

    // 4. Storage failure -> never throws, safe fallback
    const throwingStorage = {
      read: () => {
        throw new Error('blocked');
      },
      write: () => {
        throw new Error('blocked');
      },
    };
    expect(readCursorPreference(throwingStorage)).toBe(true);
    expect(writeCursorPreference(false, throwingStorage)).toBe(false);

    // 5. Header toggle in RootApp flips state, updates aria-live, and persists
    storage.remove(CURSOR_PREF_KEY);
    render(<RootApp />);
    const toggleBtn = screen.getByRole('button', { name: /Custom cursor: on/i });
    expect(toggleBtn).toHaveAttribute('aria-pressed', 'true');
    expect(document.documentElement).toHaveClass('cursor-enabled');

    await user.click(toggleBtn);
    expect(toggleBtn).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByText('Custom cursor off')).toBeInTheDocument();
    expect(document.documentElement).not.toHaveClass('cursor-enabled');
    expect(readCursorPreference(storage)).toBe(false);

    await user.click(toggleBtn);
    expect(toggleBtn).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByText('Custom cursor on')).toBeInTheDocument();
    expect(document.documentElement).toHaveClass('cursor-enabled');
    expect(readCursorPreference(storage)).toBe(true);

    window.matchMedia = prevMatchMedia;
  });

  it('Header scroll hysteresis stays still at 0/overscroll, switches only past 24px, and returns below 8px', () => {
    expect(computeNextScrolled(0, false)).toBe(false);
    expect(computeNextScrolled(-15, false)).toBe(false);
    expect(computeNextScrolled(0.5, false)).toBe(false);
    expect(computeNextScrolled(10, false)).toBe(false);
    expect(computeNextScrolled(25, false)).toBe(true);

    // Deadzone (8..24) retains scrolled=true without flipping back
    expect(computeNextScrolled(18, true)).toBe(true);
    expect(computeNextScrolled(10, true)).toBe(true);
    expect(computeNextScrolled(8, true)).toBe(true);

    // Returns cleanly to resting only below 8px (including 0 and negative overscroll)
    expect(computeNextScrolled(5, true)).toBe(false);
    expect(computeNextScrolled(0, true)).toBe(false);
    expect(computeNextScrolled(-10, true)).toBe(false);
  });
});
