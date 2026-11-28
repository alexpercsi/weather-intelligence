import { useEffect, useRef } from 'react';

import { useSystemPrefersDark } from '@/hooks/useSystemPrefersDark';
import { usePreferences } from '@/store/preferences';
import { applyTheme, resolveTheme, withThemeTransition } from '@/theme/theme';

/** Keeps the document root in sync with the theme mode, OS preference and accent. */
export function ThemeController() {
  const themeMode = usePreferences((state) => state.themeMode);
  const accent = usePreferences((state) => state.accent);
  const prefersDark = useSystemPrefersDark();
  const isFirstApply = useRef(true);

  const resolved = resolveTheme(themeMode, prefersDark);

  useEffect(() => {
    const root = document.documentElement;
    if (isFirstApply.current) {
      // main.tsx already applied the initial theme before render; no transition on load.
      isFirstApply.current = false;
      applyTheme(root, resolved, accent);
      return;
    }
    withThemeTransition(root, () => applyTheme(root, resolved, accent));
  }, [resolved, accent]);

  return null;
}
