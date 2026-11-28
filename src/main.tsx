import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { RouterProvider } from 'react-router/dom';

import { AppProviders } from '@/app/providers';
import { router } from '@/app/router';
import { usePreferences } from '@/store/preferences';
import { applyTheme, resolveTheme, systemPrefersDark } from '@/theme/theme';

import './index.css';

// Apply the persisted accent before the first React render (theme-init.js already set the
// dark class before first paint).
{
  const { themeMode, accent } = usePreferences.getState();
  applyTheme(document.documentElement, resolveTheme(themeMode, systemPrefersDark()), accent);
}

// After a deploy, a tab opened before it may request lazy chunks that no longer exist.
// Reload once to pick up the new build instead of showing a broken page.
const RELOAD_FLAG = 'wi:chunk-reload';
window.addEventListener('vite:preloadError', (event) => {
  try {
    if (sessionStorage.getItem(RELOAD_FLAG)) return;
    sessionStorage.setItem(RELOAD_FLAG, '1');
  } catch {
    return;
  }
  event.preventDefault();
  window.location.reload();
});
window.addEventListener('load', () => {
  try {
    sessionStorage.removeItem(RELOAD_FLAG);
  } catch {
    // ignore
  }
});

const rootElement = document.getElementById('root');
if (!rootElement) throw new Error('Root element #root not found');

createRoot(rootElement).render(
  <StrictMode>
    <AppProviders>
      <RouterProvider router={router} />
    </AppProviders>
  </StrictMode>,
);
