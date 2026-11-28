/**
 * Measurement units. Weather data is always fetched and stored in canonical metric units
 * (°C, km/h, hPa, mm, m) and converted only at display time, so changing a unit preference
 * never triggers a refetch and the insights engine always reasons in one unit system.
 */

export const TEMPERATURE_UNITS = ['celsius', 'fahrenheit'] as const;
export const WIND_SPEED_UNITS = ['kmh', 'ms', 'mph', 'kn'] as const;
export const PRESSURE_UNITS = ['hPa', 'inHg', 'mmHg'] as const;
export const PRECIPITATION_UNITS = ['mm', 'in'] as const;
export const DISTANCE_UNITS = ['km', 'mi'] as const;

export type TemperatureUnit = (typeof TEMPERATURE_UNITS)[number];
export type WindSpeedUnit = (typeof WIND_SPEED_UNITS)[number];
export type PressureUnit = (typeof PRESSURE_UNITS)[number];
export type PrecipitationUnit = (typeof PRECIPITATION_UNITS)[number];
export type DistanceUnit = (typeof DISTANCE_UNITS)[number];

export interface UnitPreferences {
  temperature: TemperatureUnit;
  windSpeed: WindSpeedUnit;
  pressure: PressureUnit;
  precipitation: PrecipitationUnit;
  distance: DistanceUnit;
}

export const DEFAULT_UNITS: UnitPreferences = {
  temperature: 'celsius',
  windSpeed: 'kmh',
  pressure: 'hPa',
  precipitation: 'mm',
  distance: 'km',
};

export const UNIT_SYMBOLS = {
  temperature: { celsius: '°C', fahrenheit: '°F' },
  windSpeed: { kmh: 'km/h', ms: 'm/s', mph: 'mph', kn: 'kn' },
  pressure: { hPa: 'hPa', inHg: 'inHg', mmHg: 'mmHg' },
  precipitation: { mm: 'mm', in: 'in' },
  distance: { km: 'km', mi: 'mi' },
} as const satisfies { [K in keyof UnitPreferences]: Record<UnitPreferences[K], string> };

export const UNIT_LABELS = {
  temperature: { celsius: 'Celsius (°C)', fahrenheit: 'Fahrenheit (°F)' },
  windSpeed: {
    kmh: 'Kilometres per hour (km/h)',
    ms: 'Metres per second (m/s)',
    mph: 'Miles per hour (mph)',
    kn: 'Knots (kn)',
  },
  pressure: {
    hPa: 'Hectopascals (hPa)',
    inHg: 'Inches of mercury (inHg)',
    mmHg: 'Millimetres of mercury (mmHg)',
  },
  precipitation: { mm: 'Millimetres (mm)', in: 'Inches (in)' },
  distance: { km: 'Kilometres (km)', mi: 'Miles (mi)' },
} as const satisfies { [K in keyof UnitPreferences]: Record<UnitPreferences[K], string> };

/** Converts from °C. */
export function convertTemperature(celsius: number, unit: TemperatureUnit): number {
  return unit === 'fahrenheit' ? (celsius * 9) / 5 + 32 : celsius;
}

/** Converts a temperature *difference* from °C (no offset). */
export function convertTemperatureDelta(celsiusDelta: number, unit: TemperatureUnit): number {
  return unit === 'fahrenheit' ? (celsiusDelta * 9) / 5 : celsiusDelta;
}

/** Converts from km/h. */
export function convertWindSpeed(kmh: number, unit: WindSpeedUnit): number {
  switch (unit) {
    case 'kmh':
      return kmh;
    case 'ms':
      return kmh / 3.6;
    case 'mph':
      return kmh / 1.609344;
    case 'kn':
      return kmh / 1.852;
  }
}

/** Converts from hPa. */
export function convertPressure(hPa: number, unit: PressureUnit): number {
  switch (unit) {
    case 'hPa':
      return hPa;
    case 'inHg':
      return hPa * 0.0295299830714;
    case 'mmHg':
      return hPa * 0.750061683;
  }
}

/** Converts from mm. */
export function convertPrecipitation(mm: number, unit: PrecipitationUnit): number {
  return unit === 'in' ? mm / 25.4 : mm;
}

/** Converts from metres. */
export function convertDistance(metres: number, unit: DistanceUnit): number {
  return unit === 'mi' ? metres / 1609.344 : metres / 1000;
}
