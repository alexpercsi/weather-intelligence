import { fetchJson } from '@/services/http/fetchJson';
import { ResponseFormatError } from '@/services/http/errors';
import type { Coordinates, GeoLocation, LocationSource } from '@/types/domain';

import { createThrottle } from './throttle';

/**
 * Nominatim (OpenStreetMap) geocoding through the same-origin /nominatim/ proxy (nginx in
 * production, the Vite dev server locally). The proxy adds the identifying User-Agent, caches
 * results and enforces the application-wide 1 request/s limit from the usage policy:
 * https://operations.osmfoundation.org/policies/nominatim/
 *
 * Policy rules this module follows:
 * - Never used for autocomplete: only explicit searches and reverse geocoding call it.
 * - Requests from this browser are spaced at least 1.1 s apart.
 * - Reverse-geocoding coordinates are rounded so repeated clicks hit the proxy cache.
 */
export const NOMINATIM_BASE_PATH = '/nominatim';

const schedule = createThrottle(1_100);

export interface NominatimOptions {
  signal?: AbortSignal;
  language?: string;
}

type RawRecord = Record<string, unknown>;

const isRecord = (value: unknown): value is RawRecord =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const optionalString = (value: unknown) =>
  typeof value === 'string' && value.trim() !== '' ? value : undefined;

/** Most specific settlement-like name from a Nominatim address. */
function placeName(raw: RawRecord, address: RawRecord): string | undefined {
  const candidates = [
    raw.name,
    address.city,
    address.town,
    address.village,
    address.hamlet,
    address.suburb,
    address.municipality,
    address.county,
    address.state,
    address.country,
  ];
  for (const candidate of candidates) {
    const value = optionalString(candidate);
    if (value) return value;
  }
  return optionalString(raw.display_name)?.split(',')[0]?.trim();
}

/** Maps one Nominatim result; null when it has no usable coordinates or name. */
export function mapNominatimPlace(
  raw: unknown,
  source: LocationSource,
  coordinatesOverride?: Coordinates,
): GeoLocation | null {
  if (!isRecord(raw)) return null;
  const latitude = coordinatesOverride?.latitude ?? Number(raw.lat);
  const longitude = coordinatesOverride?.longitude ?? Number(raw.lon);
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return null;

  const address = isRecord(raw.address) ? raw.address : {};
  const name = placeName(raw, address);
  if (!name) return null;

  const region = optionalString(address.county) ?? optionalString(address.state);
  return {
    id: `osm:${String(raw.osm_type ?? 'place')}:${String(raw.osm_id ?? raw.place_id ?? `${latitude},${longitude}`)}`,
    name,
    region: region !== name ? region : optionalString(address.state),
    country: optionalString(address.country),
    countryCode: optionalString(address.country_code)?.toUpperCase(),
    latitude,
    longitude,
    source,
  };
}

/** Full-text place and address search. Only call this on an explicit user action. */
export function searchNominatim(
  query: string,
  { signal, language = 'en' }: NominatimOptions = {},
): Promise<GeoLocation[]> {
  const params = new URLSearchParams({
    q: query,
    format: 'jsonv2',
    limit: '8',
    addressdetails: '1',
    'accept-language': language,
  });
  return schedule(async () => {
    const raw = await fetchJson(`${NOMINATIM_BASE_PATH}/search?${params}`, { signal });
    if (!Array.isArray(raw))
      throw new ResponseFormatError('Nominatim search did not return a list');
    return raw
      .map((item) => mapNominatimPlace(item, 'nominatim'))
      .filter((place) => place !== null);
  }, signal);
}

/** Rounds to ~110 m so nearby clicks share cached reverse-geocoding answers. */
export function roundForReverse(value: number): number {
  return Math.round(value * 1000) / 1000;
}

/**
 * Names the place at a point. Returns null where there is nothing to name (e.g. open sea). The
 * returned location keeps the requested coordinates, not the centroid of the named place.
 */
export function reverseNominatim(
  { latitude, longitude }: Coordinates,
  { signal, language = 'en' }: NominatimOptions = {},
): Promise<GeoLocation | null> {
  const params = new URLSearchParams({
    lat: String(roundForReverse(latitude)),
    lon: String(roundForReverse(longitude)),
    format: 'jsonv2',
    zoom: '10',
    addressdetails: '1',
    'accept-language': language,
  });
  return schedule(async () => {
    const raw = await fetchJson(`${NOMINATIM_BASE_PATH}/reverse?${params}`, { signal });
    if (!isRecord(raw))
      throw new ResponseFormatError('Nominatim reverse response is not an object');
    // Nominatim answers 200 with { error: "Unable to geocode" } where there is no place.
    if (raw.error !== undefined) return null;
    return mapNominatimPlace(raw, 'map', { latitude, longitude });
  }, signal);
}
