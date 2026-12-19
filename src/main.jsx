import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './styles.css';
import RootApp from './components/RootApp.jsx';

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <RootApp />
  </StrictMode>,
);
