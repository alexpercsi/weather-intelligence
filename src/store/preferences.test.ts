import { beforeEach, describe, expect, it } from 'vitest';

import { DEFAULT_UNITS } from '@/utils/units';

import {
  DEFAULT_PREFERENCES,
  PREFERENCES_STORAGE_KEY,
  sanitizePreferences,
  usePreferences,
} from './preferences';

describe('sanitizePreferences', () => {
  it('returns defaults for garbage', () => {
    expect(sanitizePreferences(null)).toEqual(DEFAULT_PREFERENCES);
    expect(sanitizePreferences('dark')).toEqual(DEFAULT_PREFERENCES);
    expect(sanitizePreferences([1, 2])).toEqual(DEFAULT_PREFERENCES);
  });

  it('keeps valid fields and replaces invalid ones individually', () => {
    const result = sanitizePreferences({
      themeMode: 'dark',
      accent: 'neon-green',
      units: { temperature: 'fahrenheit', windSpeed: 'furlongs' },
      forecastView: 'daily',
    });
    expect(result.themeMode).toBe('dark');
    expect(result.accent).toBe(DEFAULT_PREFERENCES.accent);
    expect(result.units).toEqual({ ...DEFAULT_UNITS, temperature: 'fahrenheit' });
    expect(result.forecastView).toBe('daily');
  });

  it('accepts a valid default location and rejects out-of-range coordinates', () => {
    const location = {
      id: 'open-meteo:683506',
      name: 'Bucharest',
      country: 'Romania',
      latitude: 44.43,
      longitude: 26.11,
      source: 'search',
    };
    expect(sanitizePreferences({ defaultLocation: location }).defaultLocation).toEqual(location);
    expect(
      sanitizePreferences({ defaultLocation: { ...location, latitude: 123 } }).defaultLocation,
    ).toBeNull();
  });
});

describe('usePreferences', () => {
  beforeEach(() => {
    usePreferences.getState().resetPreferences();
  });

  it('persists changes to localStorage under the shared key', () => {
    usePreferences.getState().setThemeMode('dark');
    usePreferences.getState().setUnits({ windSpeed: 'kn' });

    const stored = JSON.parse(localStorage.getItem(PREFERENCES_STORAGE_KEY) ?? '{}');
    expect(stored.state.themeMode).toBe('dark');
    expect(stored.state.units.windSpeed).toBe('kn');
    // Partial unit updates keep the other units.
    expect(stored.state.units.temperature).toBe(DEFAULT_UNITS.temperature);
    // Actions are not persisted.
    expect(stored.state.setThemeMode).toBeUndefined();
  });

  it('rehydrates and sanitizes stored state', async () => {
    localStorage.setItem(
      PREFERENCES_STORAGE_KEY,
      JSON.stringify({ state: { themeMode: 'light', accent: 'violet', units: 'bad' }, version: 1 }),
    );
    await usePreferences.persist.rehydrate();
    const state = usePreferences.getState();
    expect(state.themeMode).toBe('light');
    expect(state.accent).toBe('violet');
    expect(state.units).toEqual(DEFAULT_UNITS);
  });
});
