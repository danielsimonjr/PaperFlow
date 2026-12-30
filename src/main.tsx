import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, HashRouter } from 'react-router';
import '@fontsource/inter/400.css';
import '@fontsource/inter/500.css';
import '@fontsource/inter/600.css';
import '@fontsource/inter/700.css';
import '@fontsource/caveat/400.css';
import '@fontsource/caveat/700.css';
import App from './App';
import './index.css';

// Use HashRouter for Electron (file:// protocol) since BrowserRouter requires a server
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const isElectron = typeof (window as any).electron !== 'undefined' ||
  window.location.protocol === 'file:';

const routerBase = (import.meta.env.BASE_URL || '/').replace(/\/+$/, '') || '/';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {isElectron ? (
      <HashRouter>
        <App />
      </HashRouter>
    ) : (
      <BrowserRouter basename={routerBase}>
        <App />
      </BrowserRouter>
    )}
  </StrictMode>
);
