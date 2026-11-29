import { MapPin } from 'lucide-react';

import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { useFormatters } from '@/hooks/useFormatters';
import type { Forecast, GeoLocation } from '@/types/domain';
import { formatCoordinates } from '@/utils/coordinates';
import { placeDetail as describePlace } from '@/utils/places';
import { joinValue } from '@/utils/format';
import { todaySummary } from '@/utils/forecast';
import { formatTime } from '@/utils/time';
import { describeWeatherCode } from '@/utils/weatherCodes';

import { DataStamp } from './DataStamp';
import { PlaceActions } from './PlaceActions';
import { Unavailable } from './Unavailable';
import { WeatherIcon } from './WeatherIcon';

interface CurrentWeatherCardProps {
  location: GeoLocation;
  forecast: Forecast;
  now: number;
  isStale: boolean;
  isResolvingName?: boolean;
}

export function CurrentWeatherCard({
  location,
  forecast,
  now,
  isStale,
  isResolvingName = false,
}: CurrentWeatherCardProps) {
  const format = useFormatters();
  const { current, meta } = forecast;
  const today = todaySummary(forecast, now);
  const condition = describeWeatherCode(current?.weatherCode ?? null, current?.isDay ?? true);
  const temperature = format.temperature(current?.temperature ?? null);
  const feelsLike = format.temperature(current?.apparentTemperature ?? null);
  const high = format.temperature(today?.temperatureMax ?? null);
  const low = format.temperature(today?.temperatureMin ?? null);
  const placeDetail = describePlace(location);

  return (
    <Card className="relative overflow-hidden">
      <CardContent className="flex flex-col gap-5">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <h1 className="truncate text-2xl font-semibold tracking-tight md:text-3xl">
              {isResolvingName ? 'Finding place name…' : location.name}
            </h1>
            <p className="flex flex-wrap items-center gap-x-2 text-sm text-muted-foreground">
              {placeDetail ? <span>{placeDetail}</span> : null}
              <span className="inline-flex items-center gap-1">
                <MapPin aria-hidden className="size-3.5" />
                {formatCoordinates(location.latitude, location.longitude)}
              </span>
            </p>
          </div>
          <div className="flex shrink-0 flex-col items-end gap-1">
            <PlaceActions location={location} isDisabled={isResolvingName} />
            <Badge
              variant="secondary"
              title="Open-Meteo current values are model estimates for the last 15 minutes, not station measurements."
            >
              Now · model estimate
            </Badge>
          </div>
        </div>

        {current ? (
          <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
            <WeatherIcon
              code={current.weatherCode}
              isDay={current.isDay}
              isAnimated
              isDecorative
              className="size-24 md:size-28"
            />
            <div>
              <p className="text-6xl font-light tracking-tighter tabular-nums md:text-7xl">
                {temperature ? joinValue(temperature) : <Unavailable className="text-base" />}
              </p>
              <p className="text-lg font-medium">{condition.label}</p>
            </div>
            <dl className="grid grid-cols-[auto_auto] gap-x-4 gap-y-1 text-sm">
              <dt className="text-muted-foreground">Feels like</dt>
              <dd className="font-medium tabular-nums">
                {feelsLike ? joinValue(feelsLike) : <Unavailable />}
              </dd>
              <dt className="text-muted-foreground">Today’s high</dt>
              <dd className="font-medium tabular-nums">
                {high ? joinValue(high) : <Unavailable />}
              </dd>
              <dt className="text-muted-foreground">Today’s low</dt>
              <dd className="font-medium tabular-nums">{low ? joinValue(low) : <Unavailable />}</dd>
            </dl>
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">
            The provider returned no current conditions for this location.
          </p>
        )}

        <div className="flex flex-col gap-1 border-t pt-3">
          {current ? (
            <p className="text-xs text-muted-foreground">
              Values valid for {formatTime(current.time, meta.timezone)} {meta.timezoneAbbreviation}{' '}
              (local time at this location). Forecasts can be wrong; they are predictions, not
              guarantees.
            </p>
          ) : null}
          <DataStamp meta={meta} now={now} isStale={isStale} />
        </div>
      </CardContent>
    </Card>
  );
}

export function CurrentWeatherCardSkeleton() {
  return (
    <Card aria-busy="true" aria-label="Loading current weather">
      <CardContent className="flex flex-col gap-5">
        <div className="flex flex-col gap-2">
          <Skeleton className="h-8 w-52" />
          <Skeleton className="h-4 w-40" />
        </div>
        <div className="flex items-center gap-6">
          <Skeleton className="size-24 rounded-full" />
          <div className="flex flex-col gap-2">
            <Skeleton className="h-16 w-32" />
            <Skeleton className="h-5 w-24" />
          </div>
        </div>
        <Skeleton className="h-4 w-3/4" />
      </CardContent>
    </Card>
  );
}
