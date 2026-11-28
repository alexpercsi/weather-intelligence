import type { GeoLocation } from '@/types/domain';

import { isValidLatitude, isValidLongitude } from './coordinates';

/**
 * The selected location lives in the URL (?lat=&lon=&name=…) so dashboard and map share it and
 * links can be shared. A URL with coordinates but no name gets its name by reverse geocoding.
 */
const PARAM = {
  latitude: 'lat',
  longitude: 'lon',
  name: 'name',
  region: 'region',
  country: 'country',
  countryCode: 'cc',
} as const;

export const LOCATION_PARAM_KEYS: readonly string[] = Object.values(PARAM);

export interface LocationFromUrl {
  location: GeoLocation;
  /** False when the URL had coordinates only; the name still has to be looked up. */
  hasName: boolean;
}

function optional(params: URLSearchParams, key: string): string | undefined {
  const value = params.get(key)?.trim();
  return value ? value.slice(0, 120) : undefined;
}

export function locationFromSearchParams(params: URLSearchParams): LocationFromUrl | null {
  const latitude = Number(params.get(PARAM.latitude));
  const longitude = Number(params.get(PARAM.longitude));
  if (!params.has(PARAM.latitude) || !params.has(PARAM.longitude)) return null;
  if (!isValidLatitude(latitude) || !isValidLongitude(longitude)) return null;

  const name = optional(params, PARAM.name);
  return {
    hasName: name !== undefined,
    location: {
      id: `coords:${latitude.toFixed(3)},${longitude.toFixed(3)}`,
      name: name ?? '',
      region: optional(params, PARAM.region),
      country: optional(params, PARAM.country),
      countryCode: optional(params, PARAM.countryCode)?.toUpperCase(),
      latitude,
      longitude,
      source: 'url',
    },
  };
}

/**
 * Writes a location into a copy of `current`, keeping unrelated params (e.g. map layer) intact.
 * Pass `name: ''` to request a reverse-geocoded name.
 */
export function withLocationParams(
  current: URLSearchParams,
  location: Pick<GeoLocation, 'latitude' | 'longitude'> & Partial<GeoLocation>,
): URLSearchParams {
  const next = new URLSearchParams(current);
  for (const key of LOCATION_PARAM_KEYS) next.delete(key);
  next.set(PARAM.latitude, location.latitude.toFixed(4));
  next.set(PARAM.longitude, location.longitude.toFixed(4));
  if (location.name) next.set(PARAM.name, location.name);
  if (location.region) next.set(PARAM.region, location.region);
  if (location.country) next.set(PARAM.country, location.country);
  if (location.countryCode) next.set(PARAM.countryCode, location.countryCode);
  return next;
}

/** Only the location params of `params`, as a "?…" string ('' when none), for navigation links. */
export function pickLocationSearch(params: URLSearchParams): string {
  const picked = new URLSearchParams();
  for (const key of LOCATION_PARAM_KEYS) {
    const value = params.get(key);
    if (value !== null) picked.set(key, value);
  }
  const search = picked.toString();
  return search ? `?${search}` : '';
}
