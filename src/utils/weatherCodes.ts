/**
 * WMO weather interpretation codes (WW) as used by Open-Meteo, mapped to labels and icon names.
 * https://open-meteo.com/en/docs (section "WMO Weather interpretation codes")
 */

/** Icon names from Meteocons (@bybas/weather-icons). Day/night variants are resolved separately. */
export type WeatherIconName =
  | 'clear-day'
  | 'clear-night'
  | 'partly-cloudy-day'
  | 'partly-cloudy-night'
  | 'overcast'
  | 'fog-day'
  | 'fog-night'
  | 'fog'
  | 'drizzle'
  | 'partly-cloudy-day-drizzle'
  | 'partly-cloudy-night-drizzle'
  | 'rain'
  | 'partly-cloudy-day-rain'
  | 'partly-cloudy-night-rain'
  | 'sleet'
  | 'snow'
  | 'snowflake'
  | 'partly-cloudy-day-snow'
  | 'partly-cloudy-night-snow'
  | 'thunderstorms-day'
  | 'thunderstorms-night'
  | 'thunderstorms-rain'
  | 'not-available';

interface WeatherCodeInfo {
  label: string;
  day: WeatherIconName;
  night: WeatherIconName;
}

const same = (label: string, icon: WeatherIconName): WeatherCodeInfo => ({
  label,
  day: icon,
  night: icon,
});

const WEATHER_CODES: Record<number, WeatherCodeInfo> = {
  0: { label: 'Clear sky', day: 'clear-day', night: 'clear-night' },
  1: { label: 'Mainly clear', day: 'partly-cloudy-day', night: 'partly-cloudy-night' },
  2: { label: 'Partly cloudy', day: 'partly-cloudy-day', night: 'partly-cloudy-night' },
  3: same('Overcast', 'overcast'),
  45: { label: 'Fog', day: 'fog-day', night: 'fog-night' },
  48: same('Freezing fog', 'fog'),
  51: {
    label: 'Light drizzle',
    day: 'partly-cloudy-day-drizzle',
    night: 'partly-cloudy-night-drizzle',
  },
  53: same('Drizzle', 'drizzle'),
  55: same('Dense drizzle', 'drizzle'),
  56: same('Light freezing drizzle', 'sleet'),
  57: same('Freezing drizzle', 'sleet'),
  61: same('Light rain', 'rain'),
  63: same('Rain', 'rain'),
  65: same('Heavy rain', 'rain'),
  66: same('Light freezing rain', 'sleet'),
  67: same('Freezing rain', 'sleet'),
  71: same('Light snow', 'snow'),
  73: same('Snow', 'snow'),
  75: same('Heavy snow', 'snow'),
  77: same('Snow grains', 'snowflake'),
  80: {
    label: 'Light rain showers',
    day: 'partly-cloudy-day-rain',
    night: 'partly-cloudy-night-rain',
  },
  81: { label: 'Rain showers', day: 'partly-cloudy-day-rain', night: 'partly-cloudy-night-rain' },
  82: same('Violent rain showers', 'rain'),
  85: {
    label: 'Light snow showers',
    day: 'partly-cloudy-day-snow',
    night: 'partly-cloudy-night-snow',
  },
  86: same('Heavy snow showers', 'snow'),
  95: { label: 'Thunderstorm', day: 'thunderstorms-day', night: 'thunderstorms-night' },
  96: same('Thunderstorm with light hail', 'thunderstorms-rain'),
  99: same('Thunderstorm with heavy hail', 'thunderstorms-rain'),
};

export interface WeatherCondition {
  label: string;
  icon: WeatherIconName;
}

/** Label and icon for a WMO code. Unknown or missing codes say so instead of guessing. */
export function describeWeatherCode(
  code: number | null,
  isDay: boolean | null = true,
): WeatherCondition {
  const info = code === null ? undefined : WEATHER_CODES[code];
  if (!info) return { label: 'Conditions not available', icon: 'not-available' };
  return { label: info.label, icon: isDay === false ? info.night : info.day };
}

export const ALL_WEATHER_ICONS: readonly WeatherIconName[] = [
  ...new Set(Object.values(WEATHER_CODES).flatMap(({ day, night }) => [day, night])),
  'not-available',
];
