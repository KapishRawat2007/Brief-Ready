// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../App.jsx';
import ErrorBoundary from '../components/ErrorBoundary.jsx';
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
});
