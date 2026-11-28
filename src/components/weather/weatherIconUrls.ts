import type { WeatherIconName } from '@/utils/weatherCodes';

/**
 * Meteocons by Bas Milius (MIT, @bybas/weather-icons). Static variants are used everywhere;
 * animated variants only for the large current-conditions icon when the user has not asked for
 * reduced motion. import.meta.glob needs string literals, so the brace list of names is repeated
 * below; it must match WeatherIconName (weatherIcons.test.ts checks this).
 */
const staticModules = import.meta.glob<string>(
  '../../../node_modules/@bybas/weather-icons/design/fill/export/wi_{clear-day,clear-night,partly-cloudy-day,partly-cloudy-night,overcast,fog-day,fog-night,fog,drizzle,partly-cloudy-day-drizzle,partly-cloudy-night-drizzle,rain,partly-cloudy-day-rain,partly-cloudy-night-rain,sleet,snow,snowflake,partly-cloudy-day-snow,partly-cloudy-night-snow,thunderstorms-day,thunderstorms-night,thunderstorms-rain,not-available}.svg',
  { eager: true, query: '?url', import: 'default' },
);

const animatedModules = import.meta.glob<string>(
  '../../../node_modules/@bybas/weather-icons/production/fill/all/{clear-day,clear-night,partly-cloudy-day,partly-cloudy-night,overcast,fog-day,fog-night,fog,drizzle,partly-cloudy-day-drizzle,partly-cloudy-night-drizzle,rain,partly-cloudy-day-rain,partly-cloudy-night-rain,sleet,snow,snowflake,partly-cloudy-day-snow,partly-cloudy-night-snow,thunderstorms-day,thunderstorms-night,thunderstorms-rain,not-available}.svg',
  { eager: true, query: '?url', import: 'default' },
);

function indexByName(modules: Record<string, string>, prefix: string): Map<string, string> {
  const map = new Map<string, string>();
  for (const [path, url] of Object.entries(modules)) {
    const file = path.slice(path.lastIndexOf('/') + 1, -'.svg'.length);
    map.set(file.startsWith(prefix) ? file.slice(prefix.length) : file, url);
  }
  return map;
}

const STATIC_URLS = indexByName(staticModules, 'wi_');
const ANIMATED_URLS = indexByName(animatedModules, '');

export function weatherIconUrl(name: WeatherIconName, isAnimated = false): string | undefined {
  return (isAnimated ? ANIMATED_URLS.get(name) : undefined) ?? STATIC_URLS.get(name);
}
