import { useQuery } from '@tanstack/react-query';

import { queryClient } from '@/app/queryClient';
import { MAP_MODEL, fetchLatestRun } from '@/services/map/weatherLayers';

const mapRunQuery = {
  queryKey: ['map-run', MAP_MODEL.domain],
  queryFn: ({ signal }: { signal: AbortSignal }) => fetchLatestRun(MAP_MODEL.domain, signal),
  staleTime: 10 * 60_000,
  // Persisted so a revisit can start reading map data without waiting for the metadata.
  meta: { persist: true },
};

/** Latest published run of the map model (valid times, stored variables). */
export function useMapModelRun() {
  return useQuery({ ...mapRunQuery, refetchInterval: 30 * 60_000 });
}

/**
 * Starts loading the map page code and model-run metadata before navigation (e.g. when the
 * Map link is hovered), so the map appears sooner.
 */
export function prefetchMapPage(): void {
  void import('@/pages/WeatherMap');
  void queryClient.prefetchQuery(mapRunQuery);
}
