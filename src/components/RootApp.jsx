import { useState } from 'react';
import App from '../App.jsx';
import { STORAGE_KEYS, storage } from '../storage/storage.js';
import ErrorBoundary from './ErrorBoundary.jsx';

export default function RootApp() {
  const [appKey, setAppKey] = useState(0);

  function handleResetFromBoundary() {
    storage.remove(STORAGE_KEYS.draft);
    setAppKey((prev) => prev + 1);
  }

  return (
    <ErrorBoundary onReset={handleResetFromBoundary}>
      <App key={appKey} />
    </ErrorBoundary>
  );
}
