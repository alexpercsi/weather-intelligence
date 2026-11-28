import { useQuery } from '@tanstack/react-query';

import { roundCoordinate, weatherProvider } from '@/services/weather/weatherService';
import type { Coordinates } from '@/types/domain';

/**
 * Ensemble forecast for uncertainty bands and insight confidence. Requested only once the main
 * forecast has loaded (`isEnabled`), so the two calls do not compete for Open-Meteo's limit.
 */
export function useEnsemble(location: Coordinates | null, isEnabled: boolean) {
  const getEnsemble = weatherProvider.getEnsemble;
  return useQuery({
    queryKey: [
      'ensemble',
      roundCoordinate(location?.latitude ?? 0),
      roundCoordinate(location?.longitude ?? 0),
    ],
    queryFn: () => {
      if (!location || !getEnsemble) throw new Error('Ensemble data is not available');
      return getEnsemble({ latitude: location.latitude, longitude: location.longitude });
    },
    enabled: location !== null && isEnabled && getEnsemble !== undefined,
    staleTime: 60 * 60_000,
    retry: 1,
    meta: { persist: true },
  });
}
