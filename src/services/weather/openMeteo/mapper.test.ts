import { describe, expect, it } from 'vitest';

import fixture from '@/test/fixtures/open-meteo-forecast-cluj.json';
import { ResponseFormatError } from '@/services/http/errors';

import { mapForecastResponse } from './mapper';
import { buildForecastUrl, CURRENT_VARIABLES, DAILY_VARIABLES, HOURLY_VARIABLES } from './params';

const context = { model: 'best_match', fetchedAt: 1_795_882_600_000 };
const clone = () => structuredClone(fixture) as unknown as Record<string, Record<string, unknown>>;

describe('mapForecastResponse (recorded Open-Meteo response)', () => {
  const forecast = mapForecastResponse(fixture, context);

  it('maps metadata, including the location time zone and grid cell', () => {
    expect(forecast.meta).toMatchObject({
      model: 'best_match',
      gridLatitude: fixture.latitude,
      gridLongitude: fixture.longitude,
      elevation: fixture.elevation,
      timezone: 'Europe/Bucharest',
      utcOffsetSeconds: 7200,
      fetchedAt: context.fetchedAt,
    });
    expect(forecast.meta.provider.name).toBe('Open-Meteo');
  });

  it('converts Unix seconds to epoch milliseconds', () => {
    expect(forecast.current?.time).toBe(fixture.current.time * 1000);
    expect(forecast.hourly[0]?.time).toBe(fixture.hourly.time[0]! * 1000);
    expect(forecast.daily[0]?.sunrise).toBe(fixture.daily.sunrise[0]! * 1000);
  });

  it('keeps every hourly and daily step', () => {
    expect(forecast.hourly).toHaveLength(fixture.hourly.time.length);
    expect(forecast.daily).toHaveLength(fixture.daily.time.length);
  });

  it('maps values without altering them', () => {
    expect(forecast.current).toMatchObject({
      temperature: fixture.current.temperature_2m,
      apparentTemperature: fixture.current.apparent_temperature,
      windDirection: fixture.current.wind_direction_10m,
      pressureMsl: fixture.current.pressure_msl,
      isDay: fixture.current.is_day === 1,
    });
    expect(forecast.hourly[5]?.temperature850hPa).toBe(fixture.hourly.temperature_850hPa[5]);
    expect(forecast.daily[2]?.precipitationProbabilityMax).toBe(
      fixture.daily.precipitation_probability_max[2],
    );
  });

  it('reports nothing missing when every variable is present', () => {
    expect(forecast.missing).toEqual({ current: [], hourly: [], daily: [] });
  });
});

describe('mapForecastResponse with gaps', () => {
  it('keeps nulls as null and lists variables the provider did not supply', () => {
    const raw = clone();
    delete raw.current!.uv_index;
    raw.hourly!.cape = (raw.hourly!.cape as unknown[]).map(() => null);
    delete raw.hourly!.lifted_index;
    (raw.hourly!.temperature_2m as unknown[])[3] = null;
    delete raw.daily!.relative_humidity_2m_mean;

    const forecast = mapForecastResponse(raw, context);
    expect(forecast.current?.uvIndex).toBeNull();
    expect(forecast.hourly[3]?.temperature).toBeNull();
    expect(forecast.hourly[4]?.temperature).not.toBeNull();
    expect(forecast.missing.current).toEqual(['uvIndex']);
    expect(forecast.missing.hourly).toEqual(['cape', 'liftedIndex']);
    expect(forecast.missing.daily).toEqual(['relativeHumidityMean']);
  });

  it('treats non-numeric values as missing rather than guessing', () => {
    const raw = clone();
    raw.current!.temperature_2m = 'warm';
    raw.current!.wind_speed_10m = Number.NaN;
    const forecast = mapForecastResponse(raw, context);
    expect(forecast.current?.temperature).toBeNull();
    expect(forecast.current?.windSpeed).toBeNull();
  });

  it('returns empty series when blocks are absent', () => {
    const raw = clone();
    delete raw.current;
    delete raw.daily;
    const forecast = mapForecastResponse(raw, context);
    expect(forecast.current).toBeNull();
    expect(forecast.daily).toEqual([]);
    expect(forecast.hourly.length).toBeGreaterThan(0);
  });
});

describe('mapForecastResponse validation', () => {
  it.each([
    ['not an object', 'nope'],
    ['no coordinates', { timezone: 'UTC' }],
    ['no time zone', { latitude: 1, longitude: 2 }],
    ['broken time axis', { latitude: 1, longitude: 2, timezone: 'UTC', hourly: { time: ['x'] } }],
  ])('rejects a response with %s', (_, raw) => {
    expect(() => mapForecastResponse(raw, context)).toThrow(ResponseFormatError);
  });
});

describe('buildForecastUrl', () => {
  it('requests every mapped variable with Unix times and the location time zone', () => {
    const url = buildForecastUrl({ latitude: 46.76934, longitude: 23.58997 });
    expect(url.origin + url.pathname).toBe('https://api.open-meteo.com/v1/forecast');
    expect(url.searchParams.get('latitude')).toBe('46.77');
    expect(url.searchParams.get('longitude')).toBe('23.59');
    expect(url.searchParams.get('timeformat')).toBe('unixtime');
    expect(url.searchParams.get('timezone')).toBe('auto');
    expect(url.searchParams.get('current')?.split(',')).toEqual(Object.values(CURRENT_VARIABLES));
    expect(url.searchParams.get('hourly')?.split(',')).toEqual(Object.values(HOURLY_VARIABLES));
    expect(url.searchParams.get('daily')?.split(',')).toEqual(Object.values(DAILY_VARIABLES));
    expect(url.searchParams.has('models')).toBe(false);
  });

  it('adds a model only when it is not the default', () => {
    const url = buildForecastUrl({ latitude: 0, longitude: 0, model: 'ecmwf_ifs025' });
    expect(url.searchParams.get('models')).toBe('ecmwf_ifs025');
  });
});
