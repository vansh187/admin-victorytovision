import '@fontsource-variable/inter';
import './styles/global.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { session } from './api/session';
import { App } from './App';
import { installGlobalErrorHandlers } from './lib/reportError';
import { preloadRoute } from './routes/pages';

installGlobalErrorHandlers();

// Start downloading the current page's chunk in parallel with the first render,
// instead of waiting for the router to discover it (removes a network waterfall).
preloadRoute(session.getToken() ? window.location.pathname : '/login');

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
