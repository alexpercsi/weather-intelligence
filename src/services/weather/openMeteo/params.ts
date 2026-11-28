import type { CurrentVariable, DailyVariable, HourlyVariable } from '@/types/domain';

import type { ForecastRequest } from '../types';

export const OPEN_METEO_FORECAST_URL = 'https://api.open-meteo.com/v1/forecast';
export const DEFAULT_MODEL = 'best_match';

export const MODEL_LABELS: Record<string, string> = {
  best_match: 'Best-match model blend',
  ecmwf_ifs025: 'ECMWF IFS 0.25°',
  icon_seamless: 'DWD ICON',
  gfs_seamless: 'NOAA GFS',
};

/** Domain field → Open-Meteo variable name. `satisfies` keeps these in step with domain.ts. */
export const CURRENT_VARIABLES = {
  temperature: 'temperature_2m',
  apparentTemperature: 'apparent_temperature',
  relativeHumidity: 'relative_humidity_2m',
  dewPoint: 'dew_point_2m',
  isDay: 'is_day',
  precipitation: 'precipitation',
  weatherCode: 'weather_code',
  cloudCover: 'cloud_cover',
  pressureMsl: 'pressure_msl',
  surfacePressure: 'surface_pressure',
  windSpeed: 'wind_speed_10m',
  windDirection: 'wind_direction_10m',
  windGusts: 'wind_gusts_10m',
  visibility: 'visibility',
  uvIndex: 'uv_index',
} as const satisfies Record<CurrentVariable, string>;

export const HOURLY_VARIABLES = {
  temperature: 'temperature_2m',
  apparentTemperature: 'apparent_temperature',
  relativeHumidity: 'relative_humidity_2m',
  dewPoint: 'dew_point_2m',
  precipitationProbability: 'precipitation_probability',
  precipitation: 'precipitation',
  weatherCode: 'weather_code',
  cloudCover: 'cloud_cover',
  cloudCoverLow: 'cloud_cover_low',
  cloudCoverMid: 'cloud_cover_mid',
  cloudCoverHigh: 'cloud_cover_high',
  pressureMsl: 'pressure_msl',
  surfacePressure: 'surface_pressure',
  visibility: 'visibility',
  windSpeed: 'wind_speed_10m',
  windDirection: 'wind_direction_10m',
  windGusts: 'wind_gusts_10m',
  uvIndex: 'uv_index',
  cape: 'cape',
  liftedIndex: 'lifted_index',
  temperature850hPa: 'temperature_850hPa',
  freezingLevelHeight: 'freezing_level_height',
  isDay: 'is_day',
} as const satisfies Record<HourlyVariable, string>;

export const DAILY_VARIABLES = {
  weatherCode: 'weather_code',
  temperatureMax: 'temperature_2m_max',
  temperatureMin: 'temperature_2m_min',
  apparentTemperatureMax: 'apparent_temperature_max',
  apparentTemperatureMin: 'apparent_temperature_min',
  sunrise: 'sunrise',
  sunset: 'sunset',
  daylightDuration: 'daylight_duration',
  uvIndexMax: 'uv_index_max',
  precipitationSum: 'precipitation_sum',
  precipitationHours: 'precipitation_hours',
  precipitationProbabilityMax: 'precipitation_probability_max',
  windSpeedMax: 'wind_speed_10m_max',
  windGustsMax: 'wind_gusts_10m_max',
  windDirectionDominant: 'wind_direction_10m_dominant',
  relativeHumidityMean: 'relative_humidity_2m_mean',
  relativeHumidityMax: 'relative_humidity_2m_max',
  relativeHumidityMin: 'relative_humidity_2m_min',
} as const satisfies Record<DailyVariable, string>;

/** Days of forecast after today, plus today. */
export const FORECAST_DAYS = 7;
/** Past days included so charts can show recent hours and insights can compare with yesterday. */
export const PAST_DAYS = 1;

/**
 * Rounds coordinates for requests and cache keys. Two decimals is about 1 km, finer than any
 * model grid, so nearby clicks and searches share one cached forecast.
 */
export function roundCoordinate(value: number, decimals = 2): number {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

export function buildForecastUrl(
  { latitude, longitude, model = DEFAULT_MODEL }: ForecastRequest,
  baseUrl = OPEN_METEO_FORECAST_URL,
): URL {
  const url = new URL(baseUrl);
  const params = url.searchParams;
  params.set('latitude', String(roundCoordinate(latitude)));
  params.set('longitude', String(roundCoordinate(longitude)));
  params.set('current', Object.values(CURRENT_VARIABLES).join(','));
  params.set('hourly', Object.values(HOURLY_VARIABLES).join(','));
  params.set('daily', Object.values(DAILY_VARIABLES).join(','));
  params.set('timezone', 'auto');
  params.set('timeformat', 'unixtime');
  params.set('past_days', String(PAST_DAYS));
  params.set('forecast_days', String(FORECAST_DAYS));
  if (model !== DEFAULT_MODEL) params.set('models', model);
  return url;
}
