import { useState } from 'react';
import App from '../App.jsx';
import { STORAGE_KEYS, storage } from '../storage/storage.js';
import CustomCursor from './CustomCursor.jsx';
import ErrorBoundary from './ErrorBoundary.jsx';

const CURSOR_PREF_KEY = 'briefready:v1:cursor';

export default function RootApp() {
  const [appKey, setAppKey] = useState(0);
  const [cursorEnabled, setCursorEnabled] = useState(() => {
    const saved = storage.read(CURSOR_PREF_KEY);
    return typeof saved === 'boolean' ? saved : true;
  });

  function handleResetFromBoundary() {
    storage.remove(STORAGE_KEYS.draft);
    setAppKey((prev) => prev + 1);
  }

  function handleToggleCursor() {
    setCursorEnabled((prev) => {
      const next = !prev;
      storage.write(CURSOR_PREF_KEY, next);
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
