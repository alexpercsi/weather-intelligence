import { ACCENTS, type AccentId } from './accents';
import { formatOklch } from './color';
import { SURFACES } from './tokens';

export const THEME_MODES = ['light', 'dark', 'system'] as const;
export type ThemeMode = (typeof THEME_MODES)[number];
export type ResolvedTheme = 'light' | 'dark';

export const DARK_SCHEME_QUERY = '(prefers-color-scheme: dark)';
const TRANSITION_CLASS = 'theme-transition';
const TRANSITION_MS = 350;

export function isThemeMode(value: unknown): value is ThemeMode {
  return typeof value === 'string' && (THEME_MODES as readonly string[]).includes(value);
}

export function systemPrefersDark(): boolean {
  return typeof window !== 'undefined' && typeof window.matchMedia === 'function'
    ? window.matchMedia(DARK_SCHEME_QUERY).matches
    : false;
}

export function resolveTheme(mode: ThemeMode, prefersDark: boolean): ResolvedTheme {
  if (mode === 'system') return prefersDark ? 'dark' : 'light';
  return mode;
}

/**
 * Applies the resolved theme and accent to the document root. public/theme-init.js applies the
 * dark class before first paint; this function owns everything after that.
 */
export function applyTheme(root: HTMLElement, resolved: ResolvedTheme, accentId: AccentId): void {
  root.classList.toggle('dark', resolved === 'dark');
  root.style.colorScheme = resolved;
  root.dataset.theme = resolved;
  root.dataset.accent = accentId;

  const scheme = ACCENTS[accentId][resolved];
  const primary = formatOklch(scheme.primary);
  root.style.setProperty('--primary', primary);
  root.style.setProperty('--primary-foreground', formatOklch(scheme.primaryForeground));
  root.style.setProperty('--ring', primary);
  root.style.setProperty('--sidebar-primary', primary);
  root.style.setProperty('--sidebar-primary-foreground', formatOklch(scheme.primaryForeground));

  const themeColor = root.ownerDocument.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
  if (themeColor) themeColor.content = formatOklch(SURFACES[resolved].background);
}

/** Briefly enables colour transitions so a theme switch fades instead of flashing. */
export function withThemeTransition(root: HTMLElement, change: () => void): void {
  root.classList.add(TRANSITION_CLASS);
  change();
  window.setTimeout(() => root.classList.remove(TRANSITION_CLASS), TRANSITION_MS);
}
