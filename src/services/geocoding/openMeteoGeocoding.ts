import { openMeteoLimit } from '@/services/http/concurrency';
import { fetchJson } from '@/services/http/fetchJson';
import { ResponseFormatError } from '@/services/http/errors';
import type { GeoLocation } from '@/types/domain';

export const OPEN_METEO_GEOCODING_URL = 'https://geocoding-api.open-meteo.com/v1/search';

export interface PlaceSearchOptions {
  signal?: AbortSignal;
  /** Two-letter language code for place names. */
  language?: string;
  limit?: number;
}

type RawRecord = Record<string, unknown>;

const isRecord = (value: unknown): value is RawRecord =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const optionalString = (value: unknown) =>
  typeof value === 'string' && value.trim() !== '' ? value : undefined;

/** Maps one Open-Meteo geocoding result; returns null for entries without usable coordinates. */
export function mapOpenMeteoPlace(raw: unknown): GeoLocation | null {
  if (!isRecord(raw)) return null;
  const { id, name, latitude, longitude } = raw;
  if (typeof name !== 'string' || typeof latitude !== 'number' || typeof longitude !== 'number') {
    return null;
  }
  return {
    id: `open-meteo:${typeof id === 'number' || typeof id === 'string' ? id : `${latitude},${longitude}`}`,
    name,
    region: optionalString(raw.admin1),
    country: optionalString(raw.country),
    countryCode: optionalString(raw.country_code)?.toUpperCase(),
    latitude,
    longitude,
    timezone: optionalString(raw.timezone),
    source: 'search',
  };
}

/**
 * Place-name search intended for type-ahead. Open-Meteo's geocoder is built for this, unlike
 * Nominatim, whose usage policy forbids autocomplete.
 */
export async function searchOpenMeteoPlaces(
  query: string,
  { signal, language = 'en', limit = 8 }: PlaceSearchOptions = {},
): Promise<GeoLocation[]> {
  const url = new URL(OPEN_METEO_GEOCODING_URL);
  url.searchParams.set('name', query);
  url.searchParams.set('count', String(limit));
  url.searchParams.set('language', language);
  url.searchParams.set('format', 'json');

  const raw = await openMeteoLimit(() => fetchJson(url, { signal, timeoutMs: 8_000 }));
  if (!isRecord(raw))
    throw new ResponseFormatError('Open-Meteo geocoding response is not an object');
  // No matches: the API omits "results" entirely.
  if (raw.results === undefined) return [];
  if (!Array.isArray(raw.results)) {
    throw new ResponseFormatError('Open-Meteo geocoding results are not a list');
  }
  return raw.results.map(mapOpenMeteoPlace).filter((place) => place !== null);
}
