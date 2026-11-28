import { describe, expect, it } from 'vitest';

import ensembleFixture from '@/test/fixtures/open-meteo-ensemble-cluj.json';
import forecastFixture from '@/test/fixtures/open-meteo-forecast-cluj.json';
import { mapEnsembleResponse, percentile } from '@/services/weather/openMeteo/ensemble';
import { mapForecastResponse } from '@/services/weather/openMeteo/mapper';
import type { DailyPoint, EnsembleSummary, Forecast, HourlyPoint } from '@/types/domain';
import { createFormatters } from '@/utils/format';
import { formatTime, formatWeekday } from '@/utils/time';
import { DEFAULT_UNITS } from '@/utils/units';

import { renderText, type RenderContext } from '../render';
import type { Insight } from '../types';
import { runInsightRules } from '.';

const HOUR = 3_600_000;
/** Midnight UTC; synthetic forecasts use the UTC time zone so local days are easy to reason about. */
const DAY0 = Date.UTC(2026, 10, 28);
/** "Now" is 10:30 on day 0. */
const NOW = DAY0 + 10.5 * HOUR;

type HourOverrides = (hoursFromMidnight: number) => Partial<HourlyPoint>;

function makeForecast(
  hourOverrides: HourOverrides = () => ({}),
  daily: Partial<DailyPoint>[] = [],
): Forecast {
  const hourly: HourlyPoint[] = Array.from({ length: 72 }, (_, index) => ({
    time: DAY0 + index * HOUR,
    temperature: 10,
    apparentTemperature: 10,
    relativeHumidity: 70,
    dewPoint: 5,
    precipitationProbability: 5,
    precipitation: 0,
    weatherCode: 2,
    cloudCover: 50,
    cloudCoverLow: 20,
    cloudCoverMid: 20,
    cloudCoverHigh: 20,
    pressureMsl: 1015,
    surfacePressure: 990,
    visibility: 20_000,
    windSpeed: 10,
    windDirection: 180,
    windGusts: 15,
    uvIndex: 2,
    cape: 0,
    liftedIndex: 5,
    temperature850hPa: 2,
    freezingLevelHeight: 1500,
    isDay: index % 24 >= 7 && index % 24 < 17,
    ...hourOverrides(index),
  }));
  const days: DailyPoint[] = [0, 1, 2].map((day) => ({
    date: DAY0 + day * 24 * HOUR,
    weatherCode: 2,
    temperatureMax: 12,
    temperatureMin: 6,
    apparentTemperatureMax: 11,
    apparentTemperatureMin: 4,
    sunrise: null,
    sunset: null,
    daylightDuration: null,
    uvIndexMax: 2,
    precipitationSum: 0,
    precipitationHours: 0,
    precipitationProbabilityMax: 5,
    windSpeedMax: 15,
    windGustsMax: 25,
    windDirectionDominant: 180,
    relativeHumidityMean: 70,
    relativeHumidityMax: 80,
    relativeHumidityMin: 60,
    ...daily[day],
  }));
  const nowHour = hourly[10]!;
  return {
    meta: {
      provider: { id: 'test', name: 'Test', url: '', license: '' },
      model: 'test',
      modelLabel: 'Test',
      gridLatitude: 0,
      gridLongitude: 0,
      elevation: 0,
      timezone: 'UTC',
      timezoneAbbreviation: 'UTC',
      utcOffsetSeconds: 0,
      fetchedAt: NOW,
    },
    current: {
      time: NOW,
      intervalSeconds: 900,
      temperature: nowHour.temperature,
      apparentTemperature: nowHour.apparentTemperature,
      relativeHumidity: nowHour.relativeHumidity,
      dewPoint: nowHour.dewPoint,
      isDay: true,
      precipitation: 0,
      weatherCode: nowHour.weatherCode,
      cloudCover: nowHour.cloudCover,
      pressureMsl: nowHour.pressureMsl,
      surfacePressure: nowHour.surfacePressure,
      windSpeed: nowHour.windSpeed,
      windDirection: nowHour.windDirection,
      windGusts: nowHour.windGusts,
      visibility: nowHour.visibility,
      uvIndex: nowHour.uvIndex,
    },
    hourly,
    daily: days,
    missing: { current: [], hourly: [], daily: [] },
  };
}

function makeEnsemble(precipitationShare: number, spread = 2): EnsembleSummary {
  return {
    provider: { id: 'test', name: 'Test', url: '', license: '' },
    model: 'test-ensemble',
    modelLabel: 'Test ensemble',
    memberCount: 51,
    fetchedAt: NOW,
    hourly: Array.from({ length: 72 }, (_, index) => ({
      time: DAY0 + index * HOUR,
      memberCount: 51,
      temperatureP10: 10 - spread / 2,
      temperatureMedian: 10,
      temperatureP90: 10 + spread / 2,
      precipitationShare,
    })),
  };
}

const context: RenderContext = {
  format: createFormatters(DEFAULT_UNITS),
  units: DEFAULT_UNITS,
  timeZone: 'UTC',
  now: NOW,
};

/** Local-time label in the test runner's locale (12- or 24-hour). */
const at = (hour: number) => formatTime(DAY0 + hour * HOUR, 'UTC');

const find = (insights: Insight[], id: string) => insights.find((insight) => insight.id === id);
const run = (forecast: Forecast, ensemble: EnsembleSummary | null = null) =>
  runInsightRules(forecast, ensemble, NOW).insights;

describe('fallback', () => {
  it('summarises quiet weather when no rule fires', () => {
    // A 40% chance is neither a likely-rain window nor a dry spell.
    const insights = run(makeForecast(() => ({ precipitationProbability: 40 })));
    expect(insights.map((insight) => insight.id)).toEqual(['settled-summary']);
  });

  it('says so when the forecast does not cover now', () => {
    const forecast = makeForecast();
    const result = runInsightRules(forecast, null, DAY0 + 200 * HOUR);
    expect(result.insights).toEqual([]);
    expect(result.notes[0]?.template).toMatch(/does not cover the current hour/);
  });
});

describe('precipitation window', () => {
  const rainy = () =>
    makeForecast((hour) =>
      hour >= 14 && hour <= 17
        ? {
            precipitationProbability: 80,
            precipitation: 1.2,
            weatherCode: 63,
            relativeHumidity: 95,
          }
        : {},
    );

  it('finds the window and its total, with confidence from ensemble agreement', () => {
    const insight = find(run(rainy(), makeEnsemble(0.9)), 'precipitation-window')!;
    expect(insight.validFrom).toBe(DAY0 + 14 * HOUR);
    expect(insight.validTo).toBe(DAY0 + 18 * HOUR);
    expect(insight.confidence).toBe('high');
    expect(renderText(insight.text, context)).toBe(
      `Rain is expected from ${at(14)} until about ${at(18)}, with up to 80% chance and about 4.8 mm in total.`,
    );
    expect(renderText(insight.cause!, context)).toMatch(/nearly saturated \(humidity 95%\)/);
  });

  it('hedges when the ensemble disagrees', () => {
    const insight = find(run(rainy(), makeEnsemble(0.2)), 'precipitation-window')!;
    expect(insight.confidence).toBe('low');
    expect(insight.title).toBe('Rain possible');
  });

  it('attributes showers to instability and flags thunderstorms as a warning', () => {
    const forecast = makeForecast((hour) =>
      hour >= 15 && hour <= 16
        ? {
            precipitationProbability: 70,
            precipitation: 3,
            weatherCode: 95,
            cape: 1400,
            liftedIndex: -4,
          }
        : {},
    );
    const insight = find(run(forecast), 'precipitation-window')!;
    expect(insight.severity).toBe('warning');
    expect(insight.title).toBe('Thunderstorms possible');
    expect(renderText(insight.cause!, context)).toMatch(/unstable \(CAPE up to 1400 J\/kg\)/);
  });

  it('reports a dry spell under high pressure', () => {
    const forecast = makeForecast(() => ({ pressureMsl: 1028 }));
    forecast.current = { ...forecast.current!, pressureMsl: 1028 };
    const insight = find(run(forecast, makeEnsemble(0.02)), 'dry-spell')!;
    expect(insight.confidence).toBe('high');
    expect(renderText(insight.cause!, context)).toMatch(/High pressure \(1,?028 hPa\)/);
  });
});

describe('temperature change', () => {
  const colderTomorrow = (aloftDrop: number) =>
    makeForecast(
      (hour) => ({
        temperature850hPa: hour >= 24 ? 2 - aloftDrop : 2,
        temperature: hour === 14 ? 12 : 10,
      }),
      [{ temperatureMax: 12 }, { temperatureMax: 4 }],
    );

  it('explains a drop with a colder air mass aloft, marked as an inference', () => {
    const insight = find(run(colderTomorrow(6)), 'temperature-change')!;
    expect(insight.title).toBe('Colder tomorrow');
    expect(insight.isInference).toBe(true);
    expect(renderText(insight.text, context)).toBe(
      'Tomorrow’s high is forecast at 4°C, 8°C colder than today’s 12°C.',
    );
    expect(renderText(insight.cause!, context)).toMatch(
      /colder air mass.*6°C colder than today.*from the south/,
    );
  });

  it('gives no air-mass cause when the air aloft does not change', () => {
    const insight = find(run(colderTomorrow(0)), 'temperature-change')!;
    expect(insight.cause).toBeUndefined();
    expect(insight.isInference).toBe(false);
  });

  it('ignores small changes', () => {
    const forecast = makeForecast(() => ({}), [{ temperatureMax: 12 }, { temperatureMax: 10 }]);
    expect(find(run(forecast), 'temperature-change')).toBeUndefined();
  });
});

describe('wind, pressure and fronts', () => {
  it('warns about very strong gusts and links them to rapid pressure change', () => {
    const forecast = makeForecast((hour) => ({
      windGusts: hour === 20 ? 85 : 20,
      windSpeed: hour === 20 ? 45 : 10,
      pressureMsl: hour < 18 ? 1012 : hour <= 23 ? 1004 : 1004,
    }));
    const insight = find(run(forecast), 'strong-wind')!;
    expect(insight.severity).toBe('warning');
    expect(renderText(insight.text, context)).toBe(
      `Gusts up to 85 km/h are forecast around ${at(20)}, with sustained winds of 45 km/h from the south.`,
    );
    expect(insight.isInference).toBe(true);
    expect(renderText(insight.cause!, context)).toMatch(/8 hPa in 6 hours/);
  });

  it('notices pressure falling fast over the last 3 hours', () => {
    const forecast = makeForecast((hour) => ({ pressureMsl: 1020 - Math.max(0, hour - 6) * 1.5 }));
    const insight = find(run(forecast), 'pressure-trend')!;
    expect(insight.title).toBe('Pressure falling fast');
    expect(renderText(insight.text, context)).toMatch(/4\.5 hPa in the last 3 hours/);
  });

  it('infers a cold front from falling-then-rising pressure, veering wind and cooling aloft', () => {
    // Pressure minimum at 20:00; wind backs/veers from south (180°) to north-west (300°).
    const forecast = makeForecast((hour) => ({
      pressureMsl: 1010 + Math.abs(hour - 20) * 0.8,
      windDirection: hour < 20 ? 180 : 300,
      temperature850hPa: hour < 20 ? 4 : -3,
    }));
    const insight = find(run(forecast), 'front-passage')!;
    expect(insight.isInference).toBe(true);
    expect(insight.confidence).not.toBe('high');
    expect(renderText(insight.cause!, context)).toMatch(/from the south to the west-northwest/);
  });
});

describe('comfort, frost and fog', () => {
  it('explains a low feels-like temperature with wind chill', () => {
    const forecast = makeForecast((hour) =>
      hour === 10 ? { apparentTemperature: 3, windSpeed: 30 } : {},
    );
    const insight = find(run(forecast), 'feels-like')!;
    expect(renderText(insight.text, context)).toBe(
      'It feels like 3°C, 7°C colder than the air temperature of 10°C.',
    );
    expect(renderText(insight.cause!, context)).toMatch(/Wind chill.*30 km\/h/);
  });

  it('warns of frost on a clear, calm night', () => {
    const forecast = makeForecast((hour) =>
      hour >= 18 ? { temperature: hour === 27 ? -2 : 1, cloudCover: 5, windSpeed: 4 } : {},
    );
    const insight = find(run(forecast), 'frost')!;
    expect(renderText(insight.text, context)).toContain(
      `drop to -2°C around ${formatWeekday(DAY0 + 27 * HOUR, 'UTC')} ${at(27)}`,
    );
    expect(insight.cause).toBeDefined();
  });

  it('flags fog with at most medium confidence', () => {
    const forecast = makeForecast((hour) =>
      hour === 13
        ? { temperature: 6, dewPoint: 5.5, windSpeed: 3, visibility: 400, weatherCode: 45 }
        : {},
    );
    const insight = find(run(forecast), 'fog')!;
    expect(insight.confidence).toBe('medium');
    expect(renderText(insight.text, context)).toBe(
      `Fog may form around ${at(13)}, with visibility down to about 0.4 km.`,
    );
  });
});

describe('rendering', () => {
  it('uses the user’s units, including differences', () => {
    const imperial = {
      ...context,
      units: { ...DEFAULT_UNITS, temperature: 'fahrenheit' as const, pressure: 'inHg' as const },
      format: createFormatters({ ...DEFAULT_UNITS, temperature: 'fahrenheit', pressure: 'inHg' }),
    };
    const text = {
      template: '{t} is {d} colder; pressure fell {p}.',
      values: {
        t: { quantity: 'temperature' as const, value: 0 },
        d: { quantity: 'temperatureDelta' as const, value: 5 },
        p: { quantity: 'pressureDelta' as const, value: -10 },
      },
    };
    expect(renderText(text, imperial)).toBe('32°F is 9°F colder; pressure fell 0.3 inHg.');
  });

  it('keeps unknown placeholders visible instead of inventing values', () => {
    expect(renderText({ template: 'Value: {missing}' }, context)).toBe('Value: {missing}');
  });
});

describe('ensemble summary (recorded response)', () => {
  const ensemble = mapEnsembleResponse(ensembleFixture, 0);

  it('counts the control run and every member', () => {
    expect(ensemble.memberCount).toBe(51);
    expect(ensemble.hourly).toHaveLength(ensembleFixture.hourly.time.length);
  });

  it('computes ordered percentiles and precipitation shares', () => {
    for (const hour of ensemble.hourly) {
      expect(hour.temperatureP10!).toBeLessThanOrEqual(hour.temperatureMedian!);
      expect(hour.temperatureMedian!).toBeLessThanOrEqual(hour.temperatureP90!);
      expect(hour.precipitationShare!).toBeGreaterThanOrEqual(0);
      expect(hour.precipitationShare!).toBeLessThanOrEqual(1);
    }
  });

  it('interpolates percentiles', () => {
    expect(percentile([1, 2, 3, 4, 5], 0.5)).toBe(3);
    expect(percentile([0, 10], 0.1)).toBe(1);
    expect(percentile([], 0.5)).toBeNull();
  });
});

describe('real forecast end to end', () => {
  it('produces rendered insights with evidence from the recorded Cluj data', () => {
    const forecast = mapForecastResponse(forecastFixture, { model: 'best_match', fetchedAt: 0 });
    const ensemble = mapEnsembleResponse(ensembleFixture, 0);
    const now = forecastFixture.current.time * 1000;
    const { insights, notes } = runInsightRules(forecast, ensemble, now);
    const realContext = { ...context, timeZone: forecast.meta.timezone, now };

    expect(insights.length).toBeGreaterThan(0);
    expect(notes).toEqual([]);
    for (const insight of insights) {
      expect(renderText(insight.text, realContext)).not.toMatch(/\{\w+\}/);
      if (insight.cause) expect(renderText(insight.cause, realContext)).not.toMatch(/\{\w+\}/);
      expect(insight.evidence.length).toBeGreaterThan(0);
      for (const item of insight.evidence) expect(Number.isFinite(item.value.value)).toBe(true);
    }
  });
});
