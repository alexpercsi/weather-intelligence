import { describe, expect, it } from 'vitest';

import { weatherIconUrl } from '@/components/weather/weatherIconUrls';
import { mapForecastResponse } from '@/services/weather/openMeteo/mapper';
import fixture from '@/test/fixtures/open-meteo-forecast-cluj.json';

import { formatCoordinates } from './coordinates';
import { createFormatters, joinValue } from './format';
import { currentHourIndex, todayIndex, upcomingDays, upcomingHours } from './forecast';
import { locationFromSearchParams, pickLocationSearch, withLocationParams } from './locationParams';
import { localDateKey, localHour } from './time';
import { DEFAULT_UNITS } from './units';
import { ALL_WEATHER_ICONS, describeWeatherCode } from './weatherCodes';
import { compassName, compassPoint } from './wind';

const forecast = mapForecastResponse(fixture, { model: 'best_match', fetchedAt: 0 });
const NOW = fixture.current.time * 1000;

describe('forecast helpers', () => {
  it('finds the hour containing now', () => {
    const index = currentHourIndex(forecast.hourly, NOW);
    const hour = forecast.hourly[index]!;
    expect(hour.time).toBeLessThanOrEqual(NOW);
    expect(NOW).toBeLessThan(hour.time + 3_600_000);
    expect(currentHourIndex(forecast.hourly, 0)).toBe(-1);
  });

  it('lists upcoming hours starting with the current hour', () => {
    const hours = upcomingHours(forecast.hourly, NOW, 48);
    expect(hours).toHaveLength(48);
    expect(hours[0]!.time).toBeLessThanOrEqual(NOW);
  });

  it('starts the daily list at the location’s today, skipping yesterday', () => {
    const index = todayIndex(forecast.daily, 'Europe/Bucharest', NOW);
    expect(index).toBe(1); // past_days=1 puts yesterday first
    const days = upcomingDays(forecast.daily, 'Europe/Bucharest', NOW, 7);
    expect(days).toHaveLength(7);
    expect(localDateKey(days[0]!.date, 'Europe/Bucharest')).toBe(
      localDateKey(NOW, 'Europe/Bucharest'),
    );
  });
});

describe('time helpers', () => {
  it('uses the location time zone, not the browser’s', () => {
    const instant = Date.UTC(2026, 10, 28, 22, 30); // 22:30 UTC
    expect(localHour(instant, 'UTC')).toBe(22);
    expect(localHour(instant, 'Europe/Bucharest')).toBe(0);
    expect(localHour(instant, 'Asia/Tokyo')).toBe(7);
    expect(localDateKey(instant, 'UTC')).not.toBe(localDateKey(instant, 'Asia/Tokyo'));
  });
});

describe('formatting', () => {
  it('returns null for missing values so the UI can say so', () => {
    const format = createFormatters(DEFAULT_UNITS);
    expect(format.temperature(null)).toBeNull();
    expect(format.windSpeed(null)).toBeNull();
  });

  it('formats with the selected units and joins units correctly', () => {
    const metric = createFormatters(DEFAULT_UNITS);
    expect(joinValue(metric.temperature(2.5)!)).toMatch(/^3°C$/);
    expect(joinValue(metric.percent(73)!)).toBe('73%');
    expect(joinValue(metric.windSpeed(8.7)!)).toBe('9 km/h');

    const imperial = createFormatters({
      ...DEFAULT_UNITS,
      temperature: 'fahrenheit',
      windSpeed: 'mph',
    });
    expect(joinValue(imperial.temperature(0)!)).toBe('32°F');
    expect(joinValue(imperial.windSpeed(16.09344)!)).toBe('10 mph');
  });

  it('never shows negative zero', () => {
    expect(createFormatters(DEFAULT_UNITS).temperature(-0.2)?.value).toBe('0');
  });

  it('formats coordinates with hemispheres', () => {
    expect(formatCoordinates(46.7694, 23.59)).toBe('46.77° N, 23.59° E');
    expect(formatCoordinates(-33.87, -70.65)).toBe('33.87° S, 70.65° W');
  });
});

describe('wind direction', () => {
  it('names the direction the wind comes from', () => {
    expect(compassPoint(0)).toBe('N');
    expect(compassPoint(85)).toBe('E');
    expect(compassPoint(350)).toBe('N');
    expect(compassPoint(-90)).toBe('W');
    expect(compassName(225)).toBe('from the southwest');
  });
});

describe('weather codes and icons', () => {
  it('describes known codes and admits unknown ones', () => {
    expect(describeWeatherCode(0, true)).toEqual({ label: 'Clear sky', icon: 'clear-day' });
    expect(describeWeatherCode(0, false).icon).toBe('clear-night');
    expect(describeWeatherCode(42).label).toBe('Conditions not available');
    expect(describeWeatherCode(null).icon).toBe('not-available');
  });

  it.each(ALL_WEATHER_ICONS)('has static and animated files for %s', (name) => {
    expect(weatherIconUrl(name)).toBeTruthy();
    expect(weatherIconUrl(name, true)).toBeTruthy();
    expect(weatherIconUrl(name, true)).not.toBe(weatherIconUrl(name));
  });
});

describe('location URL params', () => {
  it('round-trips a named location and keeps unrelated params', () => {
    const params = withLocationParams(new URLSearchParams('layer=wind'), {
      latitude: 46.76934,
      longitude: 23.58997,
      name: 'Cluj-Napoca',
      country: 'Romania',
      countryCode: 'RO',
    });
    expect(params.get('layer')).toBe('wind');
    const parsed = locationFromSearchParams(params);
    expect(parsed?.hasName).toBe(true);
    expect(parsed?.location).toMatchObject({
      name: 'Cluj-Napoca',
      latitude: 46.7693,
      countryCode: 'RO',
    });
    expect(pickLocationSearch(params)).not.toContain('layer');
  });

  it('flags coordinates-only URLs for reverse geocoding and rejects invalid ones', () => {
    expect(locationFromSearchParams(new URLSearchParams('lat=1&lon=2'))?.hasName).toBe(false);
    expect(locationFromSearchParams(new URLSearchParams('lat=91&lon=2'))).toBeNull();
    expect(locationFromSearchParams(new URLSearchParams('lat=abc&lon=2'))).toBeNull();
    expect(locationFromSearchParams(new URLSearchParams('name=Paris'))).toBeNull();
  });
});
