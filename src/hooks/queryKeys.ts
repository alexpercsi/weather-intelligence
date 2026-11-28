import { roundCoordinate } from '@/services/weather/weatherService';

/** Central query keys so caching and invalidation stay consistent across hooks. */
export const queryKeys = {
  forecast: (latitude: number, longitude: number, model: string) =>
    ['forecast', roundCoordinate(latitude), roundCoordinate(longitude), model] as const,
  placeSuggestions: (query: string, language: string) =>
    ['places', 'suggest', query.trim().toLowerCase(), language] as const,
  placeSearch: (query: string, language: string) =>
    ['places', 'search', query.trim().toLowerCase(), language] as const,
  reverseGeocode: (latitude: number, longitude: number, language: string) =>
    [
      'places',
      'reverse',
      roundCoordinate(latitude, 3),
      roundCoordinate(longitude, 3),
      language,
    ] as const,
};
