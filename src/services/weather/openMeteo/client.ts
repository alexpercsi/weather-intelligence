import { openMeteoLimit } from '@/services/http/concurrency';
import { fetchJson } from '@/services/http/fetchJson';

import type { WeatherProvider } from '../types';
import { fetchEnsemble } from './ensemble';
import { OPEN_METEO_PROVIDER, mapForecastResponse } from './mapper';
import { DEFAULT_MODEL, buildForecastUrl } from './params';

export const openMeteoProvider: WeatherProvider = {
  info: OPEN_METEO_PROVIDER,

  async getForecast(request, { signal } = {}) {
    const raw = await openMeteoLimit(() => fetchJson(buildForecastUrl(request), { signal }));
    return mapForecastResponse(raw, {
      model: request.model ?? DEFAULT_MODEL,
      fetchedAt: Date.now(),
    });
  },

  getEnsemble: fetchEnsemble,
};
