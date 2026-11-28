import { useCallback, useEffect, useMemo } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router';

import { usePreferences } from '@/store/preferences';
import { useRecentLocations } from '@/store/recentLocations';
import type { GeoLocation } from '@/types/domain';
import { formatCoordinates } from '@/utils/coordinates';
import { locationFromSearchParams, withLocationParams } from '@/utils/locationParams';

import { useReverseGeocode } from './usePlaceSearch';

export type LocationOrigin = 'url' | 'default' | 'recent';

export interface SelectedLocation {
  location: GeoLocation | null;
  /** Where the location came from; null when nothing is selected. */
  origin: LocationOrigin | null;
  /** True while a coordinates-only location is being named by reverse geocoding. */
  isResolvingName: boolean;
  /** Select a place. Pass `name: ''` for coordinates that still need a name. */
  selectLocation: (
    location: Pick<GeoLocation, 'latitude' | 'longitude'> & Partial<GeoLocation>,
  ) => void;
}

/**
 * The location the app shows. Priority: URL params, then the default location from settings,
 * then the most recently viewed place.
 */
export function useSelectedLocation(): SelectedLocation {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const defaultLocation = usePreferences((state) => state.defaultLocation);
  const mostRecent = useRecentLocations((state) => state.recent[0] ?? null);
  const addRecent = useRecentLocations((state) => state.addRecent);

  const fromUrl = useMemo(() => locationFromSearchParams(searchParams), [searchParams]);
  const needsName = fromUrl !== null && !fromUrl.hasName;
  const reverse = useReverseGeocode(needsName ? fromUrl.location : null);

  const location = useMemo((): GeoLocation | null => {
    if (fromUrl) {
      if (fromUrl.hasName) return fromUrl.location;
      const { latitude, longitude } = fromUrl.location;
      const named = reverse.data;
      return {
        ...fromUrl.location,
        name: named?.name ?? formatCoordinates(latitude, longitude),
        region: named?.region,
        country: named?.country,
        countryCode: named?.countryCode,
      };
    }
    return defaultLocation ?? mostRecent;
  }, [fromUrl, reverse.data, defaultLocation, mostRecent]);

  // A named place opened from a URL (e.g. a shared link) becomes the most recent place, so the
  // dashboard still shows it after navigating to a page without location params.
  useEffect(() => {
    if (fromUrl?.hasName) addRecent(fromUrl.location);
  }, [fromUrl, addRecent]);

  // Once a coordinates-only URL has a name, write it into the URL (so reloads and shared links
  // skip the lookup) and remember the place.
  useEffect(() => {
    if (!needsName || !reverse.data || !fromUrl) return;
    const { name, region, country, countryCode } = reverse.data;
    // Keep the requested coordinates; take only the naming fields from the reverse lookup.
    const named: GeoLocation = { ...fromUrl.location, name, region, country, countryCode };
    addRecent({ ...named, source: 'map' });
    setSearchParams((current) => withLocationParams(current, named), { replace: true });
  }, [needsName, reverse.data, fromUrl, addRecent, setSearchParams]);

  const selectLocation = useCallback<SelectedLocation['selectLocation']>(
    (next) => {
      // Settings has nothing location-specific to show, so selecting a place goes to the dashboard.
      navigate({
        pathname: pathname.startsWith('/settings') ? '/' : pathname,
        search: `?${withLocationParams(searchParams, next).toString()}`,
      });
      if (next.name && next.id) addRecent(next as GeoLocation);
    },
    [navigate, pathname, searchParams, addRecent],
  );

  return {
    location,
    origin: fromUrl ? 'url' : defaultLocation ? 'default' : mostRecent ? 'recent' : null,
    isResolvingName: needsName && reverse.isFetching,
    selectLocation,
  };
}
