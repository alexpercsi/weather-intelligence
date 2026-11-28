import { useQuery } from '@tanstack/react-query';

import { weatherProvider } from '@/services/weather/weatherService';
import type { Coordinates } from '@/types/domain';

import { queryKeys } from './queryKeys';

/** Open-Meteo refreshes "current" values every 15 minutes and model runs hourly. */
const FORECAST_STALE_MS = 10 * 60_000;
export const DEFAULT_FORECAST_MODEL = 'best_match';

export function useForecast(location: Coordinates | null, model = DEFAULT_FORECAST_MODEL) {
  return useQuery({
    queryKey: queryKeys.forecast(location?.latitude ?? 0, location?.longitude ?? 0, model),
    // The abort signal is deliberately not passed on. If it were, unmounting (including React
    // StrictMode's dev double-mount) would abort the request and send it again. Open-Meteo counts
    // that as concurrent requests and answers 429. A finished response is cached and reused anyway.
    queryFn: () => {
      if (!location) throw new Error('useForecast called without a location');
      return weatherProvider.getForecast({
        latitude: location.latitude,
        longitude: location.longitude,
        model,
      });
    },
    enabled: location !== null,
    staleTime: FORECAST_STALE_MS,
    refetchInterval: FORECAST_STALE_MS,
    refetchIntervalInBackground: false,
    meta: { persist: true },
  });
}
