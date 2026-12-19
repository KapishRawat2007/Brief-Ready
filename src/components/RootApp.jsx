import { useState } from 'react';
import App from '../App.jsx';
import { readCursorPreference, writeCursorPreference } from '../hooks/useCursor.js';
import { STORAGE_KEYS, storage } from '../storage/storage.js';
import CustomCursor from './CustomCursor.jsx';
import ErrorBoundary from './ErrorBoundary.jsx';

export default function RootApp() {
  const [appKey, setAppKey] = useState(0);
  const [cursorEnabled, setCursorEnabled] = useState(() => readCursorPreference(storage));

  function handleResetFromBoundary() {
    storage.remove(STORAGE_KEYS.draft);
    setAppKey((prev) => prev + 1);
  }

  function handleToggleCursor() {
    setCursorEnabled((prev) => {
      const next = !prev;
      writeCursorPreference(next, storage);
      return next;
    });
  }

  return (
    <>
      <CustomCursor enabled={cursorEnabled} />
      <ErrorBoundary onReset={handleResetFromBoundary}>
        <App
          key={appKey}
          cursorEnabled={cursorEnabled}
          onToggleCursor={handleToggleCursor}
        />
      </ErrorBoundary>
    </>
  );
}
