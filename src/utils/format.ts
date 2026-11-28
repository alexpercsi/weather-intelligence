import {
  UNIT_SYMBOLS,
  convertDistance,
  convertPrecipitation,
  convertPressure,
  convertTemperature,
  convertWindSpeed,
  type UnitPreferences,
} from './units';

/**
 * Display formatting. Every function accepts null (value not provided) and returns null in that
 * case, so callers can render an explicit "not available" state instead of a fake value.
 */

export const NOT_AVAILABLE = 'Not available';

const numberFormatters = new Map<string, Intl.NumberFormat>();
function formatNumber(value: number, maximumFractionDigits: number): string {
  const key = String(maximumFractionDigits);
  let formatter = numberFormatters.get(key);
  if (!formatter) {
    formatter = new Intl.NumberFormat(undefined, { maximumFractionDigits });
    numberFormatters.set(key, formatter);
  }
  // Avoid "-0" after rounding.
  const rounded = Number(value.toFixed(maximumFractionDigits));
  return formatter.format(Object.is(rounded, -0) ? 0 : rounded);
}

export interface FormattedValue {
  value: string;
  unit: string;
}

/** "21°C", "73%", "9 km/h": degree and percent signs attach directly, other units after a space. */
export const joinValue = ({ value, unit }: FormattedValue, separator = ' '): string =>
  unit === '' || unit === '%' || unit.startsWith('°')
    ? `${value}${unit}`
    : `${value}${separator}${unit}`;

export function createFormatters(units: UnitPreferences) {
  const temperature = (celsius: number | null): FormattedValue | null =>
    celsius === null
      ? null
      : {
          value: formatNumber(convertTemperature(celsius, units.temperature), 0),
          unit: UNIT_SYMBOLS.temperature[units.temperature],
        };

  const windSpeed = (kmh: number | null): FormattedValue | null =>
    kmh === null
      ? null
      : {
          value: formatNumber(
            convertWindSpeed(kmh, units.windSpeed),
            units.windSpeed === 'ms' ? 1 : 0,
          ),
          unit: UNIT_SYMBOLS.windSpeed[units.windSpeed],
        };

  const pressure = (hPa: number | null): FormattedValue | null =>
    hPa === null
      ? null
      : {
          value: formatNumber(
            convertPressure(hPa, units.pressure),
            units.pressure === 'inHg' ? 2 : 0,
          ),
          unit: UNIT_SYMBOLS.pressure[units.pressure],
        };

  const precipitation = (mm: number | null): FormattedValue | null =>
    mm === null
      ? null
      : {
          value: formatNumber(
            convertPrecipitation(mm, units.precipitation),
            units.precipitation === 'in' ? 2 : 1,
          ),
          unit: UNIT_SYMBOLS.precipitation[units.precipitation],
        };

  const distance = (metres: number | null): FormattedValue | null => {
    if (metres === null) return null;
    const converted = convertDistance(metres, units.distance);
    return {
      value: formatNumber(converted, converted < 10 ? 1 : 0),
      unit: UNIT_SYMBOLS.distance[units.distance],
    };
  };

  const percent = (value: number | null): FormattedValue | null =>
    value === null ? null : { value: formatNumber(value, 0), unit: '%' };

  const uvIndex = (value: number | null): FormattedValue | null =>
    value === null ? null : { value: formatNumber(value, 1), unit: '' };

  return { temperature, windSpeed, pressure, precipitation, distance, percent, uvIndex };
}

export type Formatters = ReturnType<typeof createFormatters>;

/** WHO UV index categories. */
export function uvCategory(uvIndex: number): string {
  if (uvIndex < 3) return 'Low';
  if (uvIndex < 6) return 'Moderate';
  if (uvIndex < 8) return 'High';
  if (uvIndex < 11) return 'Very high';
  return 'Extreme';
}
