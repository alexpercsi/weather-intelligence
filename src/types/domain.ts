/**
 * Provider-independent domain types. UI components depend only on these; each provider adapter
 * (e.g. services/weather/openMeteo/mapper.ts) maps its own response shape into them.
 *
 * Units are canonical metric everywhere: °C, km/h, hPa, mm, m, %, J/kg. Conversion to the user's
 * preferred units happens only at display time (utils/units.ts).
 *
 * Every measurement is `number | null`: null means the provider did not supply the value, and the
 * UI must say so rather than show a placeholder.
 */

export const LOCATION_SOURCES = ['search', 'nominatim', 'device', 'map', 'url'] as const;
export type LocationSource = (typeof LOCATION_SOURCES)[number];

export interface GeoLocation {
  /** Stable identifier, unique per provider (e.g. "open-meteo:2643743", "coords:51.51,-0.13"). */
  id: string;
  name: string;
  /** Admin area / state / county, when known. */
  region?: string;
  country?: string;
  countryCode?: string;
  latitude: number;
  longitude: number;
  /** IANA time zone, when the geocoder provides one. */
  timezone?: string;
  source: LocationSource;
}

export interface Coordinates {
  latitude: number;
  longitude: number;
}

export interface DataProvider {
  id: string;
  name: string;
  url: string;
  license: string;
}

export interface ForecastMeta {
  provider: DataProvider;
  /** Model identifier as requested, e.g. "best_match". */
  model: string;
  /** Human-readable model description. */
  modelLabel: string;
  /** Coordinates of the model grid cell actually used (may differ slightly from the request). */
  gridLatitude: number;
  gridLongitude: number;
  /** Elevation used for downscaling, in metres. */
  elevation: number | null;
  /** IANA time zone of the location, used for every displayed time. */
  timezone: string;
  timezoneAbbreviation: string;
  utcOffsetSeconds: number;
  /** When this app received the data (epoch ms, client clock). */
  fetchedAt: number;
}

export interface CurrentConditions {
  /** Valid time of the model values (epoch ms). These are model estimates, not observations. */
  time: number;
  /** Length of the interval the values describe, in seconds (e.g. 900 = 15 minutes). */
  intervalSeconds: number;
  temperature: number | null;
  apparentTemperature: number | null;
  relativeHumidity: number | null;
  dewPoint: number | null;
  isDay: boolean | null;
  precipitation: number | null;
  weatherCode: number | null;
  cloudCover: number | null;
  pressureMsl: number | null;
  surfacePressure: number | null;
  windSpeed: number | null;
  windDirection: number | null;
  windGusts: number | null;
  visibility: number | null;
  uvIndex: number | null;
}

export interface HourlyPoint {
  /** Start of the hour (epoch ms). */
  time: number;
  temperature: number | null;
  apparentTemperature: number | null;
  relativeHumidity: number | null;
  dewPoint: number | null;
  precipitationProbability: number | null;
  /** Precipitation total for the preceding hour, mm. */
  precipitation: number | null;
  weatherCode: number | null;
  cloudCover: number | null;
  cloudCoverLow: number | null;
  cloudCoverMid: number | null;
  cloudCoverHigh: number | null;
  pressureMsl: number | null;
  surfacePressure: number | null;
  visibility: number | null;
  windSpeed: number | null;
  windDirection: number | null;
  windGusts: number | null;
  uvIndex: number | null;
  /** Convective available potential energy, J/kg. */
  cape: number | null;
  liftedIndex: number | null;
  temperature850hPa: number | null;
  freezingLevelHeight: number | null;
  isDay: boolean | null;
}

export interface DailyPoint {
  /** Local midnight of the day (epoch ms). */
  date: number;
  weatherCode: number | null;
  temperatureMax: number | null;
  temperatureMin: number | null;
  apparentTemperatureMax: number | null;
  apparentTemperatureMin: number | null;
  sunrise: number | null;
  sunset: number | null;
  /** Seconds of daylight. */
  daylightDuration: number | null;
  uvIndexMax: number | null;
  precipitationSum: number | null;
  precipitationHours: number | null;
  precipitationProbabilityMax: number | null;
  windSpeedMax: number | null;
  windGustsMax: number | null;
  windDirectionDominant: number | null;
  relativeHumidityMean: number | null;
  relativeHumidityMax: number | null;
  relativeHumidityMin: number | null;
}

export type CurrentVariable = Exclude<keyof CurrentConditions, 'time' | 'intervalSeconds'>;
export type HourlyVariable = Exclude<keyof HourlyPoint, 'time'>;
export type DailyVariable = Exclude<keyof DailyPoint, 'date'>;

export interface Forecast {
  meta: ForecastMeta;
  /** Null when the provider returned no current block. */
  current: CurrentConditions | null;
  /** Hourly series, ascending. Includes up to 24 past hours (model values, labelled as such). */
  hourly: HourlyPoint[];
  /** Daily series, ascending. Includes yesterday when available. */
  daily: DailyPoint[];
  /** Variables the provider did not supply at all (every value null or field missing). */
  missing: {
    current: CurrentVariable[];
    hourly: HourlyVariable[];
    daily: DailyVariable[];
  };
}

/** One hour of an ensemble forecast, summarised across its members. */
export interface EnsembleHour {
  /** Start of the hour (epoch ms). */
  time: number;
  /** Members with a temperature value this hour. */
  memberCount: number;
  /** 10th percentile of member temperatures, °C. */
  temperatureP10: number | null;
  temperatureMedian: number | null;
  /** 90th percentile of member temperatures, °C. */
  temperatureP90: number | null;
  /** Share (0–1) of members with at least 0.1 mm of precipitation in the hour. */
  precipitationShare: number | null;
}

/**
 * Forecast uncertainty from an ensemble: the same model run many times with slightly different
 * starting conditions. A narrow spread means the members agree.
 */
export interface EnsembleSummary {
  provider: DataProvider;
  model: string;
  modelLabel: string;
  memberCount: number;
  fetchedAt: number;
  hourly: EnsembleHour[];
}
