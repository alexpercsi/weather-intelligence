import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { DEFAULT_ACCENT, isAccentId, type AccentId } from '@/theme/accents';
import { isThemeMode, type ThemeMode } from '@/theme/theme';
import { LOCATION_SOURCES, type GeoLocation } from '@/types/domain';
import {
  DEFAULT_UNITS,
  DISTANCE_UNITS,
  PRECIPITATION_UNITS,
  PRESSURE_UNITS,
  TEMPERATURE_UNITS,
  WIND_SPEED_UNITS,
  type UnitPreferences,
} from '@/utils/units';

/**
 * localStorage key. public/theme-init.js reads `state.themeMode` from this key before first
 * paint, so keep the two in sync (preferences.test.ts checks this).
 */
export const PREFERENCES_STORAGE_KEY = 'wi:prefs';
const PREFERENCES_VERSION = 1;

export const FORECAST_VIEWS = ['hourly', 'daily'] as const;
export type ForecastView = (typeof FORECAST_VIEWS)[number];

export interface PersistedPreferences {
  themeMode: ThemeMode;
  accent: AccentId;
  units: UnitPreferences;
  forecastView: ForecastView;
  defaultLocation: GeoLocation | null;
}

interface PreferencesActions {
  setThemeMode: (mode: ThemeMode) => void;
  setAccent: (accent: AccentId) => void;
  setUnits: (units: Partial<UnitPreferences>) => void;
  setForecastView: (view: ForecastView) => void;
  setDefaultLocation: (location: GeoLocation | null) => void;
  resetPreferences: () => void;
}

export type PreferencesState = PersistedPreferences & PreferencesActions;

export const DEFAULT_PREFERENCES: PersistedPreferences = {
  themeMode: 'system',
  accent: DEFAULT_ACCENT,
  units: DEFAULT_UNITS,
  forecastView: 'hourly',
  defaultLocation: null,
};

function pick<T extends string>(allowed: readonly T[], value: unknown, fallback: T): T {
  return typeof value === 'string' && (allowed as readonly string[]).includes(value)
    ? (value as T)
    : fallback;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Validates a stored location; null when anything essential is missing or out of range. */
export function sanitizeLocation(value: unknown): GeoLocation | null {
  if (!isRecord(value)) return null;
  const { id, name, latitude, longitude } = value;
  if (typeof id !== 'string' || typeof name !== 'string') return null;
  if (typeof latitude !== 'number' || latitude < -90 || latitude > 90) return null;
  if (typeof longitude !== 'number' || longitude < -180 || longitude > 180) return null;
  const optionalString = (key: string) =>
    typeof value[key] === 'string' ? (value[key] as string) : undefined;
  return {
    id,
    name,
    latitude,
    longitude,
    region: optionalString('region'),
    country: optionalString('country'),
    countryCode: optionalString('countryCode'),
    timezone: optionalString('timezone'),
    source: pick(LOCATION_SOURCES, value.source, 'search'),
  };
}

/**
 * Validates persisted data field by field. Anything missing, stale or tampered with falls back to
 * its default instead of breaking the app.
 */
export function sanitizePreferences(raw: unknown): PersistedPreferences {
  const value = isRecord(raw) ? raw : {};
  const units = isRecord(value.units) ? value.units : {};
  return {
    themeMode: isThemeMode(value.themeMode) ? value.themeMode : DEFAULT_PREFERENCES.themeMode,
    accent: isAccentId(value.accent) ? value.accent : DEFAULT_PREFERENCES.accent,
    units: {
      temperature: pick(TEMPERATURE_UNITS, units.temperature, DEFAULT_UNITS.temperature),
      windSpeed: pick(WIND_SPEED_UNITS, units.windSpeed, DEFAULT_UNITS.windSpeed),
      pressure: pick(PRESSURE_UNITS, units.pressure, DEFAULT_UNITS.pressure),
      precipitation: pick(PRECIPITATION_UNITS, units.precipitation, DEFAULT_UNITS.precipitation),
      distance: pick(DISTANCE_UNITS, units.distance, DEFAULT_UNITS.distance),
    },
    forecastView: pick(FORECAST_VIEWS, value.forecastView, DEFAULT_PREFERENCES.forecastView),
    defaultLocation: sanitizeLocation(value.defaultLocation),
  };
}

export const usePreferences = create<PreferencesState>()(
  persist(
    (set) => ({
      ...DEFAULT_PREFERENCES,
      setThemeMode: (themeMode) => set({ themeMode }),
      setAccent: (accent) => set({ accent }),
      setUnits: (units) => set((state) => ({ units: { ...state.units, ...units } })),
      setForecastView: (forecastView) => set({ forecastView }),
      setDefaultLocation: (defaultLocation) => set({ defaultLocation }),
      resetPreferences: () => set(DEFAULT_PREFERENCES),
    }),
    {
      name: PREFERENCES_STORAGE_KEY,
      version: PREFERENCES_VERSION,
      // localStorage can throw (private mode, disabled storage); zustand then keeps state in memory.
      storage: createJSONStorage(() => localStorage),
      partialize: ({ themeMode, accent, units, forecastView, defaultLocation }) => ({
        themeMode,
        accent,
        units,
        forecastView,
        defaultLocation,
      }),
      migrate: (persisted) => sanitizePreferences(persisted),
      merge: (persisted, current) => ({ ...current, ...sanitizePreferences(persisted) }),
    },
  ),
);
