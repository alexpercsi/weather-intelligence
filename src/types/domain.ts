/**
 * Provider-independent domain types. UI components depend only on these; each provider adapter
 * (e.g. services/weather/openMeteo/mapper.ts) maps its own response shape into them.
 */

export const LOCATION_SOURCES = ['search', 'nominatim', 'device', 'map', 'url'] as const;
export type LocationSource = (typeof LOCATION_SOURCES)[number];

export interface GeoLocation {
  /** Stable identifier, unique per provider (e.g. "open-meteo:2643743", "coords:51.51,-0.13"). */
  id: string;
  name: string;
  /** Admin area / state / county, when known. */
  region?: string;
  country?: string;
  countryCode?: string;
  latitude: number;
  longitude: number;
  /** IANA time zone, when the geocoder provides one. */
  timezone?: string;
  source: LocationSource;
}
