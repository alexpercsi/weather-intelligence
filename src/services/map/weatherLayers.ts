import { fetchJson } from '@/services/http/fetchJson';
import { ResponseFormatError } from '@/services/http/errors';

/**
 * Weather map layers drawn from Open-Meteo's spatial model files (.om on public S3) by the
 * @openmeteo/weather-map-layer MapLibre plugin. Every pixel comes from real model output; the
 * plugin derives wind speed from the u/v wind components and relative humidity from temperature
 * and dew point, exactly as Open-Meteo's API does.
 *
 * Everything map-data-specific lives behind this module, so another provider (e.g. a tile
 * service with an API key) can replace it without touching the components.
 */

export const OM_DATA_BASE_URL = 'https://openmeteo.s3.amazonaws.com/data_spatial';

export interface MapModel {
  /** Domain id in the .om file store. */
  domain: string;
  /** Same model on the point-forecast API, so popups match the map colours. */
  apiModel: string;
  label: string;
  attribution: string;
}

export const MAP_MODEL: MapModel = {
  domain: 'ecmwf_ifs',
  apiModel: 'ecmwf_ifs',
  label: 'ECMWF IFS HRES (9 km)',
  // The plugin's tiles already credit Open-Meteo; this adds the model source.
  attribution:
    'Model data <a href="https://www.ecmwf.int/" target="_blank" rel="noreferrer">ECMWF</a> (CC BY 4.0)',
};

export const WEATHER_LAYER_IDS = ['temperature', 'wind', 'humidity'] as const;
export type WeatherLayerId = (typeof WEATHER_LAYER_IDS)[number];

export type LayerQuantity = 'temperature' | 'windSpeed' | 'percent';

export interface WeatherLayerDefinition {
  id: WeatherLayerId;
  label: string;
  /** Variable name for the .om protocol. */
  variable: string;
  /** Unit the plugin returns values in. */
  sourceUnit: '°C' | 'm/s' | '%';
  quantity: LayerQuantity;
  /** Range shown in the legend, in sourceUnit. */
  legendRange: [number, number];
  hasArrows: boolean;
  /** Stored variables that must exist in a model run for this layer (any one group suffices). */
  requires: string[][];
  note: string;
}

export const WEATHER_LAYERS: Record<WeatherLayerId, WeatherLayerDefinition> = {
  temperature: {
    id: 'temperature',
    label: 'Temperature',
    variable: 'temperature_2m',
    sourceUnit: '°C',
    quantity: 'temperature',
    legendRange: [-30, 45],
    hasArrows: false,
    requires: [['temperature_2m']],
    note: 'Air temperature 2 m above ground.',
  },
  wind: {
    id: 'wind',
    label: 'Wind',
    variable: 'wind_speed_10m',
    sourceUnit: 'm/s',
    quantity: 'windSpeed',
    legendRange: [0, 30],
    hasArrows: true,
    requires: [['wind_speed_10m'], ['wind_u_component_10m', 'wind_v_component_10m']],
    note: 'Wind speed 10 m above ground, from the model’s wind components. Arrows show where the wind blows to.',
  },
  humidity: {
    id: 'humidity',
    label: 'Humidity',
    variable: 'relative_humidity_2m',
    sourceUnit: '%',
    quantity: 'percent',
    legendRange: [0, 100],
    hasArrows: false,
    requires: [['relative_humidity_2m'], ['temperature_2m', 'dew_point_2m']],
    note: 'Relative humidity 2 m above ground, computed from model temperature and dew point.',
  },
};

export function isWeatherLayerId(value: unknown): value is WeatherLayerId {
  return typeof value === 'string' && (WEATHER_LAYER_IDS as readonly string[]).includes(value);
}

/** One model run as published in the run's latest.json. */
export interface ModelRun {
  domain: string;
  /** Model initialisation time (epoch ms, UTC). */
  referenceTime: number;
  /** Times with data, ascending (epoch ms). */
  validTimes: number[];
  /** Variables stored in the run's files. */
  variables: string[];
  lastModified: number | null;
}

function parseTime(value: unknown, field: string): number {
  const time = typeof value === 'string' ? Date.parse(value) : Number.NaN;
  if (Number.isNaN(time))
    throw new ResponseFormatError(`Model run metadata has an invalid ${field}`);
  return time;
}

/** Validates a latest.json document. */
export function mapModelRun(raw: unknown, domain: string): ModelRun {
  if (typeof raw !== 'object' || raw === null) {
    throw new ResponseFormatError('Model run metadata is not an object');
  }
  const record = raw as Record<string, unknown>;
  if (!Array.isArray(record.valid_times) || record.valid_times.length === 0) {
    throw new ResponseFormatError('Model run metadata lists no valid times');
  }
  return {
    domain,
    referenceTime: parseTime(record.reference_time, 'reference time'),
    validTimes: record.valid_times
      .map((time, index) => parseTime(time, `valid time #${index}`))
      .sort((a, b) => a - b),
    variables: Array.isArray(record.variables)
      ? record.variables.filter((item): item is string => typeof item === 'string')
      : [],
    lastModified:
      typeof record.last_modified_time === 'string' ? Date.parse(record.last_modified_time) : null,
  };
}

export async function fetchLatestRun(domain: string, signal?: AbortSignal): Promise<ModelRun> {
  const raw = await fetchJson(`${OM_DATA_BASE_URL}/${domain}/latest.json`, { signal });
  return mapModelRun(raw, domain);
}

export function isLayerAvailable(layer: WeatherLayerDefinition, run: ModelRun): boolean {
  const stored = new Set(run.variables);
  return layer.requires.some((group) => group.every((variable) => stored.has(variable)));
}

const pad = (value: number) => String(value).padStart(2, '0');

/** Path of one valid time's file within a run: 2026/11/28/0600Z/2026-11-28T1800.om */
export function omFilePath(domain: string, referenceTime: number, validTime: number): string {
  const run = new Date(referenceTime);
  const valid = new Date(validTime);
  const runDir = `${run.getUTCFullYear()}/${pad(run.getUTCMonth() + 1)}/${pad(run.getUTCDate())}/${pad(run.getUTCHours())}${pad(run.getUTCMinutes())}Z`;
  const file = `${valid.getUTCFullYear()}-${pad(valid.getUTCMonth() + 1)}-${pad(valid.getUTCDate())}T${pad(valid.getUTCHours())}${pad(valid.getUTCMinutes())}`;
  return `${domain}/${runDir}/${file}.om`;
}

export interface LayerUrlOptions {
  isDark: boolean;
  /** Vector source with direction arrows instead of the raster field. */
  isArrows?: boolean;
}

/** om:// URL for a layer at one valid time of a run. */
export function layerUrl(
  layer: WeatherLayerDefinition,
  run: ModelRun,
  validTime: number,
  { isDark, isArrows = false }: LayerUrlOptions,
): string {
  const params = new URLSearchParams({ variable: layer.variable, color_blend: 'true' });
  if (isDark) params.set('dark', 'true');
  if (isArrows) params.set('arrows', 'true');
  return `om://${OM_DATA_BASE_URL}/${omFilePath(run.domain, run.referenceTime, validTime)}?${params}`;
}

/** The valid time closest to `now` (the run's first time if `now` is before it). */
export function nearestValidTimeIndex(run: ModelRun, now: number): number {
  let best = 0;
  run.validTimes.forEach((time, index) => {
    if (Math.abs(time - now) < Math.abs((run.validTimes[best] ?? 0) - now)) best = index;
  });
  return best;
}

/** Converts a plugin value in the layer's source unit to the app's canonical metric unit. */
export function toCanonicalValue(layer: WeatherLayerDefinition, value: number): number {
  return layer.sourceUnit === 'm/s' ? value * 3.6 : value; // m/s → km/h
}
