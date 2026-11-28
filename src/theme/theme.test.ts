import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { afterEach, describe, expect, it, vi } from 'vitest';

import { PREFERENCES_STORAGE_KEY } from '@/store/preferences';

import { ACCENT_IDS, ACCENTS } from './accents';
import { contrastRatio, formatOklch } from './color';
import { applyTheme, resolveTheme } from './theme';
import { SURFACES } from './tokens';

const WCAG_AA_TEXT = 4.5;
// Vitest runs from the project root.
const projectRoot = process.cwd();

describe('accent presets', () => {
  it.each(ACCENT_IDS)('%s meets WCAG AA in both themes', (id) => {
    for (const mode of ['light', 'dark'] as const) {
      const { primary, primaryForeground } = ACCENTS[id][mode];
      const surfaces = SURFACES[mode];
      // Text on a primary-coloured button.
      expect(contrastRatio(primaryForeground, primary)).toBeGreaterThanOrEqual(WCAG_AA_TEXT);
      // Primary used as text/link colour on the page and on cards.
      expect(contrastRatio(primary, surfaces.background)).toBeGreaterThanOrEqual(WCAG_AA_TEXT);
      expect(contrastRatio(primary, surfaces.card)).toBeGreaterThanOrEqual(WCAG_AA_TEXT);
    }
  });
});

describe('surface tokens', () => {
  it.each(['light', 'dark'] as const)('%s body and muted text meet WCAG AA', (mode) => {
    const { background, card, foreground, mutedForeground, warning } = SURFACES[mode];
    expect(contrastRatio(foreground, background)).toBeGreaterThanOrEqual(WCAG_AA_TEXT);
    expect(contrastRatio(warning, background)).toBeGreaterThanOrEqual(WCAG_AA_TEXT);
    expect(contrastRatio(warning, card)).toBeGreaterThanOrEqual(WCAG_AA_TEXT);
    expect(contrastRatio(mutedForeground, background)).toBeGreaterThanOrEqual(WCAG_AA_TEXT);
    expect(contrastRatio(mutedForeground, card)).toBeGreaterThanOrEqual(WCAG_AA_TEXT);
  });

  it('match the variables in index.css', () => {
    const css = readFileSync(resolve(projectRoot, 'src/index.css'), 'utf8');
    const block = (selector: string) => {
      const start = css.indexOf(`${selector} {`);
      return css.slice(start, css.indexOf('}', start));
    };
    const cssVariables = { light: block(':root'), dark: block('.dark') };

    for (const mode of ['light', 'dark'] as const) {
      const { background, card, foreground, mutedForeground, warning } = SURFACES[mode];
      expect(cssVariables[mode]).toContain(`--background: ${formatOklch(background)};`);
      expect(cssVariables[mode]).toContain(`--warning: ${formatOklch(warning)};`);
      expect(cssVariables[mode]).toContain(`--card: ${formatOklch(card)};`);
      expect(cssVariables[mode]).toContain(`--foreground: ${formatOklch(foreground)};`);
      expect(cssVariables[mode]).toContain(`--muted-foreground: ${formatOklch(mutedForeground)};`);
    }
  });
});

describe('resolveTheme', () => {
  it('follows the OS only in system mode', () => {
    expect(resolveTheme('system', true)).toBe('dark');
    expect(resolveTheme('system', false)).toBe('light');
    expect(resolveTheme('light', true)).toBe('light');
    expect(resolveTheme('dark', false)).toBe('dark');
  });
});

describe('applyTheme', () => {
  it('sets the dark class and accent variables on the root', () => {
    const root = document.documentElement;
    applyTheme(root, 'dark', 'rose');
    expect(root.classList.contains('dark')).toBe(true);
    expect(root.dataset.accent).toBe('rose');
    expect(root.style.getPropertyValue('--primary')).toBe(formatOklch(ACCENTS.rose.dark.primary));

    applyTheme(root, 'light', 'teal');
    expect(root.classList.contains('dark')).toBe(false);
    expect(root.style.getPropertyValue('--primary')).toBe(formatOklch(ACCENTS.teal.light.primary));
  });
});

describe('public/theme-init.js', () => {
  const script = readFileSync(resolve(projectRoot, 'public/theme-init.js'), 'utf8');
  const runScript = () => new Function(script)();

  afterEach(() => {
    document.documentElement.classList.remove('dark');
    vi.restoreAllMocks();
  });

  it('reads the same storage key as the preferences store', () => {
    expect(script).toContain(`'${PREFERENCES_STORAGE_KEY}'`);
  });

  it('applies a stored dark preference before React loads', () => {
    localStorage.setItem(
      PREFERENCES_STORAGE_KEY,
      JSON.stringify({ state: { themeMode: 'dark' }, version: 1 }),
    );
    runScript();
    expect(document.documentElement.classList.contains('dark')).toBe(true);
  });

  it('survives corrupted storage', () => {
    localStorage.setItem(PREFERENCES_STORAGE_KEY, '{not json');
    expect(runScript).not.toThrow();
    expect(document.documentElement.classList.contains('dark')).toBe(false);
  });
});
