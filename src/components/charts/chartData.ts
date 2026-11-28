import type { EnsembleSummary, Forecast } from '@/types/domain';
import { chartHours, upcomingDays } from '@/utils/forecast';
import {
  UNIT_SYMBOLS,
  convertPrecipitation,
  convertTemperature,
  convertWindSpeed,
  type UnitPreferences,
} from '@/utils/units';

export const CHART_METRICS = ['temperature', 'humidity', 'wind', 'precipitation'] as const;
export type ChartMetric = (typeof CHART_METRICS)[number];

export const CHART_METRIC_LABELS: Record<ChartMetric, string> = {
  temperature: 'Temperature',
  humidity: 'Humidity',
  wind: 'Wind',
  precipitation: 'Precipitation',
};

export interface HourlyChartRow {
  time: number;
  isPast: boolean;
  temperature: number | null;
  apparentTemperature: number | null;
  relativeHumidity: number | null;
  windSpeed: number | null;
  windGusts: number | null;
  windDirection: number | null;
  precipitationProbability: number | null;
  precipitation: number | null;
  /** 10th–90th percentile of ensemble temperatures, when ensemble data is available. */
  ensembleRange: [number, number] | null;
}

export interface DailyChartRow {
  time: number;
  temperatureMax: number | null;
  temperatureMin: number | null;
  /** [min, max] for range areas; null when either end is missing. */
  temperatureRange: [number, number] | null;
  relativeHumidityMean: number | null;
  humidityRange: [number, number] | null;
  windSpeedMax: number | null;
  windGustsMax: number | null;
  windDirection: number | null;
  precipitationProbabilityMax: number | null;
  precipitationSum: number | null;
}

export interface ChartUnits {
  temperature: string;
  windSpeed: string;
  precipitation: string;
}

const PAST_HOURS = 12;
const AHEAD_HOURS = 48;
const DAYS = 7;

const map = <T, R>(value: T | null, convert: (input: T) => R): R | null =>
  value === null ? null : convert(value);

const range = (low: number | null, high: number | null): [number, number] | null =>
  low === null || high === null ? null : [low, high];

/**
 * Chart rows in the user's display units. Missing values stay null so charts show gaps rather
 * than invented lines. Hourly rows include up to 12 past hours (flagged `isPast`).
 */
export function buildHourlyRows(
  forecast: Forecast,
  units: UnitPreferences,
  now: number,
  ensemble: EnsembleSummary | null = null,
): HourlyChartRow[] {
  const toTemperature = (value: number) => convertTemperature(value, units.temperature);
  const toWind = (value: number) => convertWindSpeed(value, units.windSpeed);
  const ensembleByTime = new Map(ensemble?.hourly.map((hour) => [hour.time, hour]));
  return chartHours(forecast.hourly, now, PAST_HOURS, AHEAD_HOURS).map((hour) => ({
    time: hour.time,
    isPast: hour.time + 3_600_000 <= now,
    temperature: map(hour.temperature, toTemperature),
    apparentTemperature: map(hour.apparentTemperature, toTemperature),
    relativeHumidity: hour.relativeHumidity,
    windSpeed: map(hour.windSpeed, toWind),
    windGusts: map(hour.windGusts, toWind),
    windDirection: hour.windDirection,
    precipitationProbability: hour.precipitationProbability,
    precipitation: map(hour.precipitation, (value) =>
      convertPrecipitation(value, units.precipitation),
    ),
    ensembleRange: (() => {
      const member = ensembleByTime.get(hour.time);
      return range(
        map(member?.temperatureP10 ?? null, toTemperature),
        map(member?.temperatureP90 ?? null, toTemperature),
      );
    })(),
  }));
}

export function buildDailyRows(
  forecast: Forecast,
  units: UnitPreferences,
  now: number,
): DailyChartRow[] {
  const toTemperature = (value: number) => convertTemperature(value, units.temperature);
  return upcomingDays(forecast.daily, forecast.meta.timezone, now, DAYS).map((day) => {
    const temperatureMin = map(day.temperatureMin, toTemperature);
    const temperatureMax = map(day.temperatureMax, toTemperature);
    return {
      time: day.date,
      temperatureMax,
      temperatureMin,
      temperatureRange: range(temperatureMin, temperatureMax),
      relativeHumidityMean: day.relativeHumidityMean,
      humidityRange: range(day.relativeHumidityMin, day.relativeHumidityMax),
      windSpeedMax: map(day.windSpeedMax, (value) => convertWindSpeed(value, units.windSpeed)),
      windGustsMax: map(day.windGustsMax, (value) => convertWindSpeed(value, units.windSpeed)),
      windDirection: day.windDirectionDominant,
      precipitationProbabilityMax: day.precipitationProbabilityMax,
      precipitationSum: map(day.precipitationSum, (value) =>
        convertPrecipitation(value, units.precipitation),
      ),
    };
  });
}

export function chartUnits(units: UnitPreferences): ChartUnits {
  return {
    temperature: UNIT_SYMBOLS.temperature[units.temperature],
    windSpeed: UNIT_SYMBOLS.windSpeed[units.windSpeed],
    precipitation: UNIT_SYMBOLS.precipitation[units.precipitation],
  };
}
