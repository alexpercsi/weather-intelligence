/**
 * Entry point for place search and naming. Hooks import from here, never from provider modules.
 *
 * - suggestPlaces: type-ahead suggestions (Open-Meteo geocoding, built for autocomplete).
 * - searchAllPlaces: explicit full search incl. addresses and regions (Nominatim, throttled).
 * - reverseGeocode: names a coordinate (Nominatim, throttled).
 */
import type { GeoLocation, LocationSource } from '@/types/domain';
import { formatCoordinates } from '@/utils/coordinates';

import { reverseNominatim, searchNominatim } from './nominatim';
import { searchOpenMeteoPlaces } from './openMeteoGeocoding';

export const suggestPlaces = searchOpenMeteoPlaces;
export const searchAllPlaces = searchNominatim;
export const reverseGeocode = reverseNominatim;

/** Two-letter UI language for place names, from the browser settings. */
export function getPreferredLanguage(): string {
  const language = typeof navigator !== 'undefined' ? navigator.language : 'en';
  return language.split('-')[0]?.toLowerCase() || 'en';
}

/** A location named only by its coordinates, used until (or when) reverse geocoding has a name. */
export function locationFromCoordinates(
  latitude: number,
  longitude: number,
  source: LocationSource,
): GeoLocation {
  return {
    id: `coords:${latitude.toFixed(3)},${longitude.toFixed(3)}`,
    name: formatCoordinates(latitude, longitude),
    latitude,
    longitude,
    source,
  };
}
