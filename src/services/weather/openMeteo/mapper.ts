import { ResponseFormatError } from '@/services/http/errors';
import type {
  CurrentConditions,
  CurrentVariable,
  DailyPoint,
  DailyVariable,
  DataProvider,
  Forecast,
  HourlyPoint,
  HourlyVariable,
} from '@/types/domain';

import { CURRENT_VARIABLES, DAILY_VARIABLES, HOURLY_VARIABLES, MODEL_LABELS } from './params';

export const OPEN_METEO_PROVIDER: DataProvider = {
  id: 'open-meteo',
  name: 'Open-Meteo',
  url: 'https://open-meteo.com/',
  license: 'CC BY 4.0',
};

type RawRecord = Record<string, unknown>;

function isRecord(value: unknown): value is RawRecord {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** A finite number, or null for anything else (missing, null, NaN, strings). */
function toNumber(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

function toBoolean(value: unknown): boolean | null {
  const number = toNumber(value);
  return number === null ? null : number !== 0;
}

function toEpochMs(unixSeconds: unknown): number | null {
  const seconds = toNumber(unixSeconds);
  return seconds === null ? null : seconds * 1000;
}

function readTimes(block: RawRecord, blockName: string): number[] {
  const times = block.time;
  if (!Array.isArray(times)) {
    throw new ResponseFormatError(`Open-Meteo ${blockName} block has no time axis`);
  }
  return times.map((time, index) => {
    const epochMs = toEpochMs(time);
    if (epochMs === null) {
      throw new ResponseFormatError(`Open-Meteo ${blockName} time #${index} is not a Unix time`);
    }
    return epochMs;
  });
}

function readSeries(block: RawRecord, name: string): unknown[] | undefined {
  const series = block[name];
  return Array.isArray(series) ? series : undefined;
}

/** Variables whose series is absent or entirely null. */
function findMissing<K extends string>(
  mapping: Record<K, string>,
  block: RawRecord | undefined,
): K[] {
  return (Object.keys(mapping) as K[]).filter((key) => {
    const raw = block?.[mapping[key]];
    if (Array.isArray(raw)) return raw.every((value) => toNumber(value) === null);
    return toNumber(raw) === null;
  });
}

function mapCurrent(block: RawRecord): CurrentConditions | null {
  const time = toEpochMs(block.time);
  if (time === null) return null;
  const read = (variable: CurrentVariable) => toNumber(block[CURRENT_VARIABLES[variable]]);
  return {
    time,
    intervalSeconds: toNumber(block.interval) ?? 0,
    temperature: read('temperature'),
    apparentTemperature: read('apparentTemperature'),
    relativeHumidity: read('relativeHumidity'),
    dewPoint: read('dewPoint'),
    isDay: toBoolean(block[CURRENT_VARIABLES.isDay]),
    precipitation: read('precipitation'),
    weatherCode: read('weatherCode'),
    cloudCover: read('cloudCover'),
    pressureMsl: read('pressureMsl'),
    surfacePressure: read('surfacePressure'),
    windSpeed: read('windSpeed'),
    windDirection: read('windDirection'),
    windGusts: read('windGusts'),
    visibility: read('visibility'),
    uvIndex: read('uvIndex'),
  };
}

function mapHourly(block: RawRecord): HourlyPoint[] {
  const times = readTimes(block, 'hourly');
  const series = Object.fromEntries(
    (Object.keys(HOURLY_VARIABLES) as HourlyVariable[]).map((key) => [
      key,
      readSeries(block, HOURLY_VARIABLES[key]),
    ]),
  ) as Record<HourlyVariable, unknown[] | undefined>;
  const at = (key: HourlyVariable, index: number) => toNumber(series[key]?.[index]);

  return times.map((time, index) => ({
    time,
    temperature: at('temperature', index),
    apparentTemperature: at('apparentTemperature', index),
    relativeHumidity: at('relativeHumidity', index),
    dewPoint: at('dewPoint', index),
    precipitationProbability: at('precipitationProbability', index),
    precipitation: at('precipitation', index),
    weatherCode: at('weatherCode', index),
    cloudCover: at('cloudCover', index),
    cloudCoverLow: at('cloudCoverLow', index),
    cloudCoverMid: at('cloudCoverMid', index),
    cloudCoverHigh: at('cloudCoverHigh', index),
    pressureMsl: at('pressureMsl', index),
    surfacePressure: at('surfacePressure', index),
    visibility: at('visibility', index),
    windSpeed: at('windSpeed', index),
    windDirection: at('windDirection', index),
    windGusts: at('windGusts', index),
    uvIndex: at('uvIndex', index),
    cape: at('cape', index),
    liftedIndex: at('liftedIndex', index),
    temperature850hPa: at('temperature850hPa', index),
    freezingLevelHeight: at('freezingLevelHeight', index),
    isDay: toBoolean(series.isDay?.[index]),
  }));
}

function mapDaily(block: RawRecord): DailyPoint[] {
  const dates = readTimes(block, 'daily');
  const series = Object.fromEntries(
    (Object.keys(DAILY_VARIABLES) as DailyVariable[]).map((key) => [
      key,
      readSeries(block, DAILY_VARIABLES[key]),
    ]),
  ) as Record<DailyVariable, unknown[] | undefined>;
  const at = (key: DailyVariable, index: number) => toNumber(series[key]?.[index]);

  return dates.map((date, index) => ({
    date,
    weatherCode: at('weatherCode', index),
    temperatureMax: at('temperatureMax', index),
    temperatureMin: at('temperatureMin', index),
    apparentTemperatureMax: at('apparentTemperatureMax', index),
    apparentTemperatureMin: at('apparentTemperatureMin', index),
    sunrise: toEpochMs(series.sunrise?.[index]),
    sunset: toEpochMs(series.sunset?.[index]),
    daylightDuration: at('daylightDuration', index),
    uvIndexMax: at('uvIndexMax', index),
    precipitationSum: at('precipitationSum', index),
    precipitationHours: at('precipitationHours', index),
    precipitationProbabilityMax: at('precipitationProbabilityMax', index),
    windSpeedMax: at('windSpeedMax', index),
    windGustsMax: at('windGustsMax', index),
    windDirectionDominant: at('windDirectionDominant', index),
    relativeHumidityMean: at('relativeHumidityMean', index),
    relativeHumidityMax: at('relativeHumidityMax', index),
    relativeHumidityMin: at('relativeHumidityMin', index),
  }));
}

export interface MapForecastContext {
  model: string;
  fetchedAt: number;
}

/** Validates an Open-Meteo /v1/forecast response and maps it to the domain Forecast. */
export function mapForecastResponse(
  raw: unknown,
  { model, fetchedAt }: MapForecastContext,
): Forecast {
  if (!isRecord(raw)) throw new ResponseFormatError('Open-Meteo response is not an object');

  const gridLatitude = toNumber(raw.latitude);
  const gridLongitude = toNumber(raw.longitude);
  if (gridLatitude === null || gridLongitude === null) {
    throw new ResponseFormatError('Open-Meteo response has no coordinates');
  }
  if (typeof raw.timezone !== 'string') {
    throw new ResponseFormatError('Open-Meteo response has no time zone');
  }

  const currentBlock = isRecord(raw.current) ? raw.current : undefined;
  const hourlyBlock = isRecord(raw.hourly) ? raw.hourly : undefined;
  const dailyBlock = isRecord(raw.daily) ? raw.daily : undefined;

  return {
    meta: {
      provider: OPEN_METEO_PROVIDER,
      model,
      modelLabel: MODEL_LABELS[model] ?? model,
      gridLatitude,
      gridLongitude,
      elevation: toNumber(raw.elevation),
      timezone: raw.timezone,
      timezoneAbbreviation:
        typeof raw.timezone_abbreviation === 'string' ? raw.timezone_abbreviation : '',
      utcOffsetSeconds: toNumber(raw.utc_offset_seconds) ?? 0,
      fetchedAt,
    },
    current: currentBlock ? mapCurrent(currentBlock) : null,
    hourly: hourlyBlock ? mapHourly(hourlyBlock) : [],
    daily: dailyBlock ? mapDaily(dailyBlock) : [],
    missing: {
      current: findMissing(CURRENT_VARIABLES, currentBlock),
      hourly: findMissing(HOURLY_VARIABLES, hourlyBlock),
      daily: findMissing(DAILY_VARIABLES, dailyBlock),
    },
  };
}
