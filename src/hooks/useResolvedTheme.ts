import { usePreferences } from '@/store/preferences';
import { resolveTheme, type ResolvedTheme } from '@/theme/theme';

import { useSystemPrefersDark } from './useSystemPrefersDark';

/** The theme actually shown ('system' resolved against the OS preference). */
export function useResolvedTheme(): ResolvedTheme {
  const themeMode = usePreferences((state) => state.themeMode);
  const prefersDark = useSystemPrefersDark();
  return resolveTheme(themeMode, prefersDark);
}
