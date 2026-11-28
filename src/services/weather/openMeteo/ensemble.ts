import { openMeteoLimit } from '@/services/http/concurrency';
import { ResponseFormatError } from '@/services/http/errors';
import { fetchJson } from '@/services/http/fetchJson';
import type { EnsembleHour, EnsembleSummary } from '@/types/domain';

import type { ForecastRequest } from '../types';
import { OPEN_METEO_PROVIDER } from './mapper';
import { roundCoordinate } from './params';

export const OPEN_METEO_ENSEMBLE_URL = 'https://ensemble-api.open-meteo.com/v1/ensemble';
export const ENSEMBLE_MODEL = 'ecmwf_ifs025_ensemble';
export const ENSEMBLE_MODEL_LABEL = 'ECMWF IFS ensemble (0.25°)';

/** Precipitation of at least this much in an hour counts as "precipitation" for a member. */
const WET_THRESHOLD_MM = 0.1;

export function buildEnsembleUrl({ latitude, longitude }: ForecastRequest): URL {
  const url = new URL(OPEN_METEO_ENSEMBLE_URL);
  url.searchParams.set('latitude', String(roundCoordinate(latitude)));
  url.searchParams.set('longitude', String(roundCoordinate(longitude)));
  url.searchParams.set('hourly', 'temperature_2m,precipitation');
  url.searchParams.set('models', ENSEMBLE_MODEL);
  url.searchParams.set('forecast_days', '7');
  url.searchParams.set('timezone', 'auto');
  url.searchParams.set('timeformat', 'unixtime');
  return url;
}

/** Linear-interpolated percentile of sorted values (0 ≤ p ≤ 1). */
export function percentile(sorted: readonly number[], p: number): number | null {
  if (sorted.length === 0) return null;
  const position = (sorted.length - 1) * p;
  const lower = Math.floor(position);
  const upper = Math.ceil(position);
  const low = sorted[lower] ?? 0;
  const high = sorted[upper] ?? low;
  return low + (high - low) * (position - lower);
}

const isFiniteNumber = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value);

/** All series of one variable: the control run plus every `_memberNN`. */
function memberSeries(hourly: Record<string, unknown>, variable: string): unknown[][] {
  return Object.entries(hourly)
    .filter(([key]) => key === variable || key.startsWith(`${variable}_member`))
    .map(([, series]) => (Array.isArray(series) ? series : []));
}

export function mapEnsembleResponse(raw: unknown, fetchedAt: number): EnsembleSummary {
  if (typeof raw !== 'object' || raw === null) {
    throw new ResponseFormatError('Ensemble response is not an object');
  }
  const hourly = (raw as Record<string, unknown>).hourly;
  if (typeof hourly !== 'object' || hourly === null) {
    throw new ResponseFormatError('Ensemble response has no hourly data');
  }
  const block = hourly as Record<string, unknown>;
  if (!Array.isArray(block.time))
    throw new ResponseFormatError('Ensemble response has no time axis');

  const temperature = memberSeries(block, 'temperature_2m');
  const precipitation = memberSeries(block, 'precipitation');

  const hours: EnsembleHour[] = block.time.map((time, index) => {
    if (!isFiniteNumber(time)) throw new ResponseFormatError('Ensemble time is not a Unix time');
    const temperatures = temperature
      .map((series) => series[index])
      .filter(isFiniteNumber)
      .sort((a, b) => a - b);
    const amounts = precipitation.map((series) => series[index]).filter(isFiniteNumber);
    return {
      time: time * 1000,
      memberCount: temperatures.length,
      temperatureP10: percentile(temperatures, 0.1),
      temperatureMedian: percentile(temperatures, 0.5),
      temperatureP90: percentile(temperatures, 0.9),
      precipitationShare:
        amounts.length === 0
          ? null
          : amounts.filter((amount) => amount >= WET_THRESHOLD_MM).length / amounts.length,
    };
  });

  return {
    provider: OPEN_METEO_PROVIDER,
    model: ENSEMBLE_MODEL,
    modelLabel: ENSEMBLE_MODEL_LABEL,
    memberCount: temperature.length,
    fetchedAt,
    hourly: hours,
  };
}

export async function fetchEnsemble(request: ForecastRequest): Promise<EnsembleSummary> {
  const raw = await openMeteoLimit(() => fetchJson(buildEnsembleUrl(request)));
  return mapEnsembleResponse(raw, Date.now());
}
