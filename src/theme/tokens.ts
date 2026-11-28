import type { Oklch } from './color';

/**
 * Surface colours that accent and text colours must stay readable against.
 * These mirror the variables in src/index.css; theme.test.ts fails if the two drift apart.
 */
export const SURFACES = {
  light: {
    background: { l: 0.985, c: 0.004, h: 250 },
    card: { l: 1, c: 0, h: 0 },
    foreground: { l: 0.2, c: 0.02, h: 255 },
    mutedForeground: { l: 0.5, c: 0.02, h: 255 },
    warning: { l: 0.52, c: 0.12, h: 65 },
  },
  dark: {
    background: { l: 0.18, c: 0.02, h: 255 },
    card: { l: 0.23, c: 0.022, h: 255 },
    foreground: { l: 0.96, c: 0.005, h: 255 },
    mutedForeground: { l: 0.72, c: 0.02, h: 255 },
    warning: { l: 0.83, c: 0.13, h: 80 },
  },
} as const satisfies Record<'light' | 'dark', Record<string, Oklch>>;
