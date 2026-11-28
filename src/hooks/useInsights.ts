import { useQuery } from '@tanstack/react-query';

import { explanationProvider } from '@/insights/providers/ruleBasedProvider';
import type { EnsembleSummary, Forecast } from '@/types/domain';
import { HOUR_MS } from '@/utils/time';

/**
 * Insights for a forecast. Computed again when the forecast or ensemble changes and once per hour
 * (the rules look at "the next 24 hours"). The provider interface is async so an LLM-backed
 * provider can be swapped in later without changing callers.
 */
export function useInsights(
  forecast: Forecast | undefined,
  ensemble: EnsembleSummary | null,
  now: number,
) {
  const hour = Math.floor(now / HOUR_MS);
  return useQuery({
    queryKey: [
      'insights',
      explanationProvider.id,
      forecast?.meta.gridLatitude,
      forecast?.meta.gridLongitude,
      forecast?.meta.fetchedAt,
      ensemble?.fetchedAt ?? null,
      hour,
    ],
    queryFn: () => {
      if (!forecast) throw new Error('useInsights called without a forecast');
      return explanationProvider.explain({ forecast, ensemble, now });
    },
    enabled: forecast !== undefined,
    staleTime: Infinity,
    gcTime: 5 * 60_000,
    retry: false,
  });
}
