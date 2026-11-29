import type { GeoLocation } from '@/types/domain';

/** Same place if the ids match or the coordinates are within ~1 km. */
export function isSamePlace(
  a: Pick<GeoLocation, 'id' | 'latitude' | 'longitude'>,
  b: Pick<GeoLocation, 'id' | 'latitude' | 'longitude'>,
): boolean {
  return (
    a.id === b.id ||
    (Math.abs(a.latitude - b.latitude) < 0.01 && Math.abs(a.longitude - b.longitude) < 0.01)
  );
}

/** "Cluj, Romania" from a location's region and country, or '' when neither is known. */
export function placeDetail(location: Pick<GeoLocation, 'region' | 'country'>): string {
  return [location.region, location.country].filter(Boolean).join(', ');
}
