import { useQuery } from '@tanstack/react-query';

import {
  getPreferredLanguage,
  reverseGeocode,
  searchAllPlaces,
  suggestPlaces,
} from '@/services/geocoding/geocodingService';
import type { Coordinates } from '@/types/domain';

import { queryKeys } from './queryKeys';
import { useDebouncedValue } from './useDebouncedValue';

const MIN_QUERY_LENGTH = 2;
const SUGGEST_DEBOUNCE_MS = 300;
const DAY_MS = 86_400_000;

/** Debounced type-ahead suggestions (Open-Meteo geocoding). */
export function usePlaceSuggestions(query: string) {
  const debouncedQuery = useDebouncedValue(query.trim(), SUGGEST_DEBOUNCE_MS);
  const language = getPreferredLanguage();
  const isEnabled = debouncedQuery.length >= MIN_QUERY_LENGTH;

  const result = useQuery({
    queryKey: queryKeys.placeSuggestions(debouncedQuery, language),
    queryFn: ({ signal }) => suggestPlaces(debouncedQuery, { signal, language }),
    enabled: isEnabled,
    staleTime: DAY_MS,
    retry: 1,
  });

  return {
    ...result,
    /** True while the user is still typing (debounce pending) or the request is in flight. */
    isSearching: query.trim() !== debouncedQuery || (isEnabled && result.isFetching),
    hasQuery: isEnabled,
  };
}

/**
 * Full place search through Nominatim. Runs only for an explicitly submitted query (`null` means
 * nothing submitted yet), never while typing, per the Nominatim usage policy.
 */
export function useFullPlaceSearch(submittedQuery: string | null) {
  const language = getPreferredLanguage();
  const query = submittedQuery?.trim() ?? '';
  return useQuery({
    queryKey: queryKeys.placeSearch(query, language),
    queryFn: ({ signal }) => searchAllPlaces(query, { signal, language }),
    enabled: query.length >= MIN_QUERY_LENGTH,
    staleTime: 7 * DAY_MS,
    retry: false,
    meta: { persist: true },
  });
}

/** Names a coordinate through Nominatim reverse geocoding. */
export function useReverseGeocode(coordinates: Coordinates | null) {
  const language = getPreferredLanguage();
  return useQuery({
    queryKey: queryKeys.reverseGeocode(
      coordinates?.latitude ?? 0,
      coordinates?.longitude ?? 0,
      language,
    ),
    queryFn: ({ signal }) => {
      if (!coordinates) throw new Error('useReverseGeocode called without coordinates');
      return reverseGeocode(coordinates, { signal, language });
    },
    enabled: coordinates !== null,
    staleTime: 30 * DAY_MS,
    retry: false,
    meta: { persist: true },
  });
}
