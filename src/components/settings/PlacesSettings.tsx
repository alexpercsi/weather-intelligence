import { Home, MapPin, Star, Trash2 } from 'lucide-react';
import { Link } from 'react-router';

import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { usePreferences } from '@/store/preferences';
import { useSavedLocations } from '@/store/savedLocations';
import type { GeoLocation } from '@/types/domain';
import { formatCoordinates } from '@/utils/coordinates';
import { withLocationParams } from '@/utils/locationParams';
import { isSamePlace, placeDetail } from '@/utils/places';

function placeLink(location: GeoLocation) {
  return { pathname: '/', search: `?${withLocationParams(new URLSearchParams(), location)}` };
}

function PlaceSummary({ location }: { location: GeoLocation }) {
  const detail = placeDetail(location);
  return (
    <span className="flex min-w-0 flex-col">
      <Link to={placeLink(location)} className="truncate font-medium hover:underline">
        {location.name}
      </Link>
      <span className="truncate text-xs text-muted-foreground">
        {detail ? `${detail} · ` : ''}
        {formatCoordinates(location.latitude, location.longitude)}
      </span>
    </span>
  );
}

/** Default location and saved places. */
export function PlacesSettings() {
  const defaultLocation = usePreferences((state) => state.defaultLocation);
  const setDefaultLocation = usePreferences((state) => state.setDefaultLocation);
  const saved = useSavedLocations((state) => state.saved);
  const removeSaved = useSavedLocations((state) => state.removeSaved);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Places</CardTitle>
        <CardDescription>
          Save places with the star on the dashboard. The default location opens when you start the
          app without a place in the link.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-5">
        <section aria-labelledby="default-location-heading" className="flex flex-col gap-2">
          <h3 id="default-location-heading" className="font-medium">
            Default location
          </h3>
          {defaultLocation ? (
            <div className="flex items-center justify-between gap-3 rounded-lg border px-3 py-2">
              <span className="flex min-w-0 items-center gap-2">
                <Home aria-hidden className="size-4 shrink-0 text-primary" />
                <PlaceSummary location={defaultLocation} />
              </span>
              <Button variant="ghost" size="sm" onClick={() => setDefaultLocation(null)}>
                Clear
              </Button>
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">
              None set. The app shows the place you viewed most recently. Use the home button on the
              dashboard, or pick a saved place below.
            </p>
          )}
        </section>

        <section aria-labelledby="saved-places-heading" className="flex flex-col gap-2">
          <h3 id="saved-places-heading" className="font-medium">
            Saved places
          </h3>
          {saved.length === 0 ? (
            <p className="flex items-center gap-2 text-sm text-muted-foreground">
              <Star aria-hidden className="size-4" />
              No saved places yet.
            </p>
          ) : (
            <ul className="flex flex-col divide-y rounded-lg border">
              {saved.map((location) => {
                const isDefault =
                  defaultLocation !== null && isSamePlace(defaultLocation, location);
                return (
                  <li
                    key={location.id}
                    className="flex items-center justify-between gap-3 px-3 py-2"
                  >
                    <span className="flex min-w-0 items-center gap-2">
                      <MapPin aria-hidden className="size-4 shrink-0 text-muted-foreground" />
                      <PlaceSummary location={location} />
                    </span>
                    <span className="flex shrink-0 items-center gap-1">
                      <Button
                        variant="ghost"
                        size="sm"
                        aria-pressed={isDefault}
                        disabled={isDefault}
                        onClick={() => setDefaultLocation(location)}
                      >
                        <Home aria-hidden />
                        <span className="hidden sm:inline">
                          {isDefault ? 'Default' : 'Make default'}
                        </span>
                        <span className="sr-only sm:hidden">
                          {isDefault
                            ? `${location.name} is the default`
                            : `Make ${location.name} the default`}
                        </span>
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        aria-label={`Remove ${location.name} from saved places`}
                        onClick={() => removeSaved(location.id)}
                      >
                        <Trash2 aria-hidden />
                      </Button>
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </CardContent>
    </Card>
  );
}
