import type { Oklch } from './color';

export const ACCENT_IDS = ['sky', 'indigo', 'teal', 'emerald', 'amber', 'rose', 'violet'] as const;
export type AccentId = (typeof ACCENT_IDS)[number];

export const DEFAULT_ACCENT: AccentId = 'sky';

interface AccentScheme {
  primary: Oklch;
  primaryForeground: Oklch;
}

export interface Accent {
  id: AccentId;
  label: string;
  light: AccentScheme;
  dark: AccentScheme;
}

const LIGHT_FOREGROUND: Oklch = { l: 0.99, c: 0, h: 0 };
const darkForeground = (hue: number): Oklch => ({ l: 0.2, c: 0.03, h: hue });

function accent(id: AccentId, label: string, light: Oklch, dark: Oklch): Accent {
  return {
    id,
    label,
    light: { primary: light, primaryForeground: LIGHT_FOREGROUND },
    dark: { primary: dark, primaryForeground: darkForeground(dark.h) },
  };
}

/**
 * Accent presets. Light variants are dark enough for white text and for use as text on the light
 * background; dark variants are light enough for dark text and for use as text on dark surfaces.
 * accents.test.ts enforces WCAG AA (4.5:1) for every combination, so adjust values there first.
 *
 * Accents only colour UI chrome (buttons, links, focus rings, highlights). Weather data colours
 * (chart series, map scales) are fixed per variable so their meaning never changes with the theme.
 */
export const ACCENTS: Record<AccentId, Accent> = {
  sky: accent('sky', 'Sky', { l: 0.5, c: 0.13, h: 240 }, { l: 0.8, c: 0.11, h: 230 }),
  indigo: accent('indigo', 'Indigo', { l: 0.5, c: 0.19, h: 275 }, { l: 0.78, c: 0.11, h: 275 }),
  teal: accent('teal', 'Teal', { l: 0.5, c: 0.09, h: 190 }, { l: 0.8, c: 0.11, h: 185 }),
  emerald: accent('emerald', 'Emerald', { l: 0.5, c: 0.12, h: 155 }, { l: 0.8, c: 0.14, h: 158 }),
  amber: accent('amber', 'Amber', { l: 0.5, c: 0.12, h: 55 }, { l: 0.82, c: 0.14, h: 75 }),
  rose: accent('rose', 'Rose', { l: 0.52, c: 0.19, h: 15 }, { l: 0.78, c: 0.12, h: 12 }),
  violet: accent('violet', 'Violet', { l: 0.5, c: 0.2, h: 300 }, { l: 0.78, c: 0.13, h: 300 }),
};

export function isAccentId(value: unknown): value is AccentId {
  return typeof value === 'string' && (ACCENT_IDS as readonly string[]).includes(value);
}
