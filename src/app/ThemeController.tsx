import { useEffect, useRef } from 'react';

import { useResolvedTheme } from '@/hooks/useResolvedTheme';
import { usePreferences } from '@/store/preferences';
import { applyTheme, withThemeTransition } from '@/theme/theme';

/** Keeps the document root in sync with the theme mode, OS preference and accent. */
export function ThemeController() {
  const accent = usePreferences((state) => state.accent);
  const resolved = useResolvedTheme();
  const isFirstApply = useRef(true);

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
